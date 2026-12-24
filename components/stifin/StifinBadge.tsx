"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Brain, X } from "lucide-react";
import { MACHINES, DRIVES, personaCode, personaText, type Machine } from "@/lib/stifin";

const EASE = [0.32, 0.72, 0, 1] as const;

function Panel({ type, drive, who, onClose }: { type: Machine; drive?: string | null; who?: string; onClose: () => void }) {
  const m = MACHINES[type];
  const code = personaCode(type, drive);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const List = ({ title, items }: { title: string; items: string[] }) => (
    <section className="mt-4">
      <h4 className="mb-1.5 text-[11px] font-bold tracking-wider text-[var(--ink-2)] uppercase" style={{ fontFamily: "var(--font-display)" }}>{title}</h4>
      <ul className="space-y-1 text-sm">{items.map((x) => <li key={x} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: m.color }} />{x}</li>)}</ul>
    </section>
  );
  return (
    <div className="fixed inset-0 z-[80]" onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
      <motion.div className="absolute inset-0 bg-[#0b1724]/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
      <motion.aside role="dialog" aria-label={`Profil STIFIn ${m.name}`} initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ duration: 0.4, ease: EASE }}
        className="glass absolute inset-y-0 right-0 w-full overflow-y-auto p-6 pt-[max(1.5rem,calc(var(--sat)+10px))] sm:inset-y-3 sm:pt-6 sm:right-3 sm:w-[440px] sm:rounded-[28px]">
        <div className="flex items-start gap-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-xl font-extrabold text-white" style={{ background: m.color, fontFamily: "var(--font-display)" }}>{code}</span>
          <div className="min-w-0 flex-1">
            {who && <p className="text-xs text-[var(--ink-2)]">{who}</p>}
            <h3 className="text-xl font-extrabold" style={{ fontFamily: "var(--font-display)" }}>{m.name}{drive && type !== "Insting" ? ` ${drive}` : ""}</h3>
            <p className="text-xs text-[var(--ink-2)]">{m.brain}</p>
          </div>
          <button className="btn btn-icon btn-sm" onClick={onClose} aria-label="Tutup"><X size={15} /></button>
        </div>
        <p className="mt-4 rounded-2xl bg-white/50 p-3 text-sm dark:bg-white/5">{personaText(code) ?? m.tagline}</p>
        {drive && type !== "Insting" && DRIVES[drive as "introvert"] && <p className="mt-2 text-xs text-[var(--ink-2)]"><b>Kemudi {drive}:</b> {DRIVES[drive as "introvert"].note}</p>}
        <List title="Kekuatan" items={m.strengths} />
        <List title="Cara belajar paling efektif" items={m.learning} />
        <List title="Cara berkomunikasi" items={m.communicate} />
        <List title="Hindari" items={m.avoid} />
        <List title="Arah peran & profesi" items={m.roles} />
        <p className="mt-5 text-[11px] text-[var(--ink-2)]">Ringkasan praktis berdasarkan konsep STIFIn. Hasil tes resmi dan konsultasi Promotor STIFIn tetap menjadi acuan.</p>
      </motion.aside>
    </div>
  );
}

/** Clickable STIFIn chip: shows e.g. "Fe · Feeling extrovert"; click opens the full description. */
export function StifinBadge({ type, drive, who, compact }: { type?: string | null; drive?: string | null; who?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!type || !(type in MACHINES)) return <span className="text-[var(--ink-2)]">—</span>;
  const m = MACHINES[type as Machine];
  const code = personaCode(type, drive);
  return (
    <>
      <button type="button" title="Lihat penjelasan STIFIn"
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold transition hover:scale-[1.03] active:scale-95"
        style={{ borderColor: `${m.color}55`, background: `${m.color}18`, color: m.color, fontFamily: "var(--font-display)" }}>
        {compact ? <b>{code}</b> : <><Brain size={12} /> <b>{code}</b> · {m.name}{drive && type !== "Insting" ? ` ${drive}` : ""}</>}
      </button>
      {mounted && createPortal(<AnimatePresence>{open && <Panel type={type as Machine} drive={drive} who={who} onClose={() => setOpen(false)} />}</AnimatePresence>, document.body)}
    </>
  );
}
