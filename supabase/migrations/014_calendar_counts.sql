-- 014: per-day counts for the month / year calendar views (one round trip, RLS applies: security invoker)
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
    ) x group by 1)
  select coalesce(s.d, t.d, a.d), coalesce(s.n, 0), coalesce(t.n, 0), coalesce(t.dn, 0), coalesce(a.n, 0)
    from s full join t on t.d = s.d full join a on a.d = coalesce(s.d, t.d)
   order by 1
$$;
revoke execute on function public.calendar_day_counts(date, date, uuid, uuid, uuid, boolean, boolean) from public, anon;
grant execute on function public.calendar_day_counts(date, date, uuid, uuid, uuid, boolean, boolean) to authenticated;
