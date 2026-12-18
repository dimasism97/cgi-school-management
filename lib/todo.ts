/** To Do: shared types and date helpers (client + server). Dates are Asia/Jakarta calendar days. */

export type Step = { id: string; title: string; done: boolean };
export type Repeat = "harian" | "hari_kerja" | "mingguan" | "bulanan";
export type Todo = {
  id: string; title: string; notes: string | null;
  list_id: string | null; list_name: string; shared: boolean;
  important: boolean; my_day: string | null;
  due_date: string | null; due_time: string | null; remind_at: string | null; repeat: Repeat | null;
  steps: Step[]; assigned_to: string | null;
  done_at: string | null; done_by: string | null;
  sort: number; owner: string; created_at: string;
};
export type TodoList = { id: string; name: string; color: string; emoji: string | null; shared: boolean; members: string[]; owner: string; sort: number };
export type Person = { id: string; full_name: string; role: string };

export const TODO_COLS = "id, title, notes, list_id, list_name, shared, important, my_day, due_date, due_time, remind_at, repeat, steps, assigned_to, done_at, done_by, sort, owner, created_at";
export const LIST_COLS = "id, name, color, emoji, shared, members, owner, sort";

export const REPEAT_LABEL: Record<Repeat, string> = { harian: "Setiap hari", hari_kerja: "Hari kerja (Sen–Jum)", mingguan: "Setiap minggu", bulanan: "Setiap bulan" };

export const LIST_COLORS: Record<string, string> = {
  navy: "#153B59", blue: "#6D91AC", gold: "#CF9D46", green: "#2f8f5b", red: "#c2453d", purple: "#7a5aa6", teal: "#2a8a8a", gray: "#7b8794",
};

/** Smart lists (fixed) — URL key, label. Custom lists use their uuid. */
export const SMART = [
  { key: "hari-ini", label: "Hari Ini" },
  { key: "penting", label: "Penting" },
  { key: "terjadwal", label: "Terjadwal" },
  { key: "untuk-saya", label: "Untuk saya" },
  { key: "tugas", label: "Tugas" },
] as const;
export type SmartKey = (typeof SMART)[number]["key"];

export const todayJkt = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());

export function addDays(ymd: string, n: number) {
  const d = new Date(`${ymd}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const dow = (ymd: string) => new Date(`${ymd}T00:00:00Z`).getUTCDay(); // 0 = Sunday

export function addMonths(ymd: string, n: number) {
  const [y, m, d] = ymd.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}

/** Next due date of a repeating task, counted from its due date (or today when it has none). */
export function nextDue(repeat: Repeat, from: string) {
  if (repeat === "harian") return addDays(from, 1);
  if (repeat === "mingguan") return addDays(from, 7);
  if (repeat === "bulanan") return addMonths(from, 1);
  let d = addDays(from, 1);
  while (dow(d) === 0 || dow(d) === 6) d = addDays(d, 1);
  return d;
}

export const nextMonday = (ymd: string) => { let d = addDays(ymd, 1); while (dow(d) !== 1) d = addDays(d, 1); return d; };

/** "Hari ini", "Besok", "Kemarin", "Sen, 22 Des" */
export function dueLabel(ymd: string, today = todayJkt()) {
  if (ymd === today) return "Hari ini";
  if (ymd === addDays(today, 1)) return "Besok";
  if (ymd === addDays(today, -1)) return "Kemarin";
  const d = new Date(`${ymd}T00:00:00Z`);
  return new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", ...(ymd.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}), timeZone: "UTC" }).format(d);
}

/** Jakarta wall clock "YYYY-MM-DDTHH:MM" of an ISO timestamp (for datetime-local inputs) */
export function wallJkt(iso: string) {
  const d = new Date(new Date(iso).getTime() + 7 * 36e5);
  return d.toISOString().slice(0, 16);
}
export function remindLabel(iso: string, today = todayJkt()) {
  const w = wallJkt(iso);
  return `${dueLabel(w.slice(0, 10), today)} ${w.slice(11, 16).replace(":", ".")}`;
}
