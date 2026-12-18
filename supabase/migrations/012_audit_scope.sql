-- 012: audit log follows the permission matrix; trigger functions not callable over the API

-- which module guards each table (setup_table keeps it up to date)
create table if not exists public.table_modules (table_name text primary key, module text not null);
alter table public.table_modules enable row level security;
drop policy if exists table_modules_r on public.table_modules;
create policy table_modules_r on public.table_modules for select to authenticated using (true);
insert into public.table_modules(table_name, module) values
 ('academic_terms','pengaturan'), ('cash_ledger','keuangan'), ('complaints','layanan'), ('documents','dokumen'),
 ('exam_entries','ujian'), ('exams','ujian'), ('fee_plans','keuangan'), ('grades','akademik'), ('growth_ratings','akademik'),
 ('incidents','lokasi'), ('inventory','tu'), ('invoices','keuangan'), ('lc_events','lokasi'), ('leads','ppdb'), ('letters','tu'),
 ('locations','lokasi'), ('ncrs','mutu'), ('payments','keuangan'), ('payroll','honor'), ('plps','akademik'),
 ('portfolio_items','akademik'), ('quality_objectives','mutu'), ('reports','akademik'), ('risks','mutu'),
 ('room_bookings','lokasi'), ('rooms','lokasi'), ('sessions','jadwal'), ('students','siswa'), ('teachers','pendidik')
on conflict (table_name) do update set module = excluded.module;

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
  insert into public.table_modules(table_name, module) values (p_table, p_module)
    on conflict (table_name) do update set module = excluded.module;
end $$;

-- a change is visible to whoever may read that module; tables without a module (users, permissions, to-dos) only to settings admins
drop policy if exists audit_read on public.audit_log;
create policy audit_read on public.audit_log for select to authenticated using (
  (select public.can_write('pengaturan'))
  or public.can_read((select m.module from public.table_modules m where m.table_name = audit_log.table_name))
);

-- trigger functions only run as triggers (EXECUTE is checked when the trigger is created, not when it fires)
revoke execute on function public.tg_todo_list_cascade() from public, anon, authenticated;
revoke execute on function public.tg_todo_list_sync() from public, anon, authenticated;
