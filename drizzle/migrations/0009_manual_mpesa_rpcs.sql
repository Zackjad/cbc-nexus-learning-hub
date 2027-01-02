-- CBC NEXUS — Manual M-Pesa RPC Replacement (Zero Data Loss)
-- Replaces the manual-mpesa Edge Function with hardened SECURITY DEFINER PostgreSQL RPCs.
--
-- SAFETY GUARANTEES:
-- - Reuses existing public.manual_mpesa_settings, public.subscription_plans,
--   public.manual_mpesa_payments, public.manual_mpesa_receipts, and the existing
--   internal RPCs from migration 0008.
-- - Does NOT delete, drop, truncate, or overwrite any existing payment/receipt/settings data.
-- - Does NOT invent subscription plan prices or recipient phone numbers.
-- - Every client-facing RPC uses SECURITY DEFINER, SET search_path = public, pg_temp,
--   and derives the caller strictly from auth.uid().
-- - Anonymous users (anon / PUBLIC) are blocked at both GRANT and function levels.
-- - Only admins present in public.user_roles (role IN ('admin', 'super_admin')) can
--   view all payments, approve, reject, refund/reverse, or update settings/plans.
-- - Student submissions ALWAYS use the plan price from public.subscription_plans
--   and ALWAYS start with status = 'pending'.

-- ============================================================================
-- 1. ADDITIVE SAFETY CHECKS (preserve all existing data)
-- ============================================================================

INSERT INTO public.manual_mpesa_settings (id)
VALUES (true)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS manual_payment_id uuid REFERENCES public.manual_mpesa_payments(id);

CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_manual_payment
  ON public.subscriptions (manual_payment_id);

-- Ensure public.subscriptions.status allows 'refunded' and 'reversed' for
-- public.record_manual_mpesa_reversal (migration 0005 only allowed active/expired/cancelled).
DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'subscriptions'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%status%'
      AND pg_get_constraintdef(c.oid) NOT ILIKE '%refunded%'
  LOOP
    EXECUTE format('ALTER TABLE public.subscriptions DROP CONSTRAINT %I', r.conname);
  END LOOP;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'subscriptions'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%refunded%'
  ) THEN
    ALTER TABLE public.subscriptions
      ADD CONSTRAINT subscriptions_status_check
      CHECK (status IN ('active', 'expired', 'cancelled', 'refunded', 'reversed'));
  END IF;
END $$;

-- ============================================================================
-- 2. ROW LEVEL SECURITY & LEAST-PRIVILEGE TABLE GRANTS
-- ============================================================================

ALTER TABLE public.manual_mpesa_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_mpesa_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_mpesa_receipts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
  public.manual_mpesa_settings,
  public.subscription_plans,
  public.manual_mpesa_payments,
  public.manual_mpesa_receipts
FROM PUBLIC, anon;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON
  public.manual_mpesa_settings,
  public.subscription_plans,
  public.manual_mpesa_payments,
  public.manual_mpesa_receipts
FROM authenticated;

GRANT SELECT ON
  public.manual_mpesa_settings,
  public.subscription_plans,
  public.manual_mpesa_payments,
  public.manual_mpesa_receipts
TO authenticated;

GRANT ALL ON
  public.manual_mpesa_settings,
  public.subscription_plans,
  public.manual_mpesa_payments,
  public.manual_mpesa_receipts
TO service_role;

-- Ensure existing internal RPCs (which accept caller-supplied _student_id / _admin_id)
-- remain inaccessible to PUBLIC, anon, and authenticated.
REVOKE ALL ON FUNCTION
  public.submit_manual_mpesa_payment(uuid, text, text, integer, uuid, text, text),
  public.review_manual_mpesa_payment(uuid, uuid, text, text),
  public.record_manual_mpesa_reversal(uuid, uuid, text, text),
  public.save_manual_mpesa_settings(text, text, text[], text[], jsonb, uuid)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.submit_manual_mpesa_payment(uuid, text, text, integer, uuid, text, text),
  public.review_manual_mpesa_payment(uuid, uuid, text, text),
  public.record_manual_mpesa_reversal(uuid, uuid, text, text),
  public.save_manual_mpesa_settings(text, text, text[], text[], jsonb, uuid)
TO service_role;

