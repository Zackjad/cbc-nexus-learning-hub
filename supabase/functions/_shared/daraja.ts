const DARAJA_BASE_URLS = {
  sandbox: "https://sandbox.safaricom.co.ke",
  production: "https://api.safaricom.co.ke",
} as const;

const DARAJA_TRANSACTION_TYPES = ["CustomerPayBillOnline", "CustomerBuyGoodsOnline"] as const;
type DarajaTransactionType = (typeof DARAJA_TRANSACTION_TYPES)[number];

function isDarajaTransactionType(value: string | undefined): value is DarajaTransactionType {
  return value === "CustomerPayBillOnline" || value === "CustomerBuyGoodsOnline";
}

export function getDarajaConfig(): {
  baseUrl: string;
  shortcode: string;
  transactionType: DarajaTransactionType;
} {
  const environment = Deno.env.get("MPESA_ENVIRONMENT");
  if (environment !== "sandbox" && environment !== "production") {
    throw new Error("MPESA_ENVIRONMENT must be sandbox or production.");
  }

  const shortcode =
    Deno.env.get("MPESA_SHORTCODE") ?? (environment === "sandbox" ? "174379" : undefined);
  if (!shortcode || !/^\d{5,10}$/.test(shortcode)) {
    throw new Error("MPESA_SHORTCODE must be a numeric business shortcode.");
  }

  const configuredTransactionType = Deno.env.get("MPESA_TRANSACTION_TYPE");
  const transactionType =
    configuredTransactionType ?? (environment === "sandbox" ? "CustomerPayBillOnline" : undefined);
  if (!isDarajaTransactionType(transactionType)) {
    throw new Error(
      "MPESA_TRANSACTION_TYPE must be CustomerPayBillOnline or CustomerBuyGoodsOnline.",
    );
  }

  return {
    baseUrl: DARAJA_BASE_URLS[environment],
    shortcode,
    transactionType,
  };
}

export function getDarajaMissingSecrets(): string[] {
  const missing = ["MPESA_CONSUMER_KEY", "MPESA_CONSUMER_SECRET", "MPESA_PASSKEY"].filter(
    (name) => !Deno.env.get(name),
  );
  const environment = Deno.env.get("MPESA_ENVIRONMENT");
  if (environment !== "sandbox" && environment !== "production") {
    missing.push("MPESA_ENVIRONMENT (sandbox or production)");
  } else {
    const shortcode =
      Deno.env.get("MPESA_SHORTCODE") ?? (environment === "sandbox" ? "174379" : undefined);
    if (!shortcode || !/^\d{5,10}$/.test(shortcode)) {
      missing.push("MPESA_SHORTCODE (numeric business shortcode)");
    }

    const transactionType = Deno.env.get("MPESA_TRANSACTION_TYPE");
    if (
      !isDarajaTransactionType(
        transactionType ?? (environment === "sandbox" ? "CustomerPayBillOnline" : undefined),
      )
    ) {
      missing.push("MPESA_TRANSACTION_TYPE (CustomerPayBillOnline or CustomerBuyGoodsOnline)");
    }
  }
  const callbackToken = Deno.env.get("MPESA_CALLBACK_TOKEN");
  if (!callbackToken || callbackToken.length < 32) {
    missing.push("MPESA_CALLBACK_TOKEN (at least 32 characters)");
  }
  return missing;
}

export function darajaTimestamp(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}${values.month}${values.day}${values.hour}${values.minute}${values.second}`;
}

export async function getDarajaAccessToken(): Promise<string> {
  const key = Deno.env.get("MPESA_CONSUMER_KEY");
  const secret = Deno.env.get("MPESA_CONSUMER_SECRET");
  if (!key || !secret) throw new Error("Daraja credentials are not configured.");

  const { baseUrl } = getDarajaConfig();
  const authorization = btoa(`${key}:${secret}`);
  const response = await fetch(
    `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${authorization}` } },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok || typeof result?.access_token !== "string") {
    throw new Error("Daraja authentication failed.");
  }
  return result.access_token;
}

export async function queryDarajaStk(
  token: string,
  checkoutRequestId: string,
): Promise<{ resultCode: string; resultDesc: string }> {
  const passkey = Deno.env.get("MPESA_PASSKEY");
  if (!passkey) throw new Error("Daraja passkey is not configured.");

  const { baseUrl, shortcode } = getDarajaConfig();
  const timestamp = darajaTimestamp();
  const password = btoa(`${shortcode}${passkey}${timestamp}`);
  const response = await fetch(`${baseUrl}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) throw new Error("Daraja payment verification failed.");
  return {
    resultCode: String(result.ResultCode ?? ""),
    resultDesc: String(result.ResultDesc ?? ""),
  };
}
