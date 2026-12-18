-- setup_table: future tables get the faster (select …) policy form
create or replace function public.setup_table(p_table text, p_module text) returns void language plpgsql set search_path = public as $$
begin
  execute format('alter table public.%I add column if not exists created_at timestamptz not null default now(),
    add column if not exists updated_at timestamptz not null default now(),
    add column if not exists created_by uuid default auth.uid(),
    add column if not exists updated_by uuid,
    add column if not exists deleted_at timestamptz,
    add column if not exists is_demo boolean not null default false', p_table);
  execute format('alter table public.%I enable row level security', p_table);
  execute format('create policy %I on public.%I for select to authenticated using ((select public.can_read(%L)))', p_table||'_r', p_table, p_module);
  execute format('create policy %I on public.%I for insert to authenticated with check ((select public.can_write(%L)))', p_table||'_i', p_table, p_module);
  execute format('create policy %I on public.%I for update to authenticated using ((select public.can_write(%L))) with check ((select public.can_write(%L)))', p_table||'_u', p_table, p_module, p_module);
  execute format('create policy %I on public.%I for delete to authenticated using ((select public.can_write(%L)))', p_table||'_d', p_table, p_module);
  execute format('create trigger %I before update on public.%I for each row execute function public.tg_touch()', p_table||'_touch', p_table);
  execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.tg_audit()', p_table||'_audit', p_table);
end $$;

-- ---------- portal roles, photos ----------
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('pimpinan','akademik','operasional','manager','admin_akademik','admin_keuangan','pendidik','orang_tua'));
alter table public.profiles
  add column if not exists avatar_path text,
  add column if not exists teacher_id uuid references public.teachers(id),
  add column if not exists student_ids uuid[] not null default '{}',
  add column if not exists last_seen_at timestamptz;
insert into public.roles(role, label, description, sort) values
 ('pendidik','Pendidik (portal)','Melihat jadwal sendiri, mengisi absensi & catatan sesi',7),
 ('orang_tua','Orang tua (portal)','Melihat jadwal, kehadiran, tagihan & laporan anaknya saja',8)
on conflict (role) do nothing;
insert into public.permissions(role, module, can_read, can_write)
select r, m.module, false, false from (values ('pendidik'),('orang_tua')) v(r), (select distinct module from public.permissions) m
on conflict (role, module) do nothing;
-- profile owners may update their own avatar
alter table public.students add column if not exists photo_path text;
alter table public.teachers add column if not exists photo_path text, add column if not exists availability_grid jsonb not null default '{}'::jsonb;
alter table public.payments add column if not exists proof_path text;

-- ---------- To Do (personal & shared, Microsoft To Do style) ----------
create table if not exists public.todos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  notes text,
  list_name text not null default 'Tugas',
  shared boolean not null default false,
  important boolean not null default false,
  my_day date,
  due_date date,
  due_time time,
  remind_at timestamptz,
  repeat text check (repeat in ('harian','mingguan','bulanan','hari_kerja')),
  steps jsonb not null default '[]'::jsonb,
  assigned_to uuid references public.profiles(id),
  done_at timestamptz,
  done_by uuid,
  sort double precision not null default extract(epoch from now()),
  owner uuid not null default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  deleted_at timestamptz,
  is_demo boolean not null default false
);
alter table public.todos enable row level security;
create policy todos_r on public.todos for select to authenticated using (owner = (select auth.uid()) or shared or assigned_to = (select auth.uid()));
create policy todos_i on public.todos for insert to authenticated with check (owner = (select auth.uid()) and (select public.my_role()) is not null);
create policy todos_u on public.todos for update to authenticated using (owner = (select auth.uid()) or shared or assigned_to = (select auth.uid())) with check (owner = (select auth.uid()) or shared or assigned_to = (select auth.uid()));
create policy todos_d on public.todos for delete to authenticated using (owner = (select auth.uid()) or (shared and (select public.my_role()) = 'pimpinan'));
create trigger todos_touch before update on public.todos for each row execute function public.tg_touch();
create trigger todos_audit after insert or update or delete on public.todos for each row execute function public.tg_audit();
create index if not exists todos_owner_idx on public.todos(owner) where deleted_at is null;
create index if not exists todos_due_idx on public.todos(due_date) where deleted_at is null;
create index if not exists todos_assigned_idx on public.todos(assigned_to);

