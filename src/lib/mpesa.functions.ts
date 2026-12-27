import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s\-+]/g, ""))
  .transform((v) => {
    if (v.startsWith("0") && v.length === 10) return `254${v.slice(1)}`;
    if (v.length === 9 && (v.startsWith("7") || v.startsWith("1"))) return `254${v}`;
    return v;
  })
  .refine((v) => /^254[71]\d{8}$/.test(v), "Enter a valid Kenyan M-Pesa number (e.g. 0712345678).");

const initiateSchema = z.object({
  phoneNumber: phoneSchema,
  amountKsh: z.number().int().min(1).max(150000).default(100),
  durationDays: z.number().int().min(1).max(3650).default(30),
  idempotencyKey: z.string().uuid(),
});

const statusSchema = z.object({
  checkoutRequestId: z.string().trim().min(4).max(120),
});

export type MpesaInitiateResult =
  | {
      ok: true;
      status: "pending";
      checkoutRequestId: string;
      merchantRequestId: string;
      customerMessage: string;
      phoneNumber: string;
      amountKsh: number;
      idempotencyKey: string;
    }
  | {
      ok: false;
      configured: boolean;
      error: string;
      missingVars?: string[];
    };

export type MpesaStatusResult =
  | {
      ok: true;
      status: "pending" | "success" | "failed" | "cancelled";
      resultCode: string;
      resultDesc: string;
    }
  | { ok: false; configured: boolean; error: string };

function getDarajaConfig() {
  const env = process.env["MPESA_ENV"] === "production" ? "production" : "sandbox";
  const baseUrl =
    env === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";
  const consumerKey = process.env["MPESA_CONSUMER_KEY"];
  const consumerSecret = process.env["MPESA_CONSUMER_SECRET"];
  const shortcode = process.env["MPESA_SHORTCODE"];
  const passkey = process.env["MPESA_PASSKEY"];
  const callbackUrl = process.env["MPESA_CALLBACK_URL"];

  const missingVars: string[] = [];
  if (!consumerKey) missingVars.push("MPESA_CONSUMER_KEY");
  if (!consumerSecret) missingVars.push("MPESA_CONSUMER_SECRET");
  if (!shortcode) missingVars.push("MPESA_SHORTCODE");
  if (!passkey) missingVars.push("MPESA_PASSKEY");
  if (!callbackUrl) missingVars.push("MPESA_CALLBACK_URL");

  return { baseUrl, consumerKey, consumerSecret, shortcode, passkey, callbackUrl, missingVars };
}

function buildTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}`;
}

async function fetchDarajaToken(baseUrl: string, key: string, secret: string): Promise<string> {
  const auth = Buffer.from(`${key}:${secret}`).toString("base64");
  const res = await fetch(`${baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
  });
  if (!res.ok) throw new Error("Daraja authentication failed");
  const json = (await res.json()) as { access_token?: string };
  if (!json.access_token) throw new Error("Daraja token missing");
  return json.access_token;
}

// Track idempotency keys in memory within the running server instance (paired with UNIQUE constraint in Postgres).
const processedKeys = new Set<string>();

