import { z } from "zod";

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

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

export type ManualPaymentDataResult = {
  payments: ManualPayment[];
  plans: ManualPaymentPlan[];
  settings: ManualPaymentSettings;
  source: "rpc" | "rls-fallback";
  backendError?: string;
};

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

export function normalizeKenyanPhone(value: string): string | undefined {
  const phone = value.trim().replace(/[\s()+-]/g, "");
  if (/^(?:0[17]\d{8}|254[17]\d{8})$/.test(phone)) return phone;
  return undefined;
}

export function sanitizeDiagnosticText(value: string): string {
  return value
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/g, "[redacted-jwt]")
    .replace(/\bsb_secret_[A-Za-z0-9_-]+\b/gi, "[redacted-key]")
    .replace(
      /\b(apikey|api_key|secret|service_role_key|access_token|refresh_token)=([^&\s]+)/gi,
      "$1=[redacted]",
    )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 420);
}

export function extractErrorDetail(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null) return null;
  const record = payload as Record<string, unknown>;
  const parts: string[] = [];
  const primary = [
    record["error"],
    record["message"],
    record["msg"],
    record["error_description"],
  ].find((item): item is string => typeof item === "string" && item.trim().length > 0);
  if (primary) parts.push(primary.trim());
  const code = record["code"];
  if ((typeof code === "string" || typeof code === "number") && String(code).trim()) {
    parts.push(`code: ${String(code).trim()}`);
  }
  const step = record["step"];
  if (typeof step === "string" && step.trim()) {
    parts.push(`step: ${step.trim()}`);
  }
  const details = record["details"];
  if (typeof details === "string" && details.trim()) {
    parts.push(details.trim());
  }
  const hint = record["hint"];
  if (typeof hint === "string" && hint.trim()) {
    parts.push(`hint: ${hint.trim()}`);
  }
  return parts.length > 0 ? sanitizeDiagnosticText(parts.join(" · ")) : null;
}

class RpcCallError extends Error {
  code?: string | undefined;
  constructor(message: string, code?: string | undefined) {
    super(message);
    this.code = code;
  }
}

function formatRpcError(
  error: { message?: string; code?: string; details?: string; hint?: string },
  rpcName: string,
): RpcCallError {
  if (error.code === "23505") {
    return new RpcCallError("This M-Pesa transaction code has already been submitted.", error.code);
  }
  if (error.code === "PGRST202" || error.code === "42883") {
    return new RpcCallError(
      `Database function ${rpcName} is not installed yet. Run docs/manual-mpesa-rpc.sql in the Supabase SQL Editor. (code: ${error.code})`,
      error.code,
    );
  }
  const detail =
    extractErrorDetail(error) ??
    sanitizeDiagnosticText(error.message || `Payment RPC ${rpcName} failed.`);
  return new RpcCallError(detail, error.code);
}

function parseRpcPayload(data: unknown, rpcName: string) {
  const parsed = responseSchema.safeParse(data);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path.length ? ` at ${issue.path.join(".")}` : "";
    throw new Error(`The payment database function ${rpcName} returned an invalid response${path}.`);
  }
  return parsed.data;
}

