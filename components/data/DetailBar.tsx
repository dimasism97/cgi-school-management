"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "motion/react";
import { ChevronLeft, Pencil, MoreHorizontal, CopyPlus, Link2, Printer, Trash2, LayoutList } from "lucide-react";
import { usePrefs, useMediaNow, haptic } from "@/lib/prefs";
import clsx from "clsx";
import { BottomActions } from "@/components/shell/BottomNav";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { useToast } from "@/components/glass/Toast";
import { waLink } from "@/components/contact/Contact";
import { WaIcon } from "@/components/contact/WaIcon";
import { duplicateHref, useUndoDelete } from "@/components/data/RecordActions";

/** Phone action bar on record pages (replaces the bottom tabs): Kembali · Edit · WhatsApp · ⋯ */
export function DetailBar({ resKey, id, row, canWrite, phone, waText, printHref }:
  { resKey: string; id: string; row: Record<string, unknown>; canWrite: boolean; phone?: string | null; waText?: string; printHref?: string }) {
  const router = useRouter();
  const toast = useToast();
  const undoDelete = useUndoDelete();
  const [more, setMore] = useState(false);
  const [armed, setArmed] = useState(false);
  const item = "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] hover:bg-black/5 dark:hover:bg-white/10";
  return (
    <BottomActions>
      <button onClick={() => router.back()} aria-label="Kembali" className="btn btn-icon shrink-0"><ChevronLeft size={18} /></button>
      {canWrite
        ? <Link href={`/${resKey}/${id}/edit`} className="btn btn-primary h-11 flex-1"><Pencil size={16} /> Edit</Link>
        : <span className="flex-1" />}
      {phone && <a href={waLink(phone, waText)} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="btn btn-icon btn-wa shrink-0"><WaIcon size={19} /></a>}
      <button onClick={() => { setArmed(false); setMore(true); }} aria-label="Pilihan lain" className="btn btn-icon shrink-0"><MoreHorizontal size={18} /></button>
      <BottomSheet open={more} onClose={() => setMore(false)} title="Pilihan">
        <div className="flex flex-col">
          {canWrite && <Link href={duplicateHref(resKey, row)} onClick={() => setMore(false)} className={item}><CopyPlus size={18} /> Duplikat</Link>}
          <button className={item} onClick={() => { navigator.clipboard.writeText(`${location.origin}/${resKey}/${id}`).then(() => toast("Tautan disalin")); setMore(false); }}><Link2 size={18} /> Salin tautan</button>
          {printHref
            ? <a href={printHref} target="_blank" rel="noreferrer" className={item} onClick={() => setMore(false)}><Printer size={18} /> Cetak</a>
            : <button className={item} onClick={() => { setMore(false); setTimeout(() => window.print(), 300); }}><Printer size={18} /> Cetak halaman</button>}
          {canWrite && (
            <button className={clsx(item, "text-red-600 dark:text-red-400", armed && "bg-red-500/10 font-semibold")}
              onClick={() => { if (!armed) { setArmed(true); return; } setMore(false); undoDelete(resKey, id, () => router.push(`/${resKey}`)); }}>
              <Trash2 size={18} /> {armed ? "Ketuk lagi untuk menghapus" : "Hapus"}
            </button>
          )}
        </div>
      </BottomSheet>
    </BottomActions>
  );
}

/** Section top bar: docks under the header, follows the section in view (underline + reading progress),
 *  "Semua bagian" opens the full list (sheet on phones, dropdown on desktop). Used on record pages and forms. */
