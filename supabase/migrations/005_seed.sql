-- Baseline (real) master data from CGI documents
insert into public.academic_terms(name, start_date, mid_date, end_date, is_active) values
 ('2026/2027 Ganjil', '2026-07-13', '2026-09-28', '2026-12-19', false),
 ('2026/2027 Genap',  '2027-01-04', '2027-03-22', '2027-06-18', true);

insert into public.quality_objectives(no, name, target, direction, unit, pic, method, frequency) values
 (1,'Kepuasan keluarga (skala 5)',4.2,'>=','','Mavra','Survei kepuasan','Per semester'),
 (2,'Ketuntasan unit akademik (skor ≥ 70)',85,'>=','%','Viqqi','Rekap nilai','Bulanan'),
 (3,'PLP tersusun ≤ 3 minggu sejak mulai',100,'>=','%','Viqqi','Log PLP','Per penerimaan'),
 (4,'Sesi terlaksana sesuai jadwal (termasuk pengganti)',98,'>=','%','Mavra','Absensi','Bulanan'),
 (5,'Laporan tengah semester & semester tepat waktu',95,'>=','%','Mavra','Rekap laporan','Per semester'),
 (6,'Keluhan selesai sesuai SLA',100,'>=','%','Mavra','Register keluhan','Bulanan'),
 (7,'Pendidik dengan evaluasi ≥ Baik',90,'>=','%','Viqqi','Evaluasi pendidik','Per semester'),
 (8,'Retensi peserta didik antar-semester',85,'>=','%','Dimas','Database siswa','Per semester'),
 (9,'Piutang > 30 hari (porsi tagihan)',5,'<=','%','Dimas','Laporan keuangan','Bulanan');

insert into public.risks(process, risk, cause, effect, likelihood, impact, control, pic, status) values
 ('Pembelajaran','Pendidik berhalangan mendadak','Pendidik lepas, jadwal padat','Sesi batal, keluarga kecewa',4,3,'Pool pendidik cadangan, sesi pengganti ≤ 7 hari','Mavra','dipantau'),
 ('Pembelajaran','Mutu pengajaran tidak konsisten','Latar pendidik beragam','Capaian rendah, keluhan',3,4,'Orientasi, observasi per semester, rubrik','Viqqi','dipantau'),
 ('Learning Center','Insiden keselamatan anak saat kegiatan tatap muka','Ruang publik','Cedera, reputasi',2,5,'Rasio pengawasan, P3K, kode jemput','Mavra','dipantau'),
 ('Pemasaran','Klaim promosi berlebihan','Tekanan target pendaftaran','Keluhan, risiko hukum',2,4,'Review materi promosi oleh Pimpinan & Kepala Akademik','Dimas','dipantau'),
 ('Keuangan','Arus kas negatif semester awal','Siswa sedikit, biaya tetap','Honor terlambat',3,4,'Bayar di muka, anggaran ketat','Dimas','dipantau'),
 ('Tata usaha','Kebocoran data pribadi anak','Berbagi file sembarangan','Pelanggaran privasi',2,4,'Akses berbasis peran, audit log, file privat','Mavra','dipantau'),
 ('Kemitraan','PKBM / approved centre tertunda','Proses administrasi mitra','Jalur dokumen hasil belajar terhambat',3,3,'Dua opsi mitra, komunikasi jujur','Dimas','terbuka');

