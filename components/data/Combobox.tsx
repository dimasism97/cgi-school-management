"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";
import clsx from "clsx";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { useMediaNow } from "@/lib/prefs";

type Opt = { value: string; label: string };
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * Searchable select for long option lists (students, teachers, invoices…).
 * Submits through a hidden input, so it drops into any <form action>.
 * Popover on desktop, bottom sheet on phones. Keyboard: type to filter, ↑↓, Enter, Esc.
 */
export function Combobox({ name, id, options, defaultValue = "", required, placeholder = "Pilih…" }:
  { name: string; id?: string; options: Opt[]; defaultValue?: string; required?: boolean; placeholder?: string }) {
  const phone = useMediaNow("(max-width: 639px)");
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const selected = options.find((o) => o.value === value);

  const shown = useMemo(() => {
    const t = norm(q.trim());
    const all = t ? options.filter((o) => norm(o.label).includes(t)) : options;
    // starts-with first
    if (t) all.sort((a, b) => Number(!norm(a.label).startsWith(t)) - Number(!norm(b.label).startsWith(t)));
    return all.slice(0, 120);
  }, [q, options]);

  useEffect(() => { setHi(0); }, [q]);
  useEffect(() => {
    if (!open) return;
    setQ("");
    setTimeout(() => input.current?.focus(), phone ? 350 : 10);
    if (phone) return;
    const down = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("pointerdown", down);
    return () => window.removeEventListener("pointerdown", down);
  }, [open, phone]);
  useEffect(() => { listRef.current?.querySelector<HTMLElement>(`[data-i="${hi}"]`)?.scrollIntoView({ block: "nearest" }); }, [hi]);

  const pick = (v: string) => { setValue(v); setOpen(false); setTimeout(() => wrap.current?.closest("form")?.dispatchEvent(new Event("input", { bubbles: true })), 0); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(shown.length - 1, h + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
    else if (e.key === "Enter") { e.preventDefault(); if (shown[hi]) pick(shown[hi].value); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setOpen(false); }
  };

  const panel = (
    <>
      <label className="relative mb-2 block">
        <Search size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-[var(--ink-2)]" />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Ketik untuk mencari…" className="field h-10 pl-9" aria-label="Cari pilihan" />
      </label>
      <ul ref={listRef} role="listbox" className={clsx("scroll-thin overflow-y-auto", !phone && "max-h-64")}>
        {!required && (
          <li><button type="button" onClick={() => pick("")} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-[var(--ink-2)] hover:bg-black/5 dark:hover:bg-white/10">— kosong —</button></li>
        )}
        {shown.map((o, i) => (
          <li key={o.value} data-i={i}>
            <button type="button" role="option" aria-selected={o.value === value} onClick={() => pick(o.value)} onMouseEnter={() => setHi(i)}
              className={clsx("flex min-h-10 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm", i === hi ? "bg-[var(--color-navy)]/8 dark:bg-white/10" : "")}>
              <span className="flex-1 truncate">{o.label}</span>
              {o.value === value && <Check size={15} className="shrink-0 text-[var(--color-gold-dk)]" />}
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="px-3 py-6 text-center text-sm text-[var(--ink-2)]">Tidak ditemukan</li>}
      </ul>
    </>
  );

  return (
    <div ref={wrap} className="relative">
      <input type="hidden" name={name} value={value} />
      {/* invisible native input so `required` still blocks submit with the browser's own message */}
      {required && <input tabIndex={-1} aria-hidden required data-field={name} value={value} onChange={() => {}} className="pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0" />}
      <button type="button" id={id} onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}
        onKeyDown={(e) => { if (!open && (e.key === "ArrowDown" || e.key.length === 1)) { setOpen(true); if (e.key.length === 1) setTimeout(() => setQ(e.key), 20); } }}
        className="field flex items-center gap-2 text-left">
        <span className={clsx("flex-1 truncate", !selected && "text-[var(--ink-2)]")}>{selected?.label ?? placeholder}</span>
        {selected && !required && (
          <span role="button" tabIndex={-1} aria-label="Kosongkan" onClick={(e) => { e.stopPropagation(); setValue(""); }} className="rounded-full p-0.5 text-[var(--ink-2)] hover:bg-black/10"><X size={14} /></span>
        )}
        <ChevronsUpDown size={15} className="shrink-0 text-[var(--ink-2)]" />
      </button>
      {phone ? (
        <BottomSheet open={open} onClose={() => setOpen(false)} title={placeholder === "Pilih…" ? "Pilih" : placeholder}>{panel}</BottomSheet>
      ) : (
        <AnimatePresence>
          {open && (
            <motion.div initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }}
              className="absolute inset-x-0 top-full z-40 mt-1.5 rounded-2xl border border-[var(--line)] bg-[var(--th-bg)] p-2 shadow-2xl">
              {panel}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
