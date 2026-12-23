-- Backlog 8: summary report per period (weekly / monthly / custom) + management dashboard.
-- period_summary runs as the caller (RLS applies) and only fills the sections the caller's role may read.

create or replace function public.period_summary(p_from date, p_to date)
returns jsonb language plpgsql stable set search_path = public as $$
declare
  r jsonb := jsonb_build_object('from', p_from, 'to', p_to);
  t0 timestamptz := (p_from::text || ' 00:00:00+07')::timestamptz;
  t1 timestamptz := ((p_to + 1)::text || ' 00:00:00+07')::timestamptz;
begin
  if p_to < p_from or p_to - p_from > 400 then raise exception 'Rentang tanggal tidak valid'; end if;

  if public.can_read('siswa') then
    r := r || jsonb_build_object('siswa', jsonb_build_object(
      'active', (select count(*) from students where status = 'aktif' and deleted_at is null),
      'by_status', (select coalesce(jsonb_object_agg(coalesce(status,'-'), c), '{}') from (select status, count(*) c from students where deleted_at is null group by 1) x),
      'by_mode', (select coalesce(jsonb_object_agg(coalesce(learning_mode,'-'), c), '{}') from (select learning_mode, count(*) c from students where status='aktif' and deleted_at is null group by 1) x),
      'by_phase', (select coalesce(jsonb_object_agg(coalesce(phase,'-'), c), '{}') from (select phase, count(*) c from students where status='aktif' and deleted_at is null group by 1) x),
      'new', (select count(*) from students where join_date between p_from and p_to and deleted_at is null),
      'new_list', (select coalesce(jsonb_agg(x order by x.join_date), '[]') from (select id, full_name, join_date, phase, learning_mode from students where join_date between p_from and p_to and deleted_at is null order by join_date limit 12) x)));
  end if;

  if public.can_read('jadwal') then
    r := r || jsonb_build_object('jadwal', (
      with s as (
        select s.*, extract(epoch from (s.ends_at - s.starts_at)) / 3600.0 h from sessions s
        where s.starts_at >= t0 and s.starts_at < t1 and s.deleted_at is null)
      select jsonb_build_object(
        'total', (select count(*) from s where status <> 'batal'),
        'done', (select count(*) from s where status = 'selesai'),
        'cancelled', (select count(*) from s where status = 'batal'),
        'makeup', (select count(*) from s where kind = 'pengganti'),
        'hours', (select round(coalesce(sum(h), 0)::numeric, 1) from s where status <> 'batal'),
        'by_mode', (select coalesce(jsonb_object_agg(coalesce(mode,'-'), c), '{}') from (select mode, count(*) c from s where status <> 'batal' group by 1) x),
        'attendance', (select coalesce(jsonb_object_agg(coalesce(attendance,'belum'), c), '{}') from (select attendance, count(*) c from s where status <> 'batal' group by 1) x),
        'rate', (select round(100.0 * count(*) filter (where attendance = 'hadir') / nullif(count(*) filter (where attendance is not null), 0), 1) from s),
        'with_notes', (select count(*) from s where coalesce(nullif(trim(notes), ''), nullif(trim(topic), '')) is not null),
        'by_subject', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (select coalesce(subject, '-') subject, count(*) n from s where status <> 'batal' group by 1 order by 2 desc limit 8) x),
        'by_teacher', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (
            select t.full_name name, count(*) n, round(sum(s.h)::numeric, 1) hours,
                   round(100.0 * count(*) filter (where s.attendance = 'hadir') / nullif(count(*) filter (where s.attendance is not null), 0), 1) rate
            from s join teachers t on t.id = s.teacher_id where s.status <> 'batal' group by t.full_name order by 2 desc limit 10) x),
        'low_attendance', (select coalesce(jsonb_agg(x order by x.rate), '[]') from (
            select st.id, st.full_name name, count(*) filter (where s.attendance is not null) marked,
                   count(*) filter (where s.attendance = 'alpa') alpa,
                   round(100.0 * count(*) filter (where s.attendance = 'hadir') / nullif(count(*) filter (where s.attendance is not null), 0), 1) rate
            from s join students st on st.id = s.student_id where s.status <> 'batal' group by st.id, st.full_name
            having count(*) filter (where s.attendance is not null) >= 2
               and 100.0 * count(*) filter (where s.attendance = 'hadir') / nullif(count(*) filter (where s.attendance is not null), 0) < 80
            order by 5 limit 8) x),
        'conflicts', (select count(*) from public.session_conflicts(t0, t1)))));
  end if;

  if public.can_read('keuangan') then
    r := r || jsonb_build_object('keuangan', jsonb_build_object(
      'invoiced', (select coalesce(sum(total), 0) from invoices where period_month between date_trunc('month', p_from)::date and p_to and deleted_at is null),
      'invoices', (select count(*) from invoices where period_month between date_trunc('month', p_from)::date and p_to and deleted_at is null),
      'collected', (select coalesce(sum(amount), 0) from payments where paid_on between p_from and p_to and deleted_at is null),
      'payments', (select count(*) from payments where paid_on between p_from and p_to and deleted_at is null),
      'cash_in', (select coalesce(sum(amount), 0) from cash_ledger where direction = 'masuk' and entry_date between p_from and p_to and deleted_at is null),
      'cash_out', (select coalesce(sum(amount), 0) from cash_ledger where direction = 'keluar' and entry_date between p_from and p_to and deleted_at is null),
      'by_category', (select coalesce(jsonb_agg(x order by x.direction, x.amount desc), '[]') from (
          select coalesce(category, 'Lainnya') category, direction, sum(amount) amount, count(*) n from cash_ledger
          where entry_date between p_from and p_to and deleted_at is null group by 1, 2) x),
      'balance', (select coalesce(sum(case when direction = 'masuk' then amount else -amount end), 0) from cash_ledger where entry_date <= p_to and deleted_at is null),
      'receivable', (select coalesce(sum(total - paid), 0) from invoices where status in ('belum','sebagian') and deleted_at is null),
      'overdue', (select coalesce(sum(total - paid), 0) from invoices where status in ('belum','sebagian') and due_date < least(p_to + 1, current_date) and deleted_at is null),
      'overdue_list', (select coalesce(jsonb_agg(x order by x.due_date), '[]') from (
          select i.id, i.number, st.full_name name, i.total - i.paid amount, i.due_date from invoices i left join students st on st.id = i.student_id
          where i.status in ('belum','sebagian') and i.due_date < least(p_to + 1, current_date) and i.deleted_at is null order by i.due_date limit 8) x)));
  end if;

  if public.can_read('honor') then
    r := r || jsonb_build_object('honor', (select jsonb_build_object(
      'count', count(*), 'gross', coalesce(sum(gross), 0), 'net', coalesce(sum(net), 0), 'hours', coalesce(sum(hours), 0),
      'by_status', coalesce(jsonb_object_agg(status, c) filter (where status is not null), '{}'))
      from (select p.*, count(*) over (partition by p.status) c from payroll p
            where p.period_month between date_trunc('month', p_from)::date and p_to and p.deleted_at is null) x));
  end if;

  if public.can_read('ppdb') then
    r := r || jsonb_build_object('ppdb', (
      with l as (select * from leads where received_at between p_from and p_to and deleted_at is null)
      select jsonb_build_object(
        'new', (select count(*) from l),
        'converted', (select count(*) from l where stage = 'aktif'),
        'lost', (select count(*) from l where stage = 'batal'),
        'by_source', (select coalesce(jsonb_object_agg(coalesce(source,'-'), c), '{}') from (select source, count(*) c from l group by 1) x),
        'by_stage', (select coalesce(jsonb_object_agg(stage, c), '{}') from (select stage, count(*) c from l group by 1) x),
        'lost_reasons', (select coalesce(jsonb_agg(x), '[]') from (select coalesce(lost_reason, '-') reason, count(*) n from l where stage = 'batal' group by 1 order by 2 desc limit 6) x),
        'open_now', (select coalesce(jsonb_object_agg(stage, c), '{}') from (select stage, count(*) c from leads where stage not in ('aktif','batal') and deleted_at is null group by 1) x),
        'followups_due', (select count(*) from leads where next_followup <= current_date and stage not in ('aktif','batal') and deleted_at is null))));
  end if;

  if public.can_read('akademik') then
    r := r || jsonb_build_object('akademik', jsonb_build_object(
      'grades', (select count(*) from grades where assessed_on between p_from and p_to and deleted_at is null),
      'avg_score', (select round(avg(score), 1) from grades where assessed_on between p_from and p_to and deleted_at is null),
      'by_subject', (select coalesce(jsonb_agg(x order by x.n desc), '[]') from (
          select coalesce(subject,'-') subject, count(*) n, round(avg(score), 1) avg from grades
          where assessed_on between p_from and p_to and deleted_at is null group by 1 order by 2 desc limit 10) x),
      'growth', (select jsonb_build_object('n', count(*), 'integrity', round(avg(integrity), 2), 'curiosity', round(avg(curiosity), 2), 'empathy', round(avg(empathy), 2),
                  'independence', round(avg(independence), 2), 'growth', round(avg(growth), 2), 'global_mindedness', round(avg(global_mindedness), 2))
                 from growth_ratings where rated_on between p_from and p_to and deleted_at is null),
      'portfolio', (select count(*) from portfolio_items where made_on between p_from and p_to and deleted_at is null),
      'portfolio_by_pillar', (select coalesce(jsonb_object_agg(coalesce(pillar,'-'), c), '{}') from (select pillar, count(*) c from portfolio_items where made_on between p_from and p_to and deleted_at is null group by 1) x),
      'reports_final', (select count(*) from reports where approved_at >= t0 and approved_at < t1 and deleted_at is null),
      'reports_draft', (select count(*) from reports where status = 'draft' and deleted_at is null),
      'plp_active', (select count(*) from plps where deleted_at is null and coalesce(status, '') not in ('selesai','batal')),
      'plp_avg', (select round(avg(achieved_pct), 1) from plps where deleted_at is null and coalesce(status, '') not in ('batal'))));
  end if;

  if public.can_read('ujian') then
    r := r || jsonb_build_object('ujian', (select coalesce(jsonb_agg(x order by x.d), '[]') from (
      select e.id, e.name, e.entry_deadline, e.exam_start, e.exam_end, coalesce(e.exam_start, e.entry_deadline) d,
             (select count(*) from exam_entries ee where ee.exam_id = e.id and ee.deleted_at is null) entries
      from exams e where e.deleted_at is null
        and (e.exam_start between p_from and p_to or e.entry_deadline between p_from and p_to or (e.exam_start <= p_to and coalesce(e.exam_end, e.exam_start) >= p_from))
      limit 10) x));
  end if;

  if public.can_read('lokasi') then
    r := r || jsonb_build_object('insiden', (
      with i as (select * from incidents where occurred_at >= t0 and occurred_at < t1 and deleted_at is null)
      select jsonb_build_object(
        'total', (select count(*) from i),
        'by_severity', (select coalesce(jsonb_object_agg(coalesce(severity,'-'), c), '{}') from (select severity, count(*) c from i group by 1) x),
        'by_kind', (select coalesce(jsonb_object_agg(coalesce(kind,'-'), c), '{}') from (select kind, count(*) c from i group by 1) x),
        'parent_notified', (select count(*) from i where parent_notified_at is not null),
        'open_now', (select count(*) from incidents where coalesce(status,'terbuka') <> 'selesai' and deleted_at is null),
        'list', (select coalesce(jsonb_agg(x order by x.occurred_at), '[]') from (
            select i.id, i.occurred_at, i.kind, i.severity, i.status, st.full_name student from i left join students st on st.id = i.student_id order by i.occurred_at limit 10) x)))
      , 'lc_day', (select jsonb_build_object('events', count(*), 'registered', coalesce(sum(registered), 0), 'attended', coalesce(sum(attended), 0), 'cost', coalesce(sum(cost), 0))
                  from lc_events where event_date between p_from and p_to and deleted_at is null));
  end if;

  if public.can_read('layanan') then
    r := r || jsonb_build_object('keluhan', (
      with c as (select * from complaints where received_on between p_from and p_to and deleted_at is null)
      select jsonb_build_object(
        'received', (select count(*) from c),
        'resolved', (select count(*) from complaints where resolved_on between p_from and p_to and deleted_at is null),
        'open_now', (select count(*) from complaints where resolved_on is null and deleted_at is null),
        'avg_response_days', (select round(avg(responded_on - received_on), 1) from c where responded_on is not null),
        'avg_resolve_days', (select round(avg(resolved_on - received_on), 1) from c where resolved_on is not null),
        'sla_response', (select round(100.0 * count(*) filter (where responded_on - received_on <= 2) / nullif(count(*) filter (where responded_on is not null), 0), 0) from c),
        'satisfied_pct', (select round(100.0 * count(*) filter (where satisfied) / nullif(count(*) filter (where satisfied is not null), 0), 0) from c),
        'by_category', (select coalesce(jsonb_object_agg(coalesce(category,'-'), n), '{}') from (select category, count(*) n from c group by 1) x),
        'by_channel', (select coalesce(jsonb_object_agg(coalesce(channel,'-'), n), '{}') from (select channel, count(*) n from c group by 1) x),
        'open_list', (select coalesce(jsonb_agg(x order by x.received_on), '[]') from (
            select c2.id, c2.received_on, c2.category, c2.reporter_name, c2.pic from complaints c2 where c2.resolved_on is null and c2.deleted_at is null order by c2.received_on limit 8) x))));
  end if;

  if public.can_read('mutu') then
    r := r || jsonb_build_object('mutu', jsonb_build_object(
      'ncr_found', (select count(*) from ncrs where found_on between p_from and p_to and deleted_at is null),
      'ncr_closed', (select count(*) from ncrs where closed_on between p_from and p_to and deleted_at is null),
      'ncr_open', (select count(*) from ncrs where closed_on is null and deleted_at is null),
      'risk_high', (select count(*) from risks where coalesce(score, 0) >= 15 and coalesce(status, '') not in ('selesai','tutup') and deleted_at is null)));
  end if;

  return r;
