-- 013: private "files" bucket — access follows the module permission matrix, per folder
--   students/<student id>/…  → siswa      teachers/<teacher id>/… → pendidik
--   payments/<payment id>/…  → keuangan   avatars/<user id>/…     → readable by every signed-in user, written only by that user

update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf']
 where id = 'files';

create or replace function public.file_module(p_name text) returns text language sql immutable set search_path = public as $$
  select case split_part(p_name, '/', 1) when 'students' then 'siswa' when 'teachers' then 'pendidik' when 'payments' then 'keuangan' end
$$;

drop policy if exists files_read on storage.objects;
drop policy if exists files_write on storage.objects;
drop policy if exists files_update on storage.objects;
drop policy if exists files_delete on storage.objects;

create policy files_read on storage.objects for select to authenticated using (
  bucket_id = 'files' and (
    split_part(name, '/', 1) = 'avatars'
    or public.can_read(public.file_module(name))
  )
);
create policy files_write on storage.objects for insert to authenticated with check (
  bucket_id = 'files' and (
    (split_part(name, '/', 1) = 'avatars' and split_part(name, '/', 2) = (select auth.uid())::text)
    or public.can_write(public.file_module(name))
  )
);
create policy files_update on storage.objects for update to authenticated using (
  bucket_id = 'files' and (
    (split_part(name, '/', 1) = 'avatars' and split_part(name, '/', 2) = (select auth.uid())::text)
    or public.can_write(public.file_module(name))
  )
) with check (
  bucket_id = 'files' and (
    (split_part(name, '/', 1) = 'avatars' and split_part(name, '/', 2) = (select auth.uid())::text)
    or public.can_write(public.file_module(name))
  )
);
create policy files_delete on storage.objects for delete to authenticated using (
  bucket_id = 'files' and (
    (split_part(name, '/', 1) = 'avatars' and split_part(name, '/', 2) = (select auth.uid())::text)
    or public.can_write(public.file_module(name))
  )
);