export function DetailTabs({ tabs }: { tabs: { id: string; label: string; count?: number }[] }) {
  const { prefs } = usePrefs();
  const phone = useMediaNow("(max-width: 1023px)");
  const [active, setActive] = useState(tabs[0]?.id);
  const [stuck, setStuck] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const [all, setAll] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const lock = useRef(0);

  // scroll spy + reading progress
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const doc = document.documentElement;
        const max = doc.scrollHeight - innerHeight;
        if (progress.current) progress.current.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
        if (Date.now() < lock.current) return;
        const line = (bar.current?.getBoundingClientRect().bottom ?? 120) + 28;
        let cur = tabs[0]?.id;
        for (const t of tabs) { const el = document.getElementById(t.id); if (el && el.getBoundingClientRect().top <= line) cur = t.id; }
        if (max > 0 && scrollY >= max - 4) cur = tabs[tabs.length - 1]?.id;
        setActive(cur);
      });
    };
    addEventListener("scroll", on, { passive: true }); addEventListener("resize", on); on();
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, [tabs]);
  // docked state (adds the stronger bar look once it sticks under the header)
  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: "-90px 0px 0px 0px" });
    io.observe(el); return () => io.disconnect();
  }, []);
  useEffect(() => {
    const el = strip.current; if (!el) return;
    const check = () => setOverflow(el.scrollWidth > el.clientWidth + 4);
    check(); const ro = new ResizeObserver(check); ro.observe(el); return () => ro.disconnect();
  }, [tabs]);
  useEffect(() => { strip.current?.querySelector<HTMLElement>(`[data-tab="${active}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); }, [active]);

  const go = (id: string) => {
    const el = document.getElementById(id); if (!el) return;
    const y = el.getBoundingClientRect().top + scrollY;
    // the header hides while scrolling down (when that preference is on), so leave room only for the bar then
    const hdr = prefs.collapseBars && y > scrollY && y > 96 ? 0 : 68;
    const top = y - hdr - (bar.current?.offsetHeight ?? 48) - 22;
    lock.current = Date.now() + 700; setActive(id); haptic(6);
    scrollTo({ top: Math.max(0, top), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  if (tabs.length < 3) return null;
  const idx = tabs.findIndex((t) => t.id === active);
  const showAll = phone ? tabs.length > 3 : overflow;
  const list = (
    <div className="flex flex-col">
      {tabs.map((t, i) => (
        <button key={t.id} onClick={() => { setAll(false); setTimeout(() => go(t.id), phone ? 260 : 0); }}
          className={clsx("flex min-h-11 items-center gap-3 rounded-xl px-3 text-left text-[15px] hover:bg-black/5 dark:hover:bg-white/10", t.id === active && "bg-[var(--color-gold)]/12 font-semibold")}>
          <span className={clsx("grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-bold tabular-nums", t.id === active ? "bg-[var(--color-navy)] text-white" : "bg-[var(--ink)]/8 text-[var(--ink-2)]")}>{i + 1}</span>
          <span className="min-w-0 flex-1 truncate">{t.label}</span>
          {t.count !== undefined && <span className="text-sm text-[var(--ink-2)] tabular-nums">{t.count}</span>}
        </button>
      ))}
    </div>
  );
  return (
    <>
      <div ref={sentinel} aria-hidden className="h-0" />
      {/* the wrapper sticks; its top strip fades the page out between the header and the bar */}
      <div className={clsx("sticky top-[calc(var(--hdr)+env(safe-area-inset-top))] z-20 mb-4 pt-2 transition-[top] duration-300 print:hidden",
        stuck && "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-5 before:bg-[linear-gradient(to_bottom,var(--bg-1)_55%,transparent)] before:content-['']",
        stuck && "after:pointer-events-none after:absolute after:inset-x-2 after:top-full after:h-4 after:bg-[linear-gradient(to_bottom,color-mix(in_srgb,var(--bg-1)_85%,transparent),transparent)] after:content-['']")}>
      <nav ref={bar} aria-label="Bagian halaman"
        className={clsx("glass relative flex items-stretch overflow-hidden rounded-2xl transition-shadow duration-300",
          stuck && "shadow-[0_10px_30px_-14px_rgba(21,59,89,.45)] [background:linear-gradient(var(--th-bg),var(--th-bg)),var(--bg-1)]")}>
        <div ref={strip} role="tablist" className="no-scrollbar relative flex min-w-0 flex-1 overflow-x-auto px-1"
          style={overflow ? { maskImage: "linear-gradient(90deg, transparent 0, #000 14px, #000 calc(100% - 22px), transparent)" } : undefined}>
          {tabs.map((t) => {
            const on = active === t.id;
            return (
              <button key={t.id} data-tab={t.id} role="tab" aria-selected={on} onClick={() => go(t.id)}
                className={clsx("relative shrink-0 px-3.5 pt-3 pb-3 text-[13.5px] font-semibold whitespace-nowrap transition-colors", on ? "text-[var(--color-navy)] dark:text-white" : "text-[var(--ink-2)] hover:text-[var(--ink)]")}>
                {t.label}
                {t.count !== undefined && <span className={clsx("ml-1.5 rounded-full px-1.5 py-px text-[11px] tabular-nums", on ? "bg-[var(--color-navy)] text-white dark:bg-[var(--color-gold)] dark:text-[#1b2a38]" : "bg-[var(--ink)]/8")}>{t.count}</span>}
                {on && <motion.span layoutId="detail-tab-line" className="absolute inset-x-2.5 bottom-0 h-[3px] rounded-t-full bg-[var(--color-gold)]" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
              </button>
            );
          })}
        </div>
        {showAll && (
          <div className="relative flex shrink-0 items-center border-l border-[var(--line)] px-1.5">
            <button onClick={() => setAll((o) => !o)} aria-label="Semua bagian" aria-expanded={all}
              className="flex h-9 items-center gap-1.5 rounded-xl px-2 text-[12.5px] font-semibold text-[var(--ink-2)] hover:bg-black/5 dark:hover:bg-white/10">
              <LayoutList size={16} /><span className="tabular-nums">{idx + 1}/{tabs.length}</span>
            </button>
          </div>
        )}
        <span ref={progress} aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left scale-x-0 bg-[var(--color-gold)]/45" />
      </nav>
      </div>
      {showAll && (phone
        ? <BottomSheet open={all} onClose={() => setAll(false)} title="Bagian halaman">{list}</BottomSheet>
        : all && createPortal(
          <>
            <div className="fixed inset-0 z-30" onClick={() => setAll(false)} aria-hidden />
            <div className="glass fixed z-40 w-72 rounded-2xl p-1.5" style={{ top: (bar.current?.getBoundingClientRect().bottom ?? 120) + 8, left: Math.max(12, (bar.current?.getBoundingClientRect().right ?? 300) - 288) }}
              onKeyDown={(e) => e.key === "Escape" && setAll(false)}>
              {list}
            </div>
          </>, document.body
        ))}
    </>
  );
}