-- ============================================================================
-- 3. INTERNAL HELPER: BUILD PAYMENT JSON (NOT EXPOSED TO CLIENTS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public._manual_mpesa_payment_json(
  _payment_id uuid,
  _include_student boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT jsonb_build_object(
    'id', p.id,
    'payment_reference', p.payment_reference,
    'student_id', p.student_id,
    'student_name', CASE WHEN _include_student THEN pr.full_name ELSE NULL END,
    'student_username', CASE WHEN _include_student THEN pr.username ELSE NULL END,
    'transaction_code', p.transaction_code,
    'amount_ksh', p.amount_ksh,
    'sender_phone', p.sender_phone,
    'plan_id', p.plan_id,
    'plan_name', COALESCE(sp.name, p.plan_name_snapshot),
    'description', p.description,
    'status', p.status,
    'created_at', p.created_at,
    'approved_by', p.approved_by,
    'approved_at', p.approved_at,
    'verified_amount_ksh', p.verified_amount_ksh,
    'rejection_reason', p.rejection_reason,
    'reversal_reason', p.reversal_reason,
    'receipt', CASE
      WHEN r.id IS NULL THEN NULL
      ELSE jsonb_build_object(
        'id', r.id,
        'payment_id', r.payment_id,
        'receipt_number', r.receipt_number,
        'student_id', r.student_id,
        'current_status', r.current_status,
        'details', r.details,
        'created_at', r.created_at
      )
    END
  )
  FROM public.manual_mpesa_payments p
  LEFT JOIN public.subscription_plans sp ON sp.id = p.plan_id
  LEFT JOIN public.profiles pr ON _include_student AND pr.id = p.student_id
  LEFT JOIN public.manual_mpesa_receipts r
    ON r.payment_id = p.id
   AND r.student_id = p.student_id
  WHERE p.id = _payment_id;
$$;

REVOKE ALL ON FUNCTION public._manual_mpesa_payment_json(uuid, boolean)
  FROM PUBLIC, anon, authenticated;

-- ============================================================================
-- 4. CLIENT RPC: READ OWN STUDENT DATA
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_my_manual_mpesa_data()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_settings jsonb;
  v_plans jsonb;
  v_payments jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to view payment details.' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'recipient_number', COALESCE(s.recipient_number, ''),
    'recipient_name', s.recipient_name,
    'instructions', COALESCE(to_jsonb(s.instructions), '[]'::jsonb),
    'available_methods', COALESCE(to_jsonb(s.available_methods), '[]'::jsonb)
  )
  INTO v_settings
  FROM public.manual_mpesa_settings s
  WHERE s.id = true;

  IF v_settings IS NULL THEN
    RAISE EXCEPTION 'Manual payment settings row (id = true) is missing.' USING ERRCODE = 'P0002';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', sp.id,
        'name', sp.name,
        'description', sp.description,
        'price_ksh', sp.price_ksh,
        'duration_days', sp.duration_days,
        'is_active', sp.is_active
      )
      ORDER BY sp.price_ksh ASC, sp.name ASC
    ),
    '[]'::jsonb
  )
  INTO v_plans
  FROM public.subscription_plans sp
  WHERE sp.is_active = true;

  SELECT COALESCE(
    jsonb_agg(public._manual_mpesa_payment_json(p.id, false) ORDER BY p.created_at DESC, p.id DESC),
    '[]'::jsonb
  )
  INTO v_payments
  FROM (
    SELECT id, created_at
    FROM public.manual_mpesa_payments
    WHERE student_id = v_uid
    ORDER BY created_at DESC, id DESC
    LIMIT 100
  ) p;

  RETURN jsonb_build_object(
    'ok', true,
    'settings', v_settings,
    'plans', v_plans,
    'payments', v_payments
  );
END;
$$;

-- ============================================================================
-- 5. CLIENT RPC: READ ALL ADMIN PAYMENT DATA (user_roles CHECK)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_admin_manual_mpesa_data()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_settings jsonb;
  v_plans jsonb;
  v_payments jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to manage payments.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = v_uid
      AND role IN ('admin', 'super_admin')
  ) THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'recipient_number', COALESCE(s.recipient_number, ''),
    'recipient_name', s.recipient_name,
    'instructions', COALESCE(to_jsonb(s.instructions), '[]'::jsonb),
    'available_methods', COALESCE(to_jsonb(s.available_methods), '[]'::jsonb)
  )
  INTO v_settings
  FROM public.manual_mpesa_settings s
  WHERE s.id = true;

  IF v_settings IS NULL THEN
    RAISE EXCEPTION 'Manual payment settings row (id = true) is missing.' USING ERRCODE = 'P0002';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', sp.id,
        'name', sp.name,
        'description', sp.description,
        'price_ksh', sp.price_ksh,
        'duration_days', sp.duration_days,
        'is_active', sp.is_active
      )
      ORDER BY sp.price_ksh ASC, sp.name ASC
    ),
    '[]'::jsonb
  )
  INTO v_plans
  FROM public.subscription_plans sp;

  SELECT COALESCE(
    jsonb_agg(public._manual_mpesa_payment_json(p.id, true) ORDER BY p.created_at DESC, p.id DESC),
    '[]'::jsonb
  )
  INTO v_payments
  FROM (
    SELECT id, created_at
    FROM public.manual_mpesa_payments
    ORDER BY created_at DESC, id DESC
    LIMIT 500
  ) p;

  RETURN jsonb_build_object(
    'ok', true,
    'settings', v_settings,
    'plans', v_plans,
    'payments', v_payments
  );
