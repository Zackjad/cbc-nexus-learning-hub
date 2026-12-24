create table public.pending_role_grants (
  email text not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  primary key (email, role)
);
grant all on public.pending_role_grants to service_role;
alter table public.pending_role_grants enable row level security;
-- No policies on purpose: only backend code may read or change this list.

-- Gives a reserved role once the email address is confirmed. Never blocks sign-up.
create or replace function public.apply_pending_role_grants()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is not null and new.email_confirmed_at is not null then
    insert into public.user_roles (user_id, role)
    select new.id, g.role from public.pending_role_grants g where g.email = lower(new.email)
    on conflict (user_id, role) do nothing;
    delete from public.pending_role_grants g where g.email = lower(new.email);
  end if;
  return new;
end;
$$;

revoke execute on function public.apply_pending_role_grants() from public, anon, authenticated;

create trigger on_auth_user_confirmed
  after insert or update of email_confirmed_at on auth.users
  for each row execute function public.apply_pending_role_grants();

insert into public.pending_role_grants (email, role) values ('zackjad34@gmail.com', 'super_admin');