-- ---------- Learning Center rooms & bookings ----------
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations(id),
  name text not null, capacity int, facilities text, is_active boolean not null default true
);
select public.setup_table('rooms', 'lokasi');
create table if not exists public.room_bookings (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id),
  starts_at timestamptz not null, ends_at timestamptz not null check (ends_at > starts_at),
  purpose text not null, booked_for text, session_id uuid references public.sessions(id), participants int, status text not null default 'terjadwal' check (status in ('terjadwal','selesai','batal'))
);
select public.setup_table('room_bookings', 'lokasi');
create index if not exists rooms_location_idx on public.rooms(location_id);
create index if not exists room_bookings_room_idx on public.room_bookings(room_id, starts_at);
create index if not exists room_bookings_session_idx on public.room_bookings(session_id);
create or replace function public.tg_room_clash() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status <> 'batal' and new.deleted_at is null and exists (
    select 1 from public.room_bookings b where b.room_id = new.room_id and b.id <> new.id and b.status <> 'batal' and b.deleted_at is null
      and tstzrange(b.starts_at, b.ends_at) && tstzrange(new.starts_at, new.ends_at)) then
    raise exception 'Ruang sudah dipakai pada jam tersebut';
  end if;
  return new;
end $$;
create trigger room_bookings_clash before insert or update on public.room_bookings for each row execute function public.tg_room_clash();

-- ---------- saved list views ----------
create table if not exists public.saved_views (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references public.profiles(id),
  res_key text not null, name text not null, query text not null default '', shared boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.saved_views enable row level security;
create policy sv_r on public.saved_views for select to authenticated using (owner = (select auth.uid()) or shared);
create policy sv_w on public.saved_views for all to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create index if not exists saved_views_owner_idx on public.saved_views(owner);

-- ---------- activity: logins & presence ----------
create or replace function public.log_activity(p_action text, p_detail jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  if p_action not in ('login','logout','export','import','print','open_document') then raise exception 'aksi tidak dikenal'; end if;
  insert into public.audit_log(actor, actor_name, table_name, record_id, action, changes)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()), 'sesi', null, p_action, p_detail);
  update public.profiles set last_seen_at = now() where id = auth.uid();
end $$;
revoke execute on function public.log_activity(text, jsonb) from public, anon;
grant execute on function public.log_activity(text, jsonb) to authenticated;

-- ---------- public online registration (PPDB) ----------
create or replace function public.public_register(p jsonb) returns text language plpgsql security definer set search_path = public as $$
declare v_phone text := left(trim(coalesce(p->>'phone','')), 20);
begin
  if coalesce(p->>'website','') <> '' then return 'ok'; end if; -- honeypot for bots
  if length(trim(coalesce(p->>'parent_name',''))) < 3 or length(trim(coalesce(p->>'child_name',''))) < 2 or length(regexp_replace(v_phone, '\D', '', 'g')) < 9 then
    raise exception 'Nama orang tua, nama anak, dan nomor WhatsApp wajib diisi';
  end if;
  if (select count(*) from public.leads where phone = v_phone and created_at > now() - interval '1 day') >= 3 then
    raise exception 'Pendaftaran dari nomor ini sudah kami terima. Tim kami akan menghubungi Anda.';
  end if;
  insert into public.leads(received_at, parent_name, phone, email, child_name, child_age, phase_interest, mode_interest, city, source, stage, notes, created_by)
  values (current_date, left(trim(p->>'parent_name'), 120), v_phone, nullif(left(trim(coalesce(p->>'email','')), 120), ''),
    left(trim(p->>'child_name'), 120), nullif(p->>'child_age','')::int,
    case when p->>'phase_interest' in ('Fondasi','Primary','Lower Secondary','Upper Secondary','Pre-University') then p->>'phase_interest' end,
    case when p->>'mode_interest' in ('online','hybrid','onsite') then p->>'mode_interest' end,
    nullif(left(trim(coalesce(p->>'city','')), 80), ''), 'Website', 'lead', nullif(left(coalesce(p->>'notes',''), 1000), ''), null);
  return 'ok';
