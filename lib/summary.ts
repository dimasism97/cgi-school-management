/** Summary report (backlog 8): periods, labels and the shape period_summary() returns. */

export type Unit = "minggu" | "bulan" | "kustom";
export type Period = { unit: Unit; from: string; to: string; label: string; short: string };

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const MON = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const todayJkt = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const d = (s: string) => new Date(`${s}T00:00:00Z`);
const iso = (x: Date) => x.toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => { const x = d(s); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
const daysBetween = (a: string, b: string) => Math.round((d(b).getTime() - d(a).getTime()) / 864e5);
const monday = (s: string) => addDays(s, -((d(s).getUTCDay() + 6) % 7));

function dayLabel(s: string, year = true) { const x = d(s); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]}${year ? ` ${x.getUTCFullYear()}` : ""}`; }
export function rangeLabel(from: string, to: string) {
  const a = d(from), b = d(to);
  if (from === to) return dayLabel(from);
  if (a.getUTCFullYear() === b.getUTCFullYear() && a.getUTCMonth() === b.getUTCMonth()) return `${a.getUTCDate()}–${b.getUTCDate()} ${MON[b.getUTCMonth()]} ${b.getUTCFullYear()}`;
  return `${dayLabel(from, a.getUTCFullYear() !== b.getUTCFullYear())} – ${dayLabel(to)}`;
}

export function makePeriod(unit: Unit, anchor: string, to?: string): Period {
  if (unit === "minggu") {
    const from = monday(anchor), end = addDays(from, 6);
    return { unit, from, to: end, label: `Minggu ${rangeLabel(from, end)}`, short: rangeLabel(from, end) };
  }
  if (unit === "bulan") {
    const x = d(anchor);
    const from = iso(new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), 1)));
    const end = iso(new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)));
    const name = `${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
    return { unit, from, to: end, label: name, short: name };
  }
  const end = to && ISO.test(to) && to >= anchor ? to : anchor;
  const from = daysBetween(anchor, end) > 366 ? addDays(end, -366) : anchor;
  return { unit, from, to: end, label: rangeLabel(from, end), short: rangeLabel(from, end) };
}

/** ?p=minggu|bulan|kustom&d=YYYY-MM-DD (anchor) or &from&to for kustom. Default: this week. */
export function periodFromParams(sp: Record<string, string | string[] | undefined>): Period {
  const one = (k: string) => { const v = sp[k]; return typeof v === "string" ? v : undefined; };
  const p = one("p");
  const unit: Unit = p === "bulan" || p === "kustom" ? p : "minggu";
  if (unit === "kustom") {
    const from = one("from"), to = one("to");
    if (from && ISO.test(from)) return makePeriod("kustom", from, to);
    return makePeriod("minggu", todayJkt());
  }
  const anchor = one("d");
  return makePeriod(unit, anchor && ISO.test(anchor) ? anchor : todayJkt());
}

/** the period just before: previous week / month, or the same number of days for a custom range */
export function previousPeriod(p: Period): Period {
  if (p.unit === "minggu") return makePeriod("minggu", addDays(p.from, -7));
  if (p.unit === "bulan") return makePeriod("bulan", addDays(p.from, -1));
  const len = daysBetween(p.from, p.to);
  return makePeriod("kustom", addDays(p.from, -len - 1), addDays(p.from, -1));
}
export function shiftPeriod(p: Period, dir: -1 | 1): Period {
  if (p.unit === "minggu") return makePeriod("minggu", addDays(p.from, 7 * dir));
  if (p.unit === "bulan") return makePeriod("bulan", dir < 0 ? addDays(p.from, -1) : addDays(p.to, 1));
  const len = daysBetween(p.from, p.to) + 1;
  return makePeriod("kustom", addDays(p.from, len * dir), addDays(p.to, len * dir));
}
export function periodQuery(p: Period) {
  return p.unit === "kustom" ? `p=kustom&from=${p.from}&to=${p.to}` : `p=${p.unit}&d=${p.from}`;
}
export const isCurrent = (p: Period) => { const t = todayJkt(); return p.from <= t && t <= p.to; };
export const trendLabel = (unit: Unit, from: string) => (unit === "bulan" ? MON[d(from).getUTCMonth()] : dayLabel(from, false));