async function loadManualPaymentDataFromRls(
  adminRequest: boolean,
  rpcErrorMessage: string,
): Promise<ManualPaymentDataResult> {
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    throw new Error(rpcErrorMessage);
  }
  const userId = userData.user.id;

  const settingsRes = await supabase
    .from("manual_mpesa_settings")
    .select("recipient_number, recipient_name, instructions, available_methods")
    .eq("id", true)
    .maybeSingle();
  if (settingsRes.error) {
    throw new Error(
      `${rpcErrorMessage} | Direct read failed: ${sanitizeDiagnosticText(settingsRes.error.message)}`,
    );
  }
  if (!settingsRes.data) {
    throw new Error(`${rpcErrorMessage} | manual_mpesa_settings has no singleton row (id = true).`);
  }

  let plansQuery = supabase
    .from("subscription_plans")
    .select("id, name, description, price_ksh, duration_days, is_active")
    .order("price_ksh", { ascending: true });
  if (!adminRequest) plansQuery = plansQuery.eq("is_active", true);

  let paymentsQuery = supabase
    .from("manual_mpesa_payments")
    .select(
      "id, payment_reference, student_id, transaction_code, amount_ksh, sender_phone, plan_id, plan_name_snapshot, description, status, created_at, approved_by, approved_at, verified_amount_ksh, rejection_reason, reversal_reason",
    )
    .order("created_at", { ascending: false })
    .limit(adminRequest ? 500 : 100);
  if (!adminRequest) paymentsQuery = paymentsQuery.eq("student_id", userId);

  const [plansRes, paymentsRes] = await Promise.all([plansQuery, paymentsQuery]);
  if (plansRes.error) {
    throw new Error(
      `${rpcErrorMessage} | Direct plans read failed: ${sanitizeDiagnosticText(plansRes.error.message)}`,
    );
  }
  if (paymentsRes.error) {
    throw new Error(
      `${rpcErrorMessage} | Direct payments read failed: ${sanitizeDiagnosticText(paymentsRes.error.message)}`,
    );
  }

  const rawRows = paymentsRes.data ?? [];
  const paymentIds = rawRows.map((row) => row.id);
  const receiptsRes =
    paymentIds.length === 0
      ? { data: [], error: null }
      : await (adminRequest
          ? supabase
              .from("manual_mpesa_receipts")
              .select("id, payment_id, receipt_number, student_id, current_status, details, created_at")
              .in("payment_id", paymentIds)
              .limit(paymentIds.length)
          : supabase
              .from("manual_mpesa_receipts")
              .select("id, payment_id, receipt_number, student_id, current_status, details, created_at")
              .eq("student_id", userId)
              .in("payment_id", paymentIds)
              .limit(paymentIds.length));

  const receiptByPayment = new Map<string, ManualPaymentReceipt>();
  for (const row of receiptsRes.data ?? []) {
    const parsedReceipt = receiptSchema.safeParse(row);
    if (parsedReceipt.success) {
      receiptByPayment.set(parsedReceipt.data.payment_id, parsedReceipt.data);
    }
  }

  const planById = new Map((plansRes.data ?? []).map((plan) => [plan.id, plan.name]));
  const plans: ManualPaymentPlan[] = [];
  for (const row of plansRes.data ?? []) {
    const parsedPlan = planSchema.safeParse(row);
    if (parsedPlan.success) plans.push(parsedPlan.data);
  }

  const payments: ManualPayment[] = [];
  for (const row of rawRows) {
    const parsedPayment = paymentSchema.safeParse({
      id: row.id,
      payment_reference: row.payment_reference,
      student_id: row.student_id,
      student_name: null,
      student_username: null,
      transaction_code: row.transaction_code,
      amount_ksh: row.amount_ksh,
      sender_phone: row.sender_phone,
      plan_id: row.plan_id,
      plan_name: planById.get(row.plan_id) ?? row.plan_name_snapshot ?? null,
      description: row.description,
      status: row.status,
      created_at: row.created_at,
      approved_by: row.approved_by,
      approved_at: row.approved_at,
      verified_amount_ksh: row.verified_amount_ksh,
      rejection_reason: row.rejection_reason,
      reversal_reason: row.reversal_reason,
      receipt: receiptByPayment.get(row.id) ?? null,
    });
    if (parsedPayment.success) payments.push(parsedPayment.data);
  }

  const settings: ManualPaymentSettings = {
    recipient_number:
      typeof settingsRes.data.recipient_number === "string"
        ? settingsRes.data.recipient_number
        : "",
    recipient_name:
      typeof settingsRes.data.recipient_name === "string"
        ? settingsRes.data.recipient_name
        : null,
    instructions: Array.isArray(settingsRes.data.instructions)
      ? settingsRes.data.instructions
      : [],
    available_methods: Array.isArray(settingsRes.data.available_methods)
      ? settingsRes.data.available_methods
      : [],
  };

  return {
    payments,
    plans,
    settings,
    source: "rls-fallback",
    backendError: rpcErrorMessage,
  };
}

export async function getStudentManualPaymentData(): Promise<ManualPaymentDataResult> {
  const { data, error } = await supabase.rpc("get_my_manual_mpesa_data");
  if (error) {
    const formatted = formatRpcError(error, "get_my_manual_mpesa_data");
    if (formatted.code === "PGRST202" || formatted.code === "42883") {
      return loadManualPaymentDataFromRls(false, formatted.message);
    }
    throw formatted;
  }
  const parsed = parseRpcPayload(data, "get_my_manual_mpesa_data");
  if (!parsed.payments || !parsed.plans || !parsed.settings) {
    throw new Error("Manual payment information is incomplete.");
  }
  return {
    payments: parsed.payments,
    plans: parsed.plans,
    settings: parsed.settings,
    source: "rpc",
  };
}

