-- CGI Console — core schema, roles, permissions, audit
create extension if not exists pgcrypto;

-- ===== profiles & permissions =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  full_name text not null,
  role text not null check (role in ('pimpinan','akademik','operasional')),
  title text,
  must_change_password boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.permissions (
  role text not null,
  module text not null,
  can_read boolean not null default false,
  can_write boolean not null default false,
  primary key (role, module)
);

insert into public.permissions(role, module, can_read, can_write) values
 -- pimpinan (Dimas)
 ('pimpinan','dashboard',true,true),('pimpinan','ppdb',true,true),('pimpinan','siswa',true,true),('pimpinan','pendidik',true,true),
 ('pimpinan','jadwal',true,false),('pimpinan','lokasi',true,true),('pimpinan','akademik',true,false),('pimpinan','ujian',true,false),
 ('pimpinan','keuangan',true,true),('pimpinan','honor',true,true),('pimpinan','layanan',true,true),('pimpinan','tu',true,true),
 ('pimpinan','dokumen',true,true),('pimpinan','mutu',true,true),('pimpinan','pengaturan',true,true),
 -- akademik (Viqqi)
 ('akademik','dashboard',true,true),('akademik','ppdb',true,false),('akademik','siswa',true,true),('akademik','pendidik',true,true),
 ('akademik','jadwal',true,true),('akademik','lokasi',true,false),('akademik','akademik',true,true),('akademik','ujian',true,true),
 ('akademik','keuangan',false,false),('akademik','honor',true,false),('akademik','layanan',true,true),('akademik','tu',true,true),
 ('akademik','dokumen',true,true),('akademik','mutu',true,true),('akademik','pengaturan',true,false),
 -- operasional (Mavra)
 ('operasional','dashboard',true,true),('operasional','ppdb',true,true),('operasional','siswa',true,true),('operasional','pendidik',true,true),
 ('operasional','jadwal',true,true),('operasional','lokasi',true,true),('operasional','akademik',true,false),('operasional','ujian',true,true),
 ('operasional','keuangan',true,true),('operasional','honor',true,true),('operasional','layanan',true,true),('operasional','tu',true,true),
 ('operasional','dokumen',true,true),('operasional','mutu',true,true),('operasional','pengaturan',true,false);

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.can_read(p_module text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select can_read from public.permissions where role = public.my_role() and module = p_module), false)
$$;

create or replace function public.can_write(p_module text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select can_write from public.permissions where role = public.my_role() and module = p_module), false)
$$;

alter table public.profiles enable row level security;
alter table public.permissions enable row level security;
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and role = (select p.role from public.profiles p where p.id = auth.uid()));
create policy permissions_read on public.permissions for select to authenticated using (true);

-- ===== audit =====
create table public.audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor uuid default auth.uid(),
  actor_name text,
  table_name text not null,
  record_id uuid,
  action text not null,
  changes jsonb
);
alter table public.audit_log enable row level security;
create policy audit_read on public.audit_log for select to authenticated using (true);

create or replace function public.tg_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_changes jsonb; v_id uuid;
begin
  if tg_op = 'INSERT' then v_changes := to_jsonb(new); v_id := new.id;
  elsif tg_op = 'UPDATE' then
    select jsonb_object_agg(k, jsonb_build_object('dari', to_jsonb(old)->k, 'ke', to_jsonb(new)->k))
      into v_changes from jsonb_object_keys(to_jsonb(new)) k
      where k not in ('updated_at','content','html') and (to_jsonb(old)->k) is distinct from (to_jsonb(new)->k);
    if v_changes is null then return new; end if;
    v_id := new.id;
  else v_changes := to_jsonb(old); v_id := old.id;
  end if;
  insert into public.audit_log(actor, actor_name, table_name, record_id, action, changes)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()), tg_table_name, v_id, lower(tg_op), v_changes);
  return coalesce(new, old);
end $$;

create or replace function public.tg_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); new.updated_by := auth.uid(); return new; end $$;

