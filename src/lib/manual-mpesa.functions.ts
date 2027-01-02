import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";

const planSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  price_ksh: z.number().int().positive(),
  duration_days: z.number().int().positive(),
  is_active: z.boolean(),
});

const receiptDetailsSchema = z.object({
  platform_name: z.literal("CBC NEXUS"),
  receipt_number: z.string(),
  student_name: z.string(),
  student_username: z.string().nullable(),
  student_id: z.string().uuid(),
  transaction_code: z.string(),
  amount_ksh: z.number(),
  payment_method: z.literal("M-Pesa Send Money"),
  recipient_phone: z.string(),
  plan_name: z.string(),
  payment_at: z.string(),
  approval_at: z.string(),
  status: z.literal("PAID"),
  verification_confirmation: z.string(),
});

const receiptSchema = z.object({
  id: z.string().uuid(),
  payment_id: z.string().uuid(),
  receipt_number: z.string(),
  student_id: z.string().uuid(),
  current_status: z.enum(["PAID", "REFUNDED", "REVERSED"]),
  details: receiptDetailsSchema,
  created_at: z.string(),
});

const paymentSchema = z.object({
  id: z.string().uuid(),
  payment_reference: z.string(),
  student_id: z.string().uuid(),
  student_name: z.string().nullable().optional(),
  student_username: z.string().nullable().optional(),
  transaction_code: z.string(),
  amount_ksh: z.number(),
  sender_phone: z.string(),
  plan_id: z.string().uuid(),
  plan_name: z.string().nullable().optional(),
  description: z.string().nullable(),
  status: z.enum(["pending", "approved", "rejected", "refunded", "reversed"]),
  created_at: z.string(),
  approved_by: z.string().uuid().nullable(),
  approved_at: z.string().nullable(),
  verified_amount_ksh: z.number().nullable(),
  rejection_reason: z.string().nullable(),
  reversal_reason: z.string().nullable(),
  receipt: receiptSchema.nullable().optional(),
});

const settingsSchema = z.object({
  recipient_number: z.string(),
  recipient_name: z.string().nullable(),
  instructions: z.array(z.string()),
  available_methods: z.array(z.string()),
});

const responseSchema = z.object({
  ok: z.literal(true),
  payments: z.array(paymentSchema).optional(),
  payment: paymentSchema.optional(),
  plans: z.array(planSchema).optional(),
  settings: settingsSchema.optional(),
});

export type ManualPaymentPlan = z.infer<typeof planSchema>;
export type ManualPayment = z.infer<typeof paymentSchema>;
export type ManualPaymentSettings = z.infer<typeof settingsSchema>;
export type ManualPaymentReceipt = z.infer<typeof receiptSchema>;

export const DEFAULT_MANUAL_PAYMENT_SETTINGS: ManualPaymentSettings = {
  recipient_number: "0118083813",
  recipient_name: null,
  instructions: [
    "Open your M-Pesa menu.",
    "Select Send Money.",
    "Enter the recipient number shown below.",
    "Enter the exact amount displayed for your selected CBC NEXUS plan.",
    "Complete the transaction using your M-Pesa account.",
    "Return to CBC NEXUS and submit your transaction details.",
  ],
  available_methods: ["M-Pesa Send Money"],
};

async function invokeManualPayment(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke("manual-mpesa", { body });
  if (error) {
    if (error.context instanceof Response) {
      const responseBody: unknown = await error.context.clone().json().catch(() => null);
      if (typeof responseBody === "object" && responseBody !== null && "error" in responseBody) {
        const message = (responseBody as { error?: unknown }).error;
        if (typeof message === "string") throw new Error(message);
      }
    }
    throw new Error(error.message || "Could not reach manual M-Pesa payment service.");
  }
  const parsed = responseSchema.safeParse(data);
  if (!parsed.success) {
    throw new Error("The manual M-Pesa service returned an invalid response.");
  }
  return parsed.data;
}

export async function getStudentManualPaymentData(): Promise<{
  payments: ManualPayment[];
  plans: ManualPaymentPlan[];
  settings: ManualPaymentSettings;
}> {
  const data = await invokeManualPayment({ action: "student-data" });
  if (!data.payments || !data.plans || !data.settings) {
    throw new Error("Manual payment information is incomplete.");
  }
  return { payments: data.payments, plans: data.plans, settings: data.settings };
}

export async function getAdminManualPaymentData(): Promise<{
  payments: ManualPayment[];
  plans: ManualPaymentPlan[];
  settings: ManualPaymentSettings;
}> {
  const data = await invokeManualPayment({ action: "admin-data" });
  if (!data.payments || !data.plans || !data.settings) {
    throw new Error("Manual payment information is incomplete.");
  }
  return { payments: data.payments, plans: data.plans, settings: data.settings };
}

export async function submitManualPayment(input: {
  transactionCode: string;
  amountKsh: number;
  senderPhone: string;
  planId: string;
  description: string;
}) {
  const data = await invokeManualPayment({ action: "submit", ...input });
  if (!data.payment) throw new Error("The payment submission was not saved.");
  return data.payment;
}

export async function reviewManualPayment(input: {
  paymentId: string;
  decision: "approve" | "reject";
  rejectionReason?: string;
}) {
  const data = await invokeManualPayment({ action: "review", ...input });
  if (!data.payment) throw new Error("The payment review was not saved.");
  return data.payment;
}

export async function recordManualPaymentReversal(input: {
  paymentId: string;
  reversalStatus: "refunded" | "reversed";
  reason: string;
}) {
  const data = await invokeManualPayment({ action: "record-reversal", ...input });
  if (!data.payment) throw new Error("The payment reversal was not saved.");
  return data.payment;
}

export async function saveManualPaymentSettings(input: {
  settings: ManualPaymentSettings;
  plans: Array<{
    id?: string;
    name: string;
    description: string;
    price_ksh: number;
    duration_days: number;
    is_active: boolean;
  }>;
}) {
  await invokeManualPayment({ action: "save-settings", ...input });
}
