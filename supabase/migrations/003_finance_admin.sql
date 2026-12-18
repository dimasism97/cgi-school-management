-- ===== finance =====
create sequence public.invoice_seq;
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text unique default ('INV/CGI/' || to_char(now(),'YYMM') || '/' || lpad(nextval('public.invoice_seq')::text, 4, '0')),
  student_id uuid not null references public.students(id),
  fee_plan_id uuid references public.fee_plans(id),
  period_month date not null default date_trunc('month', current_date)::date,
  description text default 'SPP',
  amount numeric(14,0) not null default 0,
  discount_pct numeric(5,2) not null default 0,
  extra numeric(14,0) not null default 0,
  total numeric(14,0) generated always as (round(amount * (1 - discount_pct/100)) + extra) stored,
  due_date date not null default (current_date + 10),
  paid numeric(14,0) not null default 0,
  status text not null default 'belum' check (status in ('belum','sebagian','lunas','batal')),
  notes text
);
select public.setup_table('invoices','keuangan');

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  paid_on date not null default current_date,
  amount numeric(14,0) not null check (amount > 0),
  method text check (method in ('transfer','tunai','qris','lainnya')),
  account text default 'bank' check (account in ('kas','bank')),
  reference text,
  notes text
);
select public.setup_table('payments','keuangan');

create table public.cash_ledger (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null default current_date,
  ref_no text,
  description text not null,
  category text,
  direction text not null check (direction in ('masuk','keluar')),
  account text not null default 'bank' check (account in ('kas','bank')),
  amount numeric(14,0) not null check (amount > 0),
  payment_id uuid references public.payments(id) on delete cascade,
  payroll_id uuid,
  approved boolean not null default false,
  approved_by uuid references auth.users(id),
  approved_at timestamptz
);
select public.setup_table('cash_ledger','keuangan');

create table public.payroll (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers(id),
  period_month date not null default date_trunc('month', current_date)::date,
  sessions_count int not null default 0,
  hours numeric(7,2) not null default 0,
  rate_per_hour numeric(12,0) not null default 0,
  transport numeric(14,0) not null default 0,
  gross numeric(14,0) generated always as (round(hours * rate_per_hour) + transport) stored,
  pph21 numeric(14,0) not null default 0,
  net numeric(14,0) generated always as (round(hours * rate_per_hour) + transport - pph21) stored,
  status text not null default 'draft' check (status in ('draft','disetujui','dibayar')),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  paid_on date,
  notes text
);
select public.setup_table('payroll','honor');

-- only pimpinan may approve ledger entries and payroll
create or replace function public.tg_guard_approval() returns trigger language plpgsql as $$
begin
  if tg_table_name = 'cash_ledger' then
    if (tg_op = 'INSERT' and new.approved) or (tg_op = 'UPDATE' and new.approved is distinct from old.approved) then
      if public.my_role() is distinct from 'pimpinan' and new.payment_id is null then
        raise exception 'Hanya Pimpinan yang dapat menyetujui transaksi kas';
      end if;
      if new.approved then new.approved_by := auth.uid(); new.approved_at := now(); else new.approved_by := null; new.approved_at := null; end if;
    end if;
  elsif tg_table_name = 'payroll' then
    if (tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('disetujui','dibayar'))
       or (tg_op = 'INSERT' and new.status in ('disetujui','dibayar')) then
      if public.my_role() is distinct from 'pimpinan' then
        raise exception 'Hanya Pimpinan yang dapat menyetujui atau membayar honor';
      end if;
      if new.status = 'disetujui' then new.approved_by := auth.uid(); new.approved_at := now(); end if;
    end if;
  end if;
  return new;
end $$;
create trigger cash_ledger_guard before insert or update on public.cash_ledger for each row execute function public.tg_guard_approval();
create trigger payroll_guard before insert or update on public.payroll for each row execute function public.tg_guard_approval();

-- payments keep invoice paid/status and post to the cash ledger
create or replace function public.tg_payment_sync() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_inv uuid := coalesce(new.invoice_id, old.invoice_id); v_paid numeric; v_total numeric;
begin
  select coalesce(sum(amount),0) into v_paid from public.payments where invoice_id = v_inv and deleted_at is null;
  select total into v_total from public.invoices where id = v_inv;
  update public.invoices set paid = v_paid,
    status = case when status = 'batal' then 'batal' when v_paid >= v_total then 'lunas' when v_paid > 0 then 'sebagian' else 'belum' end
  where id = v_inv;
  if tg_op = 'INSERT' then
    insert into public.cash_ledger(entry_date, ref_no, description, category, direction, account, amount, payment_id, approved, is_demo)
    select new.paid_on, i.number, 'Pembayaran ' || i.description || ' — ' || s.full_name, 'SPP & pendaftaran', 'masuk',
           coalesce(new.account,'bank'), new.amount, new.id, true, new.is_demo
    from public.invoices i join public.students s on s.id = i.student_id where i.id = new.invoice_id;
  end if;
  return coalesce(new, old);
