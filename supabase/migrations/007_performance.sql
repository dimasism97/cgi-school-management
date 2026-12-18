-- 1) One round trip for the current user's profile + permissions
create or replace function public.me() returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'profile', to_jsonb(p),
    'perms', coalesce((select jsonb_object_agg(module, jsonb_build_object('read', can_read, 'write', can_write)) from public.permissions where role = p.role), '{}'::jsonb))
  from public.profiles p where p.id = auth.uid()
$$;
revoke execute on function public.me() from public, anon;
grant execute on function public.me() to authenticated;

-- 2) Index every foreign key column that has no index yet
do $$
declare r record;
begin
  for r in
    select c.conrelid::regclass as tbl, a.attname as col
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.connamespace = 'public'::regnamespace and array_length(c.conkey, 1) = 1
      and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indkey[0] = c.conkey[1])
  loop
    execute format('create index if not exists %I on %s (%I)', replace(r.tbl::text, 'public.', '') || '_' || r.col || '_idx', r.tbl, r.col);
  end loop;
end $$;
create index if not exists sessions_starts_at_idx on public.sessions (starts_at) where deleted_at is null;
create index if not exists audit_log_at_idx on public.audit_log (at desc);

-- 3) Evaluate role checks once per query instead of once per row
do $$
declare r record; q text; w text;
begin
  for r in select schemaname, tablename, policyname, cmd, qual, with_check from pg_policies where schemaname = 'public' loop
    q := regexp_replace(r.qual, '((public\.)?(can_read|can_write)\(''[a-z_]+''::text\)|(public\.)?my_role\(\)|auth\.uid\(\))', '(select \1)', 'g');
    w := regexp_replace(r.with_check, '((public\.)?(can_read|can_write)\(''[a-z_]+''::text\)|(public\.)?my_role\(\)|auth\.uid\(\))', '(select \1)', 'g');
    if q is distinct from r.qual or w is distinct from r.with_check then
      if r.cmd = 'INSERT' then
        execute format('alter policy %I on %I.%I with check (%s)', r.policyname, r.schemaname, r.tablename, w);
      elsif w is null then
        execute format('alter policy %I on %I.%I using (%s)', r.policyname, r.schemaname, r.tablename, q);
      else
        execute format('alter policy %I on %I.%I using (%s) with check (%s)', r.policyname, r.schemaname, r.tablename, q, w);
      end if;
    end if;
  end loop;
end $$;
