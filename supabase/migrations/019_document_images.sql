-- Images inside office documents live in the private "files" bucket under documents/<document id>/.
-- Read/write follows the dokumen module permission, like the other folders (migration 013).
create or replace function public.file_module(p_name text) returns text language sql immutable set search_path = public as $$
  select case split_part(p_name, '/', 1)
    when 'students' then 'siswa'
    when 'teachers' then 'pendidik'
    when 'payments' then 'keuangan'
    when 'documents' then 'dokumen'
  end
$$;
