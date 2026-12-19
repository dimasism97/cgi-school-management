-- 016: read-only portals for teachers & parents, schedule feed for PDFs, public schedule share links.
-- Portals only read: everything goes through security-definer functions that check who is asking.

-- ---------- portals are one-way: teachers no longer write sessions from the portal ----------
revoke execute on function public.teacher_mark(uuid, text, text, text) from authenticated;

-- ---------- schedule rows (internal) ----------
-- scope: {"kind":"siswa","id":…} | {"kind":"pendidik","id":…} | {"kind":"semua"}
--        | {"kind":"kelompok","location_id"?,"phase"?,"year_level"?,"learning_mode"?,"student_ids"?:[…],"label"?}
-- p_public hides private details (meeting links, home venues, attendance, notes).
create or replace function public._schedule_rows(p_scope jsonb, p_from timestamptz, p_to timestamptz, p_public boolean)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  k text := coalesce(p_scope->>'kind', 'semua');
  v_id uuid := nullif(p_scope->>'id', '')::uuid;
  v_ids uuid[];
  v_label text;
  v_sub text;
  v_rows jsonb;
begin
  if p_to <= p_from or p_to - p_from > interval '93 days' then raise exception 'Rentang tanggal maksimal 3 bulan'; end if;
  if k = 'kelompok' then
    select coalesce(array_agg(s.id), '{}') into v_ids from public.students s
    where s.deleted_at is null and s.status is distinct from 'keluar'
      and (p_scope->>'location_id' is null or s.location_id = (p_scope->>'location_id')::uuid)
      and (p_scope->>'phase' is null or s.phase = p_scope->>'phase')
      and (p_scope->>'year_level' is null or s.year_level = p_scope->>'year_level')
      and (p_scope->>'learning_mode' is null or s.learning_mode = p_scope->>'learning_mode')
      and (jsonb_typeof(p_scope->'student_ids') is distinct from 'array' or s.id in (select (jsonb_array_elements_text(p_scope->'student_ids'))::uuid));
    v_label := coalesce(nullif(p_scope->>'label', ''), concat_ws(' · ',
      (select name from public.locations where id = (p_scope->>'location_id')::uuid),
      p_scope->>'phase', case when p_scope->>'year_level' is not null then 'Kelas ' || (p_scope->>'year_level') end,
      p_scope->>'learning_mode'), 'Kelompok');
    if v_label = '' then v_label := 'Kelompok'; end if;
    v_sub := cardinality(v_ids) || ' siswa';
  elsif k = 'siswa' then
    select full_name, concat_ws(' · ', nis, phase, case when year_level is not null then 'Kelas ' || year_level end) into v_label, v_sub
      from public.students where id = v_id and deleted_at is null;
    if v_label is null then raise exception 'Siswa tidak ditemukan'; end if;
  elsif k = 'pendidik' then
    select full_name, coalesce(code, 'Pendidik') into v_label, v_sub from public.teachers where id = v_id and deleted_at is null;
    if v_label is null then raise exception 'Pendidik tidak ditemukan'; end if;
  else
    k := 'semua'; v_label := 'Semua sesi'; v_sub := null;
  end if;

  select coalesce(jsonb_agg(x order by x.starts_at, x.student_name), '[]'::jsonb) into v_rows from (
    select s.id, s.starts_at, s.ends_at, s.subject, s.kind, s.mode, s.status,
      case when p_public then null else s.attendance end attendance,
      case when p_public then null else s.topic end topic,
      case when p_public then null else s.meeting_link end meeting_link,
      case when p_public then null else s.venue_note end venue_note,
      st.id student_id, st.full_name student_name, st.nickname student_nick,
      t.id teacher_id, t.full_name teacher_name, l.name location_name
    from public.sessions s
    left join public.students st on st.id = s.student_id
    left join public.teachers t on t.id = s.teacher_id
    left join public.locations l on l.id = s.location_id
    where s.deleted_at is null and s.starts_at >= p_from and s.starts_at < p_to
      and case k when 'siswa' then s.student_id = v_id
                 when 'pendidik' then s.teacher_id = v_id
                 when 'kelompok' then s.student_id = any(v_ids)
                 else true end
    limit 2000
  ) x;
  return jsonb_build_object('kind', k, 'label', v_label, 'sub', v_sub, 'from', p_from, 'to', p_to, 'rows', v_rows);
