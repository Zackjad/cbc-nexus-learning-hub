create type public.account_type as enum ('student', 'teacher');
create type public.app_role as enum ('admin', 'super_admin');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  account_type public.account_type,
  grade smallint,
  school text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_created_at_idx on public.profiles (created_at desc, id);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

grant select on public.profiles to authenticated;
grant update (full_name, account_type, grade, school) on public.profiles to authenticated;
grant all on public.profiles to service_role;
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- True for administrators and super administrators.
create or replace function public.is_admin(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin', 'super_admin'))
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
revoke execute on function public.is_admin(uuid) from public, anon;
grant execute on function public.is_admin(uuid) to authenticated, service_role;

create policy "Read own profile or all as admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin((select auth.uid()))));

create policy "Update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Read own roles or all as admin" on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin((select auth.uid()))));

-- Grade must stay within the supported range.
create or replace function public.validate_profile()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.grade is not null and (new.grade < 6 or new.grade > 12) then
    raise exception 'Grade must be between 6 and 12';
  end if;
  new.full_name := left(coalesce(new.full_name, ''), 100);
  new.school := left(new.school, 120);
  new.updated_at := now();
  return new;
end;
$$;

create trigger profiles_validate
  before insert or update on public.profiles
  for each row execute function public.validate_profile();

-- Creates the profile from what the person entered at sign-up. Never fails sign-up on bad input.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  t text := meta ->> 'account_type';
  g text := meta ->> 'grade';
begin
  insert into public.profiles (id, email, full_name, account_type, grade, school)
  values (
    new.id,
    new.email,
    coalesce(meta ->> 'full_name', meta ->> 'name', ''),
    case when t in ('student', 'teacher') then t::public.account_type end,
    case when t = 'student' and g ~ '^[0-9]{1,2}$' and g::int between 6 and 12 then g::smallint end,
    case when t = 'teacher' then nullif(trim(meta ->> 'school'), '') end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();