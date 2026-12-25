import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getMe } from "@/lib/data";
import { PrintButton } from "@/components/portal/PrintButton";

export const metadata = { title: "Laporan perkembangan · Portal CGI" };
export const dynamic = "force-dynamic";

type Rep = {
  id: string; period: string; term: string | null; student_name: string; nickname: string | null; created_at: string; approved_at: string | null;
  academic_summary: string | null; growth_summary: string | null; portfolio_summary: string | null; attendance_summary: string | null; student_reflection: string | null; recommendations: string | null;
};
const SECTIONS: [keyof Rep, string][] = [
  ["academic_summary", "Capaian akademik"], ["growth_summary", "Perkembangan karakter & sosial"], ["portfolio_summary", "Portofolio & karya"],
  ["attendance_summary", "Kehadiran"], ["student_reflection", "Refleksi siswa"], ["recommendations", "Rekomendasi"],
];

/** One finished progress report for a parent (portal_report checks it is their own child and the report is final). */
export default async function PortalReport({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getMe();
  if (profile.role !== "orang_tua") redirect("/portal");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await supabase.rpc("portal_report", { p_id: id });
  const r = data as Rep | null;
  if (!r) notFound();
  const date = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "long", year: "numeric" }).format(new Date(r.approved_at ?? r.created_at));
  return (
    <article className="print:text-black">
      <div className="mb-[var(--sp-gap)] flex items-center justify-between print:hidden">
        <Link href="/portal?tab=laporan" className="btn btn-sm"><ArrowLeft size={14} /> Kembali</Link>
        <PrintButton />
      </div>
      <header className="relative overflow-hidden rounded-[26px] bg-[var(--color-navy)] px-6 pt-5 pb-6 text-white print:rounded-none">
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--color-gold)]" />
        <img src="/brand/lockup_white.png" alt="CGI Homeschool" className="h-11 w-auto" />
        <p className="mt-5 text-[11px] font-bold tracking-[0.18em] text-[var(--color-gold)] uppercase">{r.period === "semester" ? "Laporan semester" : "Laporan tengah semester"}</p>
        <h1 className="mt-0.5 text-[28px] leading-tight" style={{ fontFamily: "var(--font-serif)" }}>{r.student_name}</h1>
        <p className="mt-1 text-[13.5px] text-[var(--color-silver)]">{[r.term, `Diterbitkan ${date}`].filter(Boolean).join(" · ")}</p>
      </header>
      <div className="mt-[var(--sp-part)] space-y-[var(--sp-gap)]">
        {SECTIONS.filter(([k]) => r[k]).map(([k, label]) => (
          <section key={k} className="glass rounded-[24px] p-[var(--sp-card)] break-inside-avoid">
            <h2 className="text-[12px] font-bold tracking-[0.1em] text-[var(--color-gold-dk)] uppercase dark:text-[var(--color-gold)]" style={{ fontFamily: "var(--font-display)" }}>{label}</h2>
            <p className="mt-2 text-[14.5px] leading-relaxed whitespace-pre-line">{String(r[k])}</p>
          </section>
        ))}
      </div>
      <p className="mt-[var(--sp-sec)] text-center text-[11.5px] text-[var(--ink-2)]"><b className="text-[var(--color-navy)] dark:text-white">CGI Homeschool</b> · Yayasan Cendekia Global Intrapersona · Jakarta</p>
    </article>
  );
}
