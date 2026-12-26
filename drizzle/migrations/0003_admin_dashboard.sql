create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  action text not null check (action in ('admin_granted', 'admin_removed')),
  target_id uuid,
  created_at timestamptz not null default now()
);
create index admin_audit_log_created_idx on public.admin_audit_log (created_at desc, id);
grant all on public.admin_audit_log to service_role;
alter table public.admin_audit_log enable row level security;
-- No policies on purpose: written by admin_set_admin() and read through admin_activity() only.

create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  today date := (now() at time zone 'Africa/Nairobi')::date;
begin
  if public.is_admin(auth.uid()) is not true then raise exception 'NOT_ALLOWED'; end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'students', (select count(*) from public.profiles where account_type = 'student'),
    'teachers', (select count(*) from public.profiles where account_type = 'teacher'),
    'admins', (select count(distinct user_id) from public.user_roles),
    'classes', (select count(*) from public.classes),
    'lessons', (select count(*) from public.lessons),
    'assignments', (select count(*) from public.assignments),
    'submissions', (select count(*) from public.submissions),
    'marked', (select count(*) from public.submissions where level is not null),
    'signups', (
      select jsonb_agg(jsonb_build_object('day', to_char(d.day, 'YYYY-MM-DD'), 'count', coalesce(s.n, 0)) order by d.day)
      from (select generate_series(today - 29, today, interval '1 day')::date as day) d
      left join (
        select (p.created_at at time zone 'Africa/Nairobi')::date as day, count(*) as n
        from public.profiles p
        where p.created_at >= (today - 30)::timestamp at time zone 'Africa/Nairobi'
        group by 1
      ) s on s.day = d.day
    )
  );
end;
$$;

create or replace function public.admin_list_users(_search text, _type text, _limit integer, _offset integer)
returns table (id uuid, full_name text, email text, account_type public.account_type, grade smallint,
               school text, created_at timestamptz, roles public.app_role[], total bigint)
language sql stable security definer set search_path = public as $$
  with q as (
    select '%' || replace(replace(replace(btrim(coalesce(_search, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
  )
  select p.id, p.full_name, p.email, p.account_type, p.grade, p.school, p.created_at,
         coalesce((select array_agg(r.role order by r.role) from public.user_roles r where r.user_id = p.id),
                  '{}'::public.app_role[]),
         count(*) over ()
  from public.profiles p, q
  where public.is_admin((select auth.uid()))
    and (q.pattern = '%%' or p.full_name ilike q.pattern or p.email ilike q.pattern)
    and (coalesce(_type, '') = ''
         or (_type = 'none' and p.account_type is null)
         or p.account_type::text = _type)
  order by p.created_at desc, p.id
  limit least(greatest(coalesce(_limit, 25), 1), 100)
  offset greatest(coalesce(_offset, 0), 0)
$$;

create or replace function public.admin_list_classes(_search text, _limit integer, _offset integer)
returns table (id uuid, name text, subject text, grade smallint, teacher_name text, teacher_email text,
               student_count integer, lesson_count integer, assignment_count integer,
               created_at timestamptz, total bigint)
language sql stable security definer set search_path = public as $$
  with q as (
    select '%' || replace(replace(replace(btrim(coalesce(_search, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
  )
  select c.id, c.name, c.subject, c.grade, p.full_name, p.email,
         (select count(*) from public.class_members m where m.class_id = c.id)::integer,
         (select count(*) from public.lessons l where l.class_id = c.id)::integer,
         (select count(*) from public.assignments a where a.class_id = c.id)::integer,
         c.created_at,
         count(*) over ()
  from public.classes c join public.profiles p on p.id = c.teacher_id, q
  where public.is_admin((select auth.uid()))
    and (q.pattern = '%%' or c.name ilike q.pattern or c.subject ilike q.pattern or p.full_name ilike q.pattern)
  order by c.created_at desc, c.id
  limit least(greatest(coalesce(_limit, 25), 1), 100)
  offset greatest(coalesce(_offset, 0), 0)
$$;

-- Only a super administrator may give or remove administrator access, and never for their own account.
create or replace function public.admin_set_admin(_user_id uuid, _make_admin boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  changed integer;
begin
  if uid is null or public.has_role(uid, 'super_admin') is not true then raise exception 'NOT_ALLOWED'; end if;
  if _user_id is null or _make_admin is null then raise exception 'BAD_REQUEST'; end if;
  if _user_id = uid then raise exception 'OWN_ACCOUNT'; end if;
  if not exists (select 1 from public.profiles p where p.id = _user_id) then raise exception 'USER_NOT_FOUND'; end if;
  if _make_admin then
    insert into public.user_roles (user_id, role) values (_user_id, 'admin') on conflict (user_id, role) do nothing;
  else
    delete from public.user_roles r where r.user_id = _user_id and r.role = 'admin';
  end if;
  get diagnostics changed = row_count;
  if changed > 0 then
    insert into public.admin_audit_log (actor_id, action, target_id)
    values (uid, case when _make_admin then 'admin_granted' else 'admin_removed' end, _user_id);
  end if;
end;
$$;

create or replace function public.admin_activity(_limit integer)
returns table (id uuid, action text, actor_name text, target_name text, target_email text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select l.id, l.action, a.full_name, t.full_name, t.email, l.created_at
  from public.admin_audit_log l
  left join public.profiles a on a.id = l.actor_id
  left join public.profiles t on t.id = l.target_id
  where public.is_admin((select auth.uid()))
  order by l.created_at desc, l.id
  limit least(greatest(coalesce(_limit, 10), 1), 50)
$$;

revoke execute on function
  public.admin_overview(), public.admin_list_users(text, text, integer, integer),
  public.admin_list_classes(text, integer, integer), public.admin_set_admin(uuid, boolean),
  public.admin_activity(integer)
  from public, anon;
grant execute on function
  public.admin_overview(), public.admin_list_users(text, text, integer, integer),
  public.admin_list_classes(text, integer, integer), public.admin_set_admin(uuid, boolean),
  public.admin_activity(integer)
  to authenticated, service_role;