-- More roles (3 school admins, one of them a manager) + user management by pimpinan
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('pimpinan','akademik','operasional','manager','admin_akademik','admin_keuangan'));
alter table public.profiles add column if not exists is_active boolean not null default true;

create table if not exists public.roles (
  role text primary key,
  label text not null,
  description text,
  sort int
);
alter table public.roles enable row level security;
create policy roles_read on public.roles for select to authenticated using (true);
insert into public.roles(role, label, description, sort) values
 ('pimpinan','Pimpinan','Pendiri — business development, keuangan, persetujuan',1),
 ('akademik','Kepala Bidang Akademik','Pendiri — kurikulum, pendidik, penilaian',2),
 ('operasional','Kepala Operasional','Pendiri — operasional & manajemen internal',3),
 ('manager','Manager Sekolah','Admin — mengelola operasional harian lintas modul',4),
 ('admin_akademik','Admin Akademik','Admin — jadwal, absensi, input nilai, ujian',5),
 ('admin_keuangan','Admin Keuangan & TU','Admin — tagihan, pembayaran, kas (tanpa persetujuan), surat, inventaris',6)
on conflict (role) do nothing;

insert into public.permissions(role, module, can_read, can_write)
select r, m, rd, wr from (values
 -- manager
 ('manager','dashboard',true,true),('manager','ppdb',true,true),('manager','siswa',true,true),('manager','pendidik',true,true),
 ('manager','jadwal',true,true),('manager','lokasi',true,true),('manager','akademik',true,false),('manager','ujian',true,true),
 ('manager','keuangan',true,false),('manager','honor',true,false),('manager','layanan',true,true),('manager','tu',true,true),
 ('manager','dokumen',true,true),('manager','mutu',true,true),('manager','pengaturan',true,false),
 -- admin akademik
 ('admin_akademik','dashboard',true,false),('admin_akademik','ppdb',true,false),('admin_akademik','siswa',true,false),('admin_akademik','pendidik',true,false),
 ('admin_akademik','jadwal',true,true),('admin_akademik','lokasi',true,false),('admin_akademik','akademik',true,true),('admin_akademik','ujian',true,true),
 ('admin_akademik','keuangan',false,false),('admin_akademik','honor',false,false),('admin_akademik','layanan',true,false),('admin_akademik','tu',false,false),
 ('admin_akademik','dokumen',true,true),('admin_akademik','mutu',false,false),('admin_akademik','pengaturan',true,false),
 -- admin keuangan & TU
 ('admin_keuangan','dashboard',true,false),('admin_keuangan','ppdb',true,false),('admin_keuangan','siswa',true,false),('admin_keuangan','pendidik',true,false),
 ('admin_keuangan','jadwal',true,false),('admin_keuangan','lokasi',true,false),('admin_keuangan','akademik',false,false),('admin_keuangan','ujian',true,false),
 ('admin_keuangan','keuangan',true,true),('admin_keuangan','honor',true,true),('admin_keuangan','layanan',true,true),('admin_keuangan','tu',true,true),
 ('admin_keuangan','dokumen',true,true),('admin_keuangan','mutu',false,false),('admin_keuangan','pengaturan',true,false)
) v(r, m, rd, wr)
on conflict (role, module) do nothing;

-- pimpinan can edit the permission matrix (but never its own pengaturan row, to avoid lock-out)
create policy permissions_write on public.permissions for update to authenticated
  using (public.my_role() = 'pimpinan') with check (public.my_role() = 'pimpinan' and not (role = 'pimpinan' and module = 'pengaturan'));

-- deactivated users lose all access
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.admin_create_user(p_username text, p_full_name text, p_role text, p_title text, p_password text)
returns uuid language plpgsql security definer set search_path = public, auth, extensions as $$
declare v_id uuid := gen_random_uuid(); v_email text;
begin
  if public.my_role() is distinct from 'pimpinan' then raise exception 'Hanya Pimpinan yang dapat membuat akun'; end if;
  if p_username !~ '^[a-z0-9._-]{3,32}$' then raise exception 'Username hanya huruf kecil, angka, titik, minus (3–32 karakter)'; end if;
  if length(p_password) < 10 then raise exception 'Password minimal 10 karakter'; end if;
  if not exists (select 1 from public.roles where role = p_role) then raise exception 'Peran tidak dikenal'; end if;
  v_email := p_username || '@cgi-sms.local';
  if exists (select 1 from auth.users where email = v_email) then raise exception 'Username sudah dipakai'; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email, crypt(p_password, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('username', p_username), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
  insert into public.profiles (id, username, full_name, role, title) values (v_id, p_username, p_full_name, p_role, nullif(p_title,''));
  insert into public.audit_log(actor, actor_name, table_name, record_id, action, changes)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()), 'profiles', v_id, 'insert', jsonb_build_object('username', p_username, 'role', p_role));
  return v_id;
end $$;

create or replace function public.admin_update_user(p_id uuid, p_full_name text, p_role text, p_title text, p_active boolean, p_new_password text default null)
returns void language plpgsql security definer set search_path = public, auth, extensions as $$
begin
  if public.my_role() is distinct from 'pimpinan' then raise exception 'Hanya Pimpinan yang dapat mengubah akun'; end if;
  if p_id = auth.uid() and (p_role <> 'pimpinan' or not p_active) then raise exception 'Tidak dapat menurunkan peran atau menonaktifkan akun sendiri'; end if;
  update public.profiles set full_name = p_full_name, role = p_role, title = nullif(p_title,''), is_active = p_active where id = p_id;
  update auth.users set banned_until = case when p_active then null else 'infinity'::timestamptz end where id = p_id;
  if p_new_password is not null and length(p_new_password) > 0 then
    if length(p_new_password) < 10 then raise exception 'Password minimal 10 karakter'; end if;
    update auth.users set encrypted_password = crypt(p_new_password, gen_salt('bf')), updated_at = now() where id = p_id;
    update public.profiles set must_change_password = true where id = p_id;
  end if;
  insert into public.audit_log(actor, actor_name, table_name, record_id, action, changes)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()), 'profiles', p_id, 'update',
    jsonb_build_object('role', p_role, 'aktif', p_active, 'reset_password', p_new_password is not null and length(p_new_password) > 0));
end $$;

revoke execute on function public.admin_create_user(text,text,text,text,text) from anon;
revoke execute on function public.admin_update_user(uuid,text,text,text,boolean,text) from anon;
