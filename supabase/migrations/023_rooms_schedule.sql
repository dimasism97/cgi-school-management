-- 023: rooms that follow their session, copying a schedule week, teacher availability

-- ---------- rooms ----------
create unique index if not exists rooms_name_uniq on public.rooms (location_id, lower(name)) where deleted_at is null;
create unique index if not exists room_bookings_session_uniq on public.room_bookings (session_id) where session_id is not null and deleted_at is null;

-- One booking per room at a time. The lock makes two people booking in the same second wait for each other.
create or replace function public.tg_room_clash() returns trigger language plpgsql set search_path = public as $$
declare v record;
begin
  if new.status <> 'batal' and new.deleted_at is null then
    if exists (select 1 from public.sessions s where s.id = new.session_id and (s.starts_at, s.ends_at) is distinct from (new.starts_at, new.ends_at)) then
      raise exception 'Pemakaian ini milik sebuah sesi belajar. Ubah jamnya lewat sesinya.';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('room:' || new.room_id::text, 0));
    select b.starts_at, b.ends_at, b.purpose, r.name into v
    from public.room_bookings b join public.rooms r on r.id = b.room_id
    where b.room_id = new.room_id and b.id <> new.id and b.status <> 'batal' and b.deleted_at is null
      and tstzrange(b.starts_at, b.ends_at) && tstzrange(new.starts_at, new.ends_at)
    order by b.starts_at limit 1;
    if found then
      raise exception '% sudah dipakai %–% (%). Pilih jam atau ruang lain.', case when v.name ~* '^ruang' then v.name else 'Ruang ' || v.name end,
        to_char(v.starts_at at time zone 'Asia/Jakarta', 'HH24.MI'), to_char(v.ends_at at time zone 'Asia/Jakarta', 'HH24.MI'), v.purpose;
    end if;
  end if;
  return new;
end $$;

-- A session that moves takes its room along; cancelled, online, deleted or relocated sessions give it back.
create or replace function public.tg_session_room() returns trigger language plpgsql security definer set search_path = public as $$
declare b record; st text;
begin
  for b in select x.id, x.starts_at, x.ends_at, x.status, r.location_id as loc
           from public.room_bookings x join public.rooms r on r.id = x.room_id
           where x.session_id = new.id and x.deleted_at is null
  loop
    st := case when new.deleted_at is not null or new.status = 'batal' or new.mode <> 'onsite' or b.loc is distinct from new.location_id then 'batal'
               when new.status = 'selesai' then 'selesai' else 'terjadwal' end;
    if (b.starts_at, b.ends_at, b.status) is distinct from (new.starts_at, new.ends_at, st) then
      begin
        update public.room_bookings set starts_at = new.starts_at, ends_at = new.ends_at, status = st where id = b.id;
      exception when raise_exception then
        -- the room was given away while the session was cancelled: the session comes back without it
        if b.status <> 'batal' then raise; end if;
      end;
    end if;
  end loop;
  return null;
end $$;
revoke execute on function public.tg_session_room() from public, anon, authenticated;
drop trigger if exists sessions_room on public.sessions;
create trigger sessions_room after update of starts_at, ends_at, status, deleted_at, location_id, mode on public.sessions
  for each row execute function public.tg_session_room();

-- Rooms with who is using them in a time slot (for people who plan the schedule)
create or replace function public.room_options(p_from timestamptz, p_to timestamptz, p_location uuid default null, p_session uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.can_read('jadwal') or public.can_read('lokasi')) then raise exception 'Anda tidak punya akses ke data ruang.'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'capacity', r.capacity, 'facilities', r.facilities,
      'location_id', r.location_id, 'location', l.name, 'busy', b.busy,
      'mine', exists (select 1 from public.room_bookings m where m.session_id = p_session and m.room_id = r.id and m.status <> 'batal' and m.deleted_at is null)) order by l.name, r.name), '[]'::jsonb)
    from public.rooms r join public.locations l on l.id = r.location_id and l.deleted_at is null
    left join lateral (
      select jsonb_build_object('from', x.starts_at, 'to', x.ends_at, 'purpose', x.purpose, 'for', x.booked_for) as busy
      from public.room_bookings x where x.room_id = r.id and x.status <> 'batal' and x.deleted_at is null
        and x.session_id is distinct from p_session and tstzrange(x.starts_at, x.ends_at) && tstzrange(p_from, p_to)
      order by x.starts_at limit 1) b on true
    where r.deleted_at is null and r.is_active and (p_location is null or r.location_id = p_location));
end $$;

