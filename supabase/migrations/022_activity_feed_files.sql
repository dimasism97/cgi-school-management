-- 022: activity_feed: a module filter also finds that module's exports, imports, prints and opened documents.
-- p_tables may contain 'sesi:<module key>' next to table names (same signature as 021).
create or replace function public.activity_feed(
  p_actor uuid default null, p_tables text[] default null, p_kinds text[] default null,
  p_from timestamptz default null, p_to timestamptz default null, p_before bigint default null, p_limit int default 60)
returns table (id bigint, at timestamptz, actor uuid, actor_name text, table_name text, record_id uuid, action text, kind text, changes jsonb)
language sql stable security invoker set search_path = public as $$
  select l.id, l.at, l.actor, l.actor_name, l.table_name, l.record_id, l.action, public.activity_kind(l.table_name, l.action, l.changes),
    case when l.action in ('insert','delete') then (
      select jsonb_object_agg(e.key, e.value) from jsonb_each(l.changes) e
      where e.key in ('full_name','child_name','name','title','number','subject','starts_at','period','period_month','period_from','period_to','description',
        'reference','kind','category','risk','subject_code','student_id','teacher_id','invoice_id','username','role','assessment','amount','total','direction'))
    else l.changes end
  from public.audit_log l
  where (p_actor is null or l.actor = p_actor)
    and (p_tables is null or l.table_name = any (p_tables) or (l.table_name = 'sesi' and 'sesi:' || (l.changes ->> 'res') = any (p_tables)))
    and (p_from is null or l.at >= p_from) and (p_to is null or l.at < p_to)
    and (p_before is null or l.id < p_before)
    and (p_kinds is null or public.activity_kind(l.table_name, l.action, l.changes) = any (p_kinds))
  order by l.id desc
  limit least(greatest(coalesce(p_limit, 60), 1), 1000)
$$;