-- helper to add standard columns, RLS and triggers
create or replace function public.setup_table(p_table text, p_module text) returns void
language plpgsql as $$
begin
  execute format('alter table public.%I add column if not exists created_at timestamptz not null default now(),
    add column if not exists updated_at timestamptz not null default now(),
    add column if not exists created_by uuid default auth.uid(),
    add column if not exists updated_by uuid,
    add column if not exists deleted_at timestamptz,
    add column if not exists is_demo boolean not null default false', p_table);
  execute format('alter table public.%I enable row level security', p_table);
  execute format('create policy %I on public.%I for select to authenticated using (public.can_read(%L))', p_table||'_r', p_table, p_module);
  execute format('create policy %I on public.%I for insert to authenticated with check (public.can_write(%L))', p_table||'_i', p_table, p_module);
  execute format('create policy %I on public.%I for update to authenticated using (public.can_write(%L)) with check (public.can_write(%L))', p_table||'_u', p_table, p_module, p_module);
  execute format('create policy %I on public.%I for delete to authenticated using (public.can_write(%L))', p_table||'_d', p_table, p_module);
  execute format('create trigger %I before update on public.%I for each row execute function public.tg_touch()', p_table||'_touch', p_table);
  execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.tg_audit()', p_table||'_audit', p_table);
end $$;

-- ===== master: terms & locations =====
create table public.academic_terms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  start_date date not null,
  mid_date date,
  end_date date not null,
  is_active boolean not null default false
);
select public.setup_table('academic_terms','pengaturan');
-- everyone may read terms (needed by academic & finance modules)
create policy academic_terms_r_all on public.academic_terms for select to authenticated using (true);

create table public.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'learning_center' check (kind in ('learning_center','pkbm','approved_centre','venue','kantor')),
  city text,
  address text,
  capacity int,
  pic_name text,
  phone text,
  maps_url text,
  is_active boolean not null default true,
  notes text
);
select public.setup_table('locations','lokasi');
create policy locations_r_all on public.locations for select to authenticated using (true);

-- ===== people =====
create sequence public.teacher_code_seq;
create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  code text unique default ('T-' || lpad(nextval('public.teacher_code_seq')::text, 3, '0')),
  full_name text not null,
  gender text check (gender in ('L','P')),
  phone text,
  email text,
  city text,
  education text,
  subjects text,
  levels text,
  teaching_modes text,
  rate_level text,
  rate_per_hour numeric(12,0),
  microteaching_score numeric(5,1),
  stifin_type text,
  contract_no text,
  contract_start date,
  contract_end date,
  availability text,
  background_check boolean not null default false,
  status text not null default 'aktif' check (status in ('calon','aktif','cuti','nonaktif')),
  notes text
);
select public.setup_table('teachers','pendidik');
create policy teachers_r_all on public.teachers for select to authenticated using (true);

create table public.fee_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  learning_mode text not null check (learning_mode in ('online','hybrid','onsite')),
  venue_type text check (venue_type in ('learning_center','home','flexible','online')),
  location_id uuid references public.locations(id),
  sessions_per_week int,
  price_per_month numeric(14,0) not null default 0,
  registration_fee numeric(14,0) not null default 0,
  is_active boolean not null default true,
  notes text
);
select public.setup_table('fee_plans','keuangan');
create policy fee_plans_r_all on public.fee_plans for select to authenticated using (true);

create sequence public.nis_seq;
create table public.students (
  id uuid primary key default gen_random_uuid(),
  nis text unique default ('CGI-' || to_char(now(),'YY') || lpad(nextval('public.nis_seq')::text, 4, '0')),
  full_name text not null,
  nickname text,
  gender text check (gender in ('L','P')),
  birth_place text,
  birth_date date,
  phase text check (phase in ('Fondasi','Primary','Lower Secondary','Upper Secondary','Pre-University')),
  year_level text,
  learning_mode text check (learning_mode in ('online','hybrid','onsite')),
  venue_type text check (venue_type in ('learning_center','home','flexible','online')),
  location_id uuid references public.locations(id),
  pkbm_id uuid references public.locations(id),
  fee_plan_id uuid references public.fee_plans(id),
  city text,
  address text,
  stifin_type text check (stifin_type in ('Sensing','Thinking','Intuiting','Feeling','Insting')),
  stifin_drive text check (stifin_drive in ('introvert','extrovert')),
  interests text,
  nisn text,
  status text not null default 'aktif' check (status in ('calon','aktif','cuti','lulus','keluar')),
  join_date date default current_date,
  guardian_name text,
  guardian_relation text,
  guardian_phone text,
  guardian_email text,
  guardian2_name text,
  guardian2_phone text,
  emergency_contact text,
  allergies text,
  special_needs text,
  pickup_code text,
  homeroom_teacher_id uuid references public.teachers(id),
  notes text
);
select public.setup_table('students','siswa');

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  received_at date not null default current_date,
  parent_name text not null,
  phone text,
  email text,
  child_name text,
  child_age int,
  phase_interest text,
  mode_interest text check (mode_interest in ('online','hybrid','onsite')),
  city text,
  source text,
  stage text not null default 'lead' check (stage in ('lead','konsultasi','tes_stifin','asesmen','plp','aktif','batal')),
  pic text,
  next_followup date,
  lost_reason text,
  student_id uuid references public.students(id),
  notes text
);
select public.setup_table('leads','ppdb');
