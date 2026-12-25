create type public.cbc_level as enum ('EE', 'ME', 'AE', 'BE');

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  subject text not null check (char_length(btrim(subject)) between 2 and 60),
  grade smallint not null check (grade between 6 and 12),
  join_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  created_at timestamptz not null default now()
);
create index classes_teacher_id_idx on public.classes (teacher_id);

create table public.class_members (
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (class_id, student_id)
);
create index class_members_student_id_idx on public.class_members (student_id);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 120),
  content text not null check (char_length(content) between 1 and 20000),
  created_at timestamptz not null default now()
);
create index lessons_class_id_idx on public.lessons (class_id, created_at desc, id);

create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 120),
  instructions text not null check (char_length(instructions) between 1 and 10000),
  due_at timestamptz,
  created_at timestamptz not null default now()
);
create index assignments_class_id_idx on public.assignments (class_id, created_at desc, id);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  answer text not null check (char_length(answer) between 1 and 10000),
  submitted_at timestamptz not null default now(),
  level public.cbc_level,
  feedback text check (feedback is null or char_length(feedback) <= 2000),
  graded_at timestamptz,
  unique (assignment_id, student_id)
);
create index submissions_student_id_idx on public.submissions (student_id);

-- The join code is deliberately not readable from the table: only the class owner gets it, through my_classes().
grant select (id, teacher_id, name, subject, grade, created_at) on public.classes to authenticated;
grant insert (teacher_id, name, subject, grade) on public.classes to authenticated;
grant all on public.classes to service_role;
grant select on public.class_members to authenticated;
grant all on public.class_members to service_role;
grant select, insert, delete on public.lessons to authenticated;
grant all on public.lessons to service_role;
grant select, insert, delete on public.assignments to authenticated;
grant all on public.assignments to service_role;
-- Answers and marks are written only through submit_assignment() and grade_submission().
grant select on public.submissions to authenticated;
grant all on public.submissions to service_role;

alter table public.classes enable row level security;
alter table public.class_members enable row level security;
alter table public.lessons enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;

create or replace function public.is_class_teacher(_class_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.classes c where c.id = _class_id and c.teacher_id = (select auth.uid()))
$$;

create or replace function public.is_class_member(_class_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.class_members m where m.class_id = _class_id and m.student_id = (select auth.uid()))
$$;

create or replace function public.is_assignment_teacher(_assignment_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.assignments a join public.classes c on c.id = a.class_id
    where a.id = _assignment_id and c.teacher_id = (select auth.uid())
  )
$$;

create policy "Read classes you teach or joined" on public.classes
  for select to authenticated
  using (teacher_id = (select auth.uid()) or (select public.is_class_member(id)) or (select public.is_admin((select auth.uid()))));
create policy "Create your own class" on public.classes
  for insert to authenticated
  with check (teacher_id = (select auth.uid()));

create policy "Read own membership or your class list" on public.class_members
  for select to authenticated
  using (student_id = (select auth.uid()) or (select public.is_class_teacher(class_id)));

create policy "Read lessons of your classes" on public.lessons
  for select to authenticated
  using ((select public.is_class_teacher(class_id)) or (select public.is_class_member(class_id)));
create policy "Class owner adds lessons" on public.lessons
  for insert to authenticated with check ((select public.is_class_teacher(class_id)));
create policy "Class owner removes lessons" on public.lessons
  for delete to authenticated using ((select public.is_class_teacher(class_id)));

create policy "Read assignments of your classes" on public.assignments
  for select to authenticated
  using ((select public.is_class_teacher(class_id)) or (select public.is_class_member(class_id)));
create policy "Class owner adds assignments" on public.assignments
  for insert to authenticated with check ((select public.is_class_teacher(class_id)));
create policy "Class owner removes assignments" on public.assignments
  for delete to authenticated using ((select public.is_class_teacher(class_id)));

create policy "Read own answers or answers in your class" on public.submissions
  for select to authenticated
  using (student_id = (select auth.uid()) or (select public.is_assignment_teacher(assignment_id)));