export async function getAdminManualPaymentData(): Promise<ManualPaymentDataResult> {
  const { data, error } = await supabase.rpc("get_admin_manual_mpesa_data");
  if (error) {
    const formatted = formatRpcError(error, "get_admin_manual_mpesa_data");
    if (formatted.code === "PGRST202" || formatted.code === "42883") {
      return loadManualPaymentDataFromRls(true, formatted.message);
    }
    throw formatted;
  }
  const parsed = parseRpcPayload(data, "get_admin_manual_mpesa_data");
  if (!parsed.payments || !parsed.plans || !parsed.settings) {
    throw new Error("Manual payment information is incomplete.");
  }
  return {
    payments: parsed.payments,
    plans: parsed.plans,
    settings: parsed.settings,
    source: "rpc",
  };
}

export async function submitManualPayment(input: {
  transactionCode: string;
  senderPhone: string;
  planId: string;
  description: string;
}): Promise<ManualPayment> {
  const normalizedPhone = normalizeKenyanPhone(input.senderPhone);
  if (!normalizedPhone) {
    throw new Error("Enter a valid Kenyan M-Pesa phone number (e.g. 0712345678 or 254712345678).");
  }
  // Amount and status ('pending') are strictly set by the database RPC.
  const { data, error } = await supabase.rpc("submit_my_manual_mpesa_payment", {
    _transaction_code: input.transactionCode.trim().toUpperCase(),
    _sender_phone: normalizedPhone,
    _plan_id: input.planId,
    _description: input.description.trim() || null,
  });
  if (error) throw formatRpcError(error, "submit_my_manual_mpesa_payment");
  const parsed = parseRpcPayload(data, "submit_my_manual_mpesa_payment");
  if (!parsed.payment) throw new Error("The payment submission was not saved.");
  return parsed.payment;
}

export async function reviewManualPayment(input: {
  paymentId: string;
  decision: "approve" | "reject";
  rejectionReason?: string;
}): Promise<ManualPayment> {
  const { data, error } = await supabase.rpc("admin_review_manual_mpesa_payment", {
    _payment_id: input.paymentId,
    _decision: input.decision,
    _rejection_reason: input.decision === "reject" ? input.rejectionReason?.trim() || null : null,
  });
  if (error) throw formatRpcError(error, "admin_review_manual_mpesa_payment");
  const parsed = parseRpcPayload(data, "admin_review_manual_mpesa_payment");
  if (!parsed.payment) throw new Error("The payment review was not saved.");
  return parsed.payment;
}

export async function recordManualPaymentReversal(input: {
  paymentId: string;
  reversalStatus: "refunded" | "reversed";
  reason: string;
}): Promise<ManualPayment> {
  const { data, error } = await supabase.rpc("admin_record_manual_mpesa_reversal", {
    _payment_id: input.paymentId,
    _status: input.reversalStatus,
    _reason: input.reason.trim(),
  });
  if (error) throw formatRpcError(error, "admin_record_manual_mpesa_reversal");
  const parsed = parseRpcPayload(data, "admin_record_manual_mpesa_reversal");
  if (!parsed.payment) throw new Error("The payment reversal was not saved.");
  return parsed.payment;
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
}): Promise<void> {
  const normalizedNumber = normalizeKenyanPhone(input.settings.recipient_number);
  if (!normalizedNumber) {
    throw new Error("Enter a valid Kenyan M-Pesa recipient phone number.");
  }
  const cleanInstructions = input.settings.instructions
    .map((line) => line.trim())
    .filter(Boolean);
  const { data, error } = await supabase.rpc("admin_save_manual_mpesa_settings", {
    _recipient_number: normalizedNumber,
    _recipient_name: input.settings.recipient_name?.trim() || null,
    _instructions: cleanInstructions,
    _available_methods: input.settings.available_methods,
    _plans: input.plans as unknown as Json,
  });
  if (error) throw formatRpcError(error, "admin_save_manual_mpesa_settings");
  parseRpcPayload(data, "admin_save_manual_mpesa_settings");
}