-- Put a session in a room (null = give the room back)
create or replace function public.assign_room(p_session uuid, p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s public.sessions; r public.rooms; v_for text;
begin
  if not (public.can_write('jadwal') or public.can_write('lokasi')) then raise exception 'Anda tidak punya hak mengatur ruang.'; end if;
  select * into s from public.sessions where id = p_session and deleted_at is null;
  if not found then raise exception 'Sesi tidak ditemukan.'; end if;
  if p_room is null then
    update public.room_bookings set deleted_at = now() where session_id = p_session and deleted_at is null;
    return;
  end if;
  if s.mode <> 'onsite' then raise exception 'Sesi online tidak memakai ruang.'; end if;
  if s.status = 'batal' then raise exception 'Sesi ini sudah dibatalkan.'; end if;
  select * into r from public.rooms where id = p_room and deleted_at is null and is_active;
  if not found then raise exception 'Ruang tidak ditemukan.'; end if;
  if s.location_id is distinct from r.location_id then update public.sessions set location_id = r.location_id where id = s.id; end if;
  select coalesce(nullif(st.nickname, ''), st.full_name) into v_for from public.students st where st.id = s.student_id;
  update public.room_bookings set room_id = r.id, starts_at = s.starts_at, ends_at = s.ends_at, purpose = coalesce(s.subject, 'Sesi belajar'), booked_for = v_for,
    status = case when s.status = 'selesai' then 'selesai' else 'terjadwal' end where session_id = s.id and deleted_at is null;
  if not found then
    insert into public.room_bookings (room_id, starts_at, ends_at, purpose, booked_for, session_id, participants, status)
    values (r.id, s.starts_at, s.ends_at, coalesce(s.subject, 'Sesi belajar'), v_for, s.id, 1, case when s.status = 'selesai' then 'selesai' else 'terjadwal' end);
  end if;
end $$;

create or replace function public.assign_rooms(p_sessions uuid[], p_room uuid) returns void
language plpgsql security definer set search_path = public as $$
declare x uuid;
begin
  foreach x in array p_sessions[1:60] loop perform public.assign_room(x, p_room); end loop;
end $$;

-- Which of these time slots (start + length) are already taken in a room
create or replace function public.room_busy_at(p_room uuid, p_starts timestamptz[], p_minutes int, p_session uuid default null) returns timestamptz[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(t order by t), '{}') from unnest(p_starts) t
  where (public.can_read('jadwal') or public.can_read('lokasi')) and exists (select 1 from public.room_bookings x
    where x.room_id = p_room and x.status <> 'batal' and x.deleted_at is null and x.session_id is distinct from p_session
      and tstzrange(x.starts_at, x.ends_at) && tstzrange(t, t + make_interval(mins => p_minutes)))
$$;

-- The room a session uses, and whether that room is free at another time (null = the session has no room)
create or replace function public.session_room_at(p_session uuid, p_from timestamptz, p_to timestamptz) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('room', b.room_id, 'free', r.is_active and r.deleted_at is null and not exists (
      select 1 from public.room_bookings x where x.room_id = b.room_id and x.status <> 'batal' and x.deleted_at is null
        and tstzrange(x.starts_at, x.ends_at) && tstzrange(p_from, p_to)))
  from public.room_bookings b join public.rooms r on r.id = b.room_id
  where b.session_id = p_session and b.deleted_at is null and b.status <> 'batal' and (public.can_read('jadwal') or public.can_read('lokasi'))
$$;

-- ---------- copy a schedule week ----------
-- Copies the sessions of the week starting p_from (a Monday) to the weeks p_weeks later. p_dry = only report what would happen.
-- Left out: cancelled sessions, one-off kinds (unless p_all_kinds), students or teachers who are not active,
-- sessions that are already there, and sessions that would clash with something already planned.
create or replace function public.copy_sessions(p_from date, p_weeks int[], p_teacher uuid default null, p_student uuid default null, p_location uuid default null,
  p_all_kinds boolean default false, p_rooms boolean default true, p_dry boolean default true) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  t0 timestamptz := p_from::timestamp at time zone 'Asia/Jakarta';
  v_batch uuid := gen_random_uuid(); x record; v_new uuid; v_room jsonb;
  v_weeks jsonb := '{}'::jsonb; v_skip jsonb := '[]'::jsonb; v_state text; k text;
  n_copy int := 0; n_room int := 0; n_noroom int := 0;
begin
  if not public.can_write('jadwal') then raise exception 'Anda tidak punya hak menambah jadwal.'; end if;
  if extract(isodow from p_from) <> 1 then raise exception 'Minggu asal harus dimulai hari Senin.'; end if;
  if coalesce(cardinality(p_weeks), 0) not between 1 and 26 or exists (select 1 from unnest(p_weeks) w where w is null or w not between 1 and 52) then
    raise exception 'Pilih 1 sampai 26 minggu tujuan.';
  end if;
  for x in
    select s.*, w.n as wk, s.starts_at + make_interval(days => 7 * w.n) as ns, s.ends_at + make_interval(days => 7 * w.n) as ne,
      coalesce(nullif(st.nickname, ''), st.full_name) as student_name, tc.full_name as teacher_name,
      (s.student_id is not null and (st.id is null or st.deleted_at is not null or st.status <> 'aktif')) as off_student,
      (s.teacher_id is not null and (tc.id is null or tc.deleted_at is not null or tc.status not in ('aktif', 'calon'))) as off_teacher,
      exists (select 1 from public.sessions d where d.deleted_at is null and d.starts_at = s.starts_at + make_interval(days => 7 * w.n)
        and d.student_id is not distinct from s.student_id and d.teacher_id is not distinct from s.teacher_id and d.subject is not distinct from s.subject) as dup,
      (select case when d.teacher_id = s.teacher_id then 'pendidik' else 'siswa' end from public.sessions d
        where d.deleted_at is null and d.status <> 'batal' and (d.teacher_id = s.teacher_id or d.student_id = s.student_id)
          and tstzrange(d.starts_at, d.ends_at) && tstzrange(s.starts_at + make_interval(days => 7 * w.n), s.ends_at + make_interval(days => 7 * w.n)) limit 1) as clash
    from public.sessions s
    cross join (select distinct unnest(p_weeks) as n) w
    left join public.students st on st.id = s.student_id
    left join public.teachers tc on tc.id = s.teacher_id
    where s.deleted_at is null and s.status <> 'batal' and s.starts_at >= t0 and s.starts_at < t0 + interval '7 days'
      and (p_all_kinds or s.kind in ('reguler', 'mentoring'))
      and (p_teacher is null or s.teacher_id = p_teacher) and (p_student is null or s.student_id = p_student) and (p_location is null or s.location_id = p_location)
    order by w.n, s.starts_at, s.id
  loop
    v_state := case when x.off_student then 'siswa_nonaktif' when x.off_teacher then 'pendidik_nonaktif' when x.dup then 'sudah_ada' when x.clash is not null then 'bentrok_' || x.clash else 'salin' end;
    k := x.wk::text;
    v_weeks := jsonb_set(v_weeks, array[k], coalesce(v_weeks -> k, '{"copy":0,"skip":0}'::jsonb), true);
    if v_state <> 'salin' then
      v_weeks := jsonb_set(v_weeks, array[k, 'skip'], to_jsonb((v_weeks #>> array[k, 'skip'])::int + 1));
      if jsonb_array_length(v_skip) < 200 then
        v_skip := v_skip || jsonb_build_object('week', x.wk, 'why', v_state, 'at', x.ns, 'subject', x.subject, 'student', x.student_name, 'teacher', x.teacher_name);
      end if;
      continue;
    end if;
    v_weeks := jsonb_set(v_weeks, array[k, 'copy'], to_jsonb((v_weeks #>> array[k, 'copy'])::int + 1));
    n_copy := n_copy + 1;
    v_room := case when p_rooms and x.mode = 'onsite' then public.session_room_at(x.id, x.ns, x.ne) end;
    if v_room is not null then if (v_room ->> 'free')::boolean then n_room := n_room + 1; else n_noroom := n_noroom + 1; end if; end if;
    if not p_dry then
      insert into public.sessions (student_id, teacher_id, subject, kind, mode, location_id, venue_note, meeting_link, starts_at, ends_at, status, series_id)
      values (x.student_id, x.teacher_id, x.subject, x.kind, x.mode, x.location_id, x.venue_note, x.meeting_link, x.ns, x.ne, 'terjadwal', v_batch) returning id into v_new;
      if (v_room ->> 'free')::boolean then perform public.assign_room(v_new, (v_room ->> 'room')::uuid); end if;
    end if;
  end loop;
  return jsonb_build_object('batch', case when p_dry then null else v_batch end, 'copied', n_copy, 'rooms', n_room, 'rooms_busy', n_noroom, 'weeks', v_weeks, 'skipped', v_skip,
    'terms', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'from', t.start_date, 'to', t.end_date)), '[]'::jsonb) from public.academic_terms t where t.deleted_at is null));
end $$;

-- ---------- teacher availability: { "1": [8, 9, 10], … "7": [] } (weekday Mon = 1, hours in WIB) ----------
alter table public.teachers drop constraint if exists teachers_availability_obj;
alter table public.teachers add constraint teachers_availability_obj check (jsonb_typeof(availability_grid) = 'object');

do $$ declare f text; begin
  foreach f in array array['room_options(timestamptz, timestamptz, uuid, uuid)', 'assign_room(uuid, uuid)', 'assign_rooms(uuid[], uuid)', 'room_busy_at(uuid, timestamptz[], int, uuid)', 'session_room_at(uuid, timestamptz, timestamptz)',
    'copy_sessions(date, int[], uuid, uuid, uuid, boolean, boolean, boolean)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
