"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { X } from "lucide-react";

/** PREVIEW ONLY (never on production): switches between the spacing proposals. Remove once one is chosen. */
const OPTS = [["", "Kini"], ["a", "A"], ["b", "B"], ["c", "C"]] as const;

export function SpacePreview() {
  const [v, setV] = useState<string | null>(null);
  const [open, setOpen] = useState(true);
  useEffect(() => { setV(document.documentElement.dataset.space ?? ""); }, []);
  if (v === null) return null;
  const pick = (x: string) => {
    if (x) document.documentElement.dataset.space = x; else delete document.documentElement.dataset.space;
    try { localStorage.setItem("cgi-space", x); } catch { /* private mode */ }
    setV(x);
  };
  const b = "h-9 min-w-9 rounded-full px-2.5 text-[13px] font-bold";
  return (
    <div data-space-preview role="group" aria-label="Pilihan jarak (pratinjau)" className="fixed right-3 bottom-[calc(6.4rem+env(safe-area-inset-bottom))] z-[60] flex items-center gap-0.5 rounded-full bg-[var(--color-navy)] p-1 text-white shadow-xl lg:right-6 lg:bottom-6 print:hidden">
      {open ? <>
        <span className="pr-1 pl-3 text-[12px] font-semibold">Jarak</span>
        {OPTS.map(([k, l]) => <button key={k} type="button" aria-pressed={v === k} onClick={() => pick(k)} className={clsx(b, v === k ? "bg-white text-[var(--color-navy)]" : "hover:bg-white/15")}>{l}</button>)}
        <button type="button" aria-label="Kecilkan" onClick={() => setOpen(false)} className={clsx(b, "grid place-items-center hover:bg-white/15")}><X size={14} /></button>
      </> : <button type="button" onClick={() => setOpen(true)} className={b}>Jarak {v ? v.toUpperCase() : "kini"}</button>}
    </div>
  );
}