/** Real backend M-Pesa Daraja STK Push initiation (never simulates confirmations). */
export const initiateMpesaStkPush = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => initiateSchema.parse(raw))
  .handler(async ({ data }): Promise<MpesaInitiateResult> => {
    const cfg = getDarajaConfig();
    if (cfg.missingVars.length > 0) {
      return {
        ok: false,
        configured: false,
        missingVars: cfg.missingVars,
        error: `M-Pesa Daraja is not configured on this server yet. Add ${cfg.missingVars.join(", ")} in Settings > Secrets to process live payments.`,
      };
    }

    if (processedKeys.has(data.idempotencyKey)) {
      return {
        ok: false,
        configured: true,
        error: "This payment request has already been submitted. Check your transaction status before retrying.",
      };
    }

    try {
      const token = await fetchDarajaToken(cfg.baseUrl, cfg.consumerKey!, cfg.consumerSecret!);
      const timestamp = buildTimestamp();
      const password = Buffer.from(`${cfg.shortcode}${cfg.passkey}${timestamp}`).toString("base64");

      const stkRes = await fetch(`${cfg.baseUrl}/mpesa/stkpush/v1/processrequest`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          BusinessShortCode: cfg.shortcode,
          Password: password,
          Timestamp: timestamp,
          TransactionType: "CustomerPayBillOnline",
          Amount: data.amountKsh,
          PartyA: data.phoneNumber,
          PartyB: cfg.shortcode,
          PhoneNumber: data.phoneNumber,
          CallBackURL: cfg.callbackUrl,
          AccountReference: `CBCNEXUS-${data.durationDays}D`,
          TransactionDesc: `CBC NEXUS Premium (${data.durationDays} days)`,
        }),
      });

      const json = (await stkRes.json()) as {
        ResponseCode?: string;
        CheckoutRequestID?: string;
        MerchantRequestID?: string;
        CustomerMessage?: string;
        errorMessage?: string;
      };

      if (!stkRes.ok || json.ResponseCode !== "0" || !json.CheckoutRequestID) {
        return {
          ok: false,
          configured: true,
          error: json.errorMessage || json.CustomerMessage || "Safaricom could not start the M-Pesa prompt.",
        };
      }

      processedKeys.add(data.idempotencyKey);
      return {
        ok: true,
        status: "pending",
        checkoutRequestId: json.CheckoutRequestID,
        merchantRequestId: json.MerchantRequestID ?? "",
        customerMessage: json.CustomerMessage || "Enter your M-Pesa PIN on your phone to confirm payment.",
        phoneNumber: data.phoneNumber,
        amountKsh: data.amountKsh,
        idempotencyKey: data.idempotencyKey,
      };
    } catch (err) {
      console.error("[M-Pesa STK] Error:", err);
      return {
        ok: false,
        configured: true,
        error: "Could not reach M-Pesa Daraja right now. Please try again later.",
      };
    }
  });

/** Real backend M-Pesa Daraja STK Push status check. */
export const checkMpesaStkStatus = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => statusSchema.parse(raw))
  .handler(async ({ data }): Promise<MpesaStatusResult> => {
    const cfg = getDarajaConfig();
    if (cfg.missingVars.length > 0) {
      return {
        ok: false,
        configured: false,
        error: "M-Pesa Daraja credentials are not configured.",
      };
    }

    try {
      const token = await fetchDarajaToken(cfg.baseUrl, cfg.consumerKey!, cfg.consumerSecret!);
      const timestamp = buildTimestamp();
      const password = Buffer.from(`${cfg.shortcode}${cfg.passkey}${timestamp}`).toString("base64");

      const queryRes = await fetch(`${cfg.baseUrl}/mpesa/stkpushquery/v1/query`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          BusinessShortCode: cfg.shortcode,
          Password: password,
          Timestamp: timestamp,
          CheckoutRequestID: data.checkoutRequestId,
        }),
      });

      const json = (await queryRes.json()) as {
        ResultCode?: string | number;
        ResultDesc?: string;
        errorCode?: string;
      };

      const code = String(json.ResultCode ?? "");
      if (code === "0") {
        return { ok: true, status: "success", resultCode: code, resultDesc: json.ResultDesc || "Payment confirmed." };
      }
      if (code === "1032") {
        return { ok: true, status: "cancelled", resultCode: code, resultDesc: json.ResultDesc || "Payment cancelled by user." };
      }
      if (json.errorCode === "500.001.1001" || !code) {
        return { ok: true, status: "pending", resultCode: code, resultDesc: json.ResultDesc || "Waiting for confirmation." };
      }
      return { ok: true, status: "failed", resultCode: code, resultDesc: json.ResultDesc || "Payment failed." };
    } catch (err) {
      console.error("[M-Pesa Status] Error:", err);
      return { ok: false, configured: true, error: "Could not verify payment status right now." };
    }
  });

export const getMpesaConfigStatus = createServerFn({ method: "GET" }).handler(async () => {
  const cfg = getDarajaConfig();
  return {
    configured: cfg.missingVars.length === 0,
    env: process.env["MPESA_ENV"] === "production" ? "production" : "sandbox",
    missingVars: cfg.missingVars,
  };
});
