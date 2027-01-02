import { createClient } from "npm:@supabase/supabase-js@2";

const BASE_ALLOW_HEADERS =
  "authorization, apikey, content-type, x-client-info, x-supabase-api-version, prefer";

function isAllowedOrigin(origin: string): boolean {
  const extraOrigins = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (extraOrigins.includes(origin)) return true;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host === "127.0.0.1") return true;
    return (
      host.endsWith(".run.app") ||
      host.endsWith(".lovable.app") ||
      host.endsWith(".lovableproject.com")
    );
  } catch {
    return false;
  }
}

function buildCorsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("Origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": BASE_ALLOW_HEADERS,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

type JsonRecord = Record<string, unknown>;
type DbErrorLike = { message?: string; code?: string; details?: string; hint?: string } | null;

const paymentFields =
  "id, payment_reference, student_id, transaction_code, amount_ksh, sender_phone, plan_id, description, status, created_at, approved_by, approved_at, verified_amount_ksh, rejection_reason, reversal_reason";

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeText(value: string): string {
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
    .slice(0, 260);
}

function jsonResponse(body: unknown, status = 200, corsHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeKenyanPhone(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const phone = value.trim().replace(/[\s()+-]/g, "");
  if (/^(?:0[17]\d{8}|254[17]\d{8})$/.test(phone)) return phone;
  return undefined;
}

function errorPayload(error: DbErrorLike, step: string): JsonRecord {
  if (!error) return { error: "The payment request could not be completed.", step };
  if (error.code === "23505") {
    return { error: "This M-Pesa transaction code has already been submitted.", code: error.code, step };
  }
  const safeMessage = error.message ? sanitizeText(error.message) : "The payment request could not be completed.";
  if (
    error.code === "PGRST202" ||
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    error.code === "42703" ||
    error.code === "42883"
  ) {
    return {
      error: `Manual payment database object is missing or out of date (${safeMessage}).`,
      code: error.code,
      step,
    };
  }
  const payload: JsonRecord = { error: safeMessage, step };
  if (error.code) payload.code = error.code;
  if (error.hint) payload.hint = sanitizeText(error.hint);
  return payload;
}

function tagError(error: unknown, step: string): DbErrorLike & { step: string } {
  const base = (isRecord(error) ? error : { message: String(error) }) as DbErrorLike;
  return {
    message: typeof base?.message === "string" ? base.message : "Database operation failed.",
    code: typeof base?.code === "string" ? base.code : undefined,
    hint: typeof base?.hint === "string" ? base.hint : undefined,
    step,
  };
}

Deno.serve(async (request) => {
  const corsHeaders = buildCorsHeaders(request);
  const respond = (body: unknown, status = 200) => jsonResponse(body, status, corsHeaders);

  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return respond({ error: "Method not allowed." }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim() || "";
  const publicKey =
    Deno.env.get("SUPABASE_ANON_KEY")?.trim() ||
    Deno.env.get("SUPABASE_PUBLISHABLE_KEY")?.trim() ||
    "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() || "";
  const missingEnv: string[] = [];
  if (!supabaseUrl) missingEnv.push("SUPABASE_URL");
  if (!publicKey) missingEnv.push("SUPABASE_ANON_KEY / SUPABASE_PUBLISHABLE_KEY");
  if (!serviceRoleKey) missingEnv.push("SUPABASE_SERVICE_ROLE_KEY");
  if (missingEnv.length > 0) {
    return respond(
      {
        error: `Manual payment backend is missing required server setting(s): ${missingEnv.join(", ")}.`,
        step: "env",
      },
      503,
    );
  }

  const authorization = request.headers.get("Authorization")?.trim() ?? "";
  if (!authorization) {
    return respond({ error: "Sign in to manage payments (missing Authorization header).", step: "auth" }, 401);
  }
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i);
  const accessToken = tokenMatch?.[1]?.trim();
  if (!accessToken) {
    return respond({ error: "Sign in to manage payments (malformed Authorization header).", step: "auth" }, 401);
  }

  const userClient = createClient(supabaseUrl, publicKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser(accessToken);
  if (userError || !userData.user) {
    const authDetail = userError?.message ? `: ${sanitizeText(userError.message)}` : "";
    return respond({ error: `Session could not be verified${authDetail}. Please sign in again.`, step: "auth" }, 401);
  }

  const body: unknown = await request.json().catch(() => null);
  if (!isRecord(body) || typeof body.action !== "string") {
    return respond({ error: "Invalid manual payment request.", step: "parse-body" }, 400);
  }

  const service = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const isAdmin = async () => {
    const { data, error } = await userClient.rpc("is_admin", { _user_id: userData.user.id });
    if (error) {
      console.error("[manual-mpesa] Could not verify administrator role.", error);
      return false;
    }
    return data === true;
  };

  async function loadSettings() {
    const [{ data: settings, error: settingsError }, { data: plans, error: plansError }] =
      await Promise.all([
        service
          .from("manual_mpesa_settings")
          .select("recipient_number, recipient_name, instructions, available_methods")
          .eq("id", true)
          .maybeSingle(),
        service
          .from("subscription_plans")
          .select("id, name, description, price_ksh, duration_days, is_active")
          .order("price_ksh", { ascending: true }),
      ]);
    if (settingsError) throw tagError(settingsError, "load-settings");
    if (!settings) {
      throw tagError(
        {
          code: "PGRST116",
          message:
            "manual_mpesa_settings has no singleton row (id = true). Add or configure the settings row in Admin > Settings or SQL.",
        },
        "load-settings",
      );
    }
    if (plansError) throw tagError(plansError, "load-plans");
    return {
      settings: {
        recipient_number: typeof settings.recipient_number === "string" ? settings.recipient_number : "",
        recipient_name: typeof settings.recipient_name === "string" ? settings.recipient_name : null,
        instructions: Array.isArray(settings.instructions) ? settings.instructions : [],
        available_methods: Array.isArray(settings.available_methods) ? settings.available_methods : [],
      },
      plans: plans ?? [],
    };
  }

  if (body.action === "student-data" || body.action === "admin-data") {
    const adminRequest = body.action === "admin-data";
    if (adminRequest && !(await isAdmin())) {
      return respond({ error: "Administrator access is required.", step: "authz" }, 403);
    }
    try {
      const { settings, plans } = await loadSettings();
      let paymentQuery = service
        .from("manual_mpesa_payments")
        .select(paymentFields)
        .order("created_at", { ascending: false });
      if (!adminRequest) paymentQuery = paymentQuery.eq("student_id", userData.user.id);
      const { data: rows, error: paymentsError } = await paymentQuery.limit(adminRequest ? 500 : 100);
      if (paymentsError) throw tagError(paymentsError, "load-payments");

      const studentIds = [...new Set((rows ?? []).map((row) => row.student_id))];
      const paymentIds = (rows ?? []).map((row) => row.id);
      const [{ data: profiles, error: profilesError }, { data: allPlans, error: allPlansError }] =
        await Promise.all([
          adminRequest && studentIds.length > 0
            ? service.from("profiles").select("id, full_name, username").in("id", studentIds)
            : Promise.resolve({ data: [], error: null }),
          service.from("subscription_plans").select("id, name"),
        ]);
      if (profilesError) throw tagError(profilesError, "load-profiles");
      if (allPlansError) throw tagError(allPlansError, "load-plan-names");
      const receiptQuery = service
        .from("manual_mpesa_receipts")
        .select("id, payment_id, receipt_number, student_id, current_status, details, created_at")
        .in("payment_id", paymentIds);
      const { data: receipts, error: receiptsError } = paymentIds.length === 0
        ? { data: [], error: null }
        : adminRequest
          ? await receiptQuery.limit(paymentIds.length)
          : await receiptQuery.eq("student_id", userData.user.id).limit(paymentIds.length);
      if (receiptsError) throw tagError(receiptsError, "load-receipts");
      const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
      const planById = new Map((allPlans ?? []).map((plan) => [plan.id, plan.name]));
      const receiptByPayment = new Map((receipts ?? []).map((receipt) => [receipt.payment_id, receipt]));
      const payments = (rows ?? []).map((row) => ({
        ...row,
        student_name: profileById.get(row.student_id)?.full_name ?? null,
        student_username: profileById.get(row.student_id)?.username ?? null,
        plan_name: planById.get(row.plan_id) ?? null,
        receipt: receiptByPayment.get(row.id) ?? null,
      }));
      const invalidPayment = payments.find((payment) => {
        const expectedReceiptStatus = {
          approved: "PAID",
          refunded: "REFUNDED",
          reversed: "REVERSED",
        }[payment.status];
        return expectedReceiptStatus
          ? !payment.receipt ||
              payment.receipt.student_id !== payment.student_id ||
              payment.receipt.current_status !== expectedReceiptStatus ||
              !isRecord(payment.receipt.details) ||
              payment.receipt.details.student_id !== payment.student_id ||
              payment.receipt.details.receipt_number !== payment.receipt.receipt_number ||
              payment.receipt.details.transaction_code !== payment.transaction_code ||
              payment.receipt.details.amount_ksh !== payment.verified_amount_ksh
          : Boolean(payment.receipt);
      });
      if (invalidPayment) {
        throw tagError(
          {
            message: `Receipt consistency check failed for payment ${invalidPayment.payment_reference} (status: ${invalidPayment.status}).`,
          },
          "verify-receipts",
        );
      }
      return respond({ ok: true, payments, plans, settings });
    } catch (error) {
      console.error("[manual-mpesa] Could not load payment data.", error);
      const tagged = isRecord(error) && typeof error.step === "string"
        ? (error as DbErrorLike & { step: string })
        : tagError(error, "load-data");
      return respond(errorPayload(tagged, tagged.step), 503);
    }
  }

  if (body.action === "submit") {
    const transactionCode =
      typeof body.transactionCode === "string" ? body.transactionCode.trim().toUpperCase() : "";
    const senderPhone = normalizeKenyanPhone(body.senderPhone);
    const amountKsh = body.amountKsh;
    const planId = body.planId;
    const description = typeof body.description === "string" ? body.description.trim() : "";
    if (!/^[A-Z0-9]{8,12}$/.test(transactionCode) || !senderPhone) {
      return respond({ error: "Enter a valid M-Pesa transaction code and Kenyan sender phone number." }, 400);
    }
    if (!Number.isSafeInteger(amountKsh) || (amountKsh as number) < 1) {
      return respond({ error: "Enter a valid amount in whole Kenyan shillings." }, 400);
    }
    if (typeof planId !== "string" || !/^[0-9a-f-]{36}$/i.test(planId)) {
      return respond({ error: "Select an available subscription plan." }, 400);
    }
    if (description.length > 240) return respond({ error: "Description is too long." }, 400);

    const [{ data: plan, error: planError }, { data: paymentSettings, error: settingsError }] =
      await Promise.all([
        service
          .from("subscription_plans")
          .select("id, price_ksh, is_active")
          .eq("id", planId)
          .maybeSingle(),
        service
          .from("manual_mpesa_settings")
          .select("available_methods, recipient_number")
          .eq("id", true)
          .maybeSingle(),
      ]);
    if (planError) return respond(errorPayload(planError, "submit-load-plan"), 503);
    if (settingsError) return respond(errorPayload(settingsError, "submit-load-settings"), 503);
    if (!paymentSettings) {
      return respond(
        { error: "Manual payment settings row (id = true) is missing. Configure it in Admin > Settings.", step: "submit-load-settings" },
        503,
      );
    }
    const availableMethods = Array.isArray(paymentSettings.available_methods)
      ? paymentSettings.available_methods
      : [];
    if (!availableMethods.includes("M-Pesa Send Money") || !paymentSettings.recipient_number) {
      return respond({ error: "M-Pesa Send Money is currently unavailable." }, 409);
    }
    if (!plan || !plan.is_active) return respond({ error: "That subscription plan is not available." }, 400);
    if (plan.price_ksh !== amountKsh) {
      return respond({ error: "The amount sent must exactly match the selected subscription price." }, 400);
    }

    const paymentReference = `CBC-${crypto.randomUUID().toUpperCase()}`;
    const { error } = await service.rpc("submit_manual_mpesa_payment", {
      _student_id: userData.user.id,
      _transaction_code: transactionCode,
      _sender_phone: senderPhone,
      _amount_ksh: amountKsh,
      _plan_id: planId,
      _description: description || null,
      _payment_reference: paymentReference,
    });
    if (error) {
      console.error("[manual-mpesa] Submission could not be saved.", error);
      return respond(errorPayload(error, "rpc-submit"), error.code === "23505" ? 409 : 503);
    }
    const { data: payment, error: paymentError } = await service
      .from("manual_mpesa_payments")
      .select(paymentFields)
      .eq("payment_reference", paymentReference)
      .eq("student_id", userData.user.id)
      .maybeSingle();
    if (paymentError || !payment) {
      console.error("[manual-mpesa] The saved submission could not be reloaded.", paymentError);
      return respond({ error: "The payment was submitted, but its saved details could not be loaded.", step: "submit-reload" }, 500);
    }
    if (payment.status !== "pending" || payment.approved_by !== null || payment.approved_at !== null) {
      console.error("[manual-mpesa] A new student submission did not remain pending.");
      return respond({ error: "New submissions must remain pending until administrator verification." }, 500);
    }
    const { data: planDetails, error: planDetailsError } = await service
      .from("subscription_plans")
      .select("name")
      .eq("id", payment.plan_id)
      .maybeSingle();
    if (planDetailsError) return respond(errorPayload(planDetailsError, "submit-plan-name"), 503);
    return respond({ ok: true, payment: { ...payment, plan_name: planDetails?.name ?? null, receipt: null } });
  }

  if (body.action === "review") {
    if (!(await isAdmin())) return respond({ error: "Administrator access is required.", step: "authz" }, 403);
    const paymentId = body.paymentId;
    const decision = body.decision;
    const rejectionReason = typeof body.rejectionReason === "string" ? body.rejectionReason.trim() : "";
    if (typeof paymentId !== "string" || !/^[0-9a-f-]{36}$/i.test(paymentId)) {
      return respond({ error: "Payment record was not found." }, 400);
    }
    if (decision !== "approve" && decision !== "reject") {
      return respond({ error: "Choose approve or reject." }, 400);
    }
    if (decision === "reject" && rejectionReason.length < 5) {
      return respond({ error: "Enter a rejection reason of at least five characters." }, 400);
    }
    if (rejectionReason.length > 500) return respond({ error: "Rejection reason is too long." }, 400);
    const { error } = await service.rpc("review_manual_mpesa_payment", {
      _payment_id: paymentId,
      _admin_id: userData.user.id,
      _decision: decision,
      _rejection_reason: decision === "reject" ? rejectionReason : null,
    });
    if (error) {
      console.error("[manual-mpesa] Administrator review failed.", error);
      return respond(errorPayload(error, "rpc-review"), error.code === "P0001" ? 409 : 503);
    }
    const { data: payment, error: paymentError } = await service
      .from("manual_mpesa_payments")
      .select(paymentFields)
      .eq("id", paymentId)
      .maybeSingle();
    if (paymentError || !payment) {
      console.error("[manual-mpesa] The reviewed payment could not be reloaded.", paymentError);
      return respond({ error: "The review was saved, but payment details could not be loaded.", step: "review-reload" }, 500);
    }
    const expectedStatus = decision === "approve" ? "approved" : "rejected";
    if (payment.status !== expectedStatus) {
      return respond({ error: "The payment record did not reach the requested review status." }, 409);
    }
    const [{ data: student, error: studentError }, { data: plan, error: planError }] =
      await Promise.all([
        service.from("profiles").select("full_name, username").eq("id", payment.student_id).maybeSingle(),
        service.from("subscription_plans").select("name").eq("id", payment.plan_id).maybeSingle(),
      ]);
    if (studentError || planError || !student || !plan) {
      console.error("[manual-mpesa] Could not load the reviewed payment details.", studentError ?? planError);
      return respond({ error: "The reviewed payment details could not be loaded.", step: "review-details" }, 500);
    }
    const reviewedPayment = {
      ...payment,
      student_name: student.full_name ?? null,
      student_username: student.username ?? null,
      plan_name: plan.name,
    };
    if (decision === "approve") {
      const { data: receipt, error: receiptError } = await service
        .from("manual_mpesa_receipts")
        .select("id, payment_id, receipt_number, student_id, current_status, details, created_at")
        .eq("payment_id", paymentId)
        .eq("student_id", reviewedPayment.student_id)
        .maybeSingle();
      if (receiptError || !receipt) {
        console.error("[manual-mpesa] Approved payment has no persisted receipt.", receiptError);
        return respond({ error: "Payment approval did not produce its required digital receipt.", step: "review-receipt" }, 500);
      }
      return respond({ ok: true, payment: { ...reviewedPayment, receipt } });
    }
    return respond({ ok: true, payment: { ...reviewedPayment, receipt: null } });
  }

  if (body.action === "record-reversal") {
    if (!(await isAdmin())) return respond({ error: "Administrator access is required.", step: "authz" }, 403);
    const paymentId = body.paymentId;
    const reversalStatus = body.reversalStatus;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    if (typeof paymentId !== "string" || !/^[0-9a-f-]{36}$/i.test(paymentId)) {
      return respond({ error: "Payment record was not found." }, 400);
    }
    if (reversalStatus !== "refunded" && reversalStatus !== "reversed") {
      return respond({ error: "Choose refunded or reversed." }, 400);
    }
    if (reason.length < 5 || reason.length > 500) {
      return respond({ error: "Enter a reversal reason between 5 and 500 characters." }, 400);
    }
    const { error } = await service.rpc("record_manual_mpesa_reversal", {
      _payment_id: paymentId,
      _admin_id: userData.user.id,
      _status: reversalStatus,
      _reason: reason,
    });
    if (error) {
      console.error("[manual-mpesa] Payment reversal could not be recorded.", error);
      return respond(errorPayload(error, "rpc-reversal"), error.code === "P0001" ? 409 : 503);
    }
    const { data: payment, error: paymentError } = await service
      .from("manual_mpesa_payments")
      .select(paymentFields)
      .eq("id", paymentId)
      .maybeSingle();
    if (paymentError || !payment || payment.status !== reversalStatus) {
      console.error("[manual-mpesa] Reversed payment could not be reloaded.", paymentError);
      return respond({ error: "The reversal was recorded, but payment details could not be loaded.", step: "reversal-reload" }, 500);
    }
    const [{ data: student, error: studentError }, { data: plan, error: planError }, { data: receipt, error: receiptError }] =
      await Promise.all([
        service.from("profiles").select("full_name, username").eq("id", payment.student_id).maybeSingle(),
        service.from("subscription_plans").select("name").eq("id", payment.plan_id).maybeSingle(),
        service
          .from("manual_mpesa_receipts")
          .select("id, payment_id, receipt_number, student_id, current_status, details, created_at")
          .eq("payment_id", paymentId)
          .eq("student_id", payment.student_id)
          .maybeSingle(),
      ]);
    if (studentError || planError || receiptError || !student || !plan || !receipt) {
      console.error("[manual-mpesa] Reversal history details could not be loaded.", studentError ?? planError ?? receiptError);
      return respond({ error: "The reversal was saved, but its history could not be loaded.", step: "reversal-details" }, 500);
    }
    return respond({
      ok: true,
      payment: {
        ...payment,
        student_name: student.full_name ?? null,
        student_username: student.username ?? null,
        plan_name: plan.name,
        receipt,
      },
    });
  }

  if (body.action === "save-settings") {
    if (!(await isAdmin())) return respond({ error: "Administrator access is required.", step: "authz" }, 403);
    if (!isRecord(body.settings) || !Array.isArray(body.plans)) {
      return respond({ error: "Invalid payment settings." }, 400);
    }
    const settings = body.settings;
    const recipientNumber = normalizeKenyanPhone(settings.recipient_number);
    const recipientName =
      typeof settings.recipient_name === "string" ? settings.recipient_name.trim() : "";
    const instructions = settings.instructions;
    const methods = settings.available_methods;
    const validInstructions = Array.isArray(instructions)
      ? instructions.filter(
          (item): item is string =>
            typeof item === "string" && item.trim().length > 0 && item.length <= 240,
        )
      : [];
    if (
      !recipientNumber ||
      recipientName.length > 120 ||
      !Array.isArray(instructions) ||
      instructions.length < 1 ||
      instructions.length > 12 ||
      validInstructions.length !== instructions.length ||
      !Array.isArray(methods) ||
      methods.length > 4 ||
      !methods.every((item) => item === "M-Pesa Send Money")
    ) {
      return respond({ error: "Check the recipient details, instructions, and available payment methods." }, 400);
    }
    const planRows: JsonRecord[] = [];
    for (const candidate of body.plans) {
      if (!isRecord(candidate)) return respond({ error: "A subscription plan is invalid." }, 400);
      const name = typeof candidate.name === "string" ? candidate.name.trim() : "";
      const description = typeof candidate.description === "string" ? candidate.description.trim() : "";
      const price = candidate.price_ksh;
      const duration = candidate.duration_days;
      if (
        name.length < 2 ||
        name.length > 80 ||
        description.length > 240 ||
        !Number.isSafeInteger(price) ||
        (price as number) < 1 ||
        !Number.isSafeInteger(duration) ||
        (duration as number) < 1 ||
        (duration as number) > 3650 ||
        typeof candidate.is_active !== "boolean"
      ) {
        return respond({ error: `Check the name, price, duration, and status for plan "${name || "unnamed"}".` }, 400);
      }
      const id = typeof candidate.id === "string" && /^[0-9a-f-]{36}$/i.test(candidate.id)
        ? candidate.id
        : crypto.randomUUID();
      planRows.push({
        id,
        name,
        description: description || null,
        price_ksh: price,
        duration_days: duration,
        is_active: candidate.is_active,
      });
    }
    if (planRows.length === 0) return respond({ error: "At least one subscription plan is required." }, 400);
    const { error } = await service.rpc("save_manual_mpesa_settings", {
      _recipient_number: recipientNumber,
      _recipient_name: recipientName || null,
      _instructions: validInstructions.map((item) => item.trim()),
      _available_methods: methods,
      _plans: planRows,
      _admin_id: userData.user.id,
    });
    if (error) {
      console.error("[manual-mpesa] Payment settings could not be saved.", error);
      return respond(errorPayload(error, "rpc-save-settings"), 503);
    }
    return respond({ ok: true });
  }

  return respond({ error: "Unknown manual payment action." }, 400);
});
