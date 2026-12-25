"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import clsx from "clsx";
import { X } from "lucide-react";
import { PHASE, SUBJECTS } from "@/lib/resources";
import { DAY_NAMES } from "@/lib/availability";
import { haptic } from "@/lib/prefs";

export type FindStudent = { id: string; full_name: string; phase: string | null; learning_mode: string | null; city: string | null };
const TIMES = Array.from({ length: 28 }, (_, i) => { const m = 7 * 60 + i * 30; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; });

/** What the lesson needs. Everything is optional and lives in the URL, so a search can be shared or reopened. */
export function FindForm({ students, from }: { students: FindStudent[]; from: string }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const go = (patch: Record<string, string | null | undefined>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) { if (v) p.set(k, v); else p.delete(k); }
    start(() => router.replace(`${path}${p.size ? `?${p}` : ""}`, { scroll: false }));
  };
  const v = (k: string) => sp.get(k) ?? "";
  const student = (id: string) => {
    const s = students.find((x) => x.id === id);
    go({ siswa: id, ...(s ? { fase: s.phase, mode: s.learning_mode === "online" || s.learning_mode === "onsite" ? s.learning_mode : v("mode"), kota: s.city } : {}) });
  };
  const sel = (k: string, label: string, opts: { value: string; label: string }[], any = "Semua", on: (x: string) => void = (x) => go({ [k]: x })) => (
    <label className="block min-w-0"><span className="label">{label}</span>
      <select className="field w-full" value={v(k)} onChange={(e) => on(e.target.value)}><option value="">{any}</option>{opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
  );
  return (
    <section className={clsx("glass rounded-[24px] p-[var(--sp-card)] transition-opacity", pending && "opacity-70")} aria-label="Kebutuhan sesi" aria-busy={pending}>
      <div className="grid grid-cols-2 gap-x-3 gap-y-[var(--sp-head)] lg:grid-cols-4">
        {sel("siswa", "Siswa", students.map((s) => ({ value: s.id, label: s.full_name })), "Belum dipilih", student)}
        {sel("mapel", "Mapel", SUBJECTS)}
        {sel("fase", "Jenjang", PHASE)}
        {sel("mode", "Mode", [{ value: "online", label: "Online" }, { value: "onsite", label: "Tatap muka" }])}
      </div>
      <div className="mt-[var(--sp-head)]">
        <span className="label">Hari</span>
        <div className="grid grid-cols-7 gap-1.5 sm:flex" role="radiogroup" aria-label="Hari">
          {DAY_NAMES.map((d, i) => { const on = v("hari") === String(i + 1); return (
            <button key={d} type="button" role="radio" aria-checked={on} aria-label={d} onClick={() => { haptic(6); go({ hari: on ? null : String(i + 1), jam: on ? null : v("jam") || "09:00" }); }}
              className={clsx("h-10 rounded-full text-[13px] font-semibold sm:px-4", on ? "bg-[var(--color-navy)] text-white dark:bg-white dark:text-[var(--color-navy)]" : "border border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]")}>{d.slice(0, 3)}</button>
          ); })}
        </div>
      </div>
      {v("hari") && (
        <div className="mt-[var(--sp-head)] grid grid-cols-2 gap-x-3 gap-y-[var(--sp-head)] lg:grid-cols-4">
          <label className="block"><span className="label">Jam mulai</span><select className="field w-full" value={v("jam") || "09:00"} onChange={(e) => go({ jam: e.target.value })}>{TIMES.map((t) => <option key={t} value={t}>{t.replace(":", ".")}</option>)}</select></label>
          <label className="block"><span className="label">Lama</span><select className="field w-full" value={v("lama") || "60"} onChange={(e) => go({ lama: e.target.value })}>{[["60", "1 jam"], ["90", "1,5 jam"], ["120", "2 jam"], ["180", "3 jam"]].map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select></label>
          <label className="block"><span className="label">Mulai tanggal</span><input type="date" className="field w-full" value={v("mulai") || from} onChange={(e) => go({ mulai: e.target.value })} /></label>
          <label className="block"><span className="label">Berapa minggu</span><select className="field w-full" value={v("minggu") || "4"} onChange={(e) => go({ minggu: e.target.value })}>{["1", "4", "8", "12", "16", "20"].map((n) => <option key={n} value={n}>{n === "1" ? "Sekali saja" : `${n} minggu`}</option>)}</select></label>
        </div>
      )}
      {sp.size > 0 && <button type="button" className="btn btn-sm mt-[var(--sp-head)]" onClick={() => start(() => router.replace(path, { scroll: false }))}><X size={14} /> Kosongkan</button>}
    </section>
  );
}
