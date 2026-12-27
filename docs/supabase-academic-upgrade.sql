-- CBC NEXUS Academic Management System Upgrade (Modules 1–9)
-- Extends migrations 0000–0004 and docs/supabase-upgrade.sql without removing existing tables.
-- Run in your Supabase SQL Editor or migration pipeline.

-- =========================================================================
-- MODULE 1: DIGITAL CLASSROOM & INTERACTIVE WHITEBOARD
-- =========================================================================
create table if not exists public.classroom_whiteboards (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references public.classes(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  grade smallint not null default 10 check (grade between 6 and 12),
  subject text not null,
  topic text,
  board_state jsonb not null default '{"elements":[],"bg":"obsidian"}'::jsonb,
  document_url text,
  is_shared boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists classroom_whiteboards_class_idx on public.classroom_whiteboards (class_id, updated_at desc);
alter table public.classroom_whiteboards enable row level security;
create policy "Read authorized whiteboards" on public.classroom_whiteboards for select to authenticated
  using (
    created_by = auth.uid()
    or public.is_admin(auth.uid())
    or (
      is_shared = true and class_id is not null and (
        exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid())
        or exists (select 1 from public.class_members m where m.class_id = classroom_whiteboards.class_id and m.student_id = auth.uid())
      )
    )
  );
create policy "Teachers and admins manage whiteboards" on public.classroom_whiteboards for all to authenticated
  using (
    created_by = auth.uid()
    or public.is_admin(auth.uid())
    or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid())
  )
  with check (created_by = auth.uid() or public.is_admin(auth.uid()));

create table if not exists public.classroom_discussions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.classroom_discussions(id) on delete cascade,
  topic text,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  is_pinned boolean not null default false,
  is_resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists classroom_discussions_class_idx on public.classroom_discussions (class_id, created_at desc);
alter table public.classroom_discussions enable row level security;
create policy "Authorized users read classroom discussions" on public.classroom_discussions for select to authenticated
  using (
    public.is_admin(auth.uid())
    or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid())
    or exists (select 1 from public.class_members m where m.class_id = classroom_discussions.class_id and m.student_id = auth.uid())
  );
create policy "Authorized users post classroom discussions" on public.classroom_discussions for insert to authenticated
  with check (
    author_id = auth.uid() and (
      public.is_admin(auth.uid())
      or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid())
      or exists (select 1 from public.class_members m where m.class_id = classroom_discussions.class_id and m.student_id = auth.uid())
    )
  );
create policy "Teachers moderate or authors update discussions" on public.classroom_discussions for update to authenticated
  using (
    author_id = auth.uid()
    or public.is_admin(auth.uid())
    or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid())
  );
create policy "Teachers or authors delete discussions" on public.classroom_discussions for delete to authenticated
  using (
    author_id = auth.uid()
    or public.is_admin(auth.uid())
    or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid())
  );

-- =========================================================================
-- MODULE 2: ASSIGNMENT WORKFLOW EXTENSIONS
-- =========================================================================
alter table public.assignments
  add column if not exists status text not null default 'published' check (status in ('draft', 'published')),
  add column if not exists opens_at timestamptz,
  add column if not exists max_marks integer check (max_marks is null or max_marks > 0),
  add column if not exists criteria text,
  add column if not exists attachment_path text,
  add column if not exists attachment_name text,
  add column if not exists grade smallint check (grade is null or grade between 6 and 12),
  add column if not exists subject text;

alter table public.submissions
  add column if not exists status text not null default 'submitted'
    check (status in ('not_started', 'submitted', 'late', 'under_review', 'marked', 'returned')),
  add column if not exists marks_awarded numeric(6,2),
  add column if not exists attachment_path text,
  add column if not exists attachment_name text,
  add column if not exists returned_at timestamptz;

-- =========================================================================
-- MODULE 3: ONLINE EXAMINATION & MARKING SYSTEM
-- =========================================================================
create table if not exists public.question_bank (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  grade smallint not null check (grade between 6 and 12),
  subject text not null,
  strand text,
  topic text,
  question_type text not null check (question_type in ('mcq', 'true_false', 'short_answer', 'structured', 'essay', 'math', 'image')),
  prompt text not null,
  image_url text,
  options jsonb not null default '[]'::jsonb,
  marks numeric(6,2) not null default 1 check (marks > 0),
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  created_at timestamptz not null default now()
);
-- Protected marking schemes and objective answer keys live separately (teacher/admin ONLY).
create table if not exists public.question_answer_keys (
  question_id uuid primary key references public.question_bank(id) on delete cascade,
  correct_answer text,
  marking_scheme text,
  updated_at timestamptz not null default now()
);