end $$;
revoke execute on function public._schedule_rows(jsonb, timestamptz, timestamptz, boolean) from public, anon, authenticated;

-- ---------- schedule for the signed-in user (staff: any scope they may read; portals: their own) ----------
create or replace function public.schedule_feed(p_scope jsonb, p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = auth.uid() and is_active;
  if p.id is null then raise exception 'Tidak masuk'; end if;
  if p.role not in ('pendidik', 'orang_tua') then
    if not public.can_read('jadwal') then raise exception 'Anda tidak punya akses jadwal'; end if;
    return public._schedule_rows(p_scope, p_from, p_to, false);
  elsif p.role = 'pendidik' then
    if p.teacher_id is null then raise exception 'Akun belum ditautkan ke data pendidik'; end if;
    return public._schedule_rows(jsonb_build_object('kind', 'pendidik', 'id', p.teacher_id), p_from, p_to, false);
  else
    if cardinality(p.student_ids) = 0 then raise exception 'Akun belum ditautkan ke data siswa'; end if;
    if p_scope->>'kind' = 'siswa' and (p_scope->>'id')::uuid = any(p.student_ids) then
      return public._schedule_rows(p_scope, p_from, p_to, false);
    end if;
    return public._schedule_rows(jsonb_build_object('kind', 'kelompok', 'student_ids', to_jsonb(p.student_ids), 'label', 'Jadwal anak'), p_from, p_to, false);
  end if;
end $$;
revoke execute on function public.schedule_feed(jsonb, timestamptz, timestamptz) from public, anon;
grant execute on function public.schedule_feed(jsonb, timestamptz, timestamptz) to authenticated;

-- ---------- public share links ----------
create table if not exists public.schedule_shares (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  scope jsonb not null,
  label text not null,
  range_kind text not null default 'minggu' check (range_kind in ('minggu', 'dua_minggu', 'bulan', 'tetap')),
  date_from date,
  date_to date,
  expires_at timestamptz,
  revoked_at timestamptz,
  open_count integer not null default 0,
  last_opened_at timestamptz,
  created_by uuid default auth.uid() references public.profiles(id),
  created_at timestamptz not null default now(),
  check (range_kind <> 'tetap' or (date_from is not null and date_to is not null and date_to >= date_from and date_to - date_from <= 92))
);
alter table public.schedule_shares enable row level security;
drop policy if exists schedule_shares_r on public.schedule_shares;
drop policy if exists schedule_shares_i on public.schedule_shares;
drop policy if exists schedule_shares_u on public.schedule_shares;
create policy schedule_shares_r on public.schedule_shares for select to authenticated using ((select public.is_staff()) and (select public.can_read('jadwal')));
create policy schedule_shares_i on public.schedule_shares for insert to authenticated with check ((select public.is_staff()) and (select public.can_read('jadwal')) and created_by = (select auth.uid()));
create policy schedule_shares_u on public.schedule_shares for update to authenticated
  using ((select public.is_staff()) and (created_by = (select auth.uid()) or (select public.my_role()) = 'pimpinan'));
create index if not exists schedule_shares_created_by_idx on public.schedule_shares(created_by);

-- range of a share in Asia/Jakarta (rolling ranges always show the current week / month)
create or replace function public._share_range(s public.schedule_shares, out r_from timestamptz, out r_to timestamptz)
language plpgsql stable set search_path = public as $$
declare today date := (now() at time zone 'Asia/Jakarta')::date; d0 date; d1 date;
begin
  if s.range_kind = 'tetap' then d0 := s.date_from; d1 := s.date_to + 1;
  elsif s.range_kind = 'bulan' then d0 := date_trunc('month', today)::date; d1 := (date_trunc('month', today) + interval '1 month')::date;
  else d0 := date_trunc('week', today)::date; d1 := d0 + case when s.range_kind = 'dua_minggu' then 14 else 7 end;
  end if;
  r_from := d0::timestamp at time zone 'Asia/Jakarta';
  r_to := d1::timestamp at time zone 'Asia/Jakarta';
end $$;
revoke execute on function public._share_range(public.schedule_shares) from public, anon, authenticated;

create or replace function public.shared_schedule(p_token uuid)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare s public.schedule_shares; f timestamptz; t timestamptz; res jsonb;
begin
  select * into s from public.schedule_shares where token = p_token;
  if s.id is null or s.revoked_at is not null or (s.expires_at is not null and s.expires_at < now()) then
    return jsonb_build_object('error', 'Tautan jadwal tidak berlaku lagi');
  end if;
  select r_from, r_to into f, t from public._share_range(s);
  res := public._schedule_rows(s.scope, f, t, true);
  update public.schedule_shares set open_count = open_count + 1, last_opened_at = now() where id = s.id;
  return res || jsonb_build_object('label', s.label, 'range_kind', s.range_kind, 'expires_at', s.expires_at);
end $$;
revoke execute on function public.shared_schedule(uuid) from public;
grant execute on function public.shared_schedule(uuid) to anon, authenticated;

-- ---------- portal home ----------
create or replace function public.portal_home() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p public.profiles; m0 timestamptz := date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
begin
  select * into p from public.profiles where id = auth.uid() and is_active;
  if p.id is null or p.role not in ('pendidik', 'orang_tua') then return null; end if;
  if p.role = 'pendidik' then
    return jsonb_build_object('role', 'pendidik', 'name', p.full_name, 'must_change_password', p.must_change_password,
      'teacher', (select jsonb_build_object('id', t.id, 'full_name', t.full_name, 'code', t.code, 'subjects', t.subjects, 'stifin_type', t.stifin_type, 'stifin_drive', t.stifin_drive)
        from public.teachers t where t.id = p.teacher_id and t.deleted_at is null),
      'stats', (select jsonb_build_object(
          'month_count', count(*) filter (where s.starts_at >= m0 and s.status <> 'batal'),
          'month_hours', round(coalesce(sum(extract(epoch from s.ends_at - s.starts_at) / 3600) filter (where s.starts_at >= m0 and s.status = 'selesai'), 0)::numeric, 1),
          'upcoming', count(*) filter (where s.starts_at >= now() and s.status = 'terjadwal'))
        from public.sessions s where s.teacher_id = p.teacher_id and s.deleted_at is null and s.starts_at >= m0 - interval '1 day' and s.starts_at < now() + interval '60 days'),
      'students', (select coalesce(jsonb_agg(x order by x.full_name), '[]') from (
          select distinct on (st.id) st.id, st.full_name, st.nickname, st.phase, st.year_level, st.learning_mode, st.stifin_type, st.stifin_drive, st.interests, st.special_needs
          from public.sessions s join public.students st on st.id = s.student_id and st.deleted_at is null
          where s.teacher_id = p.teacher_id and s.deleted_at is null and s.starts_at >= now() - interval '90 days' and s.starts_at < now() + interval '60 days') x));
  end if;
  return jsonb_build_object('role', 'orang_tua', 'name', p.full_name, 'must_change_password', p.must_change_password,
    'children', (select coalesce(jsonb_agg(jsonb_build_object(
      'student', jsonb_build_object('id', s.id, 'full_name', s.full_name, 'nickname', s.nickname, 'phase', s.phase, 'year_level', s.year_level,
        'learning_mode', s.learning_mode, 'stifin_type', s.stifin_type, 'stifin_drive', s.stifin_drive, 'status', s.status,
        'homeroom', (select full_name from public.teachers where id = s.homeroom_teacher_id), 'location', (select name from public.locations where id = s.location_id)),
      'attendance', (select jsonb_build_object(
          'hadir', count(*) filter (where ss.attendance = 'hadir'), 'izin', count(*) filter (where ss.attendance = 'izin'),
          'sakit', count(*) filter (where ss.attendance = 'sakit'), 'alpa', count(*) filter (where ss.attendance = 'alpa'),
          'total', count(*) filter (where ss.attendance is not null and ss.attendance <> 'batal_pendidik'))
        from public.sessions ss where ss.student_id = s.id and ss.deleted_at is null and ss.starts_at >= now() - interval '90 days' and ss.starts_at < now()),
      'recent', (select coalesce(jsonb_agg(x order by x.starts_at desc), '[]') from (
          select ss.id, ss.starts_at, ss.ends_at, ss.subject, ss.attendance, ss.topic, ss.status, t.full_name teacher_name
          from public.sessions ss left join public.teachers t on t.id = ss.teacher_id
          where ss.student_id = s.id and ss.deleted_at is null and ss.starts_at < now() and ss.starts_at >= now() - interval '45 days'
          order by ss.starts_at desc limit 20) x),
      'invoices', (select coalesce(jsonb_agg(x order by x.period_month desc nulls last), '[]') from (
          select i.id, i.number, i.period_month, i.description, i.total, i.paid, i.due_date, i.status
          from public.invoices i where i.student_id = s.id and i.deleted_at is null and i.status <> 'batal'
          order by i.period_month desc nulls last limit 24) x),
      'reports', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]') from (
          select r.id, r.period, r.status, r.created_at, at.name term from public.reports r left join public.academic_terms at on at.id = r.term_id
          where r.student_id = s.id and r.deleted_at is null and r.status in ('final', 'terkirim')) x)
    ) order by s.full_name), '[]')
    from public.students s where s.id = any(p.student_ids) and s.deleted_at is null));
