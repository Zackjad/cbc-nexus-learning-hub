import { createClient } from "npm:@supabase/supabase-js@2";

import {
  getDarajaAccessToken,
  getDarajaMissingSecrets,
  queryDarajaStk,
} from "../_shared/daraja.ts";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function secretMatches(actual: string, expected: string): boolean {
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) {
    difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}

function callbackReply(resultDesc: string): Response {
  return jsonResponse({ ResultCode: 0, ResultDesc: resultDesc });
}

function isCallbackMetadataItem(value: unknown): value is { Name: string; Value?: unknown } {
  return (
    typeof value === "object" &&
    value !== null &&
    "Name" in value &&
    typeof value.Name === "string"
  );
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  const callbackToken = Deno.env.get("MPESA_CALLBACK_TOKEN");
  const suppliedToken = new URL(request.url).searchParams.get("token") ?? "";
  if (!callbackToken || !secretMatches(suppliedToken, callbackToken)) {
    return jsonResponse({ error: "Unauthorized callback." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey || getDarajaMissingSecrets().length > 0) {
    return jsonResponse({ error: "Payment callback is not configured." }, 503);
  }

  const body = await request.json().catch(() => null);
  const stkCallback = body?.Body?.stkCallback;
  if (!stkCallback || typeof stkCallback !== "object") {
    return jsonResponse({ error: "Invalid payment callback." }, 400);
  }
  const checkoutRequestId = stkCallback?.CheckoutRequestID;
  if (typeof checkoutRequestId !== "string" || checkoutRequestId.length > 120) {
    return jsonResponse({ error: "Invalid payment callback." }, 400);
  }

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: transaction, error: transactionError } = await serviceClient
    .from("mpesa_transactions")
    .select(
      "id, user_id, phone_number, amount_ksh, duration_days, status, checkout_request_id, merchant_request_id",
    )
    .eq("checkout_request_id", checkoutRequestId)
    .maybeSingle();
  if (transactionError) return jsonResponse({ error: "Could not load the payment record." }, 500);
  if (!transaction) return callbackReply("Payment record not found; callback ignored.");
  if (transaction.status === "success") return callbackReply("Payment was already processed.");

  const callbackCode = String(stkCallback.ResultCode ?? "");
  const callbackDesc =
    typeof stkCallback.ResultDesc === "string" ? stkCallback.ResultDesc : "M-Pesa returned a result.";
  if (callbackCode !== "0") {
    const status = callbackCode === "1032" ? "cancelled" : "failed";
    const { error } = await serviceClient
      .from("mpesa_transactions")
      .update({ status, result_desc: callbackDesc, verified_at: new Date().toISOString() })
      .eq("id", transaction.id)
      .eq("status", "pending");
    if (error) return jsonResponse({ error: "Could not save the failed payment result." }, 500);
    return callbackReply("Payment result saved.");
  }

  const items = stkCallback.CallbackMetadata?.Item;
  if (!Array.isArray(items)) return jsonResponse({ error: "Successful callback has no payment details." }, 400);
  const metadata = new Map(
    items.filter(isCallbackMetadataItem).map((item) => [item.Name, item.Value] as const),
  );
  const callbackAmount = Number(metadata.get("Amount"));
  const callbackPhone = String(metadata.get("PhoneNumber") ?? "");
  const receiptNumber = metadata.get("MpesaReceiptNumber");
  const merchantRequestId = stkCallback.MerchantRequestID;
  if (
    callbackAmount !== transaction.amount_ksh ||
    callbackPhone !== transaction.phone_number ||
    typeof receiptNumber !== "string" ||
    !receiptNumber ||
    (transaction.merchant_request_id && merchantRequestId !== transaction.merchant_request_id)
  ) {
    return jsonResponse({ error: "Callback details do not match the saved payment." }, 400);
  }

  try {
    const token = await getDarajaAccessToken();
    const confirmed = await queryDarajaStk(token, checkoutRequestId);
    if (confirmed.resultCode !== "0") {
      return jsonResponse({ error: "Daraja has not confirmed this payment yet." }, 503);
    }

    let { data: subscription, error: subscriptionError } = await serviceClient
      .from("subscriptions")
      .select("id, starts_at, expires_at")
      .eq("transaction_id", transaction.id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (subscriptionError) return jsonResponse({ error: "Could not check the premium entitlement." }, 500);

    if (!subscription) {
      const { data: profile, error: profileError } = await serviceClient
        .from("profiles")
        .select("premium_expires_at")
        .eq("id", transaction.user_id)
        .single();
      if (profileError || !profile) return jsonResponse({ error: "Could not load the account entitlement." }, 500);

      const now = new Date();
      const priorExpiry = profile.premium_expires_at ? new Date(profile.premium_expires_at) : null;
      const startsAt =
        priorExpiry && Number.isFinite(priorExpiry.getTime()) && priorExpiry > now ? priorExpiry : now;
      const expiresAt = new Date(startsAt.getTime() + transaction.duration_days * 24 * 60 * 60 * 1000);
      const { data: inserted, error: insertError } = await serviceClient
        .from("subscriptions")
        .insert({
          user_id: transaction.user_id,
          transaction_id: transaction.id,
          amount_ksh: transaction.amount_ksh,
          starts_at: startsAt.toISOString(),
          expires_at: expiresAt.toISOString(),
          status: "active",
        })
        .select("id, starts_at, expires_at")
        .single();
      if (insertError || !inserted) {
        return jsonResponse({ error: "Could not create the premium subscription." }, 500);
      }
      subscription = inserted;
    }

    const { error: profileUpdateError } = await serviceClient
      .from("profiles")
      .update({ is_premium: true, premium_expires_at: subscription.expires_at })
      .eq("id", transaction.user_id);
    if (profileUpdateError) return jsonResponse({ error: "Could not activate premium access." }, 500);

    const { error: transactionUpdateError } = await serviceClient
      .from("mpesa_transactions")
      .update({
        status: "success",
        result_desc: confirmed.resultDesc || callbackDesc,
        mpesa_receipt_number: receiptNumber,
        verified_at: new Date().toISOString(),
      })
      .eq("id", transaction.id)
      .in("status", ["pending", "success"]);
    if (transactionUpdateError) return jsonResponse({ error: "Could not save the confirmed payment." }, 500);

    return callbackReply("Payment confirmed and premium access activated.");
  } catch (error) {
    console.error("[M-Pesa] Callback processing failed.", error);
    return jsonResponse({ error: "Could not verify and save the payment result." }, 503);
  }
});
