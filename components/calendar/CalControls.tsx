"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { motion } from "motion/react";
import clsx from "clsx";
import { CalendarDays, ListChecks, Layers, School } from "lucide-react";
import { VIEWS, SOURCES, type CalView, type CalSrc } from "@/lib/calendar";
import { haptic } from "@/lib/prefs";

const SRC_ICON = { semua: Layers, umum: School, todo: ListChecks } as const;
const VKEY = "cgi-cal-view";
const FKEY = "cgi-cal-filter";

/** View (minggu/bulan/tahun) + source (semua/umum/to do) switch. Remembers the last choice and filters per device. */
export function CalControls({ view, src, canSessions, last12 }: { view: CalView; src: CalSrc; canSessions: boolean; last12: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const go = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(sp.toString());
    p.delete("w");
    for (const [k, v] of Object.entries(patch)) { if (v) p.set(k, v); else p.delete(k); }
    haptic(6);
    start(() => router.replace(`${path}?${p.toString()}`, { scroll: false }));
  };
  // restore once when /kalender opens bare; save on every change
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return; restored.current = true;
    try {
      const p = new URLSearchParams(sp.toString()); let changed = false;
      if (!sp.get("v") && !sp.get("src")) {
        const saved = JSON.parse(localStorage.getItem(VKEY) || "null") as { v?: string; src?: string; r?: string } | null;
        if (saved?.v && saved.v !== "minggu") { p.set("v", saved.v); changed = true; }
        if (saved?.src && saved.src !== "semua" && (canSessions || saved.src === "todo")) { p.set("src", saved.src); changed = true; }
        if (saved?.r && saved.v === "tahun") { p.set("r", saved.r); changed = true; }
      }
      if (!["t", "s", "l"].some((k) => sp.get(k)) && !sp.get("all")) {
        const f = JSON.parse(localStorage.getItem(FKEY) || "null") as Record<string, string> | null;
        if (f) for (const [k, v] of Object.entries(f)) if (["t", "s", "l"].includes(k) && v) { p.set(k, v); changed = true; }
      }
      if (changed) router.replace(`${path}?${p.toString()}`, { scroll: false });
    } catch { /* storage blocked */ }
  }, [sp, path, router, canSessions]);
  const saveReady = useRef(false);
  useEffect(() => {
    if (!saveReady.current) { saveReady.current = true; return; } // first render may still be restoring
    try { localStorage.setItem(VKEY, JSON.stringify({ v: view, src, r: last12 ? "12" : undefined })); } catch { /* ignore */ }
  }, [view, src, last12]);

  return (
    <div className={clsx("mb-3 flex flex-wrap items-center gap-1.5 transition-opacity sm:gap-2", pending && "opacity-60")}>
      <Seg label="Tampilan" id="cal-v" value={view} onChange={(v) => go({ v: v === "minggu" ? null : v, r: v === "tahun" && last12 ? "12" : null })}
        options={VIEWS.map((o) => ({ key: o.key, label: o.label, icon: CalendarDays }))} />
      {canSessions && (
        <Seg label="Sumber" id="cal-src" value={src} onChange={(v) => go({ src: v === "semua" ? null : v })}
          options={SOURCES.map((o) => ({ key: o.key, label: o.label, title: o.hint, icon: SRC_ICON[o.key] }))} />
      )}
      {view === "tahun" && (
        <Seg label="Rentang" id="cal-r" value={last12 ? "12" : "th"} onChange={(v) => go({ r: v === "12" ? "12" : null })}
          options={[{ key: "th", label: "Jan–Des" }, { key: "12", label: "12 bulan terakhir" }]} />
      )}
    </div>
  );
}

function Seg<K extends string>({ label, id, value, options, onChange }: { label: string; id: string; value: K; options: { key: K; label: string; title?: string; icon?: React.ComponentType<{ size?: number; className?: string }> }[]; onChange: (k: K) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="glass relative inline-flex rounded-full p-1">
      {options.map((o) => {
        const on = o.key === value; const I = o.icon;
        return (
          <button key={o.key} type="button" role="radio" aria-checked={on} title={o.title} onClick={() => !on && onChange(o.key)}
            className={clsx("relative flex h-9 items-center gap-1.5 rounded-full px-[7px] text-xs sm:h-8 sm:px-3 font-semibold transition-colors sm:text-[13px]", on ? "text-white" : "text-[var(--ink-2)] hover:text-[var(--ink)]")}>
            {on && <motion.span layoutId={`${id}-pill`} className="absolute inset-0 rounded-full bg-[var(--color-navy)]" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
            {I && id === "cal-src" && <I size={14} className="relative max-sm:hidden" />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