END;
$$;

-- ============================================================================
-- 6. CLIENT RPC: SUBMIT MANUAL M-PESA PAYMENT (DB SETS AMOUNT & STATUS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.submit_my_manual_mpesa_payment(
  _transaction_code text,
  _sender_phone text,
  _plan_id uuid,
  _description text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text := upper(btrim(COALESCE(_transaction_code, '')));
  v_phone text := regexp_replace(btrim(COALESCE(_sender_phone, '')), '[\s()+-]', '', 'g');
  v_desc text := NULLIF(btrim(COALESCE(_description, '')), '');
  v_plan public.subscription_plans%rowtype;
  v_settings public.manual_mpesa_settings%rowtype;
  v_reference text;
  v_payment_id uuid;
  v_payment public.manual_mpesa_payments%rowtype;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to submit a payment.' USING ERRCODE = '42501';
  END IF;

  IF v_code !~ '^[A-Z0-9]{8,12}$' THEN
    RAISE EXCEPTION 'Enter a valid M-Pesa transaction code (8-12 letters or digits).'
      USING ERRCODE = '22023';
  END IF;

  IF v_phone !~ '^(0[17][0-9]{8}|254[17][0-9]{8})$' THEN
    RAISE EXCEPTION 'Enter a valid Kenyan M-Pesa sender phone number.'
      USING ERRCODE = '22023';
  END IF;

  IF v_desc IS NOT NULL AND char_length(v_desc) > 240 THEN
    RAISE EXCEPTION 'Description must be 240 characters or fewer.'
      USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_settings
  FROM public.manual_mpesa_settings
  WHERE id = true
  FOR SHARE;

  IF NOT FOUND
     OR COALESCE(v_settings.recipient_number, '') = ''
     OR NOT ('M-Pesa Send Money' = ANY(COALESCE(v_settings.available_methods, '{}'::text[]))) THEN
    RAISE EXCEPTION 'M-Pesa Send Money is currently unavailable until recipient details are configured.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Authoritative server-side plan & price lookup (ignores any client-supplied amount)
  SELECT * INTO v_plan
  FROM public.subscription_plans
  WHERE id = _plan_id
  FOR SHARE;

  IF NOT FOUND OR v_plan.is_active IS NOT TRUE THEN
    RAISE EXCEPTION 'That subscription plan is not available.'
      USING ERRCODE = '22023';
  END IF;

  v_reference := 'CBC-' || upper(gen_random_uuid()::text);

  -- Reuse existing migration 0008 internal RPC (sets status = 'pending', notifies user)
  v_payment_id := public.submit_manual_mpesa_payment(
    v_uid,
    v_code,
    v_phone,
    v_plan.price_ksh,
    v_plan.id,
    v_desc,
    v_reference
  );

  SELECT * INTO v_payment
  FROM public.manual_mpesa_payments
  WHERE id = v_payment_id;

  IF NOT FOUND
     OR v_payment.student_id <> v_uid
     OR v_payment.amount_ksh <> v_plan.price_ksh
     OR v_payment.status <> 'pending'
     OR v_payment.approved_by IS NOT NULL
     OR v_payment.approved_at IS NOT NULL THEN
    RAISE EXCEPTION 'Payment submission invariant check failed.'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'payment', public._manual_mpesa_payment_json(v_payment_id, false)
  );
END;
$$;

-- ============================================================================
-- 7. ADMIN RPC: APPROVE OR REJECT PAYMENT (user_roles CHECK)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.admin_review_manual_mpesa_payment(
  _payment_id uuid,
  _decision text,
  _rejection_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_reason text := NULLIF(btrim(COALESCE(_rejection_reason, '')), '');
  v_payment jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to review payments.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = v_uid
      AND role IN ('admin', 'super_admin')
  ) THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;

  IF _decision NOT IN ('approve', 'reject') OR _decision IS NULL THEN
    RAISE EXCEPTION 'Choose approve or reject.' USING ERRCODE = '22023';
  END IF;

  IF _decision = 'reject' AND (v_reason IS NULL OR char_length(v_reason) NOT BETWEEN 5 AND 500) THEN
    RAISE EXCEPTION 'Enter a rejection reason between 5 and 500 characters.' USING ERRCODE = '22023';
  END IF;

  -- Reuse existing migration 0008 atomic review RPC
  PERFORM public.review_manual_mpesa_payment(
    _payment_id,
    v_uid,
    _decision,
    CASE WHEN _decision = 'reject' THEN v_reason ELSE NULL END
  );

  v_payment := public._manual_mpesa_payment_json(_payment_id, true);
  IF v_payment IS NULL THEN
    RAISE EXCEPTION 'The reviewed payment could not be reloaded.' USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object('ok', true, 'payment', v_payment);
END;
$$;

-- ============================================================================
-- 8. ADMIN RPC: RECORD REFUND OR REVERSAL (user_roles CHECK)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.admin_record_manual_mpesa_reversal(
  _payment_id uuid,
  _status text,
  _reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_reason text := btrim(COALESCE(_reason, ''));
  v_payment jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to record payment reversals.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = v_uid
      AND role IN ('admin', 'super_admin')
  ) THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;

  IF _status NOT IN ('refunded', 'reversed') OR _status IS NULL THEN
    RAISE EXCEPTION 'Choose refunded or reversed.' USING ERRCODE = '22023';
  END IF;

  IF char_length(v_reason) NOT BETWEEN 5 AND 500 THEN
    RAISE EXCEPTION 'Enter a reversal reason between 5 and 500 characters.' USING ERRCODE = '22023';
  END IF;

  -- Reuse existing migration 0008 reversal RPC
  PERFORM public.record_manual_mpesa_reversal(
    _payment_id,
    v_uid,
    _status,
    v_reason
  );

  v_payment := public._manual_mpesa_payment_json(_payment_id, true);
  IF v_payment IS NULL THEN
    RAISE EXCEPTION 'The reversed payment could not be reloaded.' USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object('ok', true, 'payment', v_payment);
END;
$$;

-- ============================================================================
-- 9. ADMIN RPC: SAVE RECIPIENT SETTINGS & PLANS (user_roles CHECK)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.admin_save_manual_mpesa_settings(
  _recipient_number text,
  _recipient_name text,
  _instructions text[],
  _available_methods text[],
  _plans jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_number text := regexp_replace(btrim(COALESCE(_recipient_number, '')), '[\s()+-]', '', 'g');
  v_name text := NULLIF(btrim(COALESCE(_recipient_name, '')), '');
  v_instructions text[];
  v_methods text[] := COALESCE(_available_methods, '{}'::text[]);
  v_plan jsonb;
  v_clean_plans jsonb := '[]'::jsonb;
  v_id uuid;
  v_plan_name text;
  v_plan_desc text;
  v_price integer;
  v_days integer;
  v_active boolean;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in to update payment settings.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = v_uid
      AND role IN ('admin', 'super_admin')
  ) THEN
    RAISE EXCEPTION 'Administrator access is required.' USING ERRCODE = '42501';
  END IF;

  IF v_number !~ '^(0[17][0-9]{8}|254[17][0-9]{8})$' THEN
    RAISE EXCEPTION 'Enter a valid Kenyan M-Pesa recipient phone number.' USING ERRCODE = '22023';
  END IF;

  IF v_name IS NOT NULL AND char_length(v_name) > 120 THEN
    RAISE EXCEPTION 'Recipient name must be 120 characters or fewer.' USING ERRCODE = '22023';
  END IF;

  SELECT COALESCE(array_agg(btrim(item)), '{}'::text[])
  INTO v_instructions
  FROM unnest(COALESCE(_instructions, '{}'::text[])) AS item
  WHERE btrim(item) <> '';

  IF cardinality(v_instructions) NOT BETWEEN 1 AND 12 THEN
    RAISE EXCEPTION 'Provide between 1 and 12 payment instructions.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1 FROM unnest(v_instructions) AS item WHERE char_length(item) > 240
  ) THEN
    RAISE EXCEPTION 'Each instruction must be 240 characters or fewer.' USING ERRCODE = '22023';
  END IF;

  IF cardinality(v_methods) > 4 OR NOT (v_methods <@ ARRAY['M-Pesa Send Money']) THEN
    RAISE EXCEPTION 'Only M-Pesa Send Money is supported.' USING ERRCODE = '22023';
  END IF;

  IF _plans IS NULL OR jsonb_typeof(_plans) <> 'array' OR jsonb_array_length(_plans) < 1 THEN
    RAISE EXCEPTION 'At least one subscription plan is required.' USING ERRCODE = '22023';
  END IF;

  FOR v_plan IN SELECT value FROM jsonb_array_elements(_plans) LOOP
    IF jsonb_typeof(v_plan) <> 'object' THEN
      RAISE EXCEPTION 'Each subscription plan must be a valid object.' USING ERRCODE = '22023';
    END IF;

    v_plan_name := btrim(COALESCE(v_plan ->> 'name', ''));
    v_plan_desc := NULLIF(btrim(COALESCE(v_plan ->> 'description', '')), '');

    IF char_length(v_plan_name) NOT BETWEEN 2 AND 80 THEN
      RAISE EXCEPTION 'Plan name must be between 2 and 80 characters.' USING ERRCODE = '22023';
    END IF;

    IF v_plan_desc IS NOT NULL AND char_length(v_plan_desc) > 240 THEN
      RAISE EXCEPTION 'Plan description must be 240 characters or fewer.' USING ERRCODE = '22023';
    END IF;

    IF (v_plan ->> 'price_ksh') IS NULL OR (v_plan ->> 'price_ksh') !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'Plan price must be a whole positive number.' USING ERRCODE = '22023';
    END IF;
    v_price := (v_plan ->> 'price_ksh')::integer;
    IF v_price < 1 THEN
      RAISE EXCEPTION 'Plan price must be at least 1 KES.' USING ERRCODE = '22023';
    END IF;

    IF (v_plan ->> 'duration_days') IS NULL OR (v_plan ->> 'duration_days') !~ '^[0-9]+$' THEN
      RAISE EXCEPTION 'Plan duration must be a whole number of days.' USING ERRCODE = '22023';
    END IF;
    v_days := (v_plan ->> 'duration_days')::integer;
    IF v_days NOT BETWEEN 1 AND 3650 THEN
      RAISE EXCEPTION 'Plan duration must be between 1 and 3650 days.' USING ERRCODE = '22023';
    END IF;

    IF jsonb_typeof(v_plan -> 'is_active') <> 'boolean' THEN
      RAISE EXCEPTION 'Plan active status must be true or false.' USING ERRCODE = '22023';
    END IF;
    v_active := (v_plan ->> 'is_active')::boolean;

    IF COALESCE(v_plan ->> 'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
      v_id := (v_plan ->> 'id')::uuid;
    ELSE
      v_id := gen_random_uuid();
    END IF;

    v_clean_plans := v_clean_plans || jsonb_build_array(
      jsonb_build_object(
        'id', v_id,
        'name', v_plan_name,
        'description', v_plan_desc,
        'price_ksh', v_price,
        'duration_days', v_days,
        'is_active', v_active
      )
    );
  END LOOP;

  -- Reuse existing migration 0008 settings RPC
  PERFORM public.save_manual_mpesa_settings(
    v_number,
    v_name,
    v_instructions,
    v_methods,
    v_clean_plans,
    v_uid
  );

  RETURN jsonb_build_object('ok', true);
END;
$$;

-- ============================================================================
-- 10. RPC EXECUTE GRANTS (BLOCK ANON & PUBLIC)
-- ============================================================================

REVOKE ALL ON FUNCTION
  public.get_my_manual_mpesa_data(),
  public.get_admin_manual_mpesa_data(),
  public.submit_my_manual_mpesa_payment(text, text, uuid, text),
  public.admin_review_manual_mpesa_payment(uuid, text, text),
  public.admin_record_manual_mpesa_reversal(uuid, text, text),
  public.admin_save_manual_mpesa_settings(text, text, text[], text[], jsonb)
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION
  public.get_my_manual_mpesa_data(),
  public.get_admin_manual_mpesa_data(),
  public.submit_my_manual_mpesa_payment(text, text, uuid, text),
  public.admin_review_manual_mpesa_payment(uuid, text, text),
  public.admin_record_manual_mpesa_reversal(uuid, text, text),
  public.admin_save_manual_mpesa_settings(text, text, text[], text[], jsonb)
TO authenticated, service_role;

-- Refresh PostgREST schema cache so supabase.rpc() sees the new functions immediately
NOTIFY pgrst, 'reload schema';
