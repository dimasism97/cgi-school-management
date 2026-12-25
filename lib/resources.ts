// Declarative definition of every data module. Generic list/detail/form pages read from here.
export type FieldType =
  | "text" | "textarea" | "number" | "money" | "date" | "datetime" | "select" | "ref" | "bool" | "email" | "tel" | "url" | "rating" | "readonly";

export type Field = {
  name: string;
  label: string;
  type: FieldType;
  options?: { value: string; label: string }[];
  ref?: string;            // resource key of referenced table
  refFilter?: Record<string, string>;
  required?: boolean;
  section?: string;
  help?: string;
  wide?: boolean;          // spans full width in form
  min?: number; max?: number;
  hideInForm?: boolean;
  defaultValue?: string | number | boolean;
};

export type Child = { res: string; fk: string; title: string };

export type Resource = {
  key: string;             // URL segment
  table: string;
  module: string;          // permission module
  title: string;           // plural
  singular: string;
  group: string;
  icon: string;            // lucide icon name
  titleField: string;
  subtitle?: (r: Record<string, unknown>) => string;
  columns: string[];
  fields: Field[];
  search?: string[];
  filters?: string[];      // select fields usable as filter chips
  order?: { column: string; ascending: boolean };
  children?: Child[];
  hideInNav?: boolean;
};