create table if not exists public.exams (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references public.classes(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  instructions text not null default '',
  grade smallint not null check (grade between 6 and 12),
  subject text not null,
  term_id uuid,
  duration_minutes integer not null default 45 check (duration_minutes between 5 and 300),
  total_marks numeric(6,2) not null default 0,
  randomize_questions boolean not null default false,
  randomize_options boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published', 'closed')),
  results_published boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.exam_questions (
  exam_id uuid not null references public.exams(id) on delete cascade,
  question_id uuid not null references public.question_bank(id) on delete cascade,
  sort_order integer not null default 0,
  marks_override numeric(6,2),
  primary key (exam_id, question_id)
);

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  question_scores jsonb not null default '{}'::jsonb,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  auto_score numeric(6,2) not null default 0,
  manual_score numeric(6,2) not null default 0,
  total_score numeric(6,2),
  feedback text,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'marked', 'published')),
  unique (exam_id, student_id)
);

alter table public.question_bank enable row level security;
alter table public.question_answer_keys enable row level security;
alter table public.exams enable row level security;
alter table public.exam_questions enable row level security;
alter table public.exam_attempts enable row level security;

create policy "Teachers/admins manage question bank" on public.question_bank for all to authenticated
  using (teacher_id = auth.uid() or public.is_admin(auth.uid()))
  with check (teacher_id = auth.uid() or public.is_admin(auth.uid()));
create policy "Authorized students read published exam questions" on public.question_bank for select to authenticated
  using (exists (
    select 1 from public.exam_questions eq
    join public.exams e on e.id = eq.exam_id
    left join public.class_members cm on cm.class_id = e.class_id and cm.student_id = auth.uid()
    where eq.question_id = question_bank.id
      and e.status = 'published'
      and (e.class_id is null or cm.student_id is not null)
  ));

-- Answer keys & marking schemes are strictly inaccessible to students!
create policy "Teachers/admins ONLY read answer keys" on public.question_answer_keys for select to authenticated
  using (
    public.is_admin(auth.uid())
    or exists (select 1 from public.question_bank qb where qb.id = question_id and qb.teacher_id = auth.uid())
  );
create policy "Teachers/admins ONLY manage answer keys" on public.question_answer_keys for all to authenticated
  using (
    public.is_admin(auth.uid())
    or exists (select 1 from public.question_bank qb where qb.id = question_id and qb.teacher_id = auth.uid())
  )
  with check (
    public.is_admin(auth.uid())
    or exists (select 1 from public.question_bank qb where qb.id = question_id and qb.teacher_id = auth.uid())
  );

create policy "Read authorized exams" on public.exams for select to authenticated
  using (
    teacher_id = auth.uid()
    or public.is_admin(auth.uid())
    or (
      status in ('published', 'closed') and (
        class_id is null
        or exists (select 1 from public.class_members cm where cm.class_id = exams.class_id and cm.student_id = auth.uid())
      )
    )
  );
create policy "Teachers/admins manage exams" on public.exams for all to authenticated
  using (teacher_id = auth.uid() or public.is_admin(auth.uid()))
  with check (teacher_id = auth.uid() or public.is_admin(auth.uid()));

create policy "Read exam_questions for authorized exams" on public.exam_questions for select to authenticated
  using (exists (select 1 from public.exams e where e.id = exam_id and (
    e.teacher_id = auth.uid() or public.is_admin(auth.uid()) or (
      e.status = 'published' and (e.class_id is null or exists (select 1 from public.class_members cm where cm.class_id = e.class_id and cm.student_id = auth.uid()))
    )
  )));
create policy "Teachers/admins manage exam_questions" on public.exam_questions for all to authenticated
  using (exists (select 1 from public.exams e where e.id = exam_id and (e.teacher_id = auth.uid() or public.is_admin(auth.uid()))))
  with check (exists (select 1 from public.exams e where e.id = exam_id and (e.teacher_id = auth.uid() or public.is_admin(auth.uid()))));

create policy "Students read own attempts or teacher/admin" on public.exam_attempts for select to authenticated
  using (
    student_id = auth.uid()
    or public.is_admin(auth.uid())
    or exists (select 1 from public.exams e where e.id = exam_id and e.teacher_id = auth.uid())
  );
