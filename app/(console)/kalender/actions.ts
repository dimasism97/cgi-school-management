"use server";
import { getMe } from "@/lib/data";
import { ROOM_EMBED, type RoomEmbed } from "@/lib/rooms";
import { AGENDA_COLS, cleanLink, type AgendaItem, type AgendaKind, type Visibility } from "@/lib/agenda";
import type { CalAgenda } from "@/lib/calendar";

type R<T> = { data: T } | { error: string };
const isDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isTime = (v: unknown): v is string => typeof v === "string" && /^\d{2}:\d{2}$/.test(v);
const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const nextDay = (d: string) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
const friendly = (m: string) => (/row-level|permission/i.test(m) ? "Anda tidak punya hak untuk aksi ini" : /meeting_link/.test(m) ? "Link meeting tidak valid" : m);

export type DaySess = {
  id: string; subject: string | null; mode: string; status: string; attendance: string | null; starts_at: string; ends_at: string;
  meeting_link: string | null; topic: string | null; venue_note: string | null; notes?: string | null;
  student: { id: string; full_name: string; nickname: string | null } | null; teacher: { id: string; full_name: string } | null; location: { name: string } | null; room_bookings?: RoomEmbed[] | null;
};
export type DayTodo = { id: string; title: string; due_date: string; due_time: string | null; done_at: string | null; important: boolean; shared: boolean; list_name: string };
export type DayData = { agenda: AgendaItem[]; sessions: DaySess[]; events: CalAgenda[]; todos: DayTodo[]; me: string; isPimpinan: boolean; canSessions: boolean; canWriteSessions: boolean };

const SESS_COLS = "id, subject, mode, status, attendance, starts_at, ends_at, meeting_link, topic, venue_note, student:students(id, full_name, nickname), teacher:teachers(id, full_name), location:locations(name)";

/** Everything on one day (for the agenda sheet). With t/s only that teacher's / student's sessions. */
export async function dayAgenda(date: string, f?: { t?: string; s?: string }): Promise<R<DayData>> {
  if (!isDate(date)) return { error: "Tanggal tidak valid" };
  const { supabase, user, perms, profile } = await getMe();
  const from = `${date}T00:00:00+07:00`, to = `${nextDay(date)}T00:00:00+07:00`;
  const person = !!(f?.t || f?.s);
  let sq = supabase.from("sessions").select(perms.lokasi?.read ? `${SESS_COLS}, ${ROOM_EMBED}` : SESS_COLS).gte("starts_at", from).lt("starts_at", to).is("deleted_at", null).order("starts_at");
  if (f?.t && isUuid(f.t)) sq = sq.eq("teacher_id", f.t);
  if (f?.s && isUuid(f.s)) sq = sq.eq("student_id", f.s);
  const [ag, ss, lc, ex, td] = await Promise.all([
    person ? Promise.resolve({ data: [] }) : supabase.from("agenda_items").select(AGENDA_COLS).gte("starts_at", from).lt("starts_at", to).is("deleted_at", null).order("starts_at"),
    perms.jadwal?.read ? sq : Promise.resolve({ data: [] }),
    !person && perms.lokasi?.read ? supabase.from("lc_events").select("id, title, theme, event_date").eq("event_date", date).is("deleted_at", null) : Promise.resolve({ data: [] }),
    !person && perms.ujian?.read ? supabase.from("exams").select("id, name, entry_deadline, exam_start").or(`entry_deadline.eq.${date},exam_start.eq.${date}`).is("deleted_at", null) : Promise.resolve({ data: [] }),
    person ? Promise.resolve({ data: [] }) : supabase.from("todos").select("id, title, due_date, due_time, done_at, important, shared, list_name").eq("due_date", date).is("deleted_at", null).order("due_time", { nullsFirst: true }),
  ]);
  const events: CalAgenda[] = [];
  for (const e of (lc.data ?? []) as { id: string; title: string | null; theme: string | null; event_date: string }[])
    events.push({ id: `lc-${e.id}`, date, title: e.title || e.theme || "Learning Center Day", kind: "lc", href: `/lc-day/${e.id}` });
  for (const e of (ex.data ?? []) as { id: string; name: string; entry_deadline: string | null; exam_start: string | null }[]) {
    if (e.entry_deadline === date) events.push({ id: `dl-${e.id}`, date, title: e.name, kind: "deadline", href: `/ujian/${e.id}` });
    if (e.exam_start === date) events.push({ id: `ex-${e.id}`, date, title: e.name, kind: "ujian", href: `/ujian/${e.id}` });
  }
  return { data: {
    agenda: (ag.data ?? []) as AgendaItem[], sessions: (ss.data ?? []) as unknown as DaySess[], events, todos: (td.data ?? []) as DayTodo[],
    me: user.id, isPimpinan: profile.role === "pimpinan", canSessions: !!perms.jadwal?.read, canWriteSessions: !!perms.jadwal?.write,
  } };
}

