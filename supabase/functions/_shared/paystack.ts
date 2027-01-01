const PAYSTACK_API_URL = "https://api.paystack.co";
export const PREMIUM_PRICE_KSH = 100;
export const PAYSTACK_AMOUNT_SUBUNITS = PREMIUM_PRICE_KSH * 100;

type PaystackEnvelope = Record<string, unknown> & { data?: unknown };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function getPaystackEnvironment(): "live" | "test" {
  const environment = Deno.env.get("PAYSTACK_ENV");
  if (environment !== "live" && environment !== "test") {
    throw new Error("PAYSTACK_ENV must be live or test.");
  }
  return environment;
}

function getSecretKey(): string {
  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY");
  const expectedPrefix = getPaystackEnvironment() === "live" ? "sk_live_" : "sk_test_";
  if (!secretKey || !secretKey.startsWith(expectedPrefix)) {
    throw new Error(`PAYSTACK_SECRET_KEY must start with ${expectedPrefix}.`);
  }
  return secretKey;
}

export function getPaystackMissingSecrets(): string[] {
  const missing: string[] = [];
  const environment = Deno.env.get("PAYSTACK_ENV");
  if (environment !== "live" && environment !== "test") {
    missing.push("PAYSTACK_ENV (live or test)");
  }
  const secretKey = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!secretKey) {
    missing.push("PAYSTACK_SECRET_KEY");
  } else if (
    (environment === "live" && !secretKey.startsWith("sk_live_")) ||
    (environment === "test" && !secretKey.startsWith("sk_test_"))
  ) {
    missing.push(`PAYSTACK_SECRET_KEY (${environment} key)`);
  }
  const webhookSecret = Deno.env.get("PAYSTACK_WEBHOOK_SECRET");
  if (!webhookSecret || !webhookSecret.startsWith("whsec_")) {
    missing.push("PAYSTACK_WEBHOOK_SECRET (signing secret beginning whsec_)");
  }
  return missing;
}

async function paystackRequest(
  path: string,
  options: { method: "GET" | "POST"; body?: Record<string, unknown> },
): Promise<PaystackEnvelope> {
  const response = await fetch(`${PAYSTACK_API_URL}${path}`, {
    method: options.method,
    headers: {
      Authorization: `Bearer ${getSecretKey()}`,
      "Content-Type": "application/json",
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok || !isRecord(result) || result.status !== true) {
    const message = isRecord(result) && typeof result.message === "string"
      ? result.message
      : "Paystack payment request failed.";
    throw new Error(message);
  }
  return result;
}

export async function createPaystackMpesaCharge({
  email,
  phoneNumber,
  reference,
  transactionId,
}: {
  email: string;
  phoneNumber: string;
  reference: string;
  transactionId: string;
}): Promise<{ reference: string; status: string; displayText: string }> {
  const result = await paystackRequest("/charge", {
    method: "POST",
    body: {
      email,
      amount: String(PAYSTACK_AMOUNT_SUBUNITS),
      currency: "KES",
      reference,
      mobile_money: {
        phone: `+${phoneNumber}`,
        provider: "mpesa",
      },
      metadata: { transaction_id: transactionId },
    },
  });
  const data = result.data;
  if (
    !isRecord(data) ||
    data.reference !== reference ||
    typeof data.status !== "string"
  ) {
    throw new Error("Paystack returned an invalid charge response.");
  }

  return {
    reference,
    status: data.status,
    displayText:
      typeof data.display_text === "string"
        ? data.display_text
        : "Check your phone and authorize the M-Pesa payment.",
  };
}

export async function verifyPaystackTransaction(reference: string): Promise<Record<string, unknown>> {
  const result = await paystackRequest(
    `/transaction/verify/${encodeURIComponent(reference)}`,
    { method: "GET" },
  );
  if (!isRecord(result.data)) throw new Error("Paystack returned an invalid verification response.");
  return result.data;
}

function constantTimeHexMatch(actual: string, expected: string): boolean {
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) {
    difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyPaystackWebhookSignature(
  rawBody: Uint8Array,
  signatureHeader: string | null,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  const secret = Deno.env.get("PAYSTACK_WEBHOOK_SECRET");
  if (!secret || !signatureHeader) return false;

  let timestamp: string | undefined;
  const signatures: string[] = [];
  for (const entry of signatureHeader.split(",")) {
    const separator = entry.indexOf("=");
    if (separator < 0) continue;
    const key = entry.slice(0, separator).trim();
    const value = entry.slice(separator + 1).trim();
    if (key === "t") {
      if (timestamp || !/^\d+$/.test(value)) return false;
      timestamp = value;
    } else if (key === "v1") {
      const signatureSeparator = value.indexOf(":");
      if (signatureSeparator < 0) continue;
      const keyId = value.slice(0, signatureSeparator);
      const signature = value.slice(signatureSeparator + 1);
      if (keyId.startsWith("whk_") && /^[0-9a-f]{128}$/.test(signature)) {
        signatures.push(signature);
      }
    }
  }
  if (!timestamp || signatures.length === 0) return false;

  const timestampSeconds = Number(timestamp);
  if (
    !Number.isSafeInteger(timestampSeconds) ||
    Math.abs(nowSeconds - timestampSeconds) > 300
  ) {
    return false;
  }

  const prefix = new TextEncoder().encode(`${timestamp}.`);
  const signedBody = new Uint8Array(prefix.length + rawBody.length);
  signedBody.set(prefix);
  signedBody.set(rawBody, prefix.length);
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const digest = new Uint8Array(await crypto.subtle.sign("HMAC", key, signedBody));
  const expected = bytesToHex(digest);
  return signatures.some((signature) => constantTimeHexMatch(signature, expected));
}
