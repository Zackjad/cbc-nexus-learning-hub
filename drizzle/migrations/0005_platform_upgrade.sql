-- CBC NEXUS Upgrade Migration (PostgreSQL / Supabase)
-- Extends existing migrations 0000–0004 without replacing or removing any existing table or policy.
-- Apply in your Supabase SQL Editor or migration pipeline.

-- 1. Extend profiles with username, verification, suspension, qualifications, subjects, premium status, and privacy
alter table public.profiles
  add column if not exists username text unique,
  add column if not exists qualifications text,
  add column if not exists subjects_taught text[] not null default '{}',
  add column if not exists is_verified boolean not null default false,
  add column if not exists verification_status text not null default 'unsubmitted'
    check (verification_status in ('unsubmitted', 'pending', 'approved', 'rejected', 'info_requested')),
  add column if not exists is_suspended boolean not null default false,
  add column if not exists is_premium boolean not null default false,
  add column if not exists premium_expires_at timestamptz,
  add column if not exists privacy_public_profile boolean not null default false;

-- 2. Platform settings (configurable premium price & duration, maintenance mode)
create table if not exists public.platform_settings (
  id boolean primary key default true check (id),
  platform_name text not null default 'CBC NEXUS',
  premium_price_ksh integer not null default 100 check (premium_price_ksh > 0),
  premium_duration_days integer not null default 30 check (premium_duration_days between 1 and 3650),
  maintenance_mode boolean not null default false,
  maintenance_message text not null default 'CBC NEXUS is undergoing scheduled maintenance.',
  updated_at timestamptz not null default now()
);
insert into public.platform_settings (id) values (true) on conflict (id) do nothing;
alter table public.platform_settings enable row level security;
create policy "Anyone reads platform settings" on public.platform_settings for select to anon, authenticated using (true);
create policy "Admins update platform settings" on public.platform_settings for update to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- 3. Dynamic developer profile (About Developer management)
create table if not exists public.developer_profile (
  id boolean primary key default true check (id),
  name text not null default 'Daemyn Zaccur',
  role_title text not null default 'Founder and Developer of CBC NEXUS',
  avatar_url text,
  intro text not null default 'Building accessible, modern digital education tools for Kenyan learners.',
  bio text not null default 'A passionate technology enthusiast, dedicated to building innovative solutions through digital education and technology.',
  description text not null default 'CBC NEXUS connects students, teachers, and administrators across Grades 6 to 12 with curriculum-aligned resources and intelligent learning support.',
  mission text not null default 'To make CBC learning interactive, accessible, and personalized for every learner across Kenya.',
  vision text not null default 'To build the most trusted digital learning ecosystem aligned with the Kenyan Competency-Based Curriculum.',
  contact_email text,
  contact_phone text,
  social_links jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.developer_profile (id) values (true) on conflict (id) do nothing;
alter table public.developer_profile enable row level security;
create policy "Anyone reads developer profile" on public.developer_profile for select to anon, authenticated using (true);
create policy "Admins update developer profile" on public.developer_profile for update to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- 4. Curriculum management (Grades 6–12, subjects, strands, sub-strands, learning outcomes)
create table if not exists public.curriculum_subjects (
  id uuid primary key default gen_random_uuid(),
  grade smallint not null check (grade between 6 and 12),
  name text not null check (char_length(btrim(name)) between 2 and 100),
  learning_area text not null check (char_length(btrim(learning_area)) between 2 and 120),
  pathway text check (pathway in ('Core', 'STEM', 'Social Sciences', 'Arts and Sports Science')),
  created_at timestamptz not null default now(),
  unique (grade, name)
);
create table if not exists public.curriculum_strands (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.curriculum_subjects(id) on delete cascade,
  strand_number integer not null default 1,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  sub_strand text,
  learning_outcome text,
  created_at timestamptz not null default now()
);
alter table public.curriculum_subjects enable row level security;
alter table public.curriculum_strands enable row level security;
create policy "Anyone reads curriculum subjects" on public.curriculum_subjects for select to anon, authenticated using (true);
create policy "Admins manage curriculum subjects" on public.curriculum_subjects for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));
create policy "Anyone reads curriculum strands" on public.curriculum_strands for select to anon, authenticated using (true);
create policy "Admins manage curriculum strands" on public.curriculum_strands for all to authenticated using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- 5. Teacher verification requests
create table if not exists public.teacher_verifications (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  tsc_number text,
  qualifications text not null,
  document_path text,
  notes text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'info_requested')),
  reviewer_notes text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.teacher_verifications enable row level security;
create policy "Teachers read own verification" on public.teacher_verifications for select to authenticated
  using (teacher_id = auth.uid() or public.is_admin(auth.uid()));
create policy "Teachers submit own verification" on public.teacher_verifications for insert to authenticated
  with check (teacher_id = auth.uid());
