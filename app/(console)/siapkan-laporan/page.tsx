import { List } from "lucide-react";
import { getMe } from "@/lib/data";
import { PageHeader } from "@/components/data/PageHeader";
import { NoAccess } from "@/components/data/NoAccess";
import { GlassLink } from "@/components/glass/GlassButton";
import { ReportBatch, type BatchRow } from "@/components/reports/ReportBatch";
import { defaultReport, isBlank, isPeriod, PART_NAME, PARTS, PERIODS, reportTexts, sourceLine, toFill, type ReportSource, type ReportTexts } from "@/lib/report";
import { jktToday } from "@/lib/calendar";

export const metadata = { title: "Siapkan Laporan" };

type Student = { id: string; full_name: string; nickname: string | null; photo_path: string | null; phase: string | null; status: string; guardian_name: string | null; guardian_phone: string | null };
type Report = ReportTexts & { id: string; student_id: string; status: string; sent_at: string | null; student: Student | null };
const S = "id, full_name, nickname, photo_path, phase, status, guardian_name, guardian_phone";

export default async function SiapkanLaporan({ searchParams }: { searchParams: Promise<{ t?: string; p?: string }> }) {
  const sp = await searchParams;
  const { supabase, perms } = await getMe();
  if (!perms.akademik?.read) return <NoAccess title="Siapkan Laporan" />;
  const { data: tt } = await supabase.from("academic_terms").select("id, name, start_date, mid_date, end_date").is("deleted_at", null).order("start_date", { ascending: false }).limit(40);
  const terms = (tt ?? []) as { id: string; name: string; start_date: string; mid_date: string | null; end_date: string }[];
  const def = defaultReport(terms, jktToday());
  const term = terms.find((t) => t.id === sp.t) ?? def.term, period = isPeriod(sp.p) ? sp.p : def.period;
  const header = (
    <PageHeader title="Siapkan Laporan" subtitle="Isi laporan banyak siswa sekaligus dari data yang sudah tercatat." icon="FileBarChart"
      context={term ? `${PERIODS.find((p) => p.value === period)?.label}, ${term.name}` : undefined}>
      <GlassLink href="/laporan"><List size={16} /> Daftar laporan</GlassLink>
    </PageHeader>
  );
  if (!term) return (
    <div>{header}
      <section className="glass rounded-[24px] p-[var(--sp-card)]"><p className="text-sm">Laporan dibuat per semester, dan belum ada semester yang tercatat.</p>
        {perms.akademik.write && <GlassLink href="/semester/new?_return=/siapkan-laporan" variant="primary" className="mt-[var(--sp-bar)]">Tambah semester</GlassLink>}</section></div>
  );
  const [st, rp] = await Promise.all([
    supabase.from("students").select(S).is("deleted_at", null).eq("status", "aktif").order("full_name").limit(500),
    supabase.from("reports").select(`id, student_id, status, sent_at, academic_summary, growth_summary, portfolio_summary, attendance_summary, student:students(${S})`).eq("term_id", term.id).eq("period", period).is("deleted_at", null).limit(1000),
  ]);
  const reports = new Map(((rp.data ?? []) as unknown as Report[]).map((r) => [r.student_id, r]));
  // active students, plus anyone who already has a report for this period
  const students = [...new Map([...((st.data ?? []) as Student[]), ...[...reports.values()].flatMap((r) => (r.student ? [r.student] : []))].map((s) => [s.id, s])).values()]
    .sort((a, b) => a.full_name.localeCompare(b.full_name, "id"));
  const open = students.filter((s) => (reports.get(s.id)?.status ?? "draft") === "draft").map((s) => s.id);
  const done = students.filter((s) => reports.get(s.id) && reports.get(s.id)!.status !== "draft").map((s) => s.id);
  const [src, pf] = await Promise.all([
    open.length ? supabase.rpc("report_sources", { p_term: term.id, p_period: period, p_students: open }) : Promise.resolve({ data: {}, error: null }),
    done.length ? supabase.from("profiles").select("student_ids").eq("role", "orang_tua").eq("is_active", true).overlaps("student_ids", done) : Promise.resolve({ data: [] }),
  ]);
  const sources = (src.data ?? {}) as Record<string, ReportSource>;
  const portal = new Set(((pf.data ?? []) as { student_ids: string[] | null }[]).flatMap((x) => x.student_ids ?? []));
  const rows: BatchRow[] = students.map((s) => {
    const r = reports.get(s.id) ?? null, blanks = toFill(r, reportTexts(sources[s.id]), false);
    return {
      student: s.id, name: s.full_name, photo: s.photo_path, phase: s.phase, report: r?.id ?? null, status: r?.status ?? null, sent_at: r?.sent_at ?? null,
      source: sourceLine(sources[s.id]), blanks: PARTS.filter((k) => blanks[k]).map((k) => PART_NAME[k]), filled: PARTS.filter((k) => !isBlank(r?.[k])).length,
      send: r && r.status !== "draft" ? { id: r.id, siswa: s.nickname || s.full_name, wali: s.guardian_name, phone: s.guardian_phone, period, term: term.name, portal: portal.has(s.id) } : null,
    };
  });
  return (
    <div>
      {header}
      {src.error && <p className="mb-[var(--sp-bar)] rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">Data nilai dan absensi gagal dibaca. Muat ulang halaman ini.</p>}
      <ReportBatch key={`${term.id}-${period}`} terms={terms.map(({ id, name }) => ({ id, name }))} term={term.id} period={period} rows={rows} canWrite={!!perms.akademik.write} />
    </div>
  );
}
