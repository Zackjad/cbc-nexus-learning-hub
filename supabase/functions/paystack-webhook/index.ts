import { createClient } from "npm:@supabase/supabase-js@2";

import {
  getPaystackEnvironment,
  getPaystackMissingSecrets,
  PAYSTACK_AMOUNT_SUBUNITS,
  PREMIUM_PRICE_KSH,
  verifyPaystackTransaction,
  verifyPaystackWebhookSignature,
} from "../_shared/paystack.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-paystack-signature",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function webhookReply(message: string): Response {
  return jsonResponse({ received: true, message });
}

async function readBodyWithLimit(request: Request, limit: number): Promise<Uint8Array | null> {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();

  const chunks: Uint8Array[] = [];
  let totalLength = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalLength += value.length;
    if (totalLength > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return body;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey || getPaystackMissingSecrets().length > 0) {
    return jsonResponse({ error: "Paystack webhook is not configured." }, 503);
  }

  const contentLength = Number(request.headers.get("Content-Length") ?? 0);
  if (contentLength > 1_000_000) return jsonResponse({ error: "Webhook payload is too large." }, 413);
  const rawBody = await readBodyWithLimit(request, 1_000_000);
  if (!rawBody) return jsonResponse({ error: "Webhook payload is too large." }, 413);
  if (
    !(await verifyPaystackWebhookSignature(
      rawBody,
      request.headers.get("x-paystack-signature"),
    ))
  ) {
    return jsonResponse({ error: "Invalid Paystack webhook signature." }, 401);
  }

  let event: unknown;
  try {
    event = JSON.parse(new TextDecoder().decode(rawBody));
  } catch {
    return jsonResponse({ error: "Invalid webhook JSON." }, 400);
  }
  if (!isRecord(event) || typeof event.event !== "string") {
    return jsonResponse({ error: "Invalid Paystack webhook event." }, 400);
  }
  if (event.event !== "charge.success") return webhookReply("Event ignored.");
  if (!isRecord(event.data) || typeof event.data.reference !== "string") {
    return jsonResponse({ error: "Paystack event has no transaction reference." }, 400);
  }

  const reference = event.data.reference;
  if (
    !/^cbc-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      reference,
    )
  ) {
    return webhookReply("Payment reference does not belong to CBC NEXUS.");
  }
  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: transaction, error: transactionError } = await serviceClient
    .from("mpesa_transactions")
    .select("id, amount_ksh, status")
    .eq("checkout_request_id", reference)
    .maybeSingle();
  if (transactionError) return jsonResponse({ error: "Could not load the payment record." }, 500);
  if (!transaction) return webhookReply("No matching CBC NEXUS payment.");
  if (transaction.status === "success") return webhookReply("Payment was already processed.");

  try {
    const verified = await verifyPaystackTransaction(reference);
    const matchesExpectedPayment =
      verified.status === "success" &&
      verified.reference === reference &&
      verified.amount === PAYSTACK_AMOUNT_SUBUNITS &&
      verified.currency === "KES" &&
      verified.channel === "mobile_money" &&
      verified.domain === getPaystackEnvironment() &&
      transaction.amount_ksh === PREMIUM_PRICE_KSH;
    if (!matchesExpectedPayment) {
      const { error } = await serviceClient
        .from("mpesa_transactions")
        .update({
          status: "failed",
          result_desc: "Paystack verification did not match the configured KSh 100 M-Pesa payment.",
          verified_at: new Date().toISOString(),
        })
        .eq("id", transaction.id)
        .neq("status", "success");
      if (error) return jsonResponse({ error: "Could not save the invalid payment result." }, 500);
      return webhookReply("Payment did not meet verification requirements.");
    }

    const receiptNumber =
      typeof verified.receipt_number === "string" ? verified.receipt_number : null;
    const resultDescription =
      typeof verified.gateway_response === "string"
        ? verified.gateway_response
        : "Paystack confirmed the M-Pesa payment.";
    const { data: completion, error: completionError } = await serviceClient.rpc(
      "complete_mpesa_payment",
      {
        _tx_id: transaction.id,
        _receipt: receiptNumber ?? "",
        _desc: resultDescription,
      },
    );
    if (completionError) {
      return jsonResponse({ error: "Could not complete the verified payment." }, 500);
    }
    if (completion !== "activated" && completion !== "already") {
      return jsonResponse({ error: "The payment record could not be completed." }, 500);
    }

    return webhookReply(
      completion === "already"
        ? "Payment was already processed."
        : "Payment verified and Premium activated.",
    );
  } catch (error) {
    console.error("[Paystack] Webhook processing failed.", error);
    return jsonResponse({ error: "Could not verify and save the Paystack payment." }, 503);
  }
});
