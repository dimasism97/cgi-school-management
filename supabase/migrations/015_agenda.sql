-- 015: agenda items (meetings, events, reminders) on the calendar, with one-click meeting links
create table if not exists public.agenda_items (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  kind text not null default 'rapat' check (kind in ('rapat','acara','pengingat','lainnya')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  location text,
  meeting_link text check (meeting_link is null or meeting_link ~* '^https://[^\s]+$'),
  notes text,
  -- pribadi = only me, peserta = me + attendees, semua = all staff
  visibility text not null default 'semua' check (visibility in ('pribadi','peserta','semua')),
  attendees uuid[] not null default '{}',
  remind_min int default 10 check (remind_min is null or remind_min between 0 and 1440),
  owner uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid default auth.uid(),
  updated_by uuid,
  deleted_at timestamptz,
  is_demo boolean not null default false,
  constraint agenda_end_after_start check (ends_at is null or ends_at >= starts_at)
);

alter table public.agenda_items enable row level security;

-- staff only (portal roles never see staff agenda)
create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() not in ('orang_tua','pendidik'), false)
$$;
revoke execute on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

create policy agenda_r on public.agenda_items for select to authenticated using (
  owner = (select auth.uid())
  or ((select public.is_staff()) and visibility = 'semua')
  or (visibility = 'peserta' and (select auth.uid()) = any(attendees))
);
create policy agenda_i on public.agenda_items for insert to authenticated with check (owner = (select auth.uid()) and (select public.is_staff()));
-- the owner edits; pimpinan may also edit/delete all-staff items
create policy agenda_u on public.agenda_items for update to authenticated
  using (owner = (select auth.uid()) or (visibility = 'semua' and (select public.my_role()) = 'pimpinan'))
  with check (owner = (select auth.uid()) or (visibility = 'semua' and (select public.my_role()) = 'pimpinan'));
create policy agenda_d on public.agenda_items for delete to authenticated
  using (owner = (select auth.uid()) or (visibility = 'semua' and (select public.my_role()) = 'pimpinan'));

create trigger agenda_items_touch before update on public.agenda_items for each row execute function public.tg_touch();
create trigger agenda_items_audit after insert or update or delete on public.agenda_items for each row execute function public.tg_audit();
create index if not exists agenda_items_start_idx on public.agenda_items(starts_at) where deleted_at is null;
create index if not exists agenda_items_owner_idx on public.agenda_items(owner) where deleted_at is null;
create index if not exists agenda_items_attendees_idx on public.agenda_items using gin(attendees);

-- year view: agenda column now also counts agenda items (RLS still applies: security invoker)
create or replace function public.calendar_day_counts(
  p_from date, p_to date,
  p_teacher uuid default null, p_student uuid default null, p_location uuid default null,
  p_sessions boolean default true, p_todos boolean default true
) returns table (day date, sessions int, todos int, todos_done int, agenda int)
language sql stable security invoker set search_path = public as $$
  with s as (
    select (starts_at at time zone 'Asia/Jakarta')::date d, count(*)::int n
      from sessions
     where p_sessions and deleted_at is null and status <> 'batal'
       and starts_at >= (p_from::timestamp at time zone 'Asia/Jakarta')
       and starts_at <  ((p_to + 1)::timestamp at time zone 'Asia/Jakarta')
       and (p_teacher is null or teacher_id = p_teacher)
       and (p_student is null or student_id = p_student)
       and (p_location is null or location_id = p_location)
     group by 1),
  t as (
    select due_date d, count(*)::int n, count(done_at)::int dn
      from todos
     where p_todos and deleted_at is null and due_date between p_from and p_to
     group by 1),
  a as (
    select d, count(*)::int n from (
      select event_date d from lc_events where p_sessions and deleted_at is null and event_date between p_from and p_to
      union all select entry_deadline from exams where p_sessions and deleted_at is null and entry_deadline between p_from and p_to
      union all select exam_start from exams where p_sessions and deleted_at is null and exam_start between p_from and p_to
      union all select (starts_at at time zone 'Asia/Jakarta')::date from agenda_items
        where p_sessions and deleted_at is null
          and starts_at >= (p_from::timestamp at time zone 'Asia/Jakarta')
          and starts_at <  ((p_to + 1)::timestamp at time zone 'Asia/Jakarta')
    ) x group by 1)
  select coalesce(s.d, t.d, a.d), coalesce(s.n, 0), coalesce(t.n, 0), coalesce(t.dn, 0), coalesce(a.n, 0)
    from s full join t on t.d = s.d full join a on a.d = coalesce(s.d, t.d)
   order by 1
$$;
revoke execute on function public.calendar_day_counts(date, date, uuid, uuid, uuid, boolean, boolean) from public, anon;
grant execute on function public.calendar_day_counts(date, date, uuid, uuid, uuid, boolean, boolean) to authenticated;
