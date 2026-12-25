-- 024: progress reports in bulk ("Siapkan laporan") and one rule for finishing / sending them

-- 1) One report per student, semester and period
create unique index if not exists reports_one_per_period on public.reports (student_id, term_id, period) where deleted_at is null and term_id is not null;

-- 2) Finishing and sending keep their dates, whichever way the status is changed (button, form, list, bulk)
create or replace function public.tg_report_status() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'draft' then
    if tg_op = 'UPDATE' and old.status <> 'draft' then new.approved_at := null; new.approved_by := null; new.sent_at := null; end if;
    return new;
  end if;
  if new.approved_at is null then new.approved_at := now(); new.approved_by := coalesce(new.approved_by, auth.uid()); end if;
  if new.status = 'terkirim' then new.sent_at := coalesce(new.sent_at, (now() at time zone 'Asia/Jakarta')::date);
  elsif tg_op = 'UPDATE' and old.status = 'terkirim' then new.sent_at := null; end if;
  return new;
end $$;
revoke execute on function public.tg_report_status() from public, anon, authenticated;
drop trigger if exists reports_status on public.reports;
create trigger reports_status before insert or update of status on public.reports for each row execute function public.tg_report_status();

-- 3) What the app knows about each student for one report, already counted (the caller's own access applies)
create or replace function public.report_sources(p_term uuid, p_period text, p_students uuid[]) returns jsonb
language sql stable security invoker set search_path = public as $$
  with t as (select start_date, end_date, mid_date from academic_terms where id = p_term),
  st as (select distinct x id from unnest(p_students[1:500]) x),
  g as (select student_id, jsonb_agg(jsonb_build_object('s', subject, 'avg', a, 'n', n) order by subject) j, sum(n) n from (
      select g.student_id, g.subject, round(avg(g.score), 1) a, count(*) n from grades g join st on st.id = g.student_id
      where g.deleted_at is null and (p_term is null or g.term_id = p_term) group by 1, 2) x group by 1),
  gr0 as (select r.*, bool_or(r.period = p_period) over (partition by r.student_id) has from growth_ratings r join st on st.id = r.student_id
      where r.deleted_at is null and (p_term is null or r.term_id = p_term)),
  gr as (select student_id, count(*) n, jsonb_build_object('integrity', avg(integrity), 'curiosity', avg(curiosity), 'empathy', avg(empathy), 'independence', avg(independence), 'growth', avg(growth), 'global_mindedness', avg(global_mindedness)) j,
        (array_agg(evidence order by rated_on desc nulls last, created_at desc) filter (where nullif(btrim(evidence), '') is not null))[1] ev
      from gr0 where period = p_period or not has group by 1),
  po as (select p.student_id, count(*) n, jsonb_agg(jsonb_build_object('t', p.title, 'p', p.program, 'r', p.rubric_score) order by p.made_on nulls last, p.created_at) j from portfolio_items p join st on st.id = p.student_id
      where p.deleted_at is null and (p_term is null or p.term_id = p_term) group by 1),
  att as (select s.student_id, count(*) n, count(*) filter (where s.attendance = 'hadir') h from sessions s join st on st.id = s.student_id left join t on true
      where s.deleted_at is null and s.attendance is not null and s.attendance <> 'batal_pendidik'
        and (p_term is null or (s.starts_at >= t.start_date::timestamp at time zone 'Asia/Jakarta'
          and s.starts_at < ((case when p_period = 'tengah_semester' then coalesce(t.mid_date, t.end_date) else t.end_date end) + 1)::timestamp at time zone 'Asia/Jakarta'))
      group by 1)
  select coalesce(jsonb_object_agg(st.id, jsonb_build_object('grades', coalesce(g.j, '[]'), 'n_grades', coalesce(g.n, 0), 'growth', gr.j, 'n_growth', coalesce(gr.n, 0), 'evidence', gr.ev,
      'portfolio', coalesce(po.j, '[]'), 'n_portfolio', coalesce(po.n, 0), 'present', coalesce(att.h, 0), 'sessions', coalesce(att.n, 0))), '{}')
  from st left join g on g.student_id = st.id left join gr on gr.student_id = st.id left join po on po.student_id = st.id left join att on att.student_id = st.id
$$;
revoke execute on function public.report_sources(uuid, text, uuid[]) from public, anon;
grant execute on function public.report_sources(uuid, text, uuid[]) to authenticated;

-- 4) Save many drafts at once: missing reports are created, drafts are updated, finished reports are never touched.
--    p_rows: [{student_id, academic_summary, growth_summary, portfolio_summary, attendance_summary}], null = leave as it is.
create or replace function public.save_report_drafts(p_term uuid, p_period text, p_rows jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare made int; done int;
begin
  if not public.can_write('akademik') then raise exception 'Anda hanya punya akses baca di modul ini.'; end if;
  if p_term is null or p_period not in ('tengah_semester', 'semester') then raise exception 'Pilih semester dan periode'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 500 then raise exception 'Pilih 1 sampai 500 siswa'; end if;
  with x as (select distinct on (student_id) * from jsonb_to_recordset(p_rows) as r(student_id uuid, academic_summary text, growth_summary text, portfolio_summary text, attendance_summary text)),
  u as (update reports r set academic_summary = coalesce(x.academic_summary, r.academic_summary), growth_summary = coalesce(x.growth_summary, r.growth_summary),
          portfolio_summary = coalesce(x.portfolio_summary, r.portfolio_summary), attendance_summary = coalesce(x.attendance_summary, r.attendance_summary)
        from x where r.student_id = x.student_id and r.term_id = p_term and r.period = p_period and r.deleted_at is null and r.status = 'draft'
          and (x.academic_summary, x.growth_summary, x.portfolio_summary, x.attendance_summary) is distinct from (null::text, null::text, null::text, null::text) returning 1)
  select count(*) into done from u;
  with x as (select distinct on (student_id) * from jsonb_to_recordset(p_rows) as r(student_id uuid, academic_summary text, growth_summary text, portfolio_summary text, attendance_summary text)),
  i as (insert into reports(student_id, term_id, period, academic_summary, growth_summary, portfolio_summary, attendance_summary)
        select x.student_id, p_term, p_period, x.academic_summary, x.growth_summary, x.portfolio_summary, x.attendance_summary
        from x join students s on s.id = x.student_id and s.deleted_at is null
        on conflict (student_id, term_id, period) where deleted_at is null and term_id is not null do nothing returning 1)
  select count(*) into made from i;
  return jsonb_build_object('created', made, 'updated', done);
end $$;
revoke execute on function public.save_report_drafts(uuid, text, jsonb) from public, anon;
grant execute on function public.save_report_drafts(uuid, text, jsonb) to authenticated;