export type AgendaInput = {
  id?: string; title: string; kind: AgendaKind; date: string; start?: string | null; end?: string | null; all_day?: boolean;
  location?: string | null; meeting_link?: string | null; notes?: string | null; visibility: Visibility; attendees?: string[]; remind_min?: number | null;
};

export async function saveAgenda(input: AgendaInput): Promise<R<AgendaItem>> {
  const { supabase } = await getMe();
  const title = String(input.title ?? "").trim().slice(0, 200);
  if (!title) return { error: "Judul agenda wajib diisi" };
  if (!isDate(input.date)) return { error: "Tanggal tidak valid" };
  if (!["rapat", "acara", "pengingat", "lainnya"].includes(input.kind)) return { error: "Jenis agenda tidak dikenal" };
  if (!["pribadi", "peserta", "semua"].includes(input.visibility)) return { error: "Pilihan peserta tidak valid" };
  const allDay = !!input.all_day;
  if (!allDay && !isTime(input.start)) return { error: "Jam mulai wajib diisi" };
  if (!allDay && input.end && !isTime(input.end)) return { error: "Jam selesai tidak valid" };
  if (!allDay && input.end && input.end <= input.start!) return { error: "Jam selesai harus setelah jam mulai" };
  let link: string | null;
  try { link = cleanLink(input.meeting_link); } catch (e) { return { error: (e as Error).message }; }
  const attendees = input.visibility === "peserta" ? [...new Set((input.attendees ?? []).filter(isUuid))].slice(0, 100) : [];
  if (input.visibility === "peserta" && !attendees.length) return { error: "Pilih minimal satu peserta" };
  const remind = input.remind_min === null || input.remind_min === undefined ? null : Math.max(0, Math.min(1440, Math.round(Number(input.remind_min))));
  const row = {
    title, kind: input.kind, all_day: allDay,
    starts_at: `${input.date}T${allDay ? "00:00" : input.start}:00+07:00`,
    ends_at: allDay || !input.end ? null : `${input.date}T${input.end}:00+07:00`,
    location: String(input.location ?? "").trim().slice(0, 200) || null,
    meeting_link: link, notes: String(input.notes ?? "").trim().slice(0, 5000) || null,
    visibility: input.visibility, attendees, remind_min: remind,
  };
  const q = input.id && isUuid(input.id)
    ? supabase.from("agenda_items").update(row).eq("id", input.id).select(AGENDA_COLS).single()
    : supabase.from("agenda_items").insert(row).select(AGENDA_COLS).single();
  const { data, error } = await q;
  if (error) return { error: friendly(error.message) };
  return { data: data as AgendaItem };
}

export async function deleteAgenda(id: string, restore = false): Promise<R<true>> {
  if (!isUuid(id)) return { error: "Agenda tidak ditemukan" };
  const { supabase } = await getMe();
  const { error } = await supabase.from("agenda_items").update({ deleted_at: restore ? null : new Date().toISOString() }).eq("id", id);
  if (error) return { error: friendly(error.message) };
  return { data: true };
}

/** Meetings in the next 12 hours (and ones that started in the last hour) — for live alerts */
export async function upcomingAgenda(): Promise<AgendaItem[]> {
  const { supabase } = await getMe();
  const now = Date.now();
  const { data } = await supabase.from("agenda_items").select(AGENDA_COLS).is("deleted_at", null).eq("all_day", false)
    .gte("starts_at", new Date(now - 60 * 6e4).toISOString()).lte("starts_at", new Date(now + 12 * 36e5).toISOString()).order("starts_at").limit(30);
  return (data ?? []) as AgendaItem[];
}

export type StaffPerson = { id: string; full_name: string; role: string; avatar_path: string | null };
export async function staffPeople(): Promise<StaffPerson[]> {
  const { supabase } = await getMe();
  const { data } = await supabase.from("profiles").select("id, full_name, role, avatar_path").eq("is_active", true).not("role", "in", "(orang_tua,pendidik)").order("full_name");
  return (data ?? []) as StaffPerson[];
}

/* ───────────── student / teacher schedule ───────────── */

const PERSON_COLS = "id, subject, kind, mode, status, attendance, starts_at, ends_at, venue_note, meeting_link, topic, notes, student_id, teacher_id, location_id, student:students(id, full_name, nickname), teacher:teachers(id, full_name), location:locations(name)";
const col = (who: "siswa" | "pendidik") => (who === "siswa" ? "student_id" : "teacher_id");

export async function personSessions(who: "siswa" | "pendidik", id: string, from: string, to: string): Promise<R<DaySess[]>> {
  if (!isUuid(id) || !isDate(from) || !isDate(to)) return { error: "Permintaan tidak valid" };
  const { supabase, perms } = await getMe();
  if (!perms.jadwal?.read) return { error: "Anda tidak punya akses jadwal" };
  const { data, error } = await supabase.from("sessions").select(PERSON_COLS).eq(col(who), id).is("deleted_at", null)
    .gte("starts_at", `${from}T00:00:00+07:00`).lt("starts_at", `${nextDay(to)}T00:00:00+07:00`).order("starts_at").limit(1000);
  if (error) return { error: friendly(error.message) };
  return { data: (data ?? []) as unknown as DaySess[] };
}