end $$;

-- trend: the last p_n weeks / months up to p_end, one row each (keys only for modules the caller may read)
create or replace function public.summary_trend(p_unit text, p_n int, p_end date)
returns jsonb language plpgsql stable set search_path = public as $$
declare
  res jsonb := '[]';
  st date; en date; i int; row jsonb;
  sch boolean := public.can_read('jadwal'); fin boolean := public.can_read('keuangan'); pp boolean := public.can_read('ppdb');
  lay boolean := public.can_read('layanan'); lok boolean := public.can_read('lokasi');
begin
  if p_unit not in ('minggu','bulan') or p_n < 1 or p_n > 24 then raise exception 'Parameter tren tidak valid'; end if;
  for i in reverse p_n - 1 .. 0 loop
    if p_unit = 'minggu' then
      st := date_trunc('week', p_end)::date - 7 * i; en := st + 6;
    else
      st := (date_trunc('month', p_end) - make_interval(months => i))::date; en := (st + interval '1 month')::date - 1;
    end if;
    row := jsonb_build_object('from', st, 'to', en);
    if sch then
      row := row || (select jsonb_build_object('sessions', count(*) filter (where status <> 'batal'),
          'rate', round(100.0 * count(*) filter (where attendance = 'hadir') / nullif(count(*) filter (where attendance is not null), 0), 1))
        from sessions where starts_at >= (st::text || ' 00:00:00+07')::timestamptz and starts_at < ((en + 1)::text || ' 00:00:00+07')::timestamptz and deleted_at is null);
    end if;
    if fin then
      row := row || (select jsonb_build_object('cash_in', coalesce(sum(amount) filter (where direction = 'masuk'), 0), 'cash_out', coalesce(sum(amount) filter (where direction = 'keluar'), 0))
        from cash_ledger where entry_date between st and en and deleted_at is null);
    end if;
    if pp then row := row || jsonb_build_object('leads', (select count(*) from leads where received_at between st and en and deleted_at is null)); end if;
    if lay then row := row || jsonb_build_object('complaints', (select count(*) from complaints where received_on between st and en and deleted_at is null)); end if;
    if lok then row := row || jsonb_build_object('incidents', (select count(*) from incidents where occurred_at >= (st::text || ' 00:00:00+07')::timestamptz and occurred_at < ((en + 1)::text || ' 00:00:00+07')::timestamptz and deleted_at is null)); end if;
    res := res || jsonb_build_array(row);
  end loop;
  return res;
