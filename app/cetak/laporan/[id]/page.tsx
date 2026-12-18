import { notFound } from "next/navigation";
import { getMe } from "@/lib/data";
import { tgl } from "@/lib/format";
import { Sheet, Kop, Sign } from "@/components/print/PrintBar";

export const metadata = { title: "Laporan Perkembangan" };

function Block({ title, text }: { title: string; text: string | null }) {
  if (!text) return null;
  return (
    <section className="mt-5 break-inside-avoid">
      <h2 className="mb-1.5 border-l-4 border-[#CF9D46] pl-2 text-[14px] font-bold text-[#153B59]" style={{ fontFamily: "var(--font-display)" }}>{title}</h2>
      <div className="whitespace-pre-line text-[12.5px]">{text}</div>
    </section>
  );
}

export default async function LaporanPrint({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getMe();
  const { data: r } = await supabase.from("reports")
    .select("*, student:students(full_name, nis, phase, year_level, learning_mode, stifin_type, stifin_drive, guardian_name, homeroom:teachers!students_homeroom_teacher_id_fkey(full_name)), term:academic_terms(name)")
    .eq("id", id).maybeSingle();
  if (!r) notFound();
  const s = r.student as { full_name: string; nis: string | null; phase: string | null; year_level: string | null; learning_mode: string | null; stifin_type: string | null; stifin_drive: string | null; guardian_name: string | null; homeroom: { full_name: string } | null } | null;
  const { data: head } = await supabase.from("profiles").select("full_name").eq("role", "akademik").eq("is_active", true).limit(1).maybeSingle();
  const period = r.period === "tengah_semester" ? "Laporan Tengah Semester" : "Laporan Semester";
  const mode: Record<string, string> = { online: "Full Online", hybrid: "Hybrid", onsite: "Full Onsite" };
  return (
    <Sheet>
      <Kop doc={period.toUpperCase()} no={(r.term as { name: string } | null)?.name ?? null} />
      {r.status === "draft" && <p className="mb-3 rounded bg-amber-100 px-3 py-1 text-center text-[11px] font-semibold text-amber-800">DRAFT — belum difinalkan</p>}
      <div className="grid grid-cols-2 gap-x-6 gap-y-1 rounded-xl bg-[#F5F6F4] p-4 text-[12.5px]">
        <p><span className="text-[#5b6b7a]">Nama: </span><b>{s?.full_name}</b></p>
        <p><span className="text-[#5b6b7a]">NIS: </span>{s?.nis ?? "-"}</p>
        <p><span className="text-[#5b6b7a]">Fase / Year: </span>{[s?.phase, s?.year_level].filter(Boolean).join(" · ") || "-"}</p>
        <p><span className="text-[#5b6b7a]">Mode belajar: </span>{s?.learning_mode ? mode[s.learning_mode] : "-"}</p>
        <p><span className="text-[#5b6b7a]">Mesin kecerdasan STIFIn: </span>{s?.stifin_type ? `${s.stifin_type}${s.stifin_drive ? ` ${s.stifin_drive}` : ""}` : "-"}</p>
        <p><span className="text-[#5b6b7a]">Wali belajar: </span>{s?.homeroom?.full_name ?? "-"}</p>
      </div>
      <Block title="Academic Progress" text={r.academic_summary} />
      <Block title="Personal Growth — 6 nilai inti" text={r.growth_summary} />
      <Block title="Portofolio & karya" text={r.portfolio_summary} />
      <Block title="Kehadiran" text={r.attendance_summary} />
      <Block title="Refleksi peserta didik" text={r.student_reflection} />
      <Block title="Rekomendasi untuk semester berikutnya" text={r.recommendations} />
      <p className="mt-6 text-[10.5px] text-[#5b6b7a]">Skala capaian: Melampaui · Konsisten · Berkembang · Perlu Dukungan. Laporan disusun berdasarkan nilai, observasi karakter, portofolio, dan absensi selama periode ini.</p>
      <Sign left={{ role: "Orang tua/wali", name: s?.guardian_name ?? "" }} right={{ role: `Kepala Bidang Akademik${r.approved_at ? ` · ${tgl(r.approved_at)}` : ""}`, name: head?.full_name ?? "" }} />
    </Sheet>
  );
}
