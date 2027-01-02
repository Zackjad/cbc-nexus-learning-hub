-- CBC NEXUS — Manual M-Pesa Non-Destructive Diagnostics & Additive Repair Script
-- Project: lendkfjaiipwwbvzyozy
--
-- SAFETY:
-- - Does NOT delete, drop, truncate, or recreate manual_mpesa_settings,
--   manual_mpesa_payments, or manual_mpesa_receipts.
-- - Does NOT insert fabricated subscription plan prices or phone numbers.
-- - Keeps Row Level Security (RLS) enabled and keeps write RPCs service_role-only.
-- - Run Part 1 first in the Supabase SQL Editor to see exactly what is missing.

-- ============================================================================
-- PART 1: READ-ONLY DIAGNOSTICS
-- ============================================================================

-- 1. Check required tables exist and have RLS enabled
SELECT c.relname AS table_name,
       c.relrowsecurity AS rls_enabled
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN (
    'manual_mpesa_settings',
    'subscription_plans',
    'manual_mpesa_payments',
    'manual_mpesa_receipts',
    'subscriptions',
    'profiles',
    'notifications',
    'activity_logs'
  )
ORDER BY c.relname;

-- 2. Check required columns exist
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN (
    'manual_mpesa_settings',
    'subscription_plans',
    'manual_mpesa_payments',
    'manual_mpesa_receipts'
  )
ORDER BY table_name, ordinal_position;

-- 3. Check subscriptions.manual_payment_id exists
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'subscriptions'
  AND column_name = 'manual_payment_id';

-- 4. Check required RPC functions exist
SELECT p.proname AS function_name,
       pg_get_function_identity_arguments(p.oid) AS arguments,
       p.prosecdef AS security_definer
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'is_admin',
    'submit_manual_mpesa_payment',
    'review_manual_mpesa_payment',
    'record_manual_mpesa_reversal',
    'save_manual_mpesa_settings'
  )
ORDER BY p.proname;

-- 5. Check RLS policies on manual M-Pesa tables
SELECT tablename, policyname, cmd, roles, qual
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
    'manual_mpesa_settings',
    'subscription_plans',
    'manual_mpesa_payments',
    'manual_mpesa_receipts'
  )
ORDER BY tablename, policyname;

-- 6. Check manual_mpesa_settings singleton row (do NOT edit unless verified)
SELECT id, recipient_number, recipient_name, available_methods, instructions, updated_at
FROM public.manual_mpesa_settings;

-- 7. Check active subscription plans (migration 0008 seeds 'Premium' with is_active = false)
SELECT id, name, price_ksh, duration_days, is_active, updated_at
FROM public.subscription_plans
ORDER BY price_ksh ASC;

-- ============================================================================
-- PART 2: ADDITIVE-ONLY REPAIR (run ONLY for missing objects found in Part 1)
-- ============================================================================

-- Ensure singleton row exists without overwriting existing data
INSERT INTO public.manual_mpesa_settings (id)
VALUES (true)
ON CONFLICT (id) DO NOTHING;

-- Ensure optional/newer columns exist without touching existing rows
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS manual_payment_id uuid REFERENCES public.manual_mpesa_payments(id);

CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_manual_payment
  ON public.subscriptions (manual_payment_id);

-- Ensure RLS stays enabled (safe if already enabled)
ALTER TABLE public.manual_mpesa_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_mpesa_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_mpesa_receipts ENABLE ROW LEVEL SECURITY;

-- Ensure SELECT-only grants for authenticated and full grants for service_role
REVOKE INSERT, UPDATE, DELETE ON
  public.manual_mpesa_settings,
  public.subscription_plans,
  public.manual_mpesa_payments,
  public.manual_mpesa_receipts
FROM anon, authenticated;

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

-- Refresh PostgREST schema cache if you created/altered any table or RPC
NOTIFY pgrst, 'reload schema';