end $$;

revoke execute on function public.period_summary(date, date) from public, anon;
revoke execute on function public.summary_trend(text, int, date) from public, anon;
grant execute on function public.period_summary(date, date) to authenticated;
grant execute on function public.summary_trend(text, int, date) to authenticated;

-- narrative notes kept with a period, for documentation (highlights, issues, follow-up)
create table if not exists public.summary_notes (
  id uuid primary key default gen_random_uuid(),
  period_from date not null,
  period_to date not null,
  unit text not null default 'custom' check (unit in ('minggu','bulan','custom')),
  highlights text,
  issues text,
  actions text,
  unique (period_from, period_to)
);
alter table public.summary_notes
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists created_by uuid default auth.uid(),
  add column if not exists updated_by uuid,
  add column if not exists deleted_at timestamptz,
  add column if not exists is_demo boolean not null default false;
alter table public.summary_notes enable row level security;

create or replace function public.can_write_summary() returns boolean language sql stable security definer set search_path = public as $$
  select public.my_role() in ('pimpinan','manager','akademik','operasional')
$$;
revoke execute on function public.can_write_summary() from public, anon;
grant execute on function public.can_write_summary() to authenticated;

create policy summary_notes_r on public.summary_notes for select to authenticated using ((select public.is_staff()));
create policy summary_notes_i on public.summary_notes for insert to authenticated with check ((select public.can_write_summary()));
create policy summary_notes_u on public.summary_notes for update to authenticated using ((select public.can_write_summary())) with check ((select public.can_write_summary()));
create trigger summary_notes_touch before update on public.summary_notes for each row execute function public.tg_touch();
create trigger summary_notes_audit after insert or update or delete on public.summary_notes for each row execute function public.tg_audit();
insert into public.table_modules(table_name, module) values ('summary_notes', 'dashboard') on conflict (table_name) do nothing;
