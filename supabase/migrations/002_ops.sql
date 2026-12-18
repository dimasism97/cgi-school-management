-- ===== schedule & attendance =====
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references public.students(id) on delete cascade,
  teacher_id uuid references public.teachers(id),
  subject text,
  kind text not null default 'reguler' check (kind in ('reguler','pengganti','mentoring','lc_day','asesmen','konsultasi')),
  mode text not null default 'onsite' check (mode in ('online','onsite')),
  location_id uuid references public.locations(id),
  venue_note text,
  meeting_link text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'terjadwal' check (status in ('terjadwal','selesai','batal')),
  attendance text check (attendance in ('hadir','izin','sakit','alpa','batal_pendidik')),
  topic text,
  notes text,
  series_id uuid,
  check (ends_at > starts_at)
);
select public.setup_table('sessions','jadwal');
create index on public.sessions (starts_at);
create index on public.sessions (teacher_id, starts_at);
create index on public.sessions (student_id, starts_at);

-- conflict finder (teacher or student double-booked)
create or replace function public.session_conflicts(p_from timestamptz, p_to timestamptz)
returns table (a uuid, b uuid, reason text)
language sql stable as $$
  select s1.id, s2.id,
    case when s1.teacher_id = s2.teacher_id then 'Pendidik bentrok' else 'Siswa bentrok' end
  from public.sessions s1 join public.sessions s2
    on s1.id < s2.id and s1.status <> 'batal' and s2.status <> 'batal'
   and s1.deleted_at is null and s2.deleted_at is null
   and tstzrange(s1.starts_at, s1.ends_at) && tstzrange(s2.starts_at, s2.ends_at)
   and (s1.teacher_id = s2.teacher_id or s1.student_id = s2.student_id)
  where s1.starts_at < p_to and s1.ends_at > p_from
$$;

-- ===== learning center =====
create table public.lc_events (
  id uuid primary key default gen_random_uuid(),
  location_id uuid references public.locations(id),
  event_date date not null,
  title text not null default 'Learning Center Day',
  theme text,
  club_1 text,
  club_2 text,
  facilitator text,
  registered int,
  attended int,
  cost numeric(14,0),
  status text not null default 'rencana' check (status in ('rencana','terlaksana','batal')),
  notes text
);
select public.setup_table('lc_events','lokasi');

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  occurred_at timestamptz not null default now(),
  location_id uuid references public.locations(id),
  student_id uuid references public.students(id),
  kind text check (kind in ('cedera ringan','cedera','perundungan','kehilangan','penjemputan','perilaku','lainnya')),
  severity text check (severity in ('rendah','sedang','tinggi')),
  description text not null,
  handling text,
  parent_notified_at timestamptz,
  reporter text,
  follow_up text,
  status text not null default 'terbuka' check (status in ('terbuka','ditangani','selesai'))
);
select public.setup_table('incidents','lokasi');

-- ===== academic =====
create table public.plps (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid references public.academic_terms(id),
  teacher_id uuid references public.teachers(id),
  mentor_id uuid references public.teachers(id),
  start_date date,
  approved_date date,
  self_discovery text,
  goal_academic text,
  goal_self_discovery text,
  goal_character text,
  goal_global text,
  goal_future text,
  talent_project text,
  strategies text,
  family_role text,
  accommodations text,
  achieved_pct numeric(5,1),
  status text not null default 'draft' check (status in ('draft','disetujui','selesai'))
);
select public.setup_table('plps','akademik');

create table public.grades (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid references public.academic_terms(id),
  subject text not null,
  assessment text not null default 'formatif' check (assessment in ('formatif','sumatif','tengah_semester','akhir_semester','proyek')),
  title text,
  score numeric(5,1) not null check (score between 0 and 100),
  assessed_on date default current_date,
  teacher_id uuid references public.teachers(id),
  notes text
);
select public.setup_table('grades','akademik');

create table public.growth_ratings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid references public.academic_terms(id),
  period text not null default 'tengah_semester' check (period in ('tengah_semester','semester')),
  integrity int check (integrity between 1 and 4),
  curiosity int check (curiosity between 1 and 4),
  empathy int check (empathy between 1 and 4),
  independence int check (independence between 1 and 4),
  growth int check (growth between 1 and 4),
  global_mindedness int check (global_mindedness between 1 and 4),
  evidence text,
  observer text,
  rated_on date default current_date
);
select public.setup_table('growth_ratings','akademik');

create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid references public.academic_terms(id),
  made_on date default current_date,
  title text not null,
  program text,
  pillar text,
  rubric_score int check (rubric_score between 6 and 24),
  reason text,
  file_url text
);
select public.setup_table('portfolio_items','akademik');

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  term_id uuid references public.academic_terms(id),
  period text not null default 'tengah_semester' check (period in ('tengah_semester','semester')),
  academic_summary text,
  growth_summary text,
  portfolio_summary text,
  attendance_summary text,
  student_reflection text,
  recommendations text,
  status text not null default 'draft' check (status in ('draft','final','terkirim')),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  sent_at date
);
select public.setup_table('reports','akademik');

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  qualification text check (qualification in ('iPrimary','iLowerSecondary','International GCSE','International AS/A Level','PKBM','Internal')),
  series text,
  centre_id uuid references public.locations(id),
  entry_deadline date,
  exam_start date,
  exam_end date,
  fee numeric(14,0),
  admin_fee numeric(14,0),
  notes text
);
select public.setup_table('exams','ujian');

create table public.exam_entries (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  subject_code text,
  fee_status text not null default 'belum' check (fee_status in ('belum','lunas')),
  entry_status text not null default 'belum' check (entry_status in ('belum','terdaftar','batal')),
  result text,
  notes text
);
select public.setup_table('exam_entries','ujian');