create policy "Students start own attempt" on public.exam_attempts for insert to authenticated
  with check (student_id = auth.uid());
create policy "Students save in-progress or teachers mark attempts" on public.exam_attempts for update to authenticated
  using (
    (student_id = auth.uid() and status = 'in_progress')
    or public.is_admin(auth.uid())
    or exists (select 1 from public.exams e where e.id = exam_id and e.teacher_id = auth.uid())
  );

-- =========================================================================
-- MODULE 4: TIMETABLE, TERMS & ACADEMIC CALENDAR
-- =========================================================================
create table if not exists public.academic_terms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  academic_year integer not null,
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);
alter table public.academic_terms enable row level security;
create policy "Anyone reads academic terms" on public.academic_terms for select to authenticated using (true);
create policy "Admins manage academic terms" on public.academic_terms for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create table if not exists public.academic_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_type text not null check (event_type in ('lesson', 'exam', 'assignment', 'event', 'holiday')),
  class_id uuid references public.classes(id) on delete cascade,
  teacher_id uuid references public.profiles(id) on delete set null,
  created_by uuid not null references public.profiles(id) on delete cascade,
  subject text,
  grade smallint check (grade is null or grade between 6 and 12),
  room text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  notes text,
  created_at timestamptz not null default now(),
  check (end_at > start_at)
);
create index if not exists academic_events_start_idx on public.academic_events (start_at);
alter table public.academic_events enable row level security;
create policy "Read authorized academic events" on public.academic_events for select to authenticated
  using (
    public.is_admin(auth.uid())
    or class_id is null
    or teacher_id = auth.uid()
    or created_by = auth.uid()
    or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid())
    or exists (select 1 from public.class_members cm where cm.class_id = academic_events.class_id and cm.student_id = auth.uid())
  );
create policy "Teachers and admins manage academic events" on public.academic_events for all to authenticated
  using (
    public.is_admin(auth.uid())
    or created_by = auth.uid()
    or teacher_id = auth.uid()
    or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid())
  )
  with check (created_by = auth.uid() or public.is_admin(auth.uid()));

-- =========================================================================
-- MODULE 5: ATTENDANCE MANAGEMENT & AUDIT TRAIL
-- =========================================================================
create table if not exists public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  term_id uuid references public.academic_terms(id) on delete set null,
  subject text not null,
  session_date date not null,
  notes text,
  created_at timestamptz not null default now(),
  unique (class_id, session_date, subject)
);
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.attendance_sessions(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('present', 'absent', 'late')),
  remarks text,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now(),
  unique (session_id, student_id)
);
create table if not exists public.attendance_audit (
  id uuid primary key default gen_random_uuid(),
  record_id uuid references public.attendance_records(id) on delete set null,
  actor_id uuid references public.profiles(id),
  previous_status text,
  new_status text not null,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.attendance_audit enable row level security;

create policy "Read authorized attendance sessions" on public.attendance_sessions for select to authenticated
  using (
    public.is_admin(auth.uid())
    or teacher_id = auth.uid()
    or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid())
    or exists (select 1 from public.class_members cm where cm.class_id = attendance_sessions.class_id and cm.student_id = auth.uid())
  );
create policy "Teachers and admins manage attendance sessions" on public.attendance_sessions for all to authenticated
  using (public.is_admin(auth.uid()) or teacher_id = auth.uid() or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid()))
  with check (public.is_admin(auth.uid()) or teacher_id = auth.uid());

create policy "Students read own attendance or staff" on public.attendance_records for select to authenticated
  using (
    student_id = auth.uid()
    or public.is_admin(auth.uid())
    or exists (select 1 from public.attendance_sessions s where s.id = session_id and s.teacher_id = auth.uid())
  );
create policy "Teachers and admins write attendance records" on public.attendance_records for all to authenticated
  using (public.is_admin(auth.uid()) or exists (select 1 from public.attendance_sessions s where s.id = session_id and s.teacher_id = auth.uid()))
  with check (public.is_admin(auth.uid()) or exists (select 1 from public.attendance_sessions s where s.id = session_id and s.teacher_id = auth.uid()));

create policy "Staff read attendance audit" on public.attendance_audit for select to authenticated
  using (public.is_admin(auth.uid()) or actor_id = auth.uid());
create policy "Staff append attendance audit" on public.attendance_audit for insert to authenticated
  with check (actor_id = auth.uid());

