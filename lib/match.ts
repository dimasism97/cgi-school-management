import { covers, cleanGrid, DAY_NAMES, rangesText } from "@/lib/availability";
import { fmtDay } from "@/lib/calendar";

/** Find a teacher: what the lesson needs, compared with each teacher. Pure; every result carries its reasons. */
export type Want = { subject?: string; phase?: string; mode?: "online" | "onsite"; city?: string; /** 1 = Monday */ day?: number; /** minutes since midnight */ start?: number; len: number; dates: string[]; student?: string };
export type MatchTeacher = {
  id: string; full_name: string; photo_path: string | null; status: string; phone: string | null; subjects: string | null; levels: string | null; teaching_modes: string | null; city: string | null;
  rate_per_hour: number | null; stifin_type: string | null; stifin_drive: string | null; availability: string | null; availability_grid: unknown;
};
export type MatchSession = { teacher_id: string; student_id: string | null; starts_at: string; ends_at: string };
export type Check = { key: string; ok: boolean | null; text: string };
export type Match = { t: MatchTeacher; checks: Check[]; /** nothing speaks against this teacher */ fits: boolean; good: number; hours: number; clashes: string[]; knows: boolean };

const list = (v: string | null | undefined) => (v ?? "").split(/[,;/]+/).map((x) => x.trim()).filter(Boolean);
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const dot = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;
const POINTS: Record<string, number> = { mapel: 40, jam: 20, bentrok: 15, jenjang: 15, mode: 10, kota: 10 };

/** The dates of a weekly lesson: the first `day` on or after `from`, then every week */
export function weeklyDates(from: string, day: number, weeks: number) {
  const d = new Date(`${from}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + ((day - (((d.getUTCDay() + 6) % 7) + 1) + 7) % 7));
  return Array.from({ length: weeks }, (_, i) => new Date(d.getTime() + i * 7 * 864e5).toISOString().slice(0, 10));
}

/** `sessions`: everything planned (not cancelled) in the four weeks from the first date */
export function matchTeachers(teachers: MatchTeacher[], sessions: MatchSession[], w: Want, known: Set<string>): Match[] {
  const by = new Map<string, MatchSession[]>();
  for (const s of sessions) by.set(s.teacher_id, [...(by.get(s.teacher_id) ?? []), s]);
  return teachers.map((t) => {
    const mine = by.get(t.id) ?? [];
    const checks: Check[] = [];
    if (w.subject) {
      const xs = list(t.subjects);
      checks.push(!xs.length ? { key: "mapel", ok: null, text: "Mapel belum diisi" } : xs.some((x) => same(x, w.subject!)) ? { key: "mapel", ok: true, text: `Mengajar ${w.subject}` } : { key: "mapel", ok: false, text: `Tidak mengajar ${w.subject}` });
    }
    if (w.phase) {
      const xs = list(t.levels);
      checks.push(!xs.length ? { key: "jenjang", ok: null, text: "Jenjang belum diisi" } : { key: "jenjang", ok: xs.some((x) => same(x, w.phase!)), text: `${xs.some((x) => same(x, w.phase!)) ? "Jenjang" : "Bukan jenjang"} ${w.phase}` });
    }
    if (w.mode) {
      const m = (t.teaching_modes ?? "").toLowerCase(), name = w.mode === "online" ? "online" : "tatap muka";
      const ok = m ? m.includes(w.mode) || /keduanya|hybrid/.test(m) || (w.mode === "onsite" && /tatap muka|offline/.test(m)) : null;
      checks.push({ key: "mode", ok, text: ok === null ? "Mode mengajar belum diisi" : ok ? `Bisa ${name}` : `Tidak mengajar ${name}` });
    }
    if (w.city && w.mode === "onsite") {
      checks.push(!t.city ? { key: "kota", ok: null, text: "Domisili belum diisi" } : { key: "kota", ok: same(t.city, w.city), text: same(t.city, w.city) ? `Tinggal di ${t.city}` : `Tinggal di ${t.city}, siswa di ${w.city}` });
    }
    let clashes: string[] = [];
    if (w.day && w.start !== undefined) {
      const g = cleanGrid(t.availability_grid), ok = covers(g, w.day, w.start, w.start + w.len), dayName = DAY_NAMES[w.day - 1];
      const free = rangesText(g[w.day] ?? []);
      checks.push({ key: "jam", ok, text: ok === null ? "Ketersediaan belum diisi" : ok ? `Tersedia ${dayName} ${dot(w.start)}` : free ? `${dayName} hanya tersedia ${free}` : `Tidak tersedia hari ${dayName}` });
      clashes = w.dates.filter((d) => {
        const a = Date.parse(`${d}T00:00:00+07:00`) + w.start! * 6e4, z = a + w.len * 6e4;
        return mine.some((s) => Date.parse(s.starts_at) < z && Date.parse(s.ends_at) > a);
      });
      const n = w.dates.length;
      checks.push(clashes.length
        ? { key: "bentrok", ok: false, text: n === 1 ? "Sudah ada sesi pada jam itu" : `Sudah ada sesi di ${clashes.length} dari ${n} minggu (${clashes.slice(0, 2).map(fmtDay).join(", ")}${clashes.length > 2 ? ", …" : ""})` }
        : { key: "bentrok", ok: true, text: n === 1 ? "Tidak bentrok" : `Tidak bentrok selama ${n} minggu` });
    }
    const hours = Math.round((mine.reduce((a, s) => a + (Date.parse(s.ends_at) - Date.parse(s.starts_at)) / 36e5, 0) / 4) * 10) / 10;
    return { t, checks, fits: checks.every((c) => c.ok !== false), good: checks.filter((c) => c.ok).length, hours, clashes, knows: known.has(t.id) };
  }).sort((a, b) => score(b) - score(a) || a.hours - b.hours || a.t.full_name.localeCompare(b.t.full_name, "id"));
}
/** Order only, never shown: known facts count, unknowns count a little, something against the teacher counts most */
const score = (m: Match) => m.checks.reduce((s, c) => s + (c.ok ? POINTS[c.key] : c.ok === null ? POINTS[c.key] * 0.3 : -POINTS[c.key]), 0) + (m.knows ? 6 : 0) + (m.fits ? 100 : 0) - (m.t.status === "aktif" ? 0 : 12);
