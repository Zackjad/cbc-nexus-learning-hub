create or replace function public.classroom_file_class_id(_name text)
returns uuid language sql immutable set search_path to 'public' as $$
  select case
    when split_part(_name, '/', 1) = 'assignments'
     and split_part(_name, '/', 2) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then split_part(_name, '/', 2)::uuid end
$$;

create or replace function public.can_read_classroom_file(_name text)
returns boolean language sql stable security definer set search_path to 'public' as $$
  select split_part(_name, '/', 1) = (select auth.uid())::text
    or public.is_admin((select auth.uid()))
    or exists (select 1 from public.learning_resources r where r.file_path = _name and r.status = 'approved')
    or coalesce(public.is_class_teacher(public.classroom_file_class_id(_name))
             or public.is_class_member(public.classroom_file_class_id(_name)), false)
$$;

revoke all on function public.can_read_classroom_file(text) from public, anon;
grant execute on function public.can_read_classroom_file(text) to authenticated, service_role;

create policy "Upload classroom files" on storage.objects for insert to authenticated
with check (
  bucket_id = 'classroom-files'
  and ((storage.foldername(name))[1] = (select auth.uid())::text
       or coalesce(public.is_class_teacher(public.classroom_file_class_id(name)), false))
);

create policy "Read permitted classroom files" on storage.objects for select to authenticated
using (bucket_id = 'classroom-files' and (select public.can_read_classroom_file(name)));

create policy "Remove own classroom files" on storage.objects for delete to authenticated
using (
  bucket_id = 'classroom-files'
  and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin((select auth.uid())))
);

create or replace function public.guard_resource_moderation()
returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if auth.uid() is null or public.is_admin(auth.uid()) then return new; end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.moderation_note := null; new.moderated_by := null; new.moderated_at := null;
    new.view_count := 0; new.download_count := 0;
    if new.file_path is not null and new.file_path !~* '^https?://'
       and split_part(new.file_path, '/', 1) <> auth.uid()::text then
      raise exception 'BAD_FILE_PATH';
    end if;
  else
    new.status := old.status;
    new.moderation_note := old.moderation_note; new.moderated_by := old.moderated_by; new.moderated_at := old.moderated_at;
    new.uploader_id := old.uploader_id; new.file_path := old.file_path;
  end if;
  return new;
end;
$$;

create trigger learning_resources_guard before insert or update on public.learning_resources
for each row execute function public.guard_resource_moderation();