-- Join a class with its code.
create or replace function public.join_class(_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cls public.classes%rowtype;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select * into cls from public.classes c where c.join_code = upper(btrim(coalesce(_code, '')));
  if not found then raise exception 'CLASS_NOT_FOUND'; end if;
  if cls.teacher_id = uid then raise exception 'OWN_CLASS'; end if;
  insert into public.class_members (class_id, student_id) values (cls.id, uid) on conflict do nothing;
  return cls.id;
end;
$$;

-- Send or change an answer. Locked once it has been marked.
create or replace function public.submit_assignment(_assignment_id uuid, _answer text)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cid uuid;
  marked boolean;
begin
  if uid is null then raise exception 'Sign in first'; end if;
  select a.class_id into cid from public.assignments a where a.id = _assignment_id;
  if cid is null or not exists (select 1 from public.class_members m where m.class_id = cid and m.student_id = uid) then
    raise exception 'NOT_IN_CLASS';
  end if;
  if _answer is null or char_length(btrim(_answer)) < 1 or char_length(_answer) > 10000 then
    raise exception 'BAD_ANSWER';
  end if;
  select s.level is not null into marked from public.submissions s
    where s.assignment_id = _assignment_id and s.student_id = uid;
  if marked then raise exception 'ALREADY_MARKED'; end if;
  insert into public.submissions (assignment_id, student_id, answer) values (_assignment_id, uid, btrim(_answer))
  on conflict (assignment_id, student_id) do update set answer = excluded.answer, submitted_at = now();
end;
$$;

-- Only the owner of the class can mark an answer.
create or replace function public.grade_submission(_submission_id uuid, _level public.cbc_level, _feedback text)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first'; end if;
  if _level is null then raise exception 'BAD_LEVEL'; end if;
  update public.submissions s
    set level = _level, feedback = nullif(left(btrim(coalesce(_feedback, '')), 2000), ''), graded_at = now()
    where s.id = _submission_id
      and exists (
        select 1 from public.assignments a join public.classes c on c.id = a.class_id
        where a.id = s.assignment_id and c.teacher_id = uid
      );
  if not found then raise exception 'NOT_ALLOWED'; end if;
end;
$$;

create or replace function public.my_classes()
returns table (id uuid, name text, subject text, grade smallint, teacher_name text, is_teacher boolean,
               join_code text, student_count integer, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.subject, c.grade, p.full_name,
         c.teacher_id = (select auth.uid()),
         case when c.teacher_id = (select auth.uid()) then c.join_code end,
         (select count(*) from public.class_members m where m.class_id = c.id)::integer,
         c.created_at
  from public.classes c join public.profiles p on p.id = c.teacher_id
  where c.teacher_id = (select auth.uid())
     or exists (select 1 from public.class_members m where m.class_id = c.id and m.student_id = (select auth.uid()))
  order by c.created_at desc, c.id
$$;

create or replace function public.class_roster(_class_id uuid)
returns table (student_id uuid, full_name text, grade smallint, joined_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.student_id, p.full_name, p.grade, m.joined_at
  from public.class_members m join public.profiles p on p.id = m.student_id
  join public.classes c on c.id = m.class_id
  where m.class_id = _class_id and c.teacher_id = (select auth.uid())
  order by p.full_name, m.student_id
$$;

create or replace function public.my_assignments()
returns table (id uuid, class_id uuid, class_name text, title text, due_at timestamptz, created_at timestamptz,
               is_teacher boolean, submitted boolean, my_level public.cbc_level,
               submission_count integer, to_mark_count integer)
language sql stable security definer set search_path = public as $$
  select a.id, a.class_id, c.name, a.title, a.due_at, a.created_at,
         c.teacher_id = (select auth.uid()),
         s.id is not null, s.level,
         case when c.teacher_id = (select auth.uid())
           then (select count(*) from public.submissions x where x.assignment_id = a.id)::integer end,
         case when c.teacher_id = (select auth.uid())
           then (select count(*) from public.submissions x where x.assignment_id = a.id and x.level is null)::integer end
  from public.assignments a
  join public.classes c on c.id = a.class_id
  left join public.submissions s on s.assignment_id = a.id and s.student_id = (select auth.uid())
  where c.teacher_id = (select auth.uid())
     or exists (select 1 from public.class_members m where m.class_id = c.id and m.student_id = (select auth.uid()))
  order by a.created_at desc, a.id
$$;

create or replace function public.assignment_submissions(_assignment_id uuid)
returns table (id uuid, student_id uuid, student_name text, answer text, submitted_at timestamptz,
               level public.cbc_level, feedback text, graded_at timestamptz)
language sql stable security definer set search_path = public as $$
  select s.id, s.student_id, p.full_name, s.answer, s.submitted_at, s.level, s.feedback, s.graded_at
  from public.submissions s
  join public.profiles p on p.id = s.student_id
  join public.assignments a on a.id = s.assignment_id
  join public.classes c on c.id = a.class_id
  where s.assignment_id = _assignment_id and c.teacher_id = (select auth.uid())
  order by s.submitted_at, s.id
$$;

-- Real totals for the signed-in person's dashboard.
create or replace function public.dashboard_summary()
returns jsonb language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() as uid),
  taught as (select c.id from public.classes c, me where c.teacher_id = me.uid),
  joined as (select m.class_id as id from public.class_members m, me where m.student_id = me.uid)
  select jsonb_build_object(
    'classes_teaching', (select count(*) from taught),
    'classes_joined', (select count(*) from joined),
    'students', (select count(distinct m.student_id) from public.class_members m where m.class_id in (select id from taught)),
    'todo', (select count(*) from public.assignments a, me where a.class_id in (select id from joined)
              and not exists (select 1 from public.submissions s where s.assignment_id = a.id and s.student_id = me.uid)),
    'to_mark', (select count(*) from public.submissions s join public.assignments a on a.id = s.assignment_id
                 where a.class_id in (select id from taught) and s.level is null),
    'marked', (select count(*) from public.submissions s, me where s.student_id = me.uid and s.level is not null)
  )
$$;

revoke execute on function
  public.is_class_teacher(uuid), public.is_class_member(uuid), public.is_assignment_teacher(uuid),
  public.join_class(text), public.submit_assignment(uuid, text),
  public.grade_submission(uuid, public.cbc_level, text), public.my_classes(), public.class_roster(uuid),
  public.my_assignments(), public.assignment_submissions(uuid), public.dashboard_summary()
  from public, anon;
grant execute on function
  public.is_class_teacher(uuid), public.is_class_member(uuid), public.is_assignment_teacher(uuid),
  public.join_class(text), public.submit_assignment(uuid, text),
  public.grade_submission(uuid, public.cbc_level, text), public.my_classes(), public.class_roster(uuid),
  public.my_assignments(), public.assignment_submissions(uuid), public.dashboard_summary()
  to authenticated, service_role;