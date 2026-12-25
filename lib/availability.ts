/** Weekly hours a teacher can teach: { "1": [8, 9, 10], … "7": [] } (Mon = 1, whole hours in WIB). Empty object = not filled in yet. */
export type Grid = Record<string, number[]>;
export const DAY_NAMES = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
export const HOURS = Array.from({ length: 14 }, (_, i) => 7 + i); // 07.00 … 21.00

/** Whatever is stored → a clean grid (known days, known hours, sorted, no doubles) */
export function cleanGrid(v: unknown): Grid {
  const out: Grid = {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  for (let d = 1; d <= 7; d++) {
    const xs = (v as Record<string, unknown>)[d];
    if (Array.isArray(xs)) out[d] = [...new Set(xs.map(Number).filter((h) => HOURS.includes(h)))].sort((a, b) => a - b);
  }
  return out;
}
export const isFilled = (g: Grid) => Object.values(g).some((x) => x.length > 0);
export const totalHours = (g: Grid) => Object.values(g).reduce((a, x) => a + x.length, 0);

/** ISO time → weekday (1–7), minutes since midnight, in Jakarta */
export function jktSlot(iso: string) {
  const d = new Date(new Date(iso).getTime() + 7 * 36e5);
  return { day: ((d.getUTCDay() + 6) % 7) + 1, min: d.getUTCHours() * 60 + d.getUTCMinutes() };
}
/** Every whole hour a time span touches */
export function hoursOf(startMin: number, endMin: number) {
  const out: number[] = [];
  for (let h = Math.floor(startMin / 60); h * 60 < endMin; h++) out.push(h);
  return out;
}
/** Is the teacher available for the whole span? null = the teacher has not filled in the grid. */
export function covers(g: Grid, day: number, startMin: number, endMin: number): boolean | null {
  if (!isFilled(g)) return null;
  const have = new Set(g[day] ?? []);
  return hoursOf(startMin, endMin).every((h) => have.has(h));
}

const pad = (n: number) => String(n).padStart(2, "0");
/** [8,9,10,13] → "08–11, 13–14" */
export function rangesText(hours: number[]) {
  const out: string[] = [];
  for (let i = 0; i < hours.length; i++) {
    let j = i;
    while (hours[j + 1] === hours[j] + 1) j++;
    out.push(`${pad(hours[i])}–${pad(hours[j] + 1)}`); i = j;
  }
  return out.join(", ");
}
/** "Sen–Rab 08–12 · Sab 09–15" (days with the same hours are joined) */
export function gridText(g: Grid) {
  const parts: string[] = [];
  for (let d = 1; d <= 7; d++) {
    const t = rangesText(g[d] ?? []);
    if (!t) continue;
    let e = d;
    while (e < 7 && rangesText(g[e + 1] ?? []) === t) e++;
    const n = (x: number) => DAY_NAMES[x - 1].slice(0, 3);
    parts.push(`${e > d ? `${n(d)}–${n(e)}` : n(d)} ${t}`); d = e;
  }
  return parts.join(" · ");
}
