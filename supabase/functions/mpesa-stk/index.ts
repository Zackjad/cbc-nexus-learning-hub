import { createClient } from "npm:@supabase/supabase-js@2";

import {
  darajaTimestamp,
  getDarajaAccessToken,
  getDarajaConfig,
  getDarajaMissingSecrets,
} from "../_shared/daraja.ts";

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
    return jsonResponse({ ok: false, configured: false, error: "Backend payment service is not configured." }, 503);
  }
  if (!authorization) return jsonResponse({ error: "Sign in to start a payment." }, 401);

  const userClient = createClient(supabaseUrl, publicKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return jsonResponse({ error: "Sign in to start a payment." }, 401);

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return jsonResponse({ error: "Invalid payment request." }, 400);
  if ("action" in body && body.action === "config") {
    const missingVars = getDarajaMissingSecrets();
    return jsonResponse({ configured: missingVars.length === 0, missingVars });
  }

  const phoneNumber = normalizePhone(body.phoneNumber);
  const idempotencyKey =
    typeof body.idempotencyKey === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      body.idempotencyKey,
    )
      ? body.idempotencyKey
      : undefined;
  if (!phoneNumber || !idempotencyKey) {
    return jsonResponse({ ok: false, configured: true, error: "Enter a valid Kenyan phone number." }, 400);
  }

  const missingVars = getDarajaMissingSecrets();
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
    .select("status, checkout_request_id, merchant_request_id, phone_number, amount_ksh, duration_days")
    .eq("idempotency_key", idempotencyKey)
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (existingError) return jsonResponse({ error: "Could not check for a duplicate payment." }, 500);
  if (existing) {
    if (existing.status === "pending" && existing.checkout_request_id) {
      return jsonResponse({
        ok: true,
        status: "pending",
        checkoutRequestId: existing.checkout_request_id,
        merchantRequestId: existing.merchant_request_id ?? "",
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
    .select("premium_price_ksh, premium_duration_days")
    .eq("id", true)
    .single();
  if (settingsError || !settings) {
    return jsonResponse({ error: "Could not load the current premium plan price." }, 503);
  }
  if (
    !Number.isSafeInteger(settings.premium_price_ksh) ||
    settings.premium_price_ksh < 1 ||
    !Number.isSafeInteger(settings.premium_duration_days) ||
    settings.premium_duration_days < 1
  ) {
    return jsonResponse({ error: "The premium plan settings are invalid." }, 503);
  }

  const { data: transaction, error: insertError } = await serviceClient
    .from("mpesa_transactions")
    .insert({
      user_id: userData.user.id,
      phone_number: phoneNumber,
      amount_ksh: settings.premium_price_ksh,
      duration_days: settings.premium_duration_days,
      idempotency_key: idempotencyKey,
      status: "pending",
    })
    .select("id")
    .single();
  if (insertError || !transaction) {
    return jsonResponse({ error: "Could not create the payment record. Please try again." }, 500);
  }

  try {
    const darajaConfig = getDarajaConfig();
    const token = await getDarajaAccessToken();
    const timestamp = darajaTimestamp();
    const passkey = Deno.env.get("MPESA_PASSKEY");
    const callbackToken = Deno.env.get("MPESA_CALLBACK_TOKEN");
    if (!passkey || !callbackToken) throw new Error("Daraja callback secrets are not configured.");
    const password = btoa(`${darajaConfig.shortcode}${passkey}${timestamp}`);
    const callbackUrl = new URL("/functions/v1/mpesa-callback", supabaseUrl);
    callbackUrl.searchParams.set("token", callbackToken);

    const response = await fetch(`${darajaConfig.baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: darajaConfig.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: darajaConfig.transactionType,
        Amount: settings.premium_price_ksh,
        PartyA: phoneNumber,
        PartyB: darajaConfig.shortcode,
        PhoneNumber: phoneNumber,
        CallBackURL: callbackUrl.toString(),
        AccountReference: "CBCNEXUS",
        TransactionDesc: `CBC NEXUS Premium ${settings.premium_duration_days} days`,
      }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.ResponseCode !== "0" || !result?.CheckoutRequestID) {
      const errorMessage =
        typeof result?.errorMessage === "string"
          ? result.errorMessage
          : "Safaricom could not start the M-Pesa prompt.";
      await serviceClient
        .from("mpesa_transactions")
        .update({ status: "failed", result_desc: errorMessage, verified_at: new Date().toISOString() })
        .eq("id", transaction.id);
      return jsonResponse({ ok: false, configured: true, error: errorMessage }, 502);
    }

    const { error: updateError } = await serviceClient
      .from("mpesa_transactions")
      .update({
        checkout_request_id: result.CheckoutRequestID,
        merchant_request_id: result.MerchantRequestID ?? null,
        result_desc: result.CustomerMessage ?? "Waiting for M-Pesa confirmation.",
      })
      .eq("id", transaction.id);
    if (updateError) {
      console.error("[M-Pesa] Could not save the Daraja checkout reference.");
      return jsonResponse({ error: "M-Pesa started, but its reference could not be saved. Contact support." }, 500);
    }

    return jsonResponse({
      ok: true,
      status: "pending",
      checkoutRequestId: result.CheckoutRequestID,
      merchantRequestId: result.MerchantRequestID ?? "",
      customerMessage: result.CustomerMessage || "Enter your M-Pesa PIN on your phone to confirm payment.",
      phoneNumber,
      amountKsh: settings.premium_price_ksh,
      durationDays: settings.premium_duration_days,
      idempotencyKey,
    });
  } catch (error) {
    console.error("[M-Pesa] STK Push could not be completed.", error);
    await serviceClient
      .from("mpesa_transactions")
      .update({
        status: "failed",
        result_desc: "Could not reach M-Pesa Daraja.",
        verified_at: new Date().toISOString(),
      })
      .eq("id", transaction.id);
    return jsonResponse({ ok: false, configured: true, error: "Could not reach M-Pesa Daraja. Please try again." }, 502);
  }
});