-- =========================================================================
-- MODULE 6: CONFIGURABLE CBC GRADING SCALES & RESULTS
-- =========================================================================
create table if not exists public.grading_scales (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  min_pct numeric(5,2) not null check (min_pct >= 0 and min_pct <= 100),
  max_pct numeric(5,2) not null check (max_pct >= 0 and max_pct <= 100 and max_pct >= min_pct),
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.grading_scales enable row level security;
create policy "Authenticated read grading scales" on public.grading_scales for select to authenticated using (true);
create policy "Admins manage grading scales" on public.grading_scales for all to authenticated
  using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- Default Kenyan CBC structure (configurable anytime by administrators)
insert into public.grading_scales (code, label, min_pct, max_pct, description, sort_order) values
  ('EE', 'Exceeding Expectations', 80, 100, 'Consistently demonstrates mastery above strand targets.', 1),
  ('ME', 'Meeting Expectations', 60, 79.99, 'Reliably demonstrates expected CBC competencies.', 2),
  ('AE', 'Approaching Expectations', 40, 59.99, 'Developing competency; benefits from targeted practice.', 3),
  ('BE', 'Below Expectations', 0, 39.99, 'Needs foundational support and guided revision.', 4)
on conflict (code) do nothing;

create table if not exists public.student_results (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  term_id uuid references public.academic_terms(id) on delete set null,
  grade smallint not null check (grade between 6 and 12),
  subject text not null,
  assessment_title text not null,
  source_type text not null default 'manual' check (source_type in ('assignment', 'exam', 'manual')),
  source_id uuid,
  score numeric(6,2) not null check (score >= 0),
  max_score numeric(6,2) not null check (max_score > 0),
  level_code text,
  teacher_comment text,
  published boolean not null default false,
  published_by uuid references public.profiles(id),
  published_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.student_results enable row level security;
create policy "Students read own published results or staff" on public.student_results for select to authenticated
  using (
    (student_id = auth.uid() and published = true)
    or public.is_admin(auth.uid())
    or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid())
  );
create policy "Teachers and admins manage results" on public.student_results for all to authenticated
  using (
    public.is_admin(auth.uid())
    or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid())
  )
  with check (
    public.is_admin(auth.uid())
    or exists (select 1 from public.classes c where c.id = class_id and c.teacher_id = auth.uid())
  );

-- =========================================================================
-- MODULE 7: NOTIFICATION PREFERENCES & DEDUPE KEY
-- =========================================================================
alter table public.notifications
  add column if not exists dedupe_key text unique;

create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  email_enabled boolean not null default false,
  assignments boolean not null default true,
  exams boolean not null default true,
  results boolean not null default true,
  timetable boolean not null default true,
  attendance boolean not null default true,
  announcements boolean not null default true,
  security boolean not null default true,
  reminder_hours_before integer not null default 24 check (reminder_hours_before between 1 and 168),
  updated_at timestamptz not null default now()
);
alter table public.notification_preferences enable row level security;
create policy "Users manage own notification preferences" on public.notification_preferences for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =========================================================================
-- MODULE 8: PERSONAL ACADEMIC PLANNER
-- =========================================================================
create table if not exists public.planner_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  subject text not null default 'General',
  task_type text not null default 'study' check (task_type in ('study', 'revision', 'task')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  due_at timestamptz,
  duration_minutes integer not null default 45 check (duration_minutes between 5 and 480),
  notes text,
  completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.planner_tasks enable row level security;
create policy "Users manage own planner tasks" on public.planner_tasks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =========================================================================
-- DIGITAL LIBRARY EXTENSIONS: PDF, IMAGE & EXTERNAL LINK SUBMISSIONS
-- =========================================================================
alter table public.learning_resources
  add column if not exists mime_type text,
  add column if not exists external_url text;

alter table public.learning_resources
  drop constraint if exists learning_resources_resource_type_check;
alter table public.learning_resources
  add constraint learning_resources_resource_type_check
  check (resource_type in ('pdf', 'image', 'link', 'notes', 'video', 'revision', 'assessment'));

alter table public.learning_resources
  drop constraint if exists learning_resources_external_url_check;
alter table public.learning_resources
  add constraint learning_resources_external_url_check
  check (external_url is null or external_url ~* '^https?://');

-- Create storage bucket hint (run in Storage UI or SQL editor if permitted):
-- insert into storage.buckets (id, name, public) values ('classroom-files', 'classroom-files', false) on conflict do nothing;

