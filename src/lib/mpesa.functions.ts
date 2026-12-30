import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";

const initiateResultSchema = z.discriminatedUnion("ok", [
  z.object({
    ok: z.literal(true),
    status: z.literal("pending"),
    checkoutRequestId: z.string(),
    merchantRequestId: z.string(),
    customerMessage: z.string(),
    phoneNumber: z.string(),
    amountKsh: z.number(),
    durationDays: z.number(),
    idempotencyKey: z.string(),
  }),
  z.object({
    ok: z.literal(false),
    configured: z.boolean(),
    error: z.string(),
    missingVars: z.array(z.string()).optional(),
  }),
]);

const configResultSchema = z.object({
  configured: z.boolean(),
  missingVars: z.array(z.string()),
});

async function describeFunctionError(
  error: { context?: unknown; message: string },
  fallback: string,
): Promise<string> {
  if (error.context instanceof Response) {
    if (error.context.status === 404) {
      return "The M-Pesa Edge Function is not deployed. Deploy mpesa-stk to this Lovable Cloud project.";
    }
    const body = await error.context.clone().json().catch(() => null);
    if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
      return body.error;
    }
    if (body && typeof body === "object" && "message" in body && typeof body.message === "string") {
      return body.message;
    }
  }
  return error.message || fallback;
}

export type MpesaInitiateResult =
  | {
      ok: true;
      status: "pending";
      checkoutRequestId: string;
      merchantRequestId: string;
      customerMessage: string;
      phoneNumber: string;
      amountKsh: number;
      durationDays: number;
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

export async function initiateMpesaStkPush({
  data,
}: {
  data: { phoneNumber: string; idempotencyKey: string };
}): Promise<MpesaInitiateResult> {
  const { data: result, error } = await supabase.functions.invoke("mpesa-stk", {
    body: data,
  });
  if (error) {
    return {
      ok: false,
      configured: true,
      error: await describeFunctionError(
        error,
        "Could not reach the M-Pesa payment service. Please check that mpesa-stk is deployed.",
      ),
    };
  }
  const parsed = initiateResultSchema.safeParse(result);
  if (!parsed.success) {
    return {
      ok: false,
      configured: true,
      error: "The M-Pesa service returned an invalid response.",
    };
  }
  return parsed.data;
}

export async function checkMpesaStkStatus({
  data,
}: {
  data: { checkoutRequestId: string };
}): Promise<MpesaStatusResult> {
  const { data: transaction, error } = await supabase
    .from("mpesa_transactions")
    .select("status, result_desc")
    .eq("checkout_request_id", data.checkoutRequestId)
    .maybeSingle();

  if (error) {
    return { ok: false, configured: true, error: "Could not check the saved payment status." };
  }
  if (!transaction) {
    return { ok: false, configured: true, error: "Payment request was not found." };
  }
  if (
    transaction.status !== "pending" &&
    transaction.status !== "success" &&
    transaction.status !== "failed" &&
    transaction.status !== "cancelled"
  ) {
    return { ok: false, configured: true, error: "Payment has an unknown status." };
  }

  return {
    ok: true,
    status: transaction.status,
    resultCode: "",
    resultDesc: transaction.result_desc || "Waiting for M-Pesa confirmation.",
  };
}

export async function getMpesaConfigStatus(): Promise<{
  configured: boolean;
  missingVars: string[];
}> {
  const { data, error } = await supabase.functions.invoke("mpesa-stk", {
    body: { action: "config" },
  });
  if (error || !data) {
    return { configured: false, missingVars: ["M-Pesa Edge Function deployment"] };
  }
  const parsed = configResultSchema.safeParse(data);
  return parsed.success
    ? parsed.data
    : { configured: false, missingVars: ["Invalid M-Pesa configuration response"] };
}
