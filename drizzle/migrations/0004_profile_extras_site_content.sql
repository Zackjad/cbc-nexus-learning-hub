alter table public.profiles add column bio text, add column avatar_path text;
grant update (bio, avatar_path) on public.profiles to authenticated;

create or replace function public.validate_profile()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.grade is not null and (new.grade < 6 or new.grade > 12) then
    raise exception 'Grade must be between 6 and 12';
  end if;
  if new.avatar_path is not null and new.avatar_path not like new.id::text || '/%' then
    raise exception 'BAD_AVATAR';
  end if;
  new.full_name := left(coalesce(new.full_name, ''), 100);
  new.school := left(new.school, 120);
  new.bio := nullif(left(btrim(coalesce(new.bio, '')), 300), '');
  new.updated_at := now();
  return new;
end;
$$;

-- Who may see a person's profile picture: themselves, administrators, and their class teacher.
create or replace function public.can_view_avatar(_owner text)
returns boolean
language sql stable security definer set search_path = public as $$
  select _owner = (select auth.uid())::text
    or public.is_admin((select auth.uid()))
    or exists (
      select 1 from public.class_members m join public.classes c on c.id = m.class_id
      where m.student_id::text = _owner and c.teacher_id = (select auth.uid())
    )
$$;
revoke execute on function public.can_view_avatar(text) from public, anon;
grant execute on function public.can_view_avatar(text) to authenticated, service_role;

create policy "View permitted profile pictures" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (select public.can_view_avatar((storage.foldername(name))[1])));
create policy "Upload own profile picture" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Remove own profile picture" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop function public.class_roster(uuid);
create function public.class_roster(_class_id uuid)
returns table (student_id uuid, full_name text, grade smallint, joined_at timestamptz, avatar_path text)
language sql stable security definer set search_path = public as $$
  select m.student_id, p.full_name, p.grade, m.joined_at, p.avatar_path
  from public.class_members m join public.profiles p on p.id = m.student_id
  join public.classes c on c.id = m.class_id
  where m.class_id = _class_id and c.teacher_id = (select auth.uid())
  order by p.full_name, m.student_id
$$;
revoke execute on function public.class_roster(uuid) from public, anon;
grant execute on function public.class_roster(uuid) to authenticated, service_role;

create table public.site_settings (
  id boolean primary key default true check (id),
  about_intro text not null check (char_length(about_intro) between 1 and 600),
  about_vision text not null check (char_length(about_vision) between 1 and 2000),
  developer_bio text not null check (char_length(developer_bio) between 1 and 1000)
);
grant select on public.site_settings to anon, authenticated;
grant update (about_intro, about_vision, developer_bio) on public.site_settings to authenticated;
grant all on public.site_settings to service_role;
alter table public.site_settings enable row level security;
create policy "Anyone reads site text" on public.site_settings for select to anon, authenticated using (true);
create policy "Admins edit site text" on public.site_settings for update to authenticated
  using ((select public.is_admin((select auth.uid()))))
  with check ((select public.is_admin((select auth.uid()))));

insert into public.site_settings (about_intro, about_vision, developer_bio) values (
  'CBC NEXUS is a complete digital learning ecosystem that connects students, teachers and educational institutions through modern technology.',
  'To make learning more accessible, interactive and personalised for Kenyan learners in Grades 6 to 12. CBC NEXUS is not simply a website containing learning materials: it is a place where students learn, teachers teach and assess, and administrators manage.',
  'A passionate technology enthusiast, dedicated to building innovative solutions through digital education and technology.'
);

create table public.support_links (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('email', 'phone', 'whatsapp', 'website')),
  label text not null check (char_length(label) between 1 and 60),
  value text not null check (char_length(value) between 3 and 200),
  created_at timestamptz not null default now(),
  constraint support_links_value_matches_kind check (
    (kind = 'email' and value ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
    or (kind in ('phone', 'whatsapp') and value ~ '^\+?[0-9 ]{7,20}$')
    or (kind = 'website' and value ~ '^https://[^[:space:]]+$')
  )
);
grant select on public.support_links to anon, authenticated;
grant insert, delete on public.support_links to authenticated;
grant all on public.support_links to service_role;
alter table public.support_links enable row level security;
create policy "Anyone reads support links" on public.support_links for select to anon, authenticated using (true);
create policy "Admins add support links" on public.support_links for insert to authenticated
  with check ((select public.is_admin((select auth.uid()))));
create policy "Admins remove support links" on public.support_links for delete to authenticated
  using ((select public.is_admin((select auth.uid()))));