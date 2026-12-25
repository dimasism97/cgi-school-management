import { CircleCheck } from "lucide-react";
import { getMe } from "@/lib/data";
import { RES } from "@/lib/resources";
import { Suggestion } from "@/components/data/EmptyState";

const STEPS = [
  { res: "siswa", label: "Tambah siswa", hint: "Atau impor dari Excel kalau datanya sudah ada", icon: "GraduationCap" },
  { res: "pendidik", label: "Tambah pendidik", hint: "Lengkap dengan mapel dan jam mengajarnya", icon: "Presentation" },
  { res: "jadwal", label: "Buat sesi belajar", hint: "Tampil di Kalender, lalu diabsen dari sana", icon: "CalendarClock" },
  { res: "tarif", label: "Buat paket SPP", hint: "Supaya tagihan bulanan bisa dibuat sekaligus", icon: "Tags" },
];

/** Dashboard of a school that has just started: what to fill in first. Gone once every step has data. */
export async function FirstSteps() {
  const { supabase, perms } = await getMe();
  const mine = STEPS.filter((s) => perms[RES[s.res].module]?.write);
  if (!mine.length) return null;
  const n = await Promise.all(mine.map((s) => supabase.from(RES[s.res].table).select("id", { count: "exact", head: true }).is("deleted_at", null)));
  const done = mine.map((_, i) => !!n[i].error || !!n[i].count);
  if (done.every(Boolean)) return null;
  return (
    <section className="sec mt-[calc(var(--sp-sec)-var(--sp-gap))] mb-[var(--sp-sec)]">
      <div className="sec-head"><h2 className="sec-title">Mulai dari sini</h2><span className="text-sm text-[var(--ink-2)]">{done.filter(Boolean).length} dari {mine.length} selesai</span></div>
      <ul className="glass divide-y divide-[var(--line)] rounded-[24px] px-[var(--sp-card)] py-[var(--sp-item)]">
        {mine.map((s, i) => (
          <li key={s.res}>{done[i]
            ? <p className="flex min-h-14 items-center gap-3 text-sm text-[var(--ink-2)]"><CircleCheck size={18} className="shrink-0 text-emerald-600" /> <span className="flex-1">{s.label}</span> Selesai</p>
            : <Suggestion a={{ label: s.label, hint: s.hint, icon: s.icon, href: `/${s.res}/new?_return=/dashboard` }} />}</li>
        ))}
      </ul>
    </section>
  );
}