end $$;
create trigger payments_sync after insert or update or delete on public.payments for each row execute function public.tg_payment_sync();

-- ===== services, admin, quality =====
create table public.complaints (
  id uuid primary key default gen_random_uuid(),
  received_on date not null default current_date,
  student_id uuid references public.students(id),
  reporter_name text,
  channel text check (channel in ('WhatsApp','Telepon','Langsung','Email','Survei','Lainnya')),
  category text check (category in ('Jadwal','Pendidik','Akademik','Biaya','Learning Center','Perlindungan anak','Lainnya')),
  description text not null,
  pic text,
  responded_on date,
  resolved_on date,
  solution text,
  satisfied boolean,
  needs_ncr boolean not null default false
);
select public.setup_table('complaints','layanan');

create sequence public.letter_seq;
create table public.letters (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('keluar','masuk')),
  number text,
  letter_date date not null default current_date,
  kind_code text,
  subject text not null,
  party text,
  signer text,
  disposition text,
  due_date date,
  status text not null default 'proses' check (status in ('proses','selesai','arsip')),
  file_url text,
  notes text
);
select public.setup_table('letters','tu');

create or replace function public.tg_letter_number() returns trigger language plpgsql as $$
declare romans text[] := array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
begin
  if new.direction = 'keluar' and (new.number is null or new.number = '') then
    new.number := lpad(nextval('public.letter_seq')::text,3,'0') || '/' || coalesce(nullif(new.kind_code,''),'UM') || '/CGI/' ||
      romans[extract(month from new.letter_date)::int] || '/' || extract(year from new.letter_date)::int;
  end if;
  return new;
end $$;
create trigger letters_number before insert on public.letters for each row execute function public.tg_letter_number();

create table public.inventory (
  id uuid primary key default gen_random_uuid(),
  code text,
  name text not null,
  category text,
  quantity int not null default 1,
  unit text default 'unit',
  unit_price numeric(14,0),
  location_id uuid references public.locations(id),
  holder text,
  condition text default 'baik' check (condition in ('baik','rusak ringan','rusak berat','hilang')),
  acquired_on date,
  notes text
);
select public.setup_table('inventory','tu');

create table public.quality_objectives (
  id uuid primary key default gen_random_uuid(),
  no int,
  name text not null,
  target numeric(12,3) not null,
  direction text not null default '>=' check (direction in ('>=','<=')),
  unit text default '%',
  pic text,
  method text,
  frequency text,
  values jsonb not null default '{}'::jsonb
);
select public.setup_table('quality_objectives','mutu');

create table public.risks (
  id uuid primary key default gen_random_uuid(),
  process text,
  risk text not null,
  cause text,
  effect text,
  likelihood int check (likelihood between 1 and 5),
  impact int check (impact between 1 and 5),
  score int generated always as (likelihood * impact) stored,
  control text,
  pic text,
  due_date date,
  status text not null default 'terbuka' check (status in ('terbuka','dipantau','selesai'))
);
select public.setup_table('risks','mutu');

create sequence public.ncr_seq;
create table public.ncrs (
  id uuid primary key default gen_random_uuid(),
  number text unique default ('NCR-' || to_char(now(),'YY') || '-' || lpad(nextval('public.ncr_seq')::text,3,'0')),
  found_on date not null default current_date,
  source text check (source in ('Audit internal','Audit eksternal','Keluhan','Sasaran mutu','Operasional','Observasi pembelajaran')),
  process text,
  description text not null,
  category text check (category in ('Mayor','Minor','Observasi')),
  correction text,
  root_cause text,
  action text,
  pic text,
  due_date date,
  closed_on date,
  effective boolean
);
select public.setup_table('ncrs','mutu');

-- ===== office documents =====
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Tanpa judul',
  kind text not null check (kind in ('doc','sheet')),
  folder text default 'Umum',
  content jsonb,
  html text,
  locked_by uuid references auth.users(id),
  locked_at timestamptz
);
select public.setup_table('documents','dokumen');

