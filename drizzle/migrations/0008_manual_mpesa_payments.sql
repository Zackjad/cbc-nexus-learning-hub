CREATE TABLE public.manual_mpesa_settings (id boolean PRIMARY KEY DEFAULT true CHECK(id), recipient_number text NOT NULL DEFAULT '', recipient_name text, instructions text[] NOT NULL DEFAULT ARRAY['Open M-Pesa and select Send Money.','Send the exact plan price to the verified recipient.','Submit your transaction code for administrator verification.'], available_methods text[] NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.subscription_plans (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, description text, price_ksh integer NOT NULL CHECK(price_ksh>0), duration_days integer NOT NULL CHECK(duration_days between 1 and 3650), is_active boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.manual_mpesa_payments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), payment_reference text NOT NULL UNIQUE, student_id uuid NOT NULL REFERENCES public.profiles(id), transaction_code text NOT NULL UNIQUE, amount_ksh integer NOT NULL CHECK(amount_ksh>0), sender_phone text NOT NULL, plan_id uuid NOT NULL REFERENCES public.subscription_plans(id), description text, status text NOT NULL DEFAULT 'pending' CHECK(status in ('pending','approved','rejected','refunded','reversed')), created_at timestamptz NOT NULL DEFAULT now(), approved_by uuid REFERENCES public.profiles(id), approved_at timestamptz, verified_amount_ksh integer, rejection_reason text, reversal_reason text, plan_name_snapshot text NOT NULL, duration_days_snapshot integer NOT NULL, recipient_phone_snapshot text NOT NULL);
CREATE INDEX manual_payments_student_created ON public.manual_mpesa_payments(student_id,created_at DESC,id);
CREATE INDEX manual_payments_plan ON public.manual_mpesa_payments(plan_id);
CREATE INDEX manual_payments_approver ON public.manual_mpesa_payments(approved_by);
CREATE TABLE public.manual_mpesa_receipts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), payment_id uuid NOT NULL UNIQUE REFERENCES public.manual_mpesa_payments(id), receipt_number text NOT NULL UNIQUE, student_id uuid NOT NULL REFERENCES public.profiles(id), current_status text NOT NULL DEFAULT 'PAID' CHECK(current_status in ('PAID','REFUNDED','REVERSED')), details jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX manual_receipts_student ON public.manual_mpesa_receipts(student_id,created_at DESC);
ALTER TABLE public.subscriptions ADD COLUMN manual_payment_id uuid REFERENCES public.manual_mpesa_payments(id);
CREATE UNIQUE INDEX subscriptions_manual_payment ON public.subscriptions(manual_payment_id);
GRANT SELECT ON public.manual_mpesa_settings,public.subscription_plans,public.manual_mpesa_payments,public.manual_mpesa_receipts TO authenticated;
GRANT ALL ON public.manual_mpesa_settings,public.subscription_plans,public.manual_mpesa_payments,public.manual_mpesa_receipts TO service_role;
ALTER TABLE public.manual_mpesa_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_mpesa_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_mpesa_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY manual_settings_read ON public.manual_mpesa_settings FOR SELECT TO authenticated USING(true);
CREATE POLICY manual_plans_read ON public.subscription_plans FOR SELECT TO authenticated USING(is_active OR (select public.is_admin((select auth.uid()))));
CREATE POLICY manual_payments_read ON public.manual_mpesa_payments FOR SELECT TO authenticated USING(student_id=(select auth.uid()) OR (select public.is_admin((select auth.uid()))));
CREATE POLICY manual_receipts_read ON public.manual_mpesa_receipts FOR SELECT TO authenticated USING(student_id=(select auth.uid()) OR (select public.is_admin((select auth.uid()))));
INSERT INTO public.manual_mpesa_settings(id) VALUES(true);
INSERT INTO public.subscription_plans(name,price_ksh,duration_days,is_active) SELECT 'Premium',premium_price_ksh,premium_duration_days,false FROM public.platform_settings WHERE id=true AND premium_price_ksh>0 AND premium_duration_days between 1 and 3650;
CREATE FUNCTION public.submit_manual_mpesa_payment(_student_id uuid,_transaction_code text,_sender_phone text,_amount_ksh integer,_plan_id uuid,_description text,_payment_reference text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.subscription_plans%rowtype; s public.manual_mpesa_settings%rowtype; pid uuid;
BEGIN
SELECT * INTO p FROM public.subscription_plans WHERE id=_plan_id FOR SHARE;
SELECT * INTO s FROM public.manual_mpesa_settings WHERE id=true FOR SHARE;
IF NOT p.is_active OR p.id IS NULL OR p.price_ksh<>_amount_ksh THEN RAISE EXCEPTION 'Select an active plan and its exact price'; END IF;
IF NOT ('M-Pesa Send Money'=ANY(s.available_methods)) OR s.recipient_number='' THEN RAISE EXCEPTION 'Payment collection is disabled until recipient details are confirmed'; END IF;
IF upper(btrim(_transaction_code)) !~ '^[A-Z0-9]{8,12}$' OR _sender_phone !~ '^(0[17][0-9]{8}|254[17][0-9]{8})$' OR length(coalesce(_description,''))>240 THEN RAISE EXCEPTION 'Invalid payment details'; END IF;
INSERT INTO public.manual_mpesa_payments(payment_reference,student_id,transaction_code,amount_ksh,sender_phone,plan_id,description,plan_name_snapshot,duration_days_snapshot,recipient_phone_snapshot) VALUES(_payment_reference,_student_id,upper(btrim(_transaction_code)),_amount_ksh,_sender_phone,_plan_id,_description,p.name,p.duration_days,s.recipient_number) RETURNING id INTO pid;
INSERT INTO public.notifications(user_id,kind,title,body,link_path) VALUES(_student_id,'payment','Payment submitted','Your payment is pending administrator verification.','/premium');
RETURN pid;
END $$;
CREATE FUNCTION public.review_manual_mpesa_payment(_payment_id uuid,_admin_id uuid,_decision text,_rejection_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.manual_mpesa_payments%rowtype; student public.profiles%rowtype; prior timestamptz; starts timestamptz; ends timestamptz; rn text; t timestamptz:=now();
BEGIN
IF public.is_admin(_admin_id) IS NOT TRUE THEN RAISE EXCEPTION 'Administrator access is required'; END IF;
SELECT * INTO p FROM public.manual_mpesa_payments WHERE id=_payment_id FOR UPDATE;
IF NOT FOUND OR p.status<>'pending' THEN RAISE EXCEPTION 'Only pending payments can be reviewed'; END IF;
IF _decision NOT IN ('approve','reject') OR _decision IS NULL THEN RAISE EXCEPTION 'Invalid review decision'; END IF;
IF _decision='reject' THEN
IF length(btrim(coalesce(_rejection_reason,''))) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'A rejection reason is required'; END IF;
UPDATE public.manual_mpesa_payments SET status='rejected',rejection_reason=btrim(_rejection_reason) WHERE id=p.id;
INSERT INTO public.notifications(user_id,kind,title,body,link_path) VALUES(p.student_id,'payment','Payment rejected',btrim(_rejection_reason),'/premium');
ELSE
SELECT * INTO student FROM public.profiles WHERE id=p.student_id FOR UPDATE;
starts:=greatest(coalesce(student.premium_expires_at,t),t); ends:=starts+make_interval(days=>p.duration_days_snapshot);
INSERT INTO public.subscriptions(user_id,manual_payment_id,plan,amount_ksh,starts_at,expires_at,status) VALUES(p.student_id,p.id,p.plan_name_snapshot,p.amount_ksh,starts,ends,'active');
UPDATE public.profiles SET is_premium=true,premium_expires_at=ends WHERE id=p.student_id;
UPDATE public.manual_mpesa_payments SET status='approved',approved_by=_admin_id,approved_at=t,verified_amount_ksh=p.amount_ksh WHERE id=p.id;
rn:='CBC-R-'||upper(gen_random_uuid()::text);
INSERT INTO public.manual_mpesa_receipts(payment_id,receipt_number,student_id,details) VALUES(p.id,rn,p.student_id,jsonb_build_object('platform_name','CBC NEXUS','receipt_number',rn,'student_name',student.full_name,'student_username',student.username,'student_id',p.student_id,'transaction_code',p.transaction_code,'amount_ksh',p.amount_ksh,'payment_method','M-Pesa Send Money','recipient_phone',p.recipient_phone_snapshot,'plan_name',p.plan_name_snapshot,'payment_at',p.created_at,'approval_at',t,'status','PAID','verification_confirmation','Verified and approved by a CBC NEXUS administrator.'));
INSERT INTO public.notifications(user_id,kind,title,body,link_path) VALUES(p.student_id,'payment','Payment approved','Your subscription is active and your receipt is available.','/premium');
END IF;
INSERT INTO public.activity_logs(actor_id,action,entity_type,entity_id,details) VALUES(_admin_id,'manual_payment_'||_decision,'manual_mpesa_payment',p.id::text,jsonb_build_object('amount_ksh',p.amount_ksh,'student_id',p.student_id));
END $$;
CREATE FUNCTION public.record_manual_mpesa_reversal(_payment_id uuid,_admin_id uuid,_status text,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.manual_mpesa_payments%rowtype; remaining timestamptz;
BEGIN
IF public.is_admin(_admin_id) IS NOT TRUE THEN RAISE EXCEPTION 'Administrator access is required'; END IF;
IF _status NOT IN ('refunded','reversed') OR _status IS NULL OR length(btrim(coalesce(_reason,''))) NOT BETWEEN 5 AND 500 THEN RAISE EXCEPTION 'Valid reversal status and reason required'; END IF;
SELECT * INTO p FROM public.manual_mpesa_payments WHERE id=_payment_id FOR UPDATE;
IF NOT FOUND OR p.status<>'approved' THEN RAISE EXCEPTION 'Only approved payments can be reversed'; END IF;
PERFORM 1 FROM public.profiles WHERE id=p.student_id FOR UPDATE;
UPDATE public.manual_mpesa_payments SET status=_status,reversal_reason=btrim(_reason) WHERE id=p.id;
UPDATE public.manual_mpesa_receipts SET current_status=upper(_status) WHERE payment_id=p.id;
UPDATE public.subscriptions SET status=_status WHERE manual_payment_id=p.id;
SELECT max(expires_at) INTO remaining FROM public.subscriptions WHERE user_id=p.student_id AND status='active';
UPDATE public.profiles SET premium_expires_at=remaining,is_premium=coalesce(remaining>now(),false) WHERE id=p.student_id;
INSERT INTO public.notifications(user_id,kind,title,body,link_path) VALUES(p.student_id,'payment','Payment '||_status,btrim(_reason),'/premium');
INSERT INTO public.activity_logs(actor_id,action,entity_type,entity_id,details) VALUES(_admin_id,'manual_payment_'||_status,'manual_mpesa_payment',p.id::text,jsonb_build_object('reason',btrim(_reason)));
END $$;
CREATE FUNCTION public.save_manual_mpesa_settings(_recipient_number text,_recipient_name text,_instructions text[],_available_methods text[],_plans jsonb,_admin_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p jsonb;
BEGIN
IF public.is_admin(_admin_id) IS NOT TRUE THEN RAISE EXCEPTION 'Administrator access is required'; END IF;
IF _recipient_number !~ '^(0[17][0-9]{8}|254[17][0-9]{8})$' OR cardinality(_instructions) NOT BETWEEN 1 AND 12 OR NOT (_available_methods <@ ARRAY['M-Pesa Send Money']) OR jsonb_typeof(_plans)<>'array' OR jsonb_array_length(_plans)<1 THEN RAISE EXCEPTION 'Invalid payment settings'; END IF;
UPDATE public.manual_mpesa_settings SET recipient_number=_recipient_number,recipient_name=_recipient_name,instructions=_instructions,available_methods=_available_methods,updated_at=now() WHERE id=true;
FOR p IN SELECT value FROM jsonb_array_elements(_plans) LOOP
INSERT INTO public.subscription_plans(id,name,description,price_ksh,duration_days,is_active) VALUES((p->>'id')::uuid,p->>'name',p->>'description',(p->>'price_ksh')::integer,(p->>'duration_days')::integer,(p->>'is_active')::boolean) ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,price_ksh=excluded.price_ksh,duration_days=excluded.duration_days,is_active=excluded.is_active,updated_at=now();
END LOOP;
INSERT INTO public.activity_logs(actor_id,action,entity_type,entity_id) VALUES(_admin_id,'manual_payment_settings_saved','manual_mpesa_settings','true');
END $$;
REVOKE ALL ON FUNCTION public.submit_manual_mpesa_payment(uuid,text,text,integer,uuid,text,text),public.review_manual_mpesa_payment(uuid,uuid,text,text),public.record_manual_mpesa_reversal(uuid,uuid,text,text),public.save_manual_mpesa_settings(text,text,text[],text[],jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.submit_manual_mpesa_payment(uuid,text,text,integer,uuid,text,text),public.review_manual_mpesa_payment(uuid,uuid,text,text),public.record_manual_mpesa_reversal(uuid,uuid,text,text),public.save_manual_mpesa_settings(text,text,text[],text[],jsonb,uuid) TO service_role;
COMMENT ON FUNCTION public.complete_mpesa_payment(uuid,text,text) IS 'DEPRECATED: automated payments retired; manual approval uses review_manual_mpesa_payment';
REVOKE EXECUTE ON FUNCTION public.complete_mpesa_payment(uuid,text,text) FROM service_role;