/** Shared schedules (PDF, public links, portals): scopes, ranges and row types. Pure helpers, safe on client and server. */
import { addDays, addMonths, isYmd, jktToday, mondayOf, monthEnd, monthStart } from "@/lib/calendar";

export type SchedScope =
  | { kind: "siswa"; id: string }
  | { kind: "pendidik"; id: string }
  | { kind: "kelompok"; location_id?: string; phase?: string; year_level?: string; learning_mode?: string; student_ids?: string[]; label?: string }
  | { kind: "semua" };

export type SchedRow = {
  id: string; starts_at: string; ends_at: string; subject: string | null; kind: string | null; mode: string | null; status: string;
  attendance: string | null; topic: string | null; meeting_link: string | null; venue_note: string | null;
  student_id: string | null; student_name: string | null; student_nick: string | null; teacher_id: string | null; teacher_name: string | null; location_name: string | null;
};
export type SchedFeed = { kind: SchedScope["kind"]; label: string; sub: string | null; from: string; to: string; rows: SchedRow[]; range_kind?: string; expires_at?: string | null };

export type RangeKind = "hari" | "minggu" | "dua_minggu" | "bulan" | "tetap";
export const RANGES: { key: RangeKind; label: string }[] = [
  { key: "hari", label: "Satu hari" }, { key: "minggu", label: "Satu minggu" }, { key: "dua_minggu", label: "Dua minggu" },
  { key: "bulan", label: "Satu bulan" }, { key: "tetap", label: "Pilih tanggal" },
];

/** inclusive Y-M-D range for a range kind around `anchor` (Asia/Jakarta days) */
export function rangeFor(kind: RangeKind, anchor = jktToday(), from?: string, to?: string): { from: string; to: string } {
  if (kind === "hari") return { from: anchor, to: anchor };
  if (kind === "bulan") return { from: monthStart(anchor), to: monthEnd(anchor) };
  if (kind === "tetap" && isYmd(from) && isYmd(to)) return from <= to ? { from, to } : { from: to, to: from };
  const m = mondayOf(anchor);
  return { from: m, to: addDays(m, kind === "dua_minggu" ? 13 : 6) };
}
export const nextRange = (kind: RangeKind, anchor: string, dir: 1 | -1) =>
  kind === "hari" ? addDays(anchor, dir) : kind === "bulan" ? addMonths(anchor, dir) : addDays(anchor, dir * (kind === "dua_minggu" ? 14 : 7));

/** Y-M-D (inclusive) → ISO bounds in Asia/Jakarta */
export const isoBounds = (from: string, to: string) => ({ from: `${from}T00:00:00+07:00`, to: `${addDays(to, 1)}T00:00:00+07:00` });
export const daySpan = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
export const MAX_DAYS = 92;

/** scope ↔ URL params (k, id, loc, phase, year, mode, s, label) */
export function scopeParams(s: SchedScope): Record<string, string> {
  if (s.kind === "siswa" || s.kind === "pendidik") return { k: s.kind, id: s.id };
  if (s.kind === "semua") return { k: "semua" };
  const p: Record<string, string> = { k: "kelompok" };
  if (s.location_id) p.loc = s.location_id;
  if (s.phase) p.phase = s.phase;
  if (s.year_level) p.year = s.year_level;
  if (s.learning_mode) p.mode = s.learning_mode;
  if (s.student_ids?.length) p.s = s.student_ids.join(",");
  if (s.label) p.label = s.label;
  return p;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseScope(get: (k: string) => string | null): SchedScope | null {
  const k = get("k");
  const id = get("id") ?? "";
  if ((k === "siswa" || k === "pendidik") && UUID.test(id)) return { kind: k, id };
  if (k === "semua") return { kind: "semua" };
  if (k !== "kelompok") return null;
  const s: SchedScope = { kind: "kelompok" };
  const loc = get("loc"); if (loc && UUID.test(loc)) s.location_id = loc;
  const clip = (v: string | null) => (v ? v.slice(0, 60) : undefined);
  s.phase = clip(get("phase")); s.year_level = clip(get("year")); s.learning_mode = clip(get("mode")); s.label = clip(get("label"));
  const ids = (get("s") ?? "").split(",").filter((x) => UUID.test(x)).slice(0, 200);
  if (ids.length) s.student_ids = ids;
  return s;
}
/** JSON sent to the database (drops empty keys) */
export const scopeJson = (s: SchedScope) => JSON.parse(JSON.stringify(s)) as Record<string, unknown>;

export function pdfHref(s: SchedScope, from: string, to: string, download = false) {
  const q = new URLSearchParams({ ...scopeParams(s), from, to });
  if (download) q.set("dl", "1");
  return `/api/jadwal/pdf?${q.toString()}`;
}

export const SHARE_RANGES: { key: "minggu" | "dua_minggu" | "bulan" | "tetap"; label: string; hint: string }[] = [
  { key: "minggu", label: "Minggu berjalan", hint: "Selalu menampilkan minggu ini" },
  { key: "dua_minggu", label: "2 minggu berjalan", hint: "Minggu ini + minggu depan" },
  { key: "bulan", label: "Bulan berjalan", hint: "Selalu menampilkan bulan ini" },
  { key: "tetap", label: "Tanggal tetap", hint: "Rentang yang dipilih" },
];

const SUBJECT_KIND: Record<string, string> = { pengganti: "Pengganti", mentoring: "Mentoring", lc_day: "LC Day", asesmen: "Asesmen", konsultasi: "Konsultasi" };
export const kindLabel = (k: string | null) => (k && SUBJECT_KIND[k]) || null;
export const ATT_LABEL: Record<string, string> = { hadir: "Hadir", izin: "Izin", sakit: "Sakit", alpa: "Alpa", batal_pendidik: "Dibatalkan pendidik" };
export const placeOf = (r: SchedRow) => (r.mode === "online" ? "Online" : r.location_name ?? r.venue_note ?? "Tatap muka");
