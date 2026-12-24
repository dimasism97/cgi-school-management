-- 021: activity log for all staff (backlog 9)
-- Page /aktivitas: a readable timeline per person. audit_log stays the single source; this adds
-- sign-in / export / import / print / document events, presence, faster access rules and the queries for the page.

-- ---------- indexes ----------
create index if not exists audit_log_actor_idx on public.audit_log (actor, id desc);
create index if not exists audit_log_record_idx on public.audit_log (table_name, record_id, id desc);

-- ---------- who sees what ----------
-- Staff see: their own actions; changes in the modules they may read; to-dos and agenda items they can open themselves
-- (a private to-do or agenda item stays private, also in the log). Settings admins see everything else, sign-ins included.
drop policy if exists audit_read on public.audit_log;
create policy audit_read on public.audit_log for select to authenticated using (
  (select public.is_staff()) and (
    actor = (select auth.uid())
    or (table_name = 'todos' and record_id in (select t.id from public.todos t))
    or (table_name = 'agenda_items' and record_id in (select a.id from public.agenda_items a))
    or (table_name not in ('todos', 'agenda_items') and (select public.can_write('pengaturan')))
    or table_name in (select m.table_name from public.table_modules m where public.can_read(m.module))
  )
);
-- the log is written by triggers and by the functions below only
revoke insert, update, delete, truncate on public.audit_log from anon, authenticated;
revoke select on public.audit_log from anon;

-- ---------- events that are not a change of a record ----------
create or replace function public.log_activity(p_action text, p_detail jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_detail jsonb := coalesce(p_detail, '{}'::jsonb);
begin
  if auth.uid() is null then return; end if;
  if p_action not in ('login','logout','password','export','import','print','open_document','edit_document') then raise exception 'aksi tidak dikenal'; end if;
  if jsonb_typeof(v_detail) <> 'object' or octet_length(v_detail::text) > 1500 then raise exception 'detail tidak valid'; end if;
  update public.profiles set last_seen_at = now() where id = auth.uid();
  -- reading, saving or printing the same thing again within half an hour is one activity
  if p_action in ('open_document','edit_document','print') and exists (
    select 1 from public.audit_log l where l.actor = auth.uid() and l.table_name = 'sesi' and l.action = p_action
      and l.at > now() - interval '30 minutes' and l.changes->>'res' is not distinct from v_detail->>'res' and l.changes->>'id' is not distinct from v_detail->>'id') then return; end if;
  -- a script in a loop must not fill the log
  if p_action not in ('login','logout','password') and (
    select count(*) from public.audit_log l where l.actor = auth.uid() and l.table_name = 'sesi' and l.at > now() - interval '1 hour') >= 300 then return; end if;
  insert into public.audit_log(actor, actor_name, table_name, record_id, action, changes)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()), 'sesi', null, p_action, v_detail);
end $$;
revoke execute on function public.log_activity(text, jsonb) from public, anon;
grant execute on function public.log_activity(text, jsonb) to authenticated;

-- presence: the open app calls this every few minutes
create or replace function public.touch_seen() returns void
language sql security definer set search_path = public as $$
  update public.profiles set last_seen_at = now()
  where id = auth.uid() and (last_seen_at is null or last_seen_at < now() - interval '2 minutes')
$$;
revoke execute on function public.touch_seen() from public, anon;
grant execute on function public.touch_seen() to authenticated;

-- changes to the permission matrix were not recorded anywhere (the table has no id, so tg_audit does not fit)
create or replace function public.tg_audit_permission() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.can_read is not distinct from old.can_read and new.can_write is not distinct from old.can_write then return new; end if;
  insert into public.audit_log(actor, actor_name, table_name, record_id, action, changes)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()), 'permissions', null, 'update',
    jsonb_build_object('role', new.role, 'module', new.module,
      'dari', jsonb_build_object('read', old.can_read, 'write', old.can_write), 'ke', jsonb_build_object('read', new.can_read, 'write', new.can_write)));
  return new;
end $$;
revoke execute on function public.tg_audit_permission() from public, anon, authenticated;
drop trigger if exists permissions_audit on public.permissions;
create trigger permissions_audit after update on public.permissions for each row execute function public.tg_audit_permission();

-- ---------- queries for the page (invoker: audit_read decides what comes back) ----------
create or replace function public.activity_kind(p_table text, p_action text, p_changes jsonb) returns text
language sql immutable set search_path = public as $$
  select case
    when p_table = 'sesi' and p_action in ('login','logout','password') then 'sesi'
    when p_table = 'sesi' then 'berkas'
    when p_action = 'insert' then 'tambah'
    when p_action = 'delete' then 'hapus'
    when p_changes #>> '{deleted_at,ke}' is not null then 'hapus'
    else 'ubah' end
$$;

-- newest first; next page = p_before (id). Inserts and deletes carry the whole row, so only the columns that name the record are returned.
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
    and (p_tables is null or l.table_name = any (p_tables))
    and (p_from is null or l.at >= p_from) and (p_to is null or l.at < p_to)
    and (p_before is null or l.id < p_before)
    and (p_kinds is null or public.activity_kind(l.table_name, l.action, l.changes) = any (p_kinds))
  order by l.id desc
  limit least(greatest(coalesce(p_limit, 60), 1), 1000)
$$;

-- per person: number of actions (one save = one action, also when triggers change other tables with it), per day, table and kind
create or replace function public.activity_people(p_from timestamptz, p_to timestamptz) returns jsonb
language sql stable security invoker set search_path = public as $$
  with r as materialized (
    select l.actor, l.actor_name, l.at, l.table_name, public.activity_kind(l.table_name, l.action, l.changes) as kind,
      (l.at at time zone 'Asia/Jakarta')::date as d, extract(hour from l.at at time zone 'Asia/Jakarta')::int as h
    from public.audit_log l
    where l.actor is not null and l.at >= greatest(p_from, p_to - interval '400 days') and l.at < p_to
  )
  select coalesce(jsonb_agg(jsonb_build_object('actor', p.actor, 'name', p.name, 'n', p.n, 'last_at', p.last_at,
    'days', (select jsonb_object_agg(z.d, z.n) from (select r.d, count(distinct r.at) n from r where r.actor = p.actor group by 1) z),
    'hours', (select jsonb_object_agg(z.h, z.n) from (select r.h, count(distinct r.at) n from r where r.actor = p.actor group by 1) z),
    'tables', (select jsonb_object_agg(z.table_name, z.n) from (select r.table_name, count(distinct r.at) n from r where r.actor = p.actor group by 1) z),
    'kinds', (select jsonb_object_agg(z.kind, z.n) from (select r.kind, count(distinct r.at) n from r where r.actor = p.actor group by 1) z)
  ) order by p.n desc, p.last_at desc), '[]'::jsonb)
  from (select r.actor, max(r.actor_name) as name, count(distinct r.at) as n, max(r.at) as last_at from r group by 1) p
$$;

revoke execute on function public.activity_kind(text, text, jsonb) from public, anon;
revoke execute on function public.activity_feed(uuid, text[], text[], timestamptz, timestamptz, bigint, int) from public, anon;
revoke execute on function public.activity_people(timestamptz, timestamptz) from public, anon;
grant execute on function public.activity_kind(text, text, jsonb) to authenticated;
grant execute on function public.activity_feed(uuid, text[], text[], timestamptz, timestamptz, bigint, int) to authenticated;
grant execute on function public.activity_people(timestamptz, timestamptz) to authenticated;