/* ---------- what period_summary returns (each section only when the role may read that module) ---------- */
type Counts = Record<string, number>;
export type Summary = {
  from: string; to: string;
  siswa?: { active: number; new: number; by_status: Counts; by_mode: Counts; by_phase: Counts; new_list: { id: string; full_name: string; join_date: string; phase: string | null; learning_mode: string | null }[] };
  jadwal?: { total: number; done: number; cancelled: number; makeup: number; hours: number; rate: number | null; with_notes: number; conflicts: number; by_mode: Counts; attendance: Counts;
    by_subject: { subject: string; n: number }[]; by_teacher: { name: string; n: number; hours: number; rate: number | null }[];
    low_attendance: { id: string; name: string; marked: number; alpa: number; rate: number }[] };
  keuangan?: { invoiced: number; invoices: number; collected: number; payments: number; cash_in: number; cash_out: number; balance: number; receivable: number; overdue: number;
    by_category: { category: string; direction: "masuk" | "keluar"; amount: number; n: number }[]; overdue_list: { id: string; number: string; name: string | null; amount: number; due_date: string }[] };
  honor?: { count: number; gross: number; net: number; hours: number; by_status: Counts };
  ppdb?: { new: number; converted: number; lost: number; followups_due: number; by_source: Counts; by_stage: Counts; open_now: Counts; lost_reasons: { reason: string; n: number }[] };
  akademik?: { grades: number; avg_score: number | null; by_subject: { subject: string; n: number; avg: number | null }[];
    growth: { n: number; integrity: number | null; curiosity: number | null; empathy: number | null; independence: number | null; growth: number | null; global_mindedness: number | null };
    portfolio: number; portfolio_by_pillar: Counts; reports_final: number; reports_draft: number; plp_active: number; plp_avg: number | null };
  ujian?: { id: string; name: string; entry_deadline: string | null; exam_start: string | null; exam_end: string | null; entries: number }[];
  insiden?: { total: number; open_now: number; parent_notified: number; by_severity: Counts; by_kind: Counts; list: { id: string; occurred_at: string; kind: string | null; severity: string | null; status: string | null; student: string | null }[] };
  lc_day?: { events: number; registered: number; attended: number; cost: number };
  keluhan?: { received: number; resolved: number; open_now: number; avg_response_days: number | null; avg_resolve_days: number | null; sla_response: number | null; satisfied_pct: number | null;
    by_category: Counts; by_channel: Counts; open_list: { id: string; received_on: string; category: string | null; reporter_name: string | null; pic: string | null }[] };
  mutu?: { ncr_found: number; ncr_closed: number; ncr_open: number; risk_high: number };
};
export type TrendRow = { from: string; to: string; sessions?: number; rate?: number | null; cash_in?: number; cash_out?: number; leads?: number; complaints?: number; incidents?: number };
export type Notes = { highlights: string | null; issues: string | null; actions: string | null; updated_at?: string; updated_by?: string | null };

export const MODE_LABEL: Record<string, string> = { online: "Full Online", hybrid: "Hybrid", onsite: "Full Onsite", "-": "Belum diisi" };
export const ATT_LABEL: Record<string, string> = { hadir: "Hadir", izin: "Izin", sakit: "Sakit", alpa: "Alpa", belum: "Belum diabsen" };
export const STAGE_LABEL: Record<string, string> = { lead: "Lead", konsultasi: "Konsultasi", tes_stifin: "Tes STIFIn", asesmen: "Asesmen", plp: "PLP", aktif: "Jadi siswa", batal: "Batal" };
export const GROWTH_LABEL: [keyof NonNullable<Summary["akademik"]>["growth"], string][] = [
  ["integrity", "Integrity"], ["curiosity", "Curiosity"], ["empathy", "Empathy"], ["independence", "Independence"], ["growth", "Growth mindset"], ["global_mindedness", "Global mindedness"],
];

export const rp = (n: number | null | undefined) => `Rp${Math.round(Number(n ?? 0)).toLocaleString("id-ID")}`;
export const num = (n: number | null | undefined, digits = 0) => (n == null ? "–" : Number(n).toLocaleString("id-ID", { maximumFractionDigits: digits }));
/** change vs previous period, in % (null when there is nothing to compare against) */
export function delta(now: number | null | undefined, before: number | null | undefined): number | null {
  if (now == null || before == null) return null;
  if (before === 0) return now === 0 ? 0 : null;
  return Math.round(((now - before) / Math.abs(before)) * 100);
}

/** short plain-text summary for WhatsApp / chat */
export function summaryText(p: Period, s: Summary, n?: Notes | null): string {
  const L: string[] = [`*Laporan Ringkasan CGI Homeschool*`, `${p.label}`, ""];
  if (s.siswa) L.push(`👩‍🎓 Siswa aktif: ${s.siswa.active}${s.siswa.new ? ` (+${s.siswa.new} baru)` : ""}`);
  if (s.jadwal) L.push(`🗓️ Sesi: ${s.jadwal.total} (${num(s.jadwal.hours, 1)} jam) · kehadiran ${s.jadwal.rate == null ? "–" : `${num(s.jadwal.rate, 1)}%`}`);
  if (s.keuangan) L.push(`💰 Kas masuk ${rp(s.keuangan.cash_in)} · keluar ${rp(s.keuangan.cash_out)} · piutang ${rp(s.keuangan.receivable)}`);
  if (s.ppdb) L.push(`📝 Pendaftar baru: ${s.ppdb.new}${s.ppdb.converted ? ` · ${s.ppdb.converted} jadi siswa` : ""}`);
  if (s.akademik) L.push(`📚 Penilaian: ${s.akademik.grades}${s.akademik.avg_score != null ? ` (rata-rata ${num(s.akademik.avg_score, 1)})` : ""} · portofolio ${s.akademik.portfolio}`);
  if (s.insiden) L.push(`🛡️ Insiden: ${s.insiden.total}${s.insiden.open_now ? ` · ${s.insiden.open_now} belum selesai` : ""}`);
  if (s.keluhan) L.push(`💬 Keluhan: ${s.keluhan.received} masuk · ${s.keluhan.resolved} selesai · ${s.keluhan.open_now} terbuka`);
  if (n?.highlights?.trim()) L.push("", "*Sorotan*", n.highlights.trim());
  if (n?.issues?.trim()) L.push("", "*Kendala*", n.issues.trim());
  if (n?.actions?.trim()) L.push("", "*Tindak lanjut*", n.actions.trim());
  return L.join("\n");
}