create table public.document_versions (
  id bigserial primary key,
  document_id uuid not null references public.documents(id) on delete cascade,
  content jsonb,
  html text,
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid()
);
alter table public.document_versions enable row level security;
create policy dv_r on public.document_versions for select to authenticated using (public.can_read('dokumen'));
create policy dv_i on public.document_versions for insert to authenticated with check (public.can_write('dokumen'));

-- private storage bucket for attachments
insert into storage.buckets (id, name, public) values ('files','files', false) on conflict do nothing;
create policy files_read on storage.objects for select to authenticated using (bucket_id = 'files');
create policy files_write on storage.objects for insert to authenticated with check (bucket_id = 'files');
create policy files_update on storage.objects for update to authenticated using (bucket_id = 'files');
create policy files_delete on storage.objects for delete to authenticated using (bucket_id = 'files' and public.my_role() = 'pimpinan');

-- ===== dashboard aggregate (respects RLS of caller) =====
create or replace function public.dashboard_stats() returns jsonb
language plpgsql stable as $$
declare r jsonb := '{}'::jsonb;
begin
  if public.can_read('siswa') then
    r := r || jsonb_build_object(
      'students_active', (select count(*) from public.students where status='aktif' and deleted_at is null),
      'students_by_mode', (select coalesce(jsonb_object_agg(coalesce(learning_mode,'-'), c),'{}') from (select learning_mode, count(*) c from public.students where status='aktif' and deleted_at is null group by 1) x),
      'students_by_phase', (select coalesce(jsonb_object_agg(coalesce(phase,'-'), c),'{}') from (select phase, count(*) c from public.students where status='aktif' and deleted_at is null group by 1) x));
  end if;
  if public.can_read('ppdb') then
    r := r || jsonb_build_object('leads_open', (select count(*) from public.leads where stage not in ('aktif','batal') and deleted_at is null),
      'leads_by_stage', (select coalesce(jsonb_object_agg(stage, c),'{}') from (select stage, count(*) c from public.leads where deleted_at is null group by 1) x),
      'followups_due', (select count(*) from public.leads where next_followup <= current_date and stage not in ('aktif','batal') and deleted_at is null));
  end if;
  if public.can_read('jadwal') then
    r := r || jsonb_build_object(
      'sessions_week', (select count(*) from public.sessions where starts_at >= date_trunc('week', now()) and starts_at < date_trunc('week', now()) + interval '7 days' and status <> 'batal' and deleted_at is null),
      'attendance_rate_30d', (select round(100.0 * count(*) filter (where attendance='hadir') / nullif(count(*) filter (where attendance is not null),0),1) from public.sessions where starts_at >= now() - interval '30 days' and deleted_at is null),
      'conflicts_week', (select count(*) from public.session_conflicts(date_trunc('week', now()), date_trunc('week', now()) + interval '14 days')));
  end if;
  if public.can_read('keuangan') then
    r := r || jsonb_build_object(
      'receivable', (select coalesce(sum(total - paid),0) from public.invoices where status in ('belum','sebagian') and deleted_at is null),
      'overdue', (select coalesce(sum(total - paid),0) from public.invoices where status in ('belum','sebagian') and due_date < current_date and deleted_at is null),
      'cash_balance', (select coalesce(sum(case when direction='masuk' then amount else -amount end),0) from public.cash_ledger where deleted_at is null),
      'income_month', (select coalesce(sum(amount),0) from public.cash_ledger where direction='masuk' and deleted_at is null and entry_date >= date_trunc('month', current_date)),
      'expense_month', (select coalesce(sum(amount),0) from public.cash_ledger where direction='keluar' and deleted_at is null and entry_date >= date_trunc('month', current_date)),
      'cashflow_6m', (select coalesce(jsonb_agg(x order by m),'[]') from (select to_char(date_trunc('month', entry_date),'YYYY-MM') m,
           sum(amount) filter (where direction='masuk') masuk, sum(amount) filter (where direction='keluar') keluar
           from public.cash_ledger where deleted_at is null and entry_date >= date_trunc('month', current_date) - interval '5 months' group by 1) x));
  end if;
  if public.can_read('ujian') then
    r := r || jsonb_build_object('exams_upcoming', (select coalesce(jsonb_agg(x),'[]') from (select id, name, entry_deadline, exam_start from public.exams where deleted_at is null and coalesce(exam_start, entry_deadline) >= current_date order by coalesce(entry_deadline, exam_start) limit 5) x));
  end if;
  if public.can_read('layanan') then
    r := r || jsonb_build_object('complaints_open', (select count(*) from public.complaints where resolved_on is null and deleted_at is null));
  end if;
  return r;
end $$;