create policy "Admins review verifications" on public.teacher_verifications for update to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- 6. Digital library resources & content moderation
create table if not exists public.learning_resources (
  id uuid primary key default gen_random_uuid(),
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  description text,
  resource_type text not null check (resource_type in ('pdf', 'image', 'link', 'notes', 'video', 'revision', 'assessment')),
  grade smallint not null check (grade between 6 and 12),
  subject text not null,
  learning_area text,
  strand text,
  sub_strand text,
  file_path text,
  file_name text,
  file_size_bytes bigint,
  mime_type text,
  external_url text check (external_url is null or external_url ~* '^https?://'),
  is_premium boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'correction_requested')),
  moderation_note text,
  moderated_by uuid references public.profiles(id),
  moderated_at timestamptz,
  view_count integer not null default 0,
  download_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists learning_resources_status_idx on public.learning_resources (status, grade, subject);
alter table public.learning_resources enable row level security;
create policy "Read approved or own or admin resources" on public.learning_resources for select to authenticated
  using (status = 'approved' or uploader_id = auth.uid() or public.is_admin(auth.uid()));
create policy "Teachers and admins upload resources" on public.learning_resources for insert to authenticated
  with check (uploader_id = auth.uid());
create policy "Admins moderate resources" on public.learning_resources for update to authenticated
  using (public.is_admin(auth.uid()) or uploader_id = auth.uid())
  with check (public.is_admin(auth.uid()) or uploader_id = auth.uid());

create table if not exists public.resource_bookmarks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  resource_id uuid not null references public.learning_resources(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);
alter table public.resource_bookmarks enable row level security;
create policy "Manage own bookmarks" on public.resource_bookmarks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 7. Student study timetable
create table if not exists public.study_timetable (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null,
  topic text not null,
  start_time text not null,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  session_type text not null default 'study' check (session_type in ('video', 'study', 'assessment')),
  created_at timestamptz not null default now()
);
alter table public.study_timetable enable row level security;
create policy "Manage own timetable" on public.study_timetable for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 8. Notifications & preferences
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'general',
  title text not null,
  body text not null,
  link_path text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);
alter table public.notifications enable row level security;
create policy "Read and mark own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
create policy "Update own notifications" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 9. Announcements
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id),
  title text not null,
  body text not null,
  audience text not null default 'all' check (audience in ('all', 'students', 'teachers')),
  category text not null default 'update' check (category in ('notice', 'important', 'update', 'maintenance')),
  scheduled_for timestamptz,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
create policy "Authenticated users read announcements" on public.announcements for select to authenticated using (true);
create policy "Admins manage announcements" on public.announcements for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- 10. Subscriptions & M-Pesa Transactions (backend-verified only)
create table if not exists public.mpesa_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  phone_number text not null,
  amount_ksh integer not null check (amount_ksh > 0),
  duration_days integer not null,
  idempotency_key text not null unique,
  checkout_request_id text unique,
  merchant_request_id text,
  mpesa_receipt_number text unique,
  status text not null default 'pending' check (status in ('pending', 'success', 'failed', 'cancelled')),
  result_desc text,
  created_at timestamptz not null default now(),
  verified_at timestamptz
);
create index if not exists mpesa_tx_user_idx on public.mpesa_transactions (user_id, created_at desc);
alter table public.mpesa_transactions enable row level security;
create policy "Read own transactions or admin all" on public.mpesa_transactions for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));
-- Writes happen exclusively via service_role on the backend callback/verification handler.

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  transaction_id uuid references public.mpesa_transactions(id),
  plan text not null default 'premium',
  amount_ksh integer not null,
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'expired', 'cancelled')),
  created_at timestamptz not null default now()
);
alter table public.subscriptions enable row level security;
create policy "Read own subscriptions or admin all" on public.subscriptions for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));

-- 11. Career & Pathway Guidance (dynamic)
create table if not exists public.career_pathways (
  id uuid primary key default gen_random_uuid(),
  pathway_name text not null check (pathway_name in ('STEM', 'Social Sciences', 'Arts and Sports Science')),
  career_title text not null,
  summary text not null,
  required_subjects text[] not null default '{}',
  key_skills text[] not null default '{}',
  training_routes text,
  created_at timestamptz not null default now()
);
alter table public.career_pathways enable row level security;
create policy "Anyone reads career pathways" on public.career_pathways for select to anon, authenticated using (true);
create policy "Admins manage career pathways" on public.career_pathways for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- 12. Support Tickets
create table if not exists public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('account', 'learning', 'payment', 'technical', 'other')),
  subject text not null,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved', 'closed')),
  admin_reply text,
  replied_by uuid references public.profiles(id),
  replied_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.support_tickets enable row level security;
create policy "Read own tickets or admin all" on public.support_tickets for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));
create policy "Users create own tickets" on public.support_tickets for insert to authenticated
  with check (user_id = auth.uid());
create policy "Admins reply and close tickets" on public.support_tickets for update to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- 13. NEXUS AI Study Assistant conversations
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'New study session',
  grade smallint,
  subject text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
create policy "Manage own AI conversations" on public.ai_conversations for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Manage own AI messages" on public.ai_messages for all to authenticated
  using (exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.user_id = auth.uid()))
  with check (exists (select 1 from public.ai_conversations c where c.id = conversation_id and c.user_id = auth.uid()));

-- 14. Expanded Immutable Activity & Audit Log
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_logs_created_idx on public.activity_logs (created_at desc);
alter table public.activity_logs enable row level security;
create policy "Admins read activity logs" on public.activity_logs for select to authenticated
  using (public.is_admin(auth.uid()));
-- No UPDATE or DELETE policies: audit logs are append-only.
