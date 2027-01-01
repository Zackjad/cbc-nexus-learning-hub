import { createClient } from "npm:@supabase/supabase-js@2";

import {
  createPaystackMpesaCharge,
  getPaystackMissingSecrets,
  PREMIUM_PRICE_KSH,
} from "../_shared/paystack.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizePhone(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  let phone = value.trim().replace(/[\s+-]/g, "");
  if (/^0[17]\d{8}$/.test(phone)) phone = `254${phone.slice(1)}`;
  if (/^[17]\d{8}$/.test(phone)) phone = `254${phone}`;
  return /^254[17]\d{8}$/.test(phone) ? phone : undefined;
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publicKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const authorization = request.headers.get("Authorization");
  if (!supabaseUrl || !publicKey || !serviceRoleKey) {
    return jsonResponse({
      ok: false,
      configured: false,
      error: "Backend payment service is not configured.",
    }, 503);
  }
  if (!authorization) return jsonResponse({ error: "Sign in to start a payment." }, 401);

  const userClient = createClient(supabaseUrl, publicKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return jsonResponse({ error: "Sign in to start a payment." }, 401);
  }

  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return jsonResponse({ error: "Invalid payment request." }, 400);
  }
  if ("action" in body && body.action === "config") {
    const missingVars = getPaystackMissingSecrets();
    return jsonResponse({ configured: missingVars.length === 0, missingVars });
  }

  const input = body as { phoneNumber?: unknown; idempotencyKey?: unknown };
  const phoneNumber = normalizePhone(input.phoneNumber);
  const idempotencyKey =
    typeof input.idempotencyKey === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      input.idempotencyKey,
    )
      ? input.idempotencyKey
      : undefined;
  if (!phoneNumber || !idempotencyKey) {
    return jsonResponse({ ok: false, configured: true, error: "Enter a valid Kenyan phone number." }, 400);
  }
  if (!userData.user.email) {
    return jsonResponse({ ok: false, configured: true, error: "An email address is required for Paystack." }, 400);
  }

  const missingVars = getPaystackMissingSecrets();
  if (missingVars.length > 0) {
    return jsonResponse({
      ok: false,
      configured: false,
      missingVars,
      error: `Add ${missingVars.join(", ")} in Lovable Cloud Secrets before accepting payments.`,
    }, 503);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: existing, error: existingError } = await serviceClient
    .from("mpesa_transactions")
    .select("status, checkout_request_id, phone_number, amount_ksh, duration_days")
    .eq("idempotency_key", idempotencyKey)
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (existingError) {
    return jsonResponse({ error: "Could not check for a duplicate payment." }, 500);
  }
  if (existing) {
    if (existing.status === "pending" && existing.checkout_request_id) {
      return jsonResponse({
        ok: true,
        status: "pending",
        reference: existing.checkout_request_id,
        customerMessage: "This M-Pesa payment request is already in progress.",
        phoneNumber: existing.phone_number,
        amountKsh: existing.amount_ksh,
        durationDays: existing.duration_days,
        idempotencyKey,
      });
    }
    return jsonResponse({
      ok: false,
      configured: true,
      error: "This payment request has already been processed. Start a new payment if needed.",
    }, 409);
  }

  const { data: settings, error: settingsError } = await serviceClient
    .from("platform_settings")
    .select("premium_duration_days")
    .eq("id", true)
    .single();
  if (settingsError || !settings) {
    return jsonResponse({ error: "Could not load the current premium plan duration." }, 503);
  }
  if (!Number.isSafeInteger(settings.premium_duration_days) || settings.premium_duration_days < 1) {
    return jsonResponse({ error: "The premium plan settings are invalid." }, 503);
  }

  const reference = `cbc-${idempotencyKey}`;
  const { data: transaction, error: insertError } = await serviceClient
    .from("mpesa_transactions")
    .insert({
      user_id: userData.user.id,
      phone_number: phoneNumber,
      amount_ksh: PREMIUM_PRICE_KSH,
      duration_days: settings.premium_duration_days,
      idempotency_key: idempotencyKey,
      checkout_request_id: reference,
      status: "pending",
    })
    .select("id")
    .single();
  if (insertError || !transaction) {
    return jsonResponse({ error: "Could not create the payment record. Please try again." }, 500);
  }

  try {
    const charge = await createPaystackMpesaCharge({
      email: userData.user.email,
      phoneNumber,
      reference,
      transactionId: transaction.id,
    });
    if (charge.status === "failed") {
      const { error: updateError } = await serviceClient
        .from("mpesa_transactions")
        .update({
          status: "failed",
          result_desc: "Paystack could not start the M-Pesa charge.",
          verified_at: new Date().toISOString(),
        })
        .eq("id", transaction.id);
      if (updateError) {
        console.error("[Paystack] Could not save the failed charge status.");
        return jsonResponse({ error: "Could not save the failed payment result." }, 500);
      }
      return jsonResponse({
        ok: false,
        configured: true,
        error: "Paystack could not start the M-Pesa charge.",
      }, 502);
    }

    return jsonResponse({
      ok: true,
      status: "pending",
      reference: charge.reference,
      customerMessage: charge.displayText,
      phoneNumber,
      amountKsh: PREMIUM_PRICE_KSH,
      durationDays: settings.premium_duration_days,
      idempotencyKey,
    });
  } catch (error) {
    console.error("[Paystack] M-Pesa charge could not be started.", error);
    const { error: updateError } = await serviceClient
      .from("mpesa_transactions")
      .update({
        status: "failed",
        result_desc: "Could not reach Paystack.",
        verified_at: new Date().toISOString(),
      })
      .eq("id", transaction.id);
    if (updateError) {
      console.error("[Paystack] Could not save the failed charge status.");
      return jsonResponse({ error: "Could not save the failed payment result." }, 500);
    }
    return jsonResponse({
      ok: false,
      configured: true,
      error: "Could not start the Paystack M-Pesa payment. Please try again.",
    }, 502);
  }
});