end $$;
revoke execute on function public.portal_home() from public, anon;
grant execute on function public.portal_home() to authenticated;

-- one finished progress report, for the parent of that student
create or replace function public.portal_report(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(x) from (
    select r.id, r.period, r.academic_summary, r.growth_summary, r.portfolio_summary, r.attendance_summary, r.student_reflection, r.recommendations,
      r.status, r.created_at, r.approved_at, at.name term, s.full_name student_name, s.nickname
    from public.reports r join public.students s on s.id = r.student_id
    left join public.academic_terms at on at.id = r.term_id
    join public.profiles p on p.id = auth.uid() and p.role = 'orang_tua' and p.is_active
    where r.id = p_id and r.deleted_at is null and r.status in ('final', 'terkirim') and r.student_id = any(p.student_ids)) x
$$;
revoke execute on function public.portal_report(uuid) from public, anon;
grant execute on function public.portal_report(uuid) to authenticated;

-- linking portal accounts: also lets Pimpinan read the current links
create or replace function public.admin_link_portal(p_id uuid, p_teacher uuid, p_students uuid[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'pimpinan' then raise exception 'Hanya Pimpinan'; end if;
  if not exists (select 1 from public.profiles where id = p_id and role in ('pendidik', 'orang_tua')) then raise exception 'Hanya akun portal yang bisa ditautkan'; end if;
  update public.profiles set teacher_id = p_teacher, student_ids = coalesce(p_students, '{}') where id = p_id;
  insert into public.audit_log(actor, actor_name, table_name, record_id, action, changes)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()), 'profiles', p_id, 'update',
    jsonb_build_object('tautan_portal', jsonb_build_object('ke', jsonb_build_object('teacher_id', p_teacher, 'student_ids', p_students))));
end $$;