-- ===== demo data (is_demo = true), loadable & removable by pimpinan =====
create or replace function public.purge_demo() returns void language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() is distinct from 'pimpinan' then raise exception 'Hanya Pimpinan'; end if;
  delete from public.cash_ledger where is_demo; delete from public.payments where is_demo; delete from public.invoices where is_demo;
  delete from public.payroll where is_demo; delete from public.exam_entries where is_demo; delete from public.exams where is_demo;
  delete from public.reports where is_demo; delete from public.portfolio_items where is_demo; delete from public.growth_ratings where is_demo;
  delete from public.grades where is_demo; delete from public.plps where is_demo; delete from public.sessions where is_demo;
  delete from public.complaints where is_demo; delete from public.incidents where is_demo; delete from public.lc_events where is_demo;
  delete from public.leads where is_demo; delete from public.students where is_demo; delete from public.teachers where is_demo;
  delete from public.fee_plans where is_demo; delete from public.letters where is_demo; delete from public.inventory where is_demo;
  delete from public.documents where is_demo; delete from public.locations where is_demo;
end $$;

create or replace function public.seed_demo() returns void language plpgsql security definer set search_path = public as $$
declare
  lc uuid; lc2 uuid; pk uuid; ac uuid; f_on uuid; f_hy uuid; f_os uuid; f_osh uuid;
  t1 uuid; t2 uuid; t3 uuid; t4 uuid; term uuid; ex uuid;
  s uuid[]; inv uuid; i int; wk timestamptz := date_trunc('week', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta';
begin
  if public.my_role() is distinct from 'pimpinan' then raise exception 'Hanya Pimpinan'; end if;
  perform public.purge_demo();
  select id into term from public.academic_terms where is_active limit 1;

  insert into public.locations(name, kind, city, address, capacity, pic_name, is_demo) values ('Learning Center Jakarta Selatan (contoh)','learning_center','Jakarta','Jl. Contoh No. 1, Kebayoran Baru',30,'Mavra Guher',true) returning id into lc;
  insert into public.locations(name, kind, city, address, capacity, is_demo) values ('Learning Center Bandung (contoh)','learning_center','Bandung','Jl. Contoh No. 2, Dago',20,true) returning id into lc2;
  insert into public.locations(name, kind, city, is_demo) values ('PKBM Mitra Contoh','pkbm','Jakarta',true) returning id into pk;
  insert into public.locations(name, kind, city, is_demo) values ('Pearson Approved Centre (contoh)','approved_centre','Jakarta',true) returning id into ac;

  insert into public.fee_plans(name, learning_mode, venue_type, sessions_per_week, price_per_month, registration_fee, is_demo) values ('Online 3x','online','online',3,2200000,1500000,true) returning id into f_on;
  insert into public.fee_plans(name, learning_mode, venue_type, sessions_per_week, price_per_month, registration_fee, is_demo) values ('Hybrid 3x','hybrid','learning_center',3,2900000,1500000,true) returning id into f_hy;
  insert into public.fee_plans(name, learning_mode, venue_type, sessions_per_week, price_per_month, registration_fee, is_demo) values ('Onsite Learning Center 4x','onsite','learning_center',4,3600000,1500000,true) returning id into f_os;
  insert into public.fee_plans(name, learning_mode, venue_type, sessions_per_week, price_per_month, registration_fee, is_demo) values ('Onsite Home Learning 4x','onsite','home',4,4400000,1500000,true) returning id into f_osh;

  insert into public.teachers(full_name, gender, phone, city, education, subjects, levels, teaching_modes, rate_level, rate_per_hour, microteaching_score, background_check, stifin_type, is_demo)
  values ('Nadia Rahma (contoh)','P','0812-0000-0001','Jakarta','S1 Pendidikan Bahasa Inggris','English, Global Citizenship','Primary, Lower Secondary','online, onsite','B',90000,86,true,'Feeling',true) returning id into t1;
  insert into public.teachers(full_name, gender, phone, city, education, subjects, levels, teaching_modes, rate_level, rate_per_hour, microteaching_score, background_check, stifin_type, is_demo)
  values ('Rizky Pratama (contoh)','L','0812-0000-0002','Jakarta','S1 Matematika','Mathematics, Computing','Primary, Lower Secondary, Upper Secondary','onsite','A',110000,90,true,'Thinking',true) returning id into t2;
  insert into public.teachers(full_name, gender, phone, city, education, subjects, levels, teaching_modes, rate_level, rate_per_hour, microteaching_score, background_check, stifin_type, is_demo)
  values ('Sinta Maharani (contoh)','P','0812-0000-0003','Bandung','S1 Biologi','Science','Primary, Lower Secondary','online, onsite','B',95000,84,true,'Intuiting',true) returning id into t3;
  insert into public.teachers(full_name, gender, phone, city, education, subjects, levels, teaching_modes, rate_level, rate_per_hour, microteaching_score, background_check, stifin_type, is_demo)
  values ('Bagus Wicaksono (contoh)','L','0812-0000-0004','Jakarta','S1 PGSD','Bahasa Indonesia, Pendidikan Pancasila, Character Lab','Fondasi, Primary','online','B',85000,82,false,'Sensing',true) returning id into t4;

  with x as (
    insert into public.students(full_name, nickname, gender, birth_date, phase, year_level, learning_mode, venue_type, location_id, pkbm_id, fee_plan_id, city, stifin_type, stifin_drive, interests, status, guardian_name, guardian_relation, guardian_phone, homeroom_teacher_id, pickup_code, is_demo)
    values
     ('Alya Putri Ramadhani (contoh)','Alya','P','2016-03-12','Primary','Year 5','hybrid','learning_center',lc,pk,f_hy,'Jakarta','Feeling','extrovert','Menggambar, drama, kucing','aktif','Ibu Rina','Ibu','0813-1000-0001',t1,'A7K2',true),
     ('Bima Arya Nugraha (contoh)','Bima','L','2013-08-01','Lower Secondary','Year 8','onsite','home',null,pk,f_osh,'Jakarta','Thinking','introvert','Robotik, catur','aktif','Bapak Arif','Ayah','0813-1000-0002',t2,'B4M9',true),
     ('Citra Kirana (contoh)','Citra','P','2017-11-20','Primary','Year 4','online','online',null,pk,f_on,'Surabaya','Intuiting','extrovert','Menulis cerita, sains','aktif','Ibu Dewi','Ibu','0813-1000-0003',t3,null,true),
     ('Daffa Alfarizi (contoh)','Daffa','L','2015-05-05','Primary','Year 6','onsite','learning_center',lc,pk,f_os,'Jakarta','Sensing','extrovert','Sepak bola, Lego','aktif','Bapak Hadi','Ayah','0813-1000-0004',t4,'D2F5',true),
     ('Eliza Hartono (contoh)','Eli','P','2011-02-14','Upper Secondary','Year 10','hybrid','learning_center',lc2,pk,f_hy,'Bandung','Insting','introvert','Biola, debat','aktif','Ibu Maya','Ibu','0813-1000-0005',t1,'E8Q1',true),
     ('Farel Mahendra (contoh)','Farel','L','2014-09-09','Lower Secondary','Year 7','online','online',null,pk,f_on,'Medan','Thinking','extrovert','Coding, game edukasi','aktif','Bapak Yusuf','Ayah','0813-1000-0006',t2,null,true),
     ('Gita Larasati (contoh)','Gita','P','2018-06-30','Fondasi','Pre-Year 1','onsite','home',null,null,f_osh,'Jakarta','Feeling','introvert','Menari, mewarnai','aktif','Ibu Sari','Ibu','0813-1000-0007',t4,'G3H6',true),
     ('Hafiz Ramadhan (contoh)','Hafiz','L','2012-12-01','Lower Secondary','Year 9','hybrid','flexible',null,pk,f_hy,'Jakarta','Intuiting','extrovert','Fotografi, wirausaha','cuti','Bapak Fajar','Ayah','0813-1000-0008',t3,null,true)
    returning id
  ) select array_agg(id) into s from x;

  insert into public.leads(received_at, parent_name, phone, child_name, child_age, phase_interest, mode_interest, city, source, stage, pic, next_followup, is_demo) values
   (current_date - 12,'Ibu Laras','0815-2000-0001','Kayla',9,'Primary','hybrid','Jakarta','Instagram','konsultasi','Mavra',current_date,true),
   (current_date - 9,'Bapak Andi','0815-2000-0002','Rafa',12,'Lower Secondary','online','Makassar','Website','tes_stifin','Mavra',current_date + 2,true),
   (current_date - 7,'Ibu Nita','0815-2000-0003','Zahra',6,'Fondasi','onsite','Jakarta','Referensi orang tua','lead','Dimas',current_date - 1,true),
   (current_date - 5,'Bapak Hendra','0815-2000-0004','Kenzo',14,'Upper Secondary','hybrid','Bandung','TikTok','asesmen','Viqqi',current_date + 3,true),
   (current_date - 3,'Ibu Putri','0815-2000-0005','Naura',10,'Primary','onsite','Jakarta','Event','plp','Viqqi',current_date + 1,true),
   (current_date - 20,'Ibu Wulan','0815-2000-0006','Arka',8,'Primary','online','Bali','Instagram','batal','Mavra',null,true);

  -- this week + last 3 weeks of sessions
  for i in 0..3 loop
    insert into public.sessions(student_id, teacher_id, subject, kind, mode, location_id, venue_note, meeting_link, starts_at, ends_at, status, attendance, topic, is_demo) values
     (s[1], t1, 'English', 'reguler', 'onsite', lc, null, null, wk - (i*7||' days')::interval + interval '1 day 9 hours', wk - (i*7||' days')::interval + interval '1 day 11 hours', case when i=0 then 'terjadwal' else 'selesai' end, case when i=0 then null else 'hadir' end, 'Unit 4 — Persuasive writing', true),
     (s[1], t2, 'Mathematics', 'reguler', 'online', null, null, 'https://meet.google.com/contoh', wk - (i*7||' days')::interval + interval '3 days 9 hours', wk - (i*7||' days')::interval + interval '3 days 11 hours', case when i=0 then 'terjadwal' else 'selesai' end, case when i=0 then null when i=2 then 'izin' else 'hadir' end, 'Fractions & decimals', true),
     (s[2], t2, 'Mathematics', 'reguler', 'onsite', null, 'Rumah siswa, Kebayoran', null, wk - (i*7||' days')::interval + interval '2 days 13 hours', wk - (i*7||' days')::interval + interval '2 days 15 hours', case when i=0 then 'terjadwal' else 'selesai' end, case when i=0 then null else 'hadir' end, 'Algebra — linear equations', true),
     (s[3], t3, 'Science', 'reguler', 'online', null, null, 'https://meet.google.com/contoh2', wk - (i*7||' days')::interval + interval '1 day 15 hours', wk - (i*7||' days')::interval + interval '1 day 16 hours 30 minutes', case when i=0 then 'terjadwal' else 'selesai' end, case when i=0 then null when i=1 then 'sakit' else 'hadir' end, 'Living things & habitats', true),
     (s[4], t4, 'Bahasa Indonesia', 'reguler', 'onsite', lc, null, null, wk - (i*7||' days')::interval + interval '4 days 9 hours', wk - (i*7||' days')::interval + interval '4 days 11 hours', case when i=0 then 'terjadwal' else 'selesai' end, case when i=0 then null else 'hadir' end, 'Teks narasi', true),
     (s[5], t1, 'English', 'reguler', 'onsite', lc2, null, null, wk - (i*7||' days')::interval + interval '2 days 9 hours', wk - (i*7||' days')::interval + interval '2 days 11 hours', case when i=0 then 'terjadwal' else 'selesai' end, case when i=0 then null else 'hadir' end, 'IGCSE English — reading', true),
     (s[6], t2, 'Computing', 'reguler', 'online', null, null, 'https://meet.google.com/contoh3', wk - (i*7||' days')::interval + interval '4 days 14 hours', wk - (i*7||' days')::interval + interval '4 days 16 hours', case when i=0 then 'terjadwal' else 'selesai' end, case when i=0 then null when i=3 then 'alpa' else 'hadir' end, 'Scratch → Python', true),
     (s[7], t4, 'Character Lab', 'reguler', 'onsite', null, 'Rumah siswa', null, wk - (i*7||' days')::interval + interval '0 days 9 hours', wk - (i*7||' days')::interval + interval '0 days 10 hours 30 minutes', case when i=0 then 'terjadwal' else 'selesai' end, case when i=0 then null else 'hadir' end, 'Kebiasaan pagi', true);
  end loop;
  -- an intentional double booking to show conflict detection
  insert into public.sessions(student_id, teacher_id, subject, kind, mode, location_id, starts_at, ends_at, status, is_demo)
  values (s[4], t2, 'Mathematics', 'pengganti', 'onsite', lc, wk + interval '2 days 14 hours', wk + interval '2 days 16 hours', 'terjadwal', true);

  insert into public.plps(student_id, term_id, teacher_id, mentor_id, start_date, approved_date, self_discovery, goal_academic, goal_character, goal_global, strategies, status, is_demo)
  values (s[1], term, t1, t1, current_date - 60, current_date - 48, 'Feeling extrovert — belajar paling efektif lewat cerita dan diskusi; percaya diri tampil.', 'English: menulis teks persuasif 300 kata (Konsisten). Mathematics: pecahan & desimal tuntas ≥ 80.', 'Menyelesaikan tugas tanpa diingatkan 4 dari 5 hari.', 'Presentasi 3 menit dalam bahasa Inggris tentang budaya Jepang.', 'Mulai dari cerita, diskusi berpasangan, apresiasi usaha.', 'disetujui', true);

  insert into public.grades(student_id, term_id, subject, assessment, title, score, assessed_on, teacher_id, is_demo) values
   (s[1], term, 'English','sumatif','Unit 3 test',86,current_date-30,t1,true),(s[1], term, 'English','formatif','Persuasive draft',78,current_date-12,t1,true),
   (s[1], term, 'Mathematics','sumatif','Fractions',72,current_date-20,t2,true),(s[1], term, 'Science','formatif','Plants',91,current_date-15,t3,true),
   (s[2], term, 'Mathematics','sumatif','Linear equations',94,current_date-18,t2,true),(s[2], term, 'English','sumatif','Reading',68,current_date-16,t1,true),
   (s[3], term, 'Science','sumatif','Habitats',88,current_date-14,t3,true),(s[5], term, 'English','tengah_semester','IGCSE mock',81,current_date-10,t1,true);

  insert into public.growth_ratings(student_id, term_id, period, integrity, curiosity, empathy, independence, growth, global_mindedness, evidence, observer, is_demo)
  values (s[1], term, 'tengah_semester', 3,4,4,2,3,3,'Mengakui PR belum selesai lalu menyusun ulang jadwalnya; memimpin diskusi budaya Jepang di Learning Center Day.','Nadia Rahma',true),
         (s[2], term, 'tengah_semester', 4,4,3,4,3,2,'Mandiri menyelesaikan proyek robot; perlu dorongan untuk berkolaborasi.','Rizky Pratama',true);

  insert into public.portfolio_items(student_id, term_id, made_on, title, program, pillar, rubric_score, reason, is_demo) values
   (s[1], term, current_date-21, 'Poster “Sampah Plastik di Kotaku”', 'CGI Global Classroom', 'Global Competency', 20, 'Aku pertama kali presentasi dalam bahasa Inggris', true),
   (s[2], term, current_date-25, 'Robot penyiram tanaman', 'CGI Future Skills', 'Future Readiness', 22, 'Robotnya benar-benar bekerja!', true);

  insert into public.reports(student_id, term_id, period, status, is_demo) values (s[1], term, 'tengah_semester', 'draft', true);

  insert into public.exams(name, qualification, series, centre_id, entry_deadline, exam_start, exam_end, fee, admin_fee, is_demo)
  values ('Pearson Edexcel International GCSE — English Language A','International GCSE','Mei/Juni 2027',ac,current_date + 40,current_date + 150,current_date + 170,2500000,350000,true) returning id into ex;
  insert into public.exam_entries(exam_id, student_id, subject_code, fee_status, entry_status, is_demo) values (ex, s[5], '4EA1', 'belum', 'terdaftar', true);
  insert into public.exams(name, qualification, series, centre_id, entry_deadline, exam_start, is_demo)
  values ('Asesmen Kesetaraan Paket A','PKBM','Semester Genap 2027',pk,current_date + 75,current_date + 120,true);

  -- invoices for this month and last month, some paid
  for i in 1..7 loop
    insert into public.invoices(student_id, fee_plan_id, period_month, description, amount, due_date, is_demo)
    select s[i], fee_plan_id, (date_trunc('month', current_date) - interval '1 month')::date, 'SPP', (select price_per_month from public.fee_plans where id = st.fee_plan_id), (date_trunc('month', current_date) - interval '1 month' + interval '9 days')::date, true
    from public.students st where st.id = s[i] returning id into inv;
    insert into public.payments(invoice_id, paid_on, amount, method, account, reference, is_demo)
    select inv, (date_trunc('month', current_date) - interval '1 month' + interval '6 days')::date, total, 'transfer', 'bank', 'TRF-DEMO-' || i, true from public.invoices where id = inv;
    insert into public.invoices(student_id, fee_plan_id, period_month, description, amount, due_date, is_demo)
    select s[i], fee_plan_id, date_trunc('month', current_date)::date, 'SPP', (select price_per_month from public.fee_plans where id = st.fee_plan_id), (date_trunc('month', current_date) + interval '9 days')::date, true
    from public.students st where st.id = s[i] returning id into inv;
    if i <= 3 then
      insert into public.payments(invoice_id, paid_on, amount, method, account, reference, is_demo)
      select inv, least(current_date, (date_trunc('month', current_date) + interval '5 days')::date), total, 'transfer', 'bank', 'TRF-DEMO-B' || i, true from public.invoices where id = inv;
    end if;
  end loop;

  insert into public.cash_ledger(entry_date, ref_no, description, category, direction, account, amount, approved, is_demo) values
   ((date_trunc('month', current_date) - interval '1 month' + interval '2 days')::date,'BKK-01','Sewa ruang Learning Center','Learning Center','keluar','bank',4500000,true,true),
   ((date_trunc('month', current_date) - interval '1 month' + interval '25 days')::date,'BKK-02','Honor pendidik bulan lalu','Honor pendidik','keluar','bank',9800000,true,true),
   ((date_trunc('month', current_date) - interval '1 month' + interval '12 days')::date,'BKK-03','Buku Pearson iPrimary English','Materi & buku','keluar','bank',2150000,true,true),
   ((date_trunc('month', current_date))::date + 3,'BKK-04','Iklan Instagram','Marketing','keluar','bank',1500000,false,true),
   ((date_trunc('month', current_date))::date + 4,'BKK-05','Snack & P3K Learning Center Day','Learning Center','keluar','kas',350000,false,true);

  insert into public.lc_events(location_id, event_date, title, theme, club_1, club_2, facilitator, registered, attended, cost, status, is_demo) values
   (lc, current_date - 6, 'Learning Center Day', 'Jepang & budaya Asia', 'Public speaking', 'Coding', 'Nadia Rahma', 14, 12, 350000, 'terlaksana', true),
   (lc, current_date + 1, 'Learning Center Day', 'Sains di dapur', 'Sains eksperimen', 'Seni', 'Sinta Maharani', 15, null, null, 'rencana', true);

  insert into public.complaints(received_on, student_id, reporter_name, channel, category, description, pic, responded_on, resolved_on, solution, satisfied, is_demo) values
   (current_date - 10, s[2], 'Bapak Arif', 'WhatsApp', 'Jadwal', 'Pendidik datang terlambat 30 menit dua kali.', 'Mavra', current_date - 10, current_date - 7, 'Teguran pendidik dan penyesuaian jam mulai.', true, true),
   (current_date - 1, s[6], 'Bapak Yusuf', 'Telepon', 'Akademik', 'Ingin laporan perkembangan coding lebih rinci.', 'Viqqi', null, null, null, null, true);

  insert into public.letters(direction, letter_date, kind_code, subject, party, signer, status, is_demo) values
   ('keluar', current_date - 8, 'KS', 'Permohonan kerja sama PKBM', 'PKBM Mitra Contoh', 'Dimas Ismanto', 'selesai', true),
   ('masuk', current_date - 4, null, 'Informasi jadwal ujian Pearson seri Mei/Juni', 'Pearson Approved Centre (contoh)', null, 'proses', true);

  insert into public.inventory(code, name, category, quantity, unit, unit_price, location_id, condition, is_demo) values
   ('BK-001','Pearson iPrimary English Student Book 5','Buku Pearson',6,'eksemplar',285000,lc,'baik',true),
   ('EL-001','Proyektor portabel','Elektronik',1,'unit',3200000,lc,'baik',true);

  insert into public.documents(title, kind, folder, html, content, is_demo) values
   ('Surat Pemberitahuan Learning Center Day (contoh)','doc','Surat',
    '<h1>Pemberitahuan Learning Center Day</h1><p>Yth. Bapak/Ibu Orang Tua/Wali Peserta Didik CGI Homeschool,</p><p>Dengan hormat, kami mengundang putra-putri Bapak/Ibu untuk mengikuti <strong>Learning Center Day</strong> dengan tema <em>Sains di Dapur</em>.</p><table><tr><th>Hari/tanggal</th><th>Waktu</th><th>Tempat</th></tr><tr><td>Sabtu</td><td>09.00–12.00 WIB</td><td>Learning Center Jakarta Selatan</td></tr></table><p>Terima kasih atas kepercayaan Bapak/Ibu.</p><p>Hormat kami,<br><strong>CGI Homeschool</strong></p>', null, true),
   ('Rekap Biaya Operasional (contoh)','sheet','Keuangan', null,
    '[{"name":"Rekap","celldata":[{"r":0,"c":0,"v":{"v":"Pos","m":"Pos","bl":1}},{"r":0,"c":1,"v":{"v":"Jan","m":"Jan","bl":1}},{"r":0,"c":2,"v":{"v":"Feb","m":"Feb","bl":1}},{"r":0,"c":3,"v":{"v":"Total","m":"Total","bl":1}},{"r":1,"c":0,"v":{"v":"Sewa LC","m":"Sewa LC"}},{"r":1,"c":1,"v":{"v":4500000,"m":"4500000"}},{"r":1,"c":2,"v":{"v":4500000,"m":"4500000"}},{"r":1,"c":3,"v":{"f":"=SUM(B2:C2)","v":9000000,"m":"9000000"}},{"r":2,"c":0,"v":{"v":"Marketing","m":"Marketing"}},{"r":2,"c":1,"v":{"v":1500000,"m":"1500000"}},{"r":2,"c":2,"v":{"v":2000000,"m":"2000000"}},{"r":2,"c":3,"v":{"f":"=SUM(B3:C3)","v":3500000,"m":"3500000"}}],"config":{"columnlen":{"0":160,"1":110,"2":110,"3":120}}}]'::jsonb, true);
end $$;

revoke execute on function public.seed_demo() from anon;
revoke execute on function public.purge_demo() from anon;