/** "17 Des 2026, 09.00" in Asia/Jakarta (kept here to avoid importing format.ts) */
const MON = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
function jkt(v: unknown, time = false) {
  if (!v) return "";
  const d = new Date(String(v));
  if (isNaN(d.getTime())) return String(v);
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${Number(p.day)} ${MON[Number(p.month) - 1]} ${p.year}${time ? `, ${p.hour}.${p.minute}` : ""}`;
}

const o = (...vals: (string | [string, string])[]) =>
  vals.map((v) => (Array.isArray(v) ? { value: v[0], label: v[1] } : { value: v, label: v }));

export const MODE = o(["online", "Full Online"], ["hybrid", "Hybrid"], ["onsite", "Full Onsite"]);
export const VENUE = o(["learning_center", "Learning Center"], ["home", "Home Learning"], ["flexible", "Flexible Venue"], ["online", "Online"]);
export const PHASE = o("Fondasi", "Primary", "Lower Secondary", "Upper Secondary", "Pre-University");
export const STIFIN = o("Sensing", "Thinking", "Intuiting", "Feeling", "Insting");
export const DRIVE = o("introvert", "extrovert");
export const GENDER = o(["L", "Laki-laki"], ["P", "Perempuan"]);
export const SUBJECTS = o("English", "Mathematics", "Science", "Bahasa Indonesia", "Pendidikan Pancasila", "Pendidikan Agama", "IPS", "Computing", "Global Citizenship", "Character Lab", "Future Skills", "Talent Development");
export const STAGES = o(["lead", "Lead"], ["konsultasi", "Konsultasi"], ["tes_stifin", "Tes STIFIn"], ["asesmen", "Asesmen"], ["plp", "Penyusunan PLP"], ["aktif", "Aktif"], ["batal", "Tidak lanjut"]);
export const PILLARS = o("Self Discovery", "Character & Social Development", "Global Competency", "Future Readiness");
export const PROGRAMS = o("CGI Academic", "CGI Character Lab", "CGI Language", "CGI Global Classroom", "CGI Future Skills", "CGI Talent Development");
export const MONTHS = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"];

export const RESOURCES: Resource[] = [
  // ---------------- Utama ----------------
  {
    key: "ppdb", table: "leads", module: "ppdb", title: "Pendaftaran (PPDB)", singular: "Calon siswa", group: "Utama", icon: "UserPlus",
    titleField: "child_name", subtitle: (r) => `Orang tua: ${r.parent_name ?? "-"}`,
    columns: ["received_at", "child_name", "parent_name", "phone", "phase_interest", "mode_interest", "stifin_type", "stage", "next_followup"],
    search: ["child_name", "parent_name", "phone", "city"], filters: ["stage", "mode_interest"],
    order: { column: "received_at", ascending: false },
    fields: [
      { name: "received_at", label: "Tanggal masuk", type: "date", required: true, section: "Calon siswa" },
      { name: "child_name", label: "Nama anak", type: "text", required: true, section: "Calon siswa" },
      { name: "child_age", label: "Usia anak", type: "number", section: "Calon siswa" },
      { name: "phase_interest", label: "Jenjang diminati", type: "select", options: PHASE, section: "Calon siswa" },
      { name: "mode_interest", label: "Mode belajar", type: "select", options: MODE, section: "Calon siswa" },
      { name: "stifin_type", label: "Hasil tes STIFIn anak", type: "select", options: STIFIN, section: "Calon siswa" },
      { name: "stifin_drive", label: "Kemudi", type: "select", options: DRIVE, section: "Calon siswa" },
      { name: "city", label: "Kota", type: "text", section: "Calon siswa" },
      { name: "parent_name", label: "Nama orang tua", type: "text", required: true, section: "Kontak" },
      { name: "phone", label: "HP / WhatsApp", type: "tel", section: "Kontak" },
      { name: "email", label: "Email", type: "email", section: "Kontak" },
      { name: "source", label: "Sumber", type: "select", options: o("Instagram", "TikTok", "WhatsApp", "Website", "Referensi orang tua", "Event", "Komunitas", "Lainnya"), section: "Proses" },
      { name: "stage", label: "Tahap", type: "select", options: STAGES, required: true, section: "Proses", defaultValue: "lead" },
      { name: "pic", label: "PIC", type: "text", section: "Proses" },
      { name: "next_followup", label: "Follow-up berikutnya", type: "date", section: "Proses" },
      { name: "lost_reason", label: "Alasan tidak lanjut", type: "text", section: "Proses" },
      { name: "student_id", label: "Siswa terkait", type: "ref", ref: "siswa", section: "Proses" },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Proses" },
    ],
  },
  {
    key: "siswa", table: "students", module: "siswa", title: "Siswa", singular: "Siswa", group: "Utama", icon: "GraduationCap",
    titleField: "full_name", subtitle: (r) => `${r.nis ?? ""} · ${r.phase ?? ""} ${r.year_level ?? ""}`,
    columns: ["nis", "full_name", "phase", "year_level", "learning_mode", "venue_type", "location_id", "stifin_type", "status"],
    search: ["full_name", "nickname", "nis", "guardian_name", "city"], filters: ["status", "learning_mode", "phase", "stifin_type"],
    order: { column: "full_name", ascending: true },
    children: [
      { res: "jadwal", fk: "student_id", title: "Jadwal & riwayat belajar" },
      { res: "plp", fk: "student_id", title: "Personal Learning Plan" },
      { res: "nilai", fk: "student_id", title: "Nilai" },
      { res: "karakter", fk: "student_id", title: "Personal Growth" },
      { res: "portofolio", fk: "student_id", title: "Portofolio" },
      { res: "laporan", fk: "student_id", title: "Laporan perkembangan" },
      { res: "peserta-ujian", fk: "student_id", title: "Ujian" },
      { res: "tagihan", fk: "student_id", title: "Tagihan" },
    ],
    fields: [
      { name: "nis", label: "NIS", type: "readonly", section: "Identitas", help: "Dibuat otomatis" },
      { name: "full_name", label: "Nama lengkap", type: "text", required: true, section: "Identitas" },
      { name: "nickname", label: "Panggilan", type: "text", section: "Identitas" },
      { name: "gender", label: "Jenis kelamin", type: "select", options: GENDER, section: "Identitas" },
      { name: "birth_place", label: "Tempat lahir", type: "text", section: "Identitas" },
      { name: "birth_date", label: "Tanggal lahir", type: "date", section: "Identitas" },
      { name: "nisn", label: "NISN", type: "text", section: "Identitas" },
      { name: "status", label: "Status", type: "select", options: o("calon", "aktif", "cuti", "lulus", "keluar"), required: true, section: "Identitas", defaultValue: "aktif" },
      { name: "join_date", label: "Tanggal bergabung", type: "date", section: "Identitas" },
      { name: "phase", label: "Fase", type: "select", options: PHASE, section: "Program" },
      { name: "year_level", label: "Year / kelas", type: "text", section: "Program" },
      { name: "learning_mode", label: "Mode belajar", type: "select", options: MODE, section: "Program" },
      { name: "venue_type", label: "Tempat belajar", type: "select", options: VENUE, section: "Program" },
      { name: "location_id", label: "Learning Center", type: "ref", ref: "lokasi", refFilter: { kind: "learning_center" }, section: "Program" },
      { name: "pkbm_id", label: "PKBM mitra", type: "ref", ref: "lokasi", refFilter: { kind: "pkbm" }, section: "Program" },
      { name: "fee_plan_id", label: "Paket / tarif", type: "ref", ref: "tarif", section: "Program" },
      { name: "homeroom_teacher_id", label: "Mentor", type: "ref", ref: "pendidik", section: "Program" },
      { name: "city", label: "Kota", type: "text", section: "Program" },
      { name: "address", label: "Alamat", type: "textarea", wide: true, section: "Program" },
      { name: "stifin_type", label: "Mesin kecerdasan (STIFIn)", type: "select", options: STIFIN, section: "Self Discovery" },
      { name: "stifin_drive", label: "Kemudi", type: "select", options: DRIVE, section: "Self Discovery" },
      { name: "stifin_test_date", label: "Tanggal tes STIFIn", type: "date", section: "Self Discovery" },
      { name: "interests", label: "Minat & bakat", type: "textarea", wide: true, section: "Self Discovery" },
      { name: "special_needs", label: "Kebutuhan khusus / akomodasi", type: "textarea", wide: true, section: "Self Discovery" },
      { name: "guardian_name", label: "Nama wali", type: "text", section: "Keluarga" },
      { name: "guardian_relation", label: "Hubungan", type: "select", options: o("Ayah", "Ibu", "Wali"), section: "Keluarga" },
      { name: "guardian_phone", label: "HP wali", type: "tel", section: "Keluarga" },
      { name: "guardian_email", label: "Email wali", type: "email", section: "Keluarga" },
      { name: "guardian_stifin_type", label: "STIFIn wali", type: "select", options: STIFIN, section: "Keluarga" },
      { name: "guardian_stifin_drive", label: "Kemudi wali", type: "select", options: DRIVE, section: "Keluarga" },
      { name: "guardian2_name", label: "Wali kedua", type: "text", section: "Keluarga" },
      { name: "guardian2_relation", label: "Hubungan wali kedua", type: "select", options: o("Ayah", "Ibu", "Wali"), section: "Keluarga" },
      { name: "guardian2_phone", label: "HP wali kedua", type: "tel", section: "Keluarga" },
      { name: "guardian2_stifin_type", label: "STIFIn wali kedua", type: "select", options: STIFIN, section: "Keluarga" },
      { name: "guardian2_stifin_drive", label: "Kemudi wali kedua", type: "select", options: DRIVE, section: "Keluarga" },
      { name: "emergency_contact", label: "Kontak darurat", type: "text", section: "Keselamatan" },
      { name: "allergies", label: "Alergi / kondisi", type: "text", section: "Keselamatan" },
      { name: "pickup_code", label: "Kode jemput", type: "text", section: "Keselamatan" },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Keselamatan" },
    ],
  },
  {
    key: "pendidik", table: "teachers", module: "pendidik", title: "Pendidik", singular: "Pendidik", group: "Utama", icon: "Presentation",
    titleField: "full_name", subtitle: (r) => `${r.code ?? ""} · ${r.subjects ?? ""}`,
    columns: ["code", "full_name", "subjects", "levels", "city", "stifin_type", "rate_per_hour", "status"],
    search: ["full_name", "code", "subjects", "city"], filters: ["status"],
    order: { column: "full_name", ascending: true },
    children: [{ res: "jadwal", fk: "teacher_id", title: "Jadwal & riwayat mengajar" }, { res: "honor", fk: "teacher_id", title: "Honor" }],
    fields: [
      { name: "code", label: "Kode", type: "readonly", section: "Identitas" },
      { name: "full_name", label: "Nama lengkap", type: "text", required: true, section: "Identitas" },
      { name: "gender", label: "Jenis kelamin", type: "select", options: GENDER, section: "Identitas" },
      { name: "phone", label: "HP / WhatsApp", type: "tel", section: "Identitas" },
      { name: "email", label: "Email", type: "email", section: "Identitas" },
      { name: "city", label: "Domisili", type: "text", section: "Identitas" },
      { name: "status", label: "Status", type: "select", options: o("calon", "aktif", "cuti", "nonaktif"), required: true, section: "Identitas", defaultValue: "aktif" },
      { name: "education", label: "Pendidikan & kampus", type: "text", section: "Kompetensi" },
      { name: "subjects", label: "Mapel", type: "text", section: "Kompetensi", help: "Pisahkan dengan koma" },
      { name: "levels", label: "Jenjang", type: "text", section: "Kompetensi" },
      { name: "teaching_modes", label: "Mode mengajar", type: "text", section: "Kompetensi", help: "online / onsite / keduanya" },
      { name: "stifin_type", label: "STIFIn pendidik", type: "select", options: STIFIN, section: "Kompetensi" },
      { name: "stifin_drive", label: "Kemudi", type: "select", options: DRIVE, section: "Kompetensi" },
      { name: "stifin_test_date", label: "Tanggal tes STIFIn", type: "date", section: "Kompetensi" },
      { name: "microteaching_score", label: "Skor microteaching", type: "number", section: "Kompetensi" },
      { name: "background_check", label: "Cek latar belakang selesai", type: "bool", section: "Kompetensi" },
      { name: "availability", label: "Catatan ketersediaan", type: "textarea", wide: true, section: "Kompetensi", help: "Jam mingguannya diisi di tab Ketersediaan" },
      { name: "rate_level", label: "Level tarif", type: "select", options: o("A", "B", "C", "Senior"), section: "Kontrak" },
      { name: "rate_per_hour", label: "Tarif / jam", type: "money", section: "Kontrak" },
      { name: "contract_no", label: "No. perjanjian", type: "text", section: "Kontrak" },
      { name: "contract_start", label: "Kontrak mulai", type: "date", section: "Kontrak" },
      { name: "contract_end", label: "Kontrak berakhir", type: "date", section: "Kontrak" },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Kontrak" },
    ],
  },
  // ---------------- Operasional ----------------
  {
    key: "jadwal", table: "sessions", module: "jadwal", title: "Jadwal & Absensi", singular: "Sesi", group: "Operasional", icon: "CalendarClock",
    titleField: "subject", subtitle: (r) => jkt(r.starts_at, true),
    columns: ["starts_at", "student_id", "teacher_id", "subject", "kind", "mode", "location_id", "status", "attendance"],
    search: ["subject", "topic"], filters: ["status", "mode", "kind", "attendance"],
    order: { column: "starts_at", ascending: false },
    fields: [
      { name: "student_id", label: "Siswa", type: "ref", ref: "siswa", section: "Sesi" },
      { name: "teacher_id", label: "Pendidik", type: "ref", ref: "pendidik", section: "Sesi" },
      { name: "subject", label: "Mapel / kegiatan", type: "select", options: SUBJECTS, section: "Sesi" },
      { name: "kind", label: "Jenis", type: "select", options: o(["reguler", "Reguler"], ["pengganti", "Pengganti"], ["mentoring", "Mentoring"], ["lc_day", "Learning Center Day"], ["asesmen", "Asesmen"], ["konsultasi", "Konsultasi"]), section: "Sesi", defaultValue: "reguler" },
      { name: "starts_at", label: "Mulai", type: "datetime", required: true, section: "Waktu & tempat" },
      { name: "ends_at", label: "Selesai", type: "datetime", required: true, section: "Waktu & tempat" },
      { name: "mode", label: "Mode", type: "select", options: o(["online", "Online"], ["onsite", "Tatap muka"]), section: "Waktu & tempat", defaultValue: "onsite" },
      { name: "location_id", label: "Learning Center", type: "ref", ref: "lokasi", section: "Waktu & tempat" },
      { name: "venue_note", label: "Tempat lain (rumah/kafe)", type: "text", section: "Waktu & tempat" },
      { name: "meeting_link", label: "Link kelas online", type: "url", section: "Waktu & tempat" },
      { name: "status", label: "Status", type: "select", options: o("terjadwal", "selesai", "batal"), section: "Absensi", defaultValue: "terjadwal" },
      { name: "attendance", label: "Kehadiran siswa", type: "select", options: o(["hadir", "Hadir"], ["izin", "Izin"], ["sakit", "Sakit"], ["alpa", "Alpa"], ["batal_pendidik", "Dibatalkan pendidik"]), section: "Absensi" },
      { name: "topic", label: "Topik / unit", type: "text", section: "Absensi" },
      { name: "notes", label: "Catatan sesi", type: "textarea", wide: true, section: "Absensi" },
    ],
  },
  {
    key: "lokasi", table: "locations", module: "lokasi", title: "Lokasi & Mitra", singular: "Lokasi", group: "Operasional", icon: "MapPin",
    titleField: "name", subtitle: (r) => `${r.city ?? ""}`,
    columns: ["name", "kind", "city", "capacity", "pic_name", "phone", "is_active"],
    search: ["name", "city", "address"], filters: ["kind"],
    order: { column: "name", ascending: true },
    children: [{ res: "ruang", fk: "location_id", title: "Ruang" }, { res: "lc-day", fk: "location_id", title: "Learning Center Day" }, { res: "insiden", fk: "location_id", title: "Insiden" }],
    fields: [
      { name: "name", label: "Nama", type: "text", required: true, section: "Lokasi" },
      { name: "kind", label: "Jenis", type: "select", options: o(["learning_center", "Learning Center"], ["pkbm", "PKBM mitra"], ["approved_centre", "Approved centre Pearson"], ["venue", "Venue mitra"], ["kantor", "Kantor"]), required: true, section: "Lokasi", defaultValue: "learning_center" },
      { name: "city", label: "Kota", type: "text", section: "Lokasi" },
      { name: "address", label: "Alamat", type: "textarea", wide: true, section: "Lokasi" },
      { name: "maps_url", label: "Link Google Maps", type: "url", section: "Lokasi" },
      { name: "capacity", label: "Kapasitas", type: "number", section: "Pengelolaan" },
      { name: "pic_name", label: "PIC", type: "text", section: "Pengelolaan" },
      { name: "phone", label: "Telepon", type: "tel", section: "Pengelolaan" },
      { name: "is_active", label: "Aktif", type: "bool", section: "Pengelolaan", defaultValue: true },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Pengelolaan" },
    ],
  },
  {
    key: "ruang", table: "rooms", module: "lokasi", title: "Ruang", singular: "Ruang", group: "Operasional", icon: "DoorOpen", hideInNav: true,
    titleField: "name", subtitle: (r) => (r.capacity ? `kapasitas ${r.capacity}` : ""),
    columns: ["name", "location_id", "capacity", "facilities", "is_active"],
    search: ["name", "facilities"], order: { column: "name", ascending: true },
    children: [{ res: "pakai-ruang", fk: "room_id", title: "Pemakaian" }],
    fields: [
      { name: "location_id", label: "Lokasi", type: "ref", ref: "lokasi", required: true, section: "Ruang" },
      { name: "name", label: "Nama ruang", type: "text", required: true, section: "Ruang" },
      { name: "capacity", label: "Kapasitas (orang)", type: "number", min: 1, section: "Ruang" },
      { name: "facilities", label: "Fasilitas", type: "text", section: "Ruang", help: "Misalnya: proyektor, AC, papan tulis" },
      { name: "is_active", label: "Bisa dipakai", type: "bool", section: "Ruang", defaultValue: true },
    ],
  },
  {
    key: "pakai-ruang", table: "room_bookings", module: "lokasi", title: "Pemakaian Ruang", singular: "Pemakaian ruang", group: "Operasional", icon: "DoorOpen", hideInNav: true,
    titleField: "purpose", subtitle: (r) => jkt(r.starts_at, true),
    columns: ["starts_at", "ends_at", "room_id", "purpose", "booked_for", "participants", "status"],
    search: ["purpose", "booked_for"], filters: ["status"], order: { column: "starts_at", ascending: false },
    fields: [
      { name: "room_id", label: "Ruang", type: "ref", ref: "ruang", refFilter: { is_active: "true" }, required: true, section: "Pemakaian" },
      { name: "purpose", label: "Keperluan", type: "text", required: true, section: "Pemakaian" },
      { name: "starts_at", label: "Mulai", type: "datetime", required: true, section: "Pemakaian" },
      { name: "ends_at", label: "Selesai", type: "datetime", required: true, section: "Pemakaian" },
      { name: "booked_for", label: "Dipakai oleh", type: "text", section: "Pemakaian" },
      { name: "participants", label: "Jumlah orang", type: "number", min: 1, section: "Pemakaian" },
      { name: "status", label: "Status", type: "select", options: o("terjadwal", "selesai", "batal"), section: "Pemakaian", defaultValue: "terjadwal" },
      { name: "session_id", label: "Sesi belajar", type: "ref", ref: "jadwal", section: "Pemakaian", hideInForm: true },
    ],
  },
  {
    key: "lc-day", table: "lc_events", module: "lokasi", title: "Learning Center Day", singular: "Kegiatan", group: "Operasional", icon: "Sparkles",
    titleField: "title", subtitle: (r) => `${r.event_date ?? ""} · ${r.theme ?? ""}`,
    columns: ["event_date", "title", "location_id", "theme", "facilitator", "registered", "attended", "status"],
    search: ["title", "theme", "facilitator"], filters: ["status"], order: { column: "event_date", ascending: false },
    fields: [
      { name: "event_date", label: "Tanggal", type: "date", required: true, section: "Kegiatan" },
      { name: "title", label: "Judul", type: "text", required: true, section: "Kegiatan", defaultValue: "Learning Center Day" },
      { name: "location_id", label: "Lokasi", type: "ref", ref: "lokasi", section: "Kegiatan" },
      { name: "theme", label: "Tema", type: "text", section: "Kegiatan" },
      { name: "club_1", label: "Klub sesi 1", type: "text", section: "Kegiatan" },
      { name: "club_2", label: "Klub sesi 2", type: "text", section: "Kegiatan" },
      { name: "facilitator", label: "Fasilitator", type: "text", section: "Pelaksanaan" },
      { name: "registered", label: "Terdaftar", type: "number", section: "Pelaksanaan" },
      { name: "attended", label: "Hadir", type: "number", section: "Pelaksanaan" },
      { name: "cost", label: "Biaya", type: "money", section: "Pelaksanaan" },
      { name: "status", label: "Status", type: "select", options: o("rencana", "terlaksana", "batal"), section: "Pelaksanaan", defaultValue: "rencana" },
      { name: "notes", label: "Evaluasi", type: "textarea", wide: true, section: "Pelaksanaan" },
    ],
  },
  {
    key: "insiden", table: "incidents", module: "lokasi", title: "Insiden & Keselamatan", singular: "Insiden", group: "Operasional", icon: "ShieldAlert",
    titleField: "kind", subtitle: (r) => `${jkt(r.occurred_at, true)} · ${r.severity ?? ""}`,
    columns: ["occurred_at", "kind", "severity", "student_id", "location_id", "status"],
    search: ["description", "handling"], filters: ["status", "severity", "kind"], order: { column: "occurred_at", ascending: false },
    fields: [
      { name: "occurred_at", label: "Waktu kejadian", type: "datetime", required: true, section: "Kejadian" },
      { name: "kind", label: "Jenis", type: "select", options: o("cedera ringan", "cedera", "perundungan", "kehilangan", "penjemputan", "perilaku", "lainnya"), section: "Kejadian" },
      { name: "severity", label: "Tingkat", type: "select", options: o("rendah", "sedang", "tinggi"), section: "Kejadian" },
      { name: "student_id", label: "Siswa terlibat", type: "ref", ref: "siswa", section: "Kejadian" },
      { name: "location_id", label: "Lokasi", type: "ref", ref: "lokasi", section: "Kejadian" },
      { name: "description", label: "Uraian", type: "textarea", required: true, wide: true, section: "Kejadian" },
      { name: "handling", label: "Penanganan", type: "textarea", wide: true, section: "Penanganan" },
      { name: "parent_notified_at", label: "Orang tua dikabari", type: "datetime", section: "Penanganan" },
      { name: "reporter", label: "Pelapor", type: "text", section: "Penanganan" },
      { name: "follow_up", label: "Tindak lanjut", type: "textarea", wide: true, section: "Penanganan" },
      { name: "status", label: "Status", type: "select", options: o("terbuka", "ditangani", "selesai"), section: "Penanganan", defaultValue: "terbuka" },
    ],
  },
  // ---------------- Akademik ----------------
  {
    key: "plp", table: "plps", module: "akademik", title: "Personal Learning Plan", singular: "PLP", group: "Akademik", icon: "Route",
    titleField: "status", subtitle: () => "Personal Learning Plan",
    columns: ["student_id", "term_id", "teacher_id", "mentor_id", "start_date", "approved_date", "achieved_pct", "status"],
    filters: ["status"], order: { column: "created_at", ascending: false },
    fields: [
      { name: "student_id", label: "Siswa", type: "ref", ref: "siswa", required: true, section: "Data" },
      { name: "term_id", label: "Semester", type: "ref", ref: "semester", section: "Data" },
      { name: "teacher_id", label: "Pendidik utama", type: "ref", ref: "pendidik", section: "Data" },
      { name: "mentor_id", label: "Mentor", type: "ref", ref: "pendidik", section: "Data" },
      { name: "start_date", label: "Mulai belajar", type: "date", section: "Data" },
      { name: "approved_date", label: "PLP disetujui", type: "date", section: "Data" },
      { name: "status", label: "Status", type: "select", options: o("draft", "disetujui", "selesai"), section: "Data", defaultValue: "draft" },
      { name: "self_discovery", label: "Profil Self Discovery (Who am I?)", type: "textarea", wide: true, section: "Profil" },
      { name: "goal_academic", label: "Tujuan akademik", type: "textarea", wide: true, section: "Tujuan (What can I become?)" },
      { name: "goal_self_discovery", label: "Tujuan Self Discovery", type: "textarea", section: "Tujuan (What can I become?)" },
      { name: "goal_character", label: "Tujuan Character & Social", type: "textarea", section: "Tujuan (What can I become?)" },
      { name: "goal_global", label: "Tujuan Global Competency", type: "textarea", section: "Tujuan (What can I become?)" },
      { name: "goal_future", label: "Tujuan Future Readiness", type: "textarea", section: "Tujuan (What can I become?)" },
      { name: "talent_project", label: "Proyek talenta / kontribusi", type: "textarea", wide: true, section: "Rencana" },
      { name: "strategies", label: "Strategi belajar", type: "textarea", wide: true, section: "Rencana" },
      { name: "family_role", label: "Peran keluarga", type: "textarea", section: "Rencana" },
      { name: "accommodations", label: "Akomodasi", type: "textarea", section: "Rencana" },
      { name: "achieved_pct", label: "% tujuan tercapai", type: "number", min: 0, max: 100, section: "Rencana" },
    ],
  },
  {
    key: "nilai", table: "grades", module: "akademik", title: "Nilai (Academic Progress)", singular: "Nilai", group: "Akademik", icon: "ClipboardCheck",
    titleField: "subject", subtitle: (r) => `${r.assessment ?? ""} · ${r.score ?? ""}`,
    columns: ["assessed_on", "student_id", "subject", "assessment", "title", "score"],
    search: ["subject", "title"], filters: ["subject", "assessment"], order: { column: "assessed_on", ascending: false },
    fields: [
      { name: "student_id", label: "Siswa", type: "ref", ref: "siswa", required: true, section: "Nilai" },
      { name: "term_id", label: "Semester", type: "ref", ref: "semester", section: "Nilai" },
      { name: "subject", label: "Mapel", type: "select", options: SUBJECTS, required: true, section: "Nilai" },
      { name: "assessment", label: "Jenis asesmen", type: "select", options: o(["formatif", "Formatif"], ["sumatif", "Sumatif unit"], ["tengah_semester", "Tengah semester"], ["akhir_semester", "Akhir semester"], ["proyek", "Proyek"]), section: "Nilai", defaultValue: "formatif" },
      { name: "title", label: "Unit / judul", type: "text", section: "Nilai" },
      { name: "score", label: "Skor (0–100)", type: "number", min: 0, max: 100, required: true, section: "Nilai" },
      { name: "assessed_on", label: "Tanggal", type: "date", section: "Nilai" },
      { name: "teacher_id", label: "Penilai", type: "ref", ref: "pendidik", section: "Nilai" },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Nilai" },
    ],
  },
  {
    key: "karakter", table: "growth_ratings", module: "akademik", title: "Personal Growth", singular: "Penilaian karakter", group: "Akademik", icon: "HeartHandshake",
    titleField: "period", subtitle: (r) => `${r.rated_on ?? ""}`,
    columns: ["rated_on", "student_id", "period", "integrity", "curiosity", "empathy", "independence", "growth", "global_mindedness"],
    filters: ["period"], order: { column: "rated_on", ascending: false },
    fields: [
      { name: "student_id", label: "Siswa", type: "ref", ref: "siswa", required: true, section: "Data" },
      { name: "term_id", label: "Semester", type: "ref", ref: "semester", section: "Data" },
      { name: "period", label: "Periode", type: "select", options: o(["tengah_semester", "Tengah semester"], ["semester", "Semester"]), section: "Data", defaultValue: "tengah_semester" },
      { name: "rated_on", label: "Tanggal", type: "date", section: "Data" },
      { name: "observer", label: "Pengamat", type: "text", section: "Data" },
      { name: "integrity", label: "Integrity", type: "rating", section: "Nilai inti (1–4)" },
      { name: "curiosity", label: "Curiosity", type: "rating", section: "Nilai inti (1–4)" },
      { name: "empathy", label: "Empathy", type: "rating", section: "Nilai inti (1–4)" },
      { name: "independence", label: "Independence", type: "rating", section: "Nilai inti (1–4)" },
      { name: "growth", label: "Growth", type: "rating", section: "Nilai inti (1–4)" },
      { name: "global_mindedness", label: "Global-mindedness", type: "rating", section: "Nilai inti (1–4)" },
      { name: "evidence", label: "Bukti perilaku", type: "textarea", wide: true, section: "Nilai inti (1–4)" },
    ],
  },
  {
    key: "portofolio", table: "portfolio_items", module: "akademik", title: "Portofolio", singular: "Karya", group: "Akademik", icon: "FolderHeart",
    titleField: "title", subtitle: (r) => `${r.program ?? ""} · ${r.made_on ?? ""}`,
    columns: ["made_on", "student_id", "title", "program", "pillar", "rubric_score"],
    search: ["title", "reason"], filters: ["program", "pillar"], order: { column: "made_on", ascending: false },
    fields: [
      { name: "student_id", label: "Siswa", type: "ref", ref: "siswa", required: true, section: "Karya" },
      { name: "term_id", label: "Semester", type: "ref", ref: "semester", section: "Karya" },
      { name: "made_on", label: "Tanggal", type: "date", section: "Karya" },
      { name: "title", label: "Judul karya", type: "text", required: true, section: "Karya" },
      { name: "program", label: "Program", type: "select", options: PROGRAMS, section: "Karya" },
      { name: "pillar", label: "Pilar", type: "select", options: PILLARS, section: "Karya" },
      { name: "rubric_score", label: "Skor rubrik (6–24)", type: "number", min: 6, max: 24, section: "Karya" },
      { name: "file_url", label: "Link file", type: "url", section: "Karya" },
      { name: "reason", label: "Mengapa dipilih (kata anak)", type: "textarea", wide: true, section: "Karya" },
    ],
  },
  {
    key: "laporan", table: "reports", module: "akademik", title: "Laporan Perkembangan", singular: "Laporan", group: "Akademik", icon: "FileBarChart",
    titleField: "period", subtitle: (r) => `${r.status ?? ""}`,
    columns: ["student_id", "term_id", "period", "status", "approved_at", "sent_at"],
    filters: ["period", "status"], order: { column: "created_at", ascending: false },
    fields: [
      { name: "student_id", label: "Siswa", type: "ref", ref: "siswa", required: true, section: "Data" },
      { name: "term_id", label: "Semester", type: "ref", ref: "semester", section: "Data" },
      { name: "period", label: "Periode", type: "select", options: o(["tengah_semester", "Tengah semester"], ["semester", "Semester"]), section: "Data", defaultValue: "tengah_semester" },
      { name: "status", label: "Status", type: "select", options: o("draft", "final", "terkirim"), section: "Data", defaultValue: "draft" },
      { name: "sent_at", label: "Tanggal dikirim", type: "date", section: "Data" },
      { name: "approved_at", label: "Difinalkan", type: "datetime", section: "Data", hideInForm: true },
      { name: "academic_summary", label: "I. Academic Progress", type: "textarea", wide: true, section: "Isi laporan" },
      { name: "growth_summary", label: "II. Personal Growth", type: "textarea", wide: true, section: "Isi laporan" },
      { name: "portfolio_summary", label: "III. Competency Portfolio", type: "textarea", wide: true, section: "Isi laporan" },
      { name: "attendance_summary", label: "Kehadiran", type: "textarea", wide: true, section: "Isi laporan" },
      { name: "student_reflection", label: "Refleksi anak", type: "textarea", wide: true, section: "Isi laporan" },
      { name: "recommendations", label: "IV. Rekomendasi & rencana semester berikutnya", type: "textarea", wide: true, section: "Isi laporan" },
    ],
  },
  {
    key: "ujian", table: "exams", module: "ujian", title: "Jadwal Ujian", singular: "Ujian", group: "Akademik", icon: "BookOpenCheck",
    titleField: "name", subtitle: (r) => `${r.qualification ?? ""} · ${r.series ?? ""}`,
    columns: ["name", "qualification", "series", "centre_id", "entry_deadline", "exam_start", "fee"],
    search: ["name", "series"], filters: ["qualification"], order: { column: "entry_deadline", ascending: true },
    children: [{ res: "peserta-ujian", fk: "exam_id", title: "Peserta" }],
    fields: [
      { name: "name", label: "Nama ujian", type: "text", required: true, section: "Ujian" },
      { name: "qualification", label: "Kualifikasi", type: "select", options: o("iPrimary", "iLowerSecondary", "International GCSE", "International AS/A Level", "PKBM", "Internal"), section: "Ujian" },
      { name: "series", label: "Seri", type: "text", section: "Ujian", help: "mis. Mei/Juni 2027" },
      { name: "centre_id", label: "Approved centre / PKBM", type: "ref", ref: "lokasi", section: "Ujian" },
      { name: "entry_deadline", label: "Tenggat pendaftaran", type: "date", section: "Waktu & biaya" },
      { name: "exam_start", label: "Mulai ujian", type: "date", section: "Waktu & biaya" },
      { name: "exam_end", label: "Selesai ujian", type: "date", section: "Waktu & biaya" },
      { name: "fee", label: "Biaya ujian / mapel", type: "money", section: "Waktu & biaya" },
      { name: "admin_fee", label: "Biaya admin centre", type: "money", section: "Waktu & biaya" },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Waktu & biaya" },
    ],
  },
  {
    key: "peserta-ujian", table: "exam_entries", module: "ujian", title: "Peserta Ujian", singular: "Peserta", group: "Akademik", icon: "Users", hideInNav: true,
    titleField: "subject_code", subtitle: (r) => `${r.entry_status ?? ""}`,
    columns: ["exam_id", "student_id", "subject_code", "fee_status", "entry_status", "result"],
    filters: ["entry_status", "fee_status"], order: { column: "created_at", ascending: false },
    fields: [
      { name: "exam_id", label: "Ujian", type: "ref", ref: "ujian", required: true, section: "Peserta" },
      { name: "student_id", label: "Siswa", type: "ref", ref: "siswa", required: true, section: "Peserta" },
      { name: "subject_code", label: "Mapel / kode", type: "text", section: "Peserta" },
      { name: "fee_status", label: "Pembayaran", type: "select", options: o("belum", "lunas"), section: "Peserta", defaultValue: "belum" },
      { name: "entry_status", label: "Status pendaftaran", type: "select", options: o("belum", "terdaftar", "batal"), section: "Peserta", defaultValue: "belum" },
      { name: "result", label: "Hasil / grade", type: "text", section: "Peserta" },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Peserta" },
    ],
  },
  // ---------------- Keuangan ----------------
  {
    key: "tagihan", table: "invoices", module: "keuangan", title: "Tagihan SPP", singular: "Tagihan", group: "Keuangan", icon: "ReceiptText",
    titleField: "number", subtitle: (r) => `${r.description ?? ""}`,
    columns: ["number", "period_month", "student_id", "description", "total", "paid", "due_date", "status"],
    search: ["number", "description"], filters: ["status"], order: { column: "period_month", ascending: false },
    children: [{ res: "pembayaran", fk: "invoice_id", title: "Pembayaran" }],
    fields: [
      { name: "number", label: "No. invoice", type: "readonly", section: "Tagihan" },
      { name: "student_id", label: "Siswa", type: "ref", ref: "siswa", required: true, section: "Tagihan" },
      { name: "fee_plan_id", label: "Paket", type: "ref", ref: "tarif", section: "Tagihan" },
      { name: "period_month", label: "Periode (bulan)", type: "date", required: true, section: "Tagihan" },
      { name: "description", label: "Uraian", type: "text", section: "Tagihan", defaultValue: "SPP" },
      { name: "amount", label: "Nominal", type: "money", required: true, section: "Nominal" },
      { name: "discount_pct", label: "Diskon %", type: "number", min: 0, max: 100, section: "Nominal" },
      { name: "extra", label: "Tambahan (buku/ujian)", type: "money", section: "Nominal" },
      { name: "total", label: "Total", type: "readonly", section: "Nominal" },
      { name: "paid", label: "Sudah dibayar", type: "readonly", section: "Nominal" },
      { name: "due_date", label: "Jatuh tempo", type: "date", required: true, section: "Nominal" },
      { name: "status", label: "Status", type: "readonly", section: "Nominal" },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Nominal" },
    ],
  },
  {
    key: "pembayaran", table: "payments", module: "keuangan", title: "Pembayaran", singular: "Pembayaran", group: "Keuangan", icon: "Wallet", hideInNav: true,
    titleField: "reference", subtitle: (r) => `${r.paid_on ?? ""}`,
    columns: ["paid_on", "invoice_id", "amount", "method", "account", "reference"],
    search: ["reference"], filters: ["method"], order: { column: "paid_on", ascending: false },
    fields: [
      { name: "invoice_id", label: "Tagihan", type: "ref", ref: "tagihan", required: true, section: "Pembayaran" },
      { name: "paid_on", label: "Tanggal bayar", type: "date", required: true, section: "Pembayaran" },
      { name: "amount", label: "Jumlah", type: "money", required: true, section: "Pembayaran" },
      { name: "method", label: "Metode", type: "select", options: o("transfer", "tunai", "qris", "lainnya"), section: "Pembayaran", defaultValue: "transfer" },
      { name: "account", label: "Masuk ke", type: "select", options: o("bank", "kas"), section: "Pembayaran", defaultValue: "bank" },
      { name: "reference", label: "No. referensi", type: "text", section: "Pembayaran" },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Pembayaran" },
    ],
  },
  {
    key: "kas", table: "cash_ledger", module: "keuangan", title: "Buku Kas", singular: "Transaksi", group: "Keuangan", icon: "Landmark",
    titleField: "description", subtitle: (r) => `${r.entry_date ?? ""} · ${r.direction ?? ""}`,
    columns: ["entry_date", "ref_no", "description", "category", "direction", "account", "amount", "approved"],
    search: ["description", "ref_no", "category"], filters: ["direction", "account", "category"], order: { column: "entry_date", ascending: false },
    fields: [
      { name: "entry_date", label: "Tanggal", type: "date", required: true, section: "Transaksi" },
      { name: "ref_no", label: "No. bukti", type: "text", section: "Transaksi" },
      { name: "description", label: "Uraian", type: "text", required: true, section: "Transaksi" },
      { name: "category", label: "Kategori", type: "select", options: o("SPP & pendaftaran", "Biaya ujian", "Honor pendidik", "Learning Center", "Materi & buku", "Marketing", "Operasional", "Perizinan & legal", "Peralatan", "Pajak", "Lainnya"), section: "Transaksi" },
      { name: "direction", label: "Arus", type: "select", options: o("masuk", "keluar"), required: true, section: "Transaksi", defaultValue: "keluar" },
      { name: "account", label: "Akun", type: "select", options: o("bank", "kas"), required: true, section: "Transaksi", defaultValue: "bank" },
      { name: "amount", label: "Jumlah", type: "money", required: true, section: "Transaksi" },
      { name: "approved", label: "Disetujui pimpinan", type: "bool", section: "Persetujuan", help: "Hanya Pimpinan yang bisa menyetujui" },
    ],
  },
  {
    key: "honor", table: "payroll", module: "honor", title: "Honor Pendidik", singular: "Honor", group: "Keuangan", icon: "HandCoins",
    titleField: "period_month", subtitle: (r) => `${r.status ?? ""}`,
    columns: ["period_month", "teacher_id", "sessions_count", "hours", "rate_per_hour", "gross", "pph21", "net", "status"],
    filters: ["status"], order: { column: "period_month", ascending: false },
    fields: [
      { name: "teacher_id", label: "Pendidik", type: "ref", ref: "pendidik", required: true, section: "Honor" },
      { name: "period_month", label: "Periode (bulan)", type: "date", required: true, section: "Honor" },
      { name: "sessions_count", label: "Jumlah sesi", type: "number", section: "Honor" },
      { name: "hours", label: "Jam dibayar", type: "number", section: "Honor" },
      { name: "rate_per_hour", label: "Tarif / jam", type: "money", section: "Honor" },
      { name: "transport", label: "Transport", type: "money", section: "Honor" },
      { name: "pph21", label: "PPh 21", type: "money", section: "Honor" },
      { name: "gross", label: "Bruto", type: "readonly", section: "Honor" },
      { name: "net", label: "Bersih", type: "readonly", section: "Honor" },
      { name: "status", label: "Status", type: "select", options: o("draft", "disetujui", "dibayar"), section: "Persetujuan", defaultValue: "draft", help: "Setujui & bayar hanya oleh Pimpinan" },
      { name: "paid_on", label: "Tanggal transfer", type: "date", section: "Persetujuan" },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Persetujuan" },
    ],
  },
  {
    key: "tarif", table: "fee_plans", module: "keuangan", title: "Paket & Tarif SPP", singular: "Paket", group: "Keuangan", icon: "Tags",
    titleField: "name", subtitle: (r) => `${r.learning_mode ?? ""}`,
    columns: ["name", "learning_mode", "venue_type", "location_id", "sessions_per_week", "price_per_month", "registration_fee", "is_active"],
    search: ["name"], filters: ["learning_mode", "venue_type"], order: { column: "price_per_month", ascending: true },
    fields: [
      { name: "name", label: "Nama paket", type: "text", required: true, section: "Paket" },
      { name: "learning_mode", label: "Mode belajar", type: "select", options: MODE, required: true, section: "Paket" },
      { name: "venue_type", label: "Tempat", type: "select", options: VENUE, section: "Paket" },
      { name: "location_id", label: "Khusus lokasi (opsional)", type: "ref", ref: "lokasi", section: "Paket" },
      { name: "sessions_per_week", label: "Sesi / minggu", type: "number", section: "Paket" },
      { name: "price_per_month", label: "SPP / bulan", type: "money", required: true, section: "Harga" },
      { name: "registration_fee", label: "Biaya pendaftaran", type: "money", section: "Harga" },
      { name: "is_active", label: "Aktif", type: "bool", section: "Harga", defaultValue: true },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Harga" },
    ],
  },
  // ---------------- Administrasi ----------------
  {
    key: "keluhan", table: "complaints", module: "layanan", title: "Keluhan & Layanan", singular: "Keluhan", group: "Administrasi", icon: "MessageSquareWarning",
    titleField: "category", subtitle: (r) => `${r.received_on ?? ""} · ${r.reporter_name ?? ""}`,
    columns: ["received_on", "reporter_name", "student_id", "category", "channel", "pic", "responded_on", "resolved_on"],
    search: ["description", "reporter_name"], filters: ["category", "channel"], order: { column: "received_on", ascending: false },
    fields: [
      { name: "received_on", label: "Tanggal terima", type: "date", required: true, section: "Keluhan" },
      { name: "reporter_name", label: "Nama pelapor", type: "text", section: "Keluhan" },
      { name: "student_id", label: "Siswa", type: "ref", ref: "siswa", section: "Keluhan" },
      { name: "channel", label: "Kanal", type: "select", options: o("WhatsApp", "Telepon", "Langsung", "Email", "Survei", "Lainnya"), section: "Keluhan" },
      { name: "category", label: "Kategori", type: "select", options: o("Jadwal", "Pendidik", "Akademik", "Biaya", "Learning Center", "Perlindungan anak", "Lainnya"), section: "Keluhan" },
      { name: "description", label: "Uraian", type: "textarea", required: true, wide: true, section: "Keluhan" },
      { name: "pic", label: "Penanggung jawab", type: "text", section: "Penyelesaian" },
      { name: "responded_on", label: "Ditanggapi", type: "date", section: "Penyelesaian", help: "SLA ≤ 2×24 jam" },
      { name: "resolved_on", label: "Selesai", type: "date", section: "Penyelesaian", help: "SLA ≤ 7 hari" },
      { name: "solution", label: "Solusi", type: "textarea", wide: true, section: "Penyelesaian" },
      { name: "satisfied", label: "Keluarga puas", type: "bool", section: "Penyelesaian" },
      { name: "needs_ncr", label: "Perlu NCR", type: "bool", section: "Penyelesaian" },
    ],
  },
  {
    key: "surat", table: "letters", module: "tu", title: "Surat Masuk & Keluar", singular: "Surat", group: "Administrasi", icon: "Mail",
    titleField: "subject", subtitle: (r) => `${r.number ?? ""}`,
    columns: ["letter_date", "direction", "number", "subject", "party", "status"],
    search: ["subject", "number", "party"], filters: ["direction", "status"], order: { column: "letter_date", ascending: false },
    fields: [
      { name: "direction", label: "Arah", type: "select", options: o("keluar", "masuk"), required: true, section: "Surat", defaultValue: "keluar" },
      { name: "letter_date", label: "Tanggal", type: "date", required: true, section: "Surat" },
      { name: "kind_code", label: "Kode jenis", type: "select", options: o(["UM", "UM — Umum"], ["KS", "KS — Kerja sama"], ["KT", "KT — Keterangan"], ["UN", "UN — Undangan"], ["PB", "PB — Pemberitahuan"], ["SK", "SK — Keputusan"], ["TG", "TG — Tugas"]), section: "Surat" },
      { name: "number", label: "Nomor surat", type: "text", section: "Surat", help: "Kosongkan untuk surat keluar: nomor dibuat otomatis" },
      { name: "subject", label: "Perihal", type: "text", required: true, section: "Surat" },
      { name: "party", label: "Tujuan / pengirim", type: "text", section: "Surat" },
      { name: "signer", label: "Penandatangan", type: "text", section: "Tindak lanjut" },
      { name: "disposition", label: "Disposisi", type: "text", section: "Tindak lanjut" },
      { name: "due_date", label: "Batas tindak lanjut", type: "date", section: "Tindak lanjut" },
      { name: "status", label: "Status", type: "select", options: o("proses", "selesai", "arsip"), section: "Tindak lanjut", defaultValue: "proses" },
      { name: "file_url", label: "Link arsip", type: "url", section: "Tindak lanjut" },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Tindak lanjut" },
    ],
  },
  {
    key: "inventaris", table: "inventory", module: "tu", title: "Inventaris", singular: "Barang", group: "Administrasi", icon: "Boxes",
    titleField: "name", subtitle: (r) => `${r.code ?? ""}`,
    columns: ["code", "name", "category", "quantity", "unit", "location_id", "holder", "condition"],
    search: ["name", "code", "holder"], filters: ["category", "condition"], order: { column: "name", ascending: true },
    fields: [
      { name: "code", label: "Kode", type: "text", section: "Barang" },
      { name: "name", label: "Nama barang", type: "text", required: true, section: "Barang" },
      { name: "category", label: "Kategori", type: "select", options: o("Buku Pearson", "Alat peraga", "Elektronik", "Perabot", "Alat tulis", "Lainnya"), section: "Barang" },
      { name: "quantity", label: "Jumlah", type: "number", section: "Barang", defaultValue: 1 },
      { name: "unit", label: "Satuan", type: "text", section: "Barang", defaultValue: "unit" },
      { name: "unit_price", label: "Harga satuan", type: "money", section: "Barang" },
      { name: "location_id", label: "Lokasi", type: "ref", ref: "lokasi", section: "Penyimpanan" },
      { name: "holder", label: "Pemegang", type: "text", section: "Penyimpanan" },
      { name: "condition", label: "Kondisi", type: "select", options: o("baik", "rusak ringan", "rusak berat", "hilang"), section: "Penyimpanan", defaultValue: "baik" },
      { name: "acquired_on", label: "Tanggal perolehan", type: "date", section: "Penyimpanan" },
      { name: "notes", label: "Catatan", type: "textarea", wide: true, section: "Penyimpanan" },
    ],
  },
  // ---------------- Mutu ----------------
  {
    key: "sasaran-mutu", table: "quality_objectives", module: "mutu", title: "Sasaran Mutu", singular: "Sasaran", group: "Mutu", icon: "Target",
    titleField: "name", subtitle: (r) => `Target ${r.direction ?? ""} ${r.target ?? ""}${r.unit ?? ""}`,
    columns: ["no", "name", "direction", "target", "unit", "pic", "frequency"],
    search: ["name"], order: { column: "no", ascending: true },
    fields: [
      { name: "no", label: "No", type: "number", section: "Sasaran" },
      { name: "name", label: "Sasaran", type: "text", required: true, section: "Sasaran" },
      { name: "direction", label: "Arah", type: "select", options: o([">=", "≥ (minimal)"], ["<=", "≤ (maksimal)"]), section: "Sasaran", defaultValue: ">=" },
      { name: "target", label: "Target", type: "number", required: true, section: "Sasaran" },
      { name: "unit", label: "Satuan", type: "text", section: "Sasaran", defaultValue: "%" },
      { name: "pic", label: "PIC", type: "text", section: "Sasaran" },
      { name: "method", label: "Cara ukur", type: "text", section: "Sasaran" },
      { name: "frequency", label: "Frekuensi", type: "select", options: o("Bulanan", "Per semester", "Tahunan"), section: "Sasaran" },
    ],
  },
  {
    key: "risiko", table: "risks", module: "mutu", title: "Register Risiko", singular: "Risiko", group: "Mutu", icon: "TriangleAlert",
    titleField: "risk", subtitle: (r) => `Skor ${r.score ?? "-"}`,
    columns: ["process", "risk", "likelihood", "impact", "score", "pic", "status"],
    search: ["risk", "process"], filters: ["status"], order: { column: "score", ascending: false },
    fields: [
      { name: "process", label: "Proses", type: "text", section: "Risiko" },
      { name: "risk", label: "Risiko / peluang", type: "text", required: true, section: "Risiko" },
      { name: "cause", label: "Penyebab", type: "text", section: "Risiko" },
      { name: "effect", label: "Akibat", type: "text", section: "Risiko" },
      { name: "likelihood", label: "Kemungkinan (1–5)", type: "number", min: 1, max: 5, section: "Penilaian" },
      { name: "impact", label: "Dampak (1–5)", type: "number", min: 1, max: 5, section: "Penilaian" },
      { name: "score", label: "Skor", type: "readonly", section: "Penilaian" },
      { name: "control", label: "Pengendalian", type: "textarea", wide: true, section: "Penilaian" },
      { name: "pic", label: "PIC", type: "text", section: "Penilaian" },
      { name: "due_date", label: "Tenggat", type: "date", section: "Penilaian" },
      { name: "status", label: "Status", type: "select", options: o("terbuka", "dipantau", "selesai"), section: "Penilaian", defaultValue: "terbuka" },
    ],
  },
  {
    key: "ncr", table: "ncrs", module: "mutu", title: "Ketidaksesuaian (NCR)", singular: "NCR", group: "Mutu", icon: "FileWarning",
    titleField: "number", subtitle: (r) => `${r.source ?? ""}`,
    columns: ["number", "found_on", "source", "category", "pic", "due_date", "closed_on", "effective"],
    search: ["description", "number"], filters: ["source", "category"], order: { column: "found_on", ascending: false },
    fields: [
      { name: "number", label: "No. NCR", type: "readonly", section: "Temuan" },
      { name: "found_on", label: "Tanggal", type: "date", required: true, section: "Temuan" },
      { name: "source", label: "Sumber", type: "select", options: o("Audit internal", "Audit eksternal", "Keluhan", "Sasaran mutu", "Operasional", "Observasi pembelajaran"), section: "Temuan" },
      { name: "process", label: "Proses / klausul", type: "text", section: "Temuan" },
      { name: "category", label: "Kategori", type: "select", options: o("Mayor", "Minor", "Observasi"), section: "Temuan" },
      { name: "description", label: "Uraian ketidaksesuaian", type: "textarea", required: true, wide: true, section: "Temuan" },
      { name: "correction", label: "Koreksi", type: "textarea", wide: true, section: "Tindakan" },
      { name: "root_cause", label: "Akar penyebab (5 Why)", type: "textarea", wide: true, section: "Tindakan" },
      { name: "action", label: "Tindakan korektif", type: "textarea", wide: true, section: "Tindakan" },
      { name: "pic", label: "PIC", type: "text", section: "Tindakan" },
      { name: "due_date", label: "Tenggat", type: "date", section: "Tindakan" },
      { name: "closed_on", label: "Ditutup", type: "date", section: "Tindakan" },
      { name: "effective", label: "Efektif", type: "bool", section: "Tindakan" },
    ],
  },
  // ---------------- Pengaturan ----------------
  {
    key: "semester", table: "academic_terms", module: "pengaturan", title: "Tahun Ajaran & Semester", singular: "Semester", group: "Pengaturan", icon: "CalendarRange",
    titleField: "name", subtitle: (r) => `${r.start_date ?? ""} – ${r.end_date ?? ""}`,
    columns: ["name", "start_date", "mid_date", "end_date", "is_active"],
    order: { column: "start_date", ascending: false },
    fields: [
      { name: "name", label: "Nama", type: "text", required: true, section: "Semester", help: "mis. 2026/2027 Ganjil" },
      { name: "start_date", label: "Mulai", type: "date", required: true, section: "Semester" },
      { name: "mid_date", label: "Tengah semester", type: "date", section: "Semester" },
      { name: "end_date", label: "Selesai", type: "date", required: true, section: "Semester" },
      { name: "is_active", label: "Semester aktif", type: "bool", section: "Semester" },
    ],
  },
];

export const RES: Record<string, Resource> = Object.fromEntries(RESOURCES.map((r) => [r.key, r]));
export const getRes = (key: string) => RES[key];

export const STATIC_PAGES: Record<string, { label: string; icon: string; group: string; module: string }> = {
  dashboard: { label: "Dashboard", icon: "LayoutDashboard", group: "Utama", module: "dashboard" },
  todo: { label: "To Do", icon: "ListTodo", group: "Utama", module: "dashboard" },
  ringkasan: { label: "Laporan Ringkasan", icon: "ClipboardList", group: "Utama", module: "dashboard" },
  "papan-ppdb": { label: "Papan PPDB", icon: "KanbanSquare", group: "Utama", module: "ppdb" },
  kalender: { label: "Kalender", icon: "CalendarDays", group: "Operasional", module: "jadwal" },
  "papan-ruang": { label: "Papan Ruang", icon: "DoorOpen", group: "Operasional", module: "lokasi" },
  "cari-pendidik": { label: "Cari Pendidik", icon: "UserSearch", group: "Operasional", module: "pendidik" },
  "siapkan-laporan": { label: "Siapkan Laporan", icon: "FileBarChart", group: "Akademik", module: "akademik" },
  keuangan: { label: "Ringkasan Keuangan", icon: "PieChart", group: "Keuangan", module: "keuangan" },
  dokumen: { label: "Dokumen & Spreadsheet", icon: "FileText", group: "Administrasi", module: "dokumen" },
  aktivitas: { label: "Log Aktivitas", icon: "History", group: "Pengaturan", module: "pengaturan" },
  pengaturan: { label: "Pengaturan", icon: "Settings", group: "Pengaturan", module: "dashboard" },
};

export const NAV_GROUPS = ["Utama", "Operasional", "Akademik", "Keuangan", "Administrasi", "Mutu", "Pengaturan"];

export type NavItem = { href: string; label: string; icon: string; module: string };
export function buildNav(): Record<string, NavItem[]> {
  const g: Record<string, NavItem[]> = Object.fromEntries(NAV_GROUPS.map((n) => [n, []]));
  const order: [string, string][] = [
    ["Utama", "dashboard"], ["Utama", "ringkasan"], ["Utama", "todo"], ["Utama", "papan-ppdb"], ["Utama", "@ppdb"], ["Utama", "@siswa"], ["Utama", "@pendidik"],
    ["Operasional", "kalender"], ["Operasional", "@jadwal"], ["Operasional", "cari-pendidik"], ["Operasional", "papan-ruang"], ["Operasional", "@lokasi"], ["Operasional", "@lc-day"], ["Operasional", "@insiden"],
    ["Akademik", "@plp"], ["Akademik", "@nilai"], ["Akademik", "@karakter"], ["Akademik", "@portofolio"], ["Akademik", "@laporan"], ["Akademik", "siapkan-laporan"], ["Akademik", "@ujian"],
    ["Keuangan", "keuangan"], ["Keuangan", "@tagihan"], ["Keuangan", "@kas"], ["Keuangan", "@honor"], ["Keuangan", "@tarif"],
    ["Administrasi", "dokumen"], ["Administrasi", "@surat"], ["Administrasi", "@inventaris"], ["Administrasi", "@keluhan"],
    ["Mutu", "@sasaran-mutu"], ["Mutu", "@risiko"], ["Mutu", "@ncr"],
    ["Pengaturan", "@semester"], ["Pengaturan", "aktivitas"], ["Pengaturan", "pengaturan"],
  ];
  for (const [grp, k] of order) {
    if (k.startsWith("@")) {
      const r = RES[k.slice(1)];
      g[grp].push({ href: `/${r.key}`, label: r.title, icon: r.icon, module: r.module });
    } else {
      const s = STATIC_PAGES[k];
      g[grp].push({ href: `/${k}`, label: s.label, icon: s.icon, module: s.module });
    }
  }
  return g;
}

export function optionLabel(field: Field | undefined, value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  const opt = field?.options?.find((x) => x.value === String(value));
  return opt ? opt.label : String(value);
}
