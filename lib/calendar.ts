/** Calendar view helpers (dates are plain YYYY-MM-DD in Asia/Jakarta, handled as UTC midnights) */
export type CalView = "minggu" | "bulan" | "tahun";
export type CalSrc = "semua" | "umum" | "todo";

export const VIEWS: { key: CalView; label: string }[] = [
  { key: "minggu", label: "Minggu" }, { key: "bulan", label: "Bulan" }, { key: "tahun", label: "Tahun" },
];
export const SOURCES: { key: CalSrc; label: string; hint: string }[] = [
  { key: "semua", label: "Semua", hint: "Jadwal, agenda & To Do" },
  { key: "umum", label: "Umum", hint: "Jadwal sesi & agenda sekolah" },
  { key: "todo", label: "To Do", hint: "Tugas pribadi & bersama" },
];

export const jktToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
export const ymd = (d: Date) => d.toISOString().slice(0, 10);
export const asDate = (s: string) => new Date(`${s}T00:00:00Z`);
export const isYmd = (s?: string | null): s is string => /^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && !Number.isNaN(asDate(s as string).getTime());

export function addDays(s: string, n: number) { const d = asDate(s); d.setUTCDate(d.getUTCDate() + n); return ymd(d); }
export function addMonths(s: string, n: number) {
  const d = asDate(s); const day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return ymd(d);
}
export const mondayOf = (s: string) => addDays(s, -((asDate(s).getUTCDay() + 6) % 7));
export const monthStart = (s: string) => `${s.slice(0, 7)}-01`;
export const monthEnd = (s: string) => ymd(new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7), 0)));

/** visible range of a view: [from, to] inclusive */
export function rangeOf(v: CalView, d: string, last12 = false): { from: string; to: string } {
  if (v === "minggu") { const m = mondayOf(d); return { from: m, to: addDays(m, 6) }; }
  if (v === "bulan") { const from = mondayOf(monthStart(d)); return { from, to: addDays(from, 41) }; }
  if (last12) return { from: monthStart(addMonths(d, -11)), to: monthEnd(d) };
  return { from: `${d.slice(0, 4)}-01-01`, to: `${d.slice(0, 4)}-12-31` };
}
export function shift(v: CalView, d: string, dir: 1 | -1) {
  return v === "minggu" ? addDays(d, 7 * dir) : v === "bulan" ? addMonths(d, dir) : addMonths(d, 12 * dir);
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { ...o, timeZone: "UTC" });
export const fmtDay = (s: string) => fmt({ day: "numeric", month: "short" }).format(asDate(s));
export const fmtLong = (s: string) => fmt({ weekday: "long", day: "numeric", month: "long" }).format(asDate(s));
export const fmtMonth = (s: string) => fmt({ month: "long", year: "numeric" }).format(asDate(s));
export const fmtMonthShort = (s: string) => fmt({ month: "short", year: "numeric" }).format(asDate(s));
export const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const DOW = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export function titleOf(v: CalView, d: string, last12 = false) {
  if (v === "minggu") { const m = mondayOf(d), e = addDays(m, 6); return `${fmtDay(m)} – ${fmtDay(e)} ${e.slice(0, 4)}`; }
  if (v === "bulan") return fmtMonth(d);
  if (last12) { const r = rangeOf(v, d, true); return `${fmtMonthShort(r.from)} – ${fmtMonthShort(r.to)}`; }
  return d.slice(0, 4);
}

/** agenda = school events that sit on a date (Learning Center Day, exam entry deadline, exam start) */
export type CalAgenda = { id: string; date: string; title: string; kind: "lc" | "deadline" | "ujian"; href: string };