end $$;
revoke execute on function public.public_register(jsonb) from public;
grant execute on function public.public_register(jsonb) to anon, authenticated;

-- ---------- teacher portal ----------
create or replace function public.teacher_sessions(p_from timestamptz, p_to timestamptz) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x.starts_at), '[]'::jsonb) from (
    select s.id, s.subject, s.kind, s.mode, s.status, s.attendance, s.starts_at, s.ends_at, s.topic, s.notes, s.meeting_link, s.venue_note,
      st.full_name student, st.nickname, l.name location
    from public.sessions s join public.profiles p on p.id = auth.uid() and p.role = 'pendidik' and p.is_active
    left join public.students st on st.id = s.student_id left join public.locations l on l.id = s.location_id
    where s.teacher_id = p.teacher_id and s.deleted_at is null and s.starts_at >= p_from and s.starts_at < p_to) x
$$;
create or replace function public.teacher_mark(p_session uuid, p_attendance text, p_topic text, p_notes text) returns void
language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  select teacher_id into t from public.profiles where id = auth.uid() and role = 'pendidik' and is_active;
  if t is null or not exists (select 1 from public.sessions where id = p_session and teacher_id = t) then raise exception 'Bukan sesi Anda'; end if;
  if p_attendance not in ('hadir','izin','sakit','alpa','batal_pendidik') then raise exception 'Status absensi tidak dikenal'; end if;
  update public.sessions set attendance = p_attendance, status = case when p_attendance = 'batal_pendidik' then 'batal' else 'selesai' end,
    topic = coalesce(nullif(p_topic, ''), topic), notes = coalesce(nullif(p_notes, ''), notes) where id = p_session;
end $$;

-- ---------- parent portal ----------
create or replace function public.parent_overview() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'student', jsonb_build_object('id', s.id, 'full_name', s.full_name, 'nickname', s.nickname, 'phase', s.phase, 'year_level', s.year_level, 'learning_mode', s.learning_mode, 'stifin_type', s.stifin_type, 'stifin_drive', s.stifin_drive, 'photo_path', s.photo_path),
    'sessions', (select coalesce(jsonb_agg(x order by x.starts_at), '[]') from (select ss.id, ss.subject, ss.starts_at, ss.ends_at, ss.mode, ss.status, ss.attendance, ss.topic, ss.meeting_link, t.full_name teacher
        from public.sessions ss left join public.teachers t on t.id = ss.teacher_id where ss.student_id = s.id and ss.deleted_at is null and ss.starts_at >= now() - interval '30 days' and ss.starts_at < now() + interval '30 days') x),
    'invoices', (select coalesce(jsonb_agg(x order by x.period_month desc), '[]') from (select i.id, i.number, i.period_month, i.description, i.total, i.paid, i.due_date, i.status from public.invoices i where i.student_id = s.id and i.deleted_at is null and i.status <> 'batal' limit 24) x),
    'reports', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]') from (select r.id, r.period, r.status, r.created_at, at.name term from public.reports r left join public.academic_terms at on at.id = r.term_id where r.student_id = s.id and r.deleted_at is null and r.status in ('final','terkirim')) x)
  )), '[]'::jsonb)
  from public.students s join public.profiles p on p.id = auth.uid() and p.role = 'orang_tua' and p.is_active
  where s.id = any(p.student_ids) and s.deleted_at is null
$$;
revoke execute on function public.teacher_sessions(timestamptz, timestamptz), public.teacher_mark(uuid, text, text, text), public.parent_overview() from public, anon;
grant execute on function public.teacher_sessions(timestamptz, timestamptz), public.teacher_mark(uuid, text, text, text), public.parent_overview() to authenticated;

-- admin_update_user: also link portal accounts
create or replace function public.admin_link_portal(p_id uuid, p_teacher uuid, p_students uuid[]) returns void language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'pimpinan' then raise exception 'Hanya Pimpinan'; end if;
  update public.profiles set teacher_id = p_teacher, student_ids = coalesce(p_students, '{}') where id = p_id;
end $$;
revoke execute on function public.admin_link_portal(uuid, uuid, uuid[]) from public, anon;
grant execute on function public.admin_link_portal(uuid, uuid, uuid[]) to authenticated;

-- avatars & photos live in the private "files" bucket under avatars/, students/, teachers/, payments/
