/** Progress reports: turn what the app knows about a student (RPC report_sources) into the four written parts. Pure. */
export type ReportSource = {
  grades: { s: string; avg: number; n: number }[]; n_grades: number;
  growth: Record<string, number | null> | null; n_growth: number; evidence: string | null;
  portfolio: { t: string; p: string | null; r: number | null }[]; n_portfolio: number;
  present: number; sessions: number;
};
export const PARTS = ["academic_summary", "growth_summary", "portfolio_summary", "attendance_summary"] as const;
export type Part = (typeof PARTS)[number];
export type ReportTexts = Record<Part, string | null>;
export const PART_NAME: Record<Part, string> = { academic_summary: "nilai", growth_summary: "karakter", portfolio_summary: "portofolio", attendance_summary: "kehadiran" };
export const PERIODS = [{ value: "tengah_semester", label: "Tengah semester" }, { value: "semester", label: "Semester" }] as const;
export type Period = (typeof PERIODS)[number]["value"];
export const isPeriod = (v: unknown): v is Period => PERIODS.some((p) => p.value === v);

const lvl = (s: number) => (s >= 90 ? "Melampaui" : s >= 80 ? "Konsisten" : s >= 70 ? "Berkembang" : "Perlu Dukungan");
const lvl4 = (a: number) => (a >= 3.5 ? "Melampaui" : a >= 2.75 ? "Konsisten" : a >= 2 ? "Berkembang" : "Perlu Dukungan");
const dec = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const VALUES: [string, string][] = [["integrity", "Integrity"], ["curiosity", "Curiosity"], ["empathy", "Empathy"], ["independence", "Independence"], ["growth", "Growth"], ["global_mindedness", "Global-mindedness"]];

/** A part without data is null: never "belum ada" sentences in a report that parents read */
export function reportTexts(x: ReportSource | undefined): ReportTexts {
  if (!x) return { academic_summary: null, growth_summary: null, portfolio_summary: null, attendance_summary: null };
  const growth = VALUES.flatMap(([k, name]) => { const a = Number(x.growth?.[k] ?? 0); return a > 0 ? [`• ${name}: ${lvl4(a)} (${dec(a)}/4)`] : []; });
  return {
    academic_summary: x.grades.map((g) => `• ${g.s}: rata-rata ${dec(Number(g.avg))} (${lvl(Number(g.avg))}) dari ${g.n} asesmen`).join("\n") || null,
    growth_summary: growth.length ? growth.join("\n") + (x.evidence ? `\nBukti: ${x.evidence}` : "") : null,
    portfolio_summary: x.portfolio.map((p) => `• ${p.t}${p.p ? ` (${p.p})` : ""}${p.r ? `: ${lvl(Math.round((p.r / 24) * 100))}` : ""}`).join("\n") || null,
    attendance_summary: x.sessions ? `Hadir ${x.present} dari ${x.sessions} sesi (${Math.round((x.present / x.sessions) * 100)}%).` : null,
  };
}

/** Sentences that earlier versions wrote when there was no data count as empty */
const OLD_EMPTY = new Set(["Belum ada nilai tercatat.", "Belum ada penilaian Personal Growth.", "Belum ada karya di portofolio."]);
export const isBlank = (t: string | null | undefined) => !t?.trim() || OLD_EMPTY.has(t.trim());

/** What to write into one report: with `overwrite` every part that has data, otherwise only parts that are still blank */
export function toFill(now: Partial<ReportTexts> | null, next: ReportTexts, overwrite: boolean): ReportTexts {
  return Object.fromEntries(PARTS.map((k) => [k, next[k] && (overwrite || isBlank(now?.[k])) && next[k] !== now?.[k] ? next[k] : null])) as ReportTexts;
}
export const countParts = (t: ReportTexts) => PARTS.filter((k) => t[k]).length;

export function sourceLine(x: ReportSource | undefined) {
  if (!x) return "";
  return [x.n_grades ? `${x.n_grades} nilai` : null, x.n_growth ? `${x.n_growth} penilaian karakter` : null, x.n_portfolio ? `${x.n_portfolio} karya` : null, x.sessions ? `${x.sessions} sesi` : null].filter(Boolean).join(", ");
}

/** WhatsApp message for the parents. `url` only when they have a portal account that can open it. */
export function reportMessage(p: { wali?: string | null; siswa: string; period: string; term?: string | null; url?: string | null }) {
  const name = p.period === "semester" ? "laporan semester" : "laporan tengah semester";
  return `Halo ${p.wali || "Bapak/Ibu"}, ${name} ${p.siswa}${p.term ? ` (${p.term})` : ""} sudah siap. ${p.url ? `Silakan baca di portal orang tua: ${p.url}\n\nBila ingin membahasnya, kabari kami waktu yang nyaman.` : "Berkasnya kami kirim di sini. Bila ingin membahasnya, kabari kami waktu yang nyaman."} Terima kasih. CGI Homeschool`;
}

/** The report people most likely work on: the latest semester that has started, and its half */
export function defaultReport<T extends { id: string; start_date: string; mid_date: string | null; end_date: string }>(terms: T[], today: string): { term?: T; period: Period } {
  const term = [...terms].sort((a, b) => b.start_date.localeCompare(a.start_date)).find((t) => t.start_date <= today) ?? terms[0];
  if (!term) return { period: "tengah_semester" };
  const half = term.mid_date ? Date.parse(term.mid_date) + 21 * 864e5 : (Date.parse(term.start_date) + Date.parse(term.end_date)) / 2 + 14 * 864e5;
  return { term, period: Date.parse(today) > half ? "semester" : "tengah_semester" };
}
