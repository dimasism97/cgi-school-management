-- Opening a document (edit lock / heartbeat) is not an edit: don't bump updated_at or write audit entries for it
create or replace function public.tg_touch() returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'locked_by' - 'locked_at' - 'updated_at' - 'updated_by')
                        = (to_jsonb(old) - 'locked_by' - 'locked_at' - 'updated_at' - 'updated_by') then
    return new;
  end if;
  new.updated_at := now(); new.updated_by := auth.uid(); return new;
end $$;

create or replace function public.tg_audit() returns trigger language plpgsql security definer set search_path = public as $$
declare v_changes jsonb; v_id uuid;
begin
  if tg_op = 'INSERT' then v_changes := to_jsonb(new); v_id := new.id;
  elsif tg_op = 'UPDATE' then
    select jsonb_object_agg(k, jsonb_build_object('dari', to_jsonb(old)->k, 'ke', to_jsonb(new)->k))
      into v_changes from jsonb_object_keys(to_jsonb(new)) k
      where k not in ('updated_at', 'updated_by', 'content', 'html', 'locked_by', 'locked_at') and (to_jsonb(old)->k) is distinct from (to_jsonb(new)->k);
    if v_changes is null then return new; end if;
    v_id := new.id;
  else v_changes := to_jsonb(old); v_id := old.id;
  end if;
  insert into public.audit_log(actor, actor_name, table_name, record_id, action, changes)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()), tg_table_name, v_id, lower(tg_op), v_changes);
  return coalesce(new, old);
end $$;
revoke execute on function public.tg_audit() from public, anon, authenticated;

-- Demo purge also removes real rows that were attached to demo records (e.g. a payment recorded on a demo invoice)
create or replace function public.purge_demo() returns void language plpgsql security definer set search_path = public as $$
declare ds uuid[]; dt uuid[]; dl uuid[]; di uuid[]; dp uuid[]; de uuid[];
begin
  if public.my_role() is distinct from 'pimpinan' then raise exception 'Hanya Pimpinan'; end if;
  select coalesce(array_agg(id), '{}') into ds from public.students where is_demo;
  select coalesce(array_agg(id), '{}') into dt from public.teachers where is_demo;
  select coalesce(array_agg(id), '{}') into dl from public.locations where is_demo;
  select coalesce(array_agg(id), '{}') into di from public.invoices where is_demo or student_id = any(ds);
  select coalesce(array_agg(id), '{}') into dp from public.payments where is_demo or invoice_id = any(di);
  update public.exams set centre_id = null where centre_id = any(dl) and not is_demo;
  select coalesce(array_agg(id), '{}') into de from public.exams where is_demo;
  delete from public.cash_ledger where is_demo or payment_id = any(dp);
  delete from public.payments where id = any(dp);
  delete from public.invoices where id = any(di);
  delete from public.cash_ledger where payroll_id in (select id from public.payroll where is_demo or teacher_id = any(dt));
  delete from public.payroll where is_demo or teacher_id = any(dt);
  delete from public.exam_entries where is_demo or exam_id = any(de) or student_id = any(ds);
  delete from public.exams where id = any(de);
  delete from public.reports where is_demo or student_id = any(ds);
  delete from public.portfolio_items where is_demo or student_id = any(ds);
  delete from public.growth_ratings where is_demo or student_id = any(ds);
  delete from public.grades where is_demo or student_id = any(ds);
  update public.grades set teacher_id = null where teacher_id = any(dt);
  delete from public.plps where is_demo or student_id = any(ds);
  update public.plps set teacher_id = case when teacher_id = any(dt) then null else teacher_id end, mentor_id = case when mentor_id = any(dt) then null else mentor_id end where teacher_id = any(dt) or mentor_id = any(dt);
  update public.sessions set location_id = null where location_id = any(dl) and not is_demo and not (student_id = any(ds) or teacher_id = any(dt));
  delete from public.sessions where is_demo or student_id = any(ds) or teacher_id = any(dt);
  delete from public.complaints where is_demo or student_id = any(ds);
  update public.incidents set location_id = null where location_id = any(dl) and not is_demo;
  delete from public.incidents where is_demo or student_id = any(ds);
  update public.lc_events set location_id = null where location_id = any(dl) and not is_demo;
  delete from public.lc_events where is_demo;
  update public.leads set student_id = null where student_id = any(ds) and not is_demo;
  delete from public.leads where is_demo;
  update public.students set homeroom_teacher_id = null where homeroom_teacher_id = any(dt) and not is_demo;
  update public.students set location_id = null where location_id = any(dl) and not is_demo;
  update public.students set pkbm_id = null where pkbm_id = any(dl) and not is_demo;
  delete from public.students where id = any(ds);
  delete from public.teachers where id = any(dt);
  update public.students set fee_plan_id = null where fee_plan_id in (select id from public.fee_plans where is_demo);
  update public.fee_plans set location_id = null where location_id = any(dl) and not is_demo;
  delete from public.fee_plans where is_demo;
  delete from public.letters where is_demo;
  update public.inventory set location_id = null where location_id = any(dl) and not is_demo;
  delete from public.inventory where is_demo;
  delete from public.document_versions where document_id in (select id from public.documents where is_demo);
  delete from public.documents where is_demo;
  delete from public.locations where id = any(dl);
end $$;
revoke execute on function public.purge_demo() from public, anon;
grant execute on function public.purge_demo() to authenticated;