/** Past sessions, newest first. att = attendance filter ("kosong" = not filled in yet), notes = only with teacher notes/topic */
export async function personHistory(who: "siswa" | "pendidik", id: string, opts: { before?: string; att?: string; notes?: boolean; limit?: number } = {}): Promise<R<{ rows: DaySess[]; more: boolean }>> {
  if (!isUuid(id)) return { error: "Permintaan tidak valid" };
  const { supabase, perms } = await getMe();
  if (!perms.jadwal?.read) return { error: "Anda tidak punya akses jadwal" };
  const limit = Math.min(60, opts.limit ?? 25);
  let q = supabase.from("sessions").select(PERSON_COLS).eq(col(who), id).is("deleted_at", null)
    .lt("starts_at", opts.before && !isNaN(Date.parse(opts.before)) ? opts.before : new Date().toISOString())
    .order("starts_at", { ascending: false }).limit(limit + 1);
  if (opts.att === "kosong") q = q.is("attendance", null).neq("status", "batal");
  else if (opts.att && ["hadir", "izin", "sakit", "alpa", "batal_pendidik"].includes(opts.att)) q = q.eq("attendance", opts.att);
  if (opts.notes) q = q.or("notes.not.is.null,topic.not.is.null");
  const { data, error } = await q;
  if (error) return { error: friendly(error.message) };
  const rows = (data ?? []) as unknown as DaySess[];
  return { data: { rows: rows.slice(0, limit), more: rows.length > limit } };
}

export type PersonStats = {
  monthCount: number; monthHours: number; upcoming: DaySess | null;
  att: Record<string, number>; attRate: number | null; subjects: [string, number][]; total: number; partners: [string, number][];
};
export async function personStats(who: "siswa" | "pendidik", id: string): Promise<R<PersonStats>> {
  if (!isUuid(id)) return { error: "Permintaan tidak valid" };
  const { supabase, perms } = await getMe();
  if (!perms.jadwal?.read) return { error: "Anda tidak punya akses jadwal" };
  const nowIso = new Date().toISOString();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const mStart = `${today.slice(0, 7)}-01T00:00:00+07:00`;
  const since = new Date(Date.now() - 90 * 864e5).toISOString();
  const [{ data: recent }, { data: next }, { count }] = await Promise.all([
    supabase.from("sessions").select("subject, starts_at, ends_at, status, attendance, student:students(full_name, nickname), teacher:teachers(full_name)")
      .eq(col(who), id).is("deleted_at", null).gte("starts_at", since).limit(2000),
    supabase.from("sessions").select(PERSON_COLS).eq(col(who), id).is("deleted_at", null).neq("status", "batal").gte("ends_at", nowIso).order("starts_at").limit(1),
    supabase.from("sessions").select("id", { count: "exact", head: true }).eq(col(who), id).is("deleted_at", null),
  ]);
  type Row = { subject: string | null; starts_at: string; ends_at: string; status: string; attendance: string | null; student: { full_name: string; nickname: string | null } | null; teacher: { full_name: string } | null };
  const rows = (recent ?? []) as unknown as Row[];
  const month = rows.filter((r) => r.starts_at >= new Date(mStart).toISOString() && r.status !== "batal");
  const att: Record<string, number> = {};
  const subj: Record<string, number> = {}, part: Record<string, number> = {};
  for (const r of rows) {
    if (r.starts_at < nowIso && r.status !== "batal") att[r.attendance ?? "kosong"] = (att[r.attendance ?? "kosong"] ?? 0) + 1;
    if (r.subject) subj[r.subject] = (subj[r.subject] ?? 0) + 1;
    const p = who === "siswa" ? r.teacher?.full_name : r.student?.nickname || r.student?.full_name;
    if (p) part[p] = (part[p] ?? 0) + 1;
  }
  const filled = ["hadir", "izin", "sakit", "alpa"].reduce((a, k) => a + (att[k] ?? 0), 0);
  return { data: {
    monthCount: month.length,
    monthHours: Math.round(month.reduce((a, r) => a + (new Date(r.ends_at).getTime() - new Date(r.starts_at).getTime()) / 36e5, 0) * 10) / 10,
    upcoming: ((next ?? [])[0] as unknown as DaySess) ?? null,
    att, attRate: filled ? Math.round(((att.hadir ?? 0) / filled) * 100) : null,
    subjects: Object.entries(subj).sort((a, b) => b[1] - a[1]).slice(0, 5),
    partners: Object.entries(part).sort((a, b) => b[1] - a[1]).slice(0, 5),
    total: count ?? 0,
  } };
}
