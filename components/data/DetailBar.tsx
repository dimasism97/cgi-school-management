"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "motion/react";
import { ChevronLeft, Pencil, MoreHorizontal, CopyPlus, Link2, Printer, Trash2, LayoutList } from "lucide-react";
import { useMediaNow, haptic } from "@/lib/prefs";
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

type TabDef = { id: string; label: string; count?: number };
const tabKey = (id: string) => id.replace(/^(sec-|f-)/, "");
const EASE_CSS = "cubic-bezier(0.32, 0.72, 0, 1)";

/** Reveal the tab holding `el` (forms: a field that failed validation sits in another tab). */
export function revealTab(el: Element | null) { el?.dispatchEvent(new CustomEvent("cgi:reveal-tab", { bubbles: true })); }

/** Top tab bar + panels: each tab shows only its own content. Switching slides the panels left/right by tab position
 *  (phones: swipe the content too). Docks under the header. Panels stay mounted (forms keep their fields, lists their state).
 *  `param` keeps the open tab in the URL (?tab=…) so reload/back lands on it; `/page#key` works as well. */
export function DetailTabs({ tabs, panels, initial, param = "tab" }: { tabs: TabDef[]; panels: Record<string, React.ReactNode>; initial?: string; param?: string | false }) {
  const phone = useMediaNow("(max-width: 1023px)");
  const pick = (k?: string | null) => (k ? tabs.find((t) => tabKey(t.id) === k || t.id === k)?.id : undefined);
  const [active, setActive] = useState(() => pick(initial) ?? tabs[0]?.id);
  const [leaving, setLeaving] = useState<{ id: string; dir: number; n: number } | null>(null);
  const [stuck, setStuck] = useState(false);
  const [overflow, setOverflow] = useState(false);
  const [all, setAll] = useState(false);
  const bar = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const anims = useRef<Animation[]>([]);
  const lastInvalid = useRef(0);
  const activeRef = useRef(active);
  activeRef.current = active;

  // old links: /pengaturan#tampilan
  useEffect(() => { const h = pick(decodeURIComponent(location.hash.slice(1))); if (h && h !== activeRef.current) setActive(h); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // same page, new ?tab= (e.g. a menu link while already here)
  useEffect(() => { select(pick(initial)); }, [initial]); // eslint-disable-line react-hooks/exhaustive-deps
  // docked state (adds the stronger bar look once it sticks under the header)
  useEffect(() => {
    const el = sentinel.current; if (!el) return;
    const line = Math.max(68, parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--hdr")) || 0) + 1; // bottom of the header (taller with a status bar)
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top <= line), { rootMargin: `-${Math.round(line)}px 0px 0px 0px` });
    io.observe(el); return () => io.disconnect();
  }, []);
  useEffect(() => {
    const el = strip.current; if (!el) return;
    const check = () => setOverflow(el.scrollWidth > el.clientWidth + 4);
    check(); const ro = new ResizeObserver(check); ro.observe(el); return () => ro.disconnect();
  }, [tabs]);
  useEffect(() => { strip.current?.querySelector<HTMLElement>(`[data-tab="${active}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); }, [active]);

  const select = (id: string | undefined, opts?: { focus?: boolean }) => {
    const from = activeRef.current;
    if (!id || id === from) return;
    const dir = Math.sign(tabs.findIndex((t) => t.id === id) - tabs.findIndex((t) => t.id === from)) || 1;
    haptic(6);
    // keep the bar where it is: if it is docked, bring the new tab's top right under it
    const s = sentinel.current;
    if (s && stuck) {
      const hdr = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--hdr")) || 68;
      scrollTo({ top: Math.max(0, s.getBoundingClientRect().top + scrollY - hdr - 4) });
    }
    setLeaving((l) => ({ id: from, dir, n: (l?.n ?? 0) + 1 }));
    setActive(id);
    if (param) {
      const u = new URL(location.href);
      if (id === tabs[0]?.id) u.searchParams.delete(param); else u.searchParams.set(param, tabKey(id));
      u.hash = "";
      history.replaceState(history.state, "", u.toString());
    }
    if (opts?.focus) requestAnimationFrame(() => strip.current?.querySelector<HTMLElement>(`[data-tab="${id}"]`)?.focus());
  };

  // slide: the new panel comes in from the side of its tab, the old one leaves the other way
  useLayoutEffect(() => {
    if (!leaving || !box.current) return;
    anims.current.forEach((a) => a.cancel()); anims.current = [];
    const done = () => setLeaving((l) => (l?.n === leaving.n ? null : l));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { done(); return; }
    const inEl = box.current.querySelector<HTMLElement>(`[data-tab-panel="${active}"]`);
    const outEl = box.current.querySelector<HTMLElement>(`[data-tab-panel="${leaving.id}"]`);
    const d = leaving.dir, o = { duration: 420, easing: EASE_CSS };
    const off = (x: number) => `translateX(calc(${x} * (100% + 28px)))`;
    if (inEl) anims.current.push(inEl.animate([{ transform: off(d), opacity: 0.4 }, { transform: off(0), opacity: 1 }], o));
    if (outEl) anims.current.push(outEl.animate([{ transform: off(0), opacity: 1 }, { transform: off(-d), opacity: 0.2 }], { ...o, fill: "forwards" }));
    const first = anims.current[0];
    if (first) first.finished.then(done, () => {}); else done();
  }, [leaving, active]);

  // phones: swipe the content sideways to change tab
  const touch = useRef<{ x: number; y: number; t: number; skip: boolean } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const p = e.touches[0];
    const t = e.target as HTMLElement;
    const skip = e.touches.length > 1 || p.clientX < 28 || p.clientX > innerWidth - 16
      || !!t.closest("input, textarea, select, [contenteditable], [data-no-swipe], .overflow-x-auto, table, [role=slider]");
    touch.current = { x: p.clientX, y: p.clientY, t: Date.now(), skip };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current; touch.current = null;
    if (!s || s.skip || !phone) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - s.x, dy = p.clientY - s.y;
    if (Math.abs(dx) < 64 || Math.abs(dx) < Math.abs(dy) * 1.8 || Date.now() - s.t > 650) return;
    const i = tabs.findIndex((t) => t.id === activeRef.current);
    select(tabs[i + (dx < 0 ? 1 : -1)]?.id);
  };

  // a field in a hidden tab failed validation (forms) → open that tab
  useEffect(() => {
    const el = box.current; if (!el) return;
    const find = (t: EventTarget | null) => (t as HTMLElement | null)?.closest?.("[data-tab-panel]")?.getAttribute("data-tab-panel") ?? undefined;
    const onInvalid = (e: Event) => { if (Date.now() - lastInvalid.current < 600) return; lastInvalid.current = Date.now(); select(find(e.target)); };
    const onReveal = (e: Event) => select(find(e.target));
    el.addEventListener("invalid", onInvalid, true); el.addEventListener("cgi:reveal-tab", onReveal);
    return () => { el.removeEventListener("invalid", onInvalid, true); el.removeEventListener("cgi:reveal-tab", onReveal); };
  });

  const body = (
    <div ref={box} className={clsx("relative", leaving && "overflow-x-clip")} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {tabs.map((t) => {
        const on = t.id === active, out = leaving?.id === t.id && !on;
        return (
          <div key={t.id} id={`panel-${t.id}`} data-tab-panel={t.id} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={!on && !out}
            className={clsx(out && "pointer-events-none absolute inset-x-0 top-0")} aria-hidden={out || undefined}>
            {panels[t.id]}
          </div>
        );
      })}
    </div>
  );
  if (tabs.length < 2) return body;
  const idx = tabs.findIndex((t) => t.id === active);
  const showAll = phone ? tabs.length > 3 : overflow;
  const list = (
    <div className="flex flex-col">
      {tabs.map((t, i) => (
        <button key={t.id} onClick={() => { setAll(false); setTimeout(() => select(t.id), phone ? 220 : 0); }}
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
      <div className={clsx("sticky top-[var(--hdr)] z-20 mb-4 pt-2 transition-[top] duration-300 print:hidden",
        stuck && "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-5 before:bg-[linear-gradient(to_bottom,var(--bg-1)_55%,transparent)] before:content-['']",
        stuck && "after:pointer-events-none after:absolute after:inset-x-2 after:top-full after:h-4 after:bg-[linear-gradient(to_bottom,color-mix(in_srgb,var(--bg-1)_85%,transparent),transparent)] after:content-['']")}>
      <nav ref={bar} aria-label="Bagian halaman"
        className={clsx("glass relative flex items-stretch overflow-hidden rounded-2xl transition-shadow duration-300",
          stuck && "shadow-[0_10px_30px_-14px_rgba(21,59,89,.45)] [background:linear-gradient(var(--th-bg),var(--th-bg)),var(--bg-1)]")}>
        <div ref={strip} role="tablist" className="no-scrollbar relative flex min-w-0 flex-1 overflow-x-auto px-1"
          style={overflow ? { maskImage: "linear-gradient(90deg, transparent 0, #000 14px, #000 calc(100% - 22px), transparent)" } : undefined}
          onKeyDown={(e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            e.preventDefault();
            select(tabs[Math.max(0, Math.min(tabs.length - 1, idx + (e.key === "ArrowRight" ? 1 : -1)))]?.id, { focus: true });
          }}>
          {tabs.map((t) => {
            const on = active === t.id;
            return (
              <button key={t.id} id={`tab-${t.id}`} data-tab={t.id} role="tab" aria-selected={on} aria-controls={`panel-${t.id}`} tabIndex={on ? 0 : -1} onClick={() => select(t.id)}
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
            <button onClick={() => setAll((o) => !o)} aria-label="Semua tab" aria-expanded={all}
              className="flex h-9 items-center gap-1.5 rounded-xl px-2 text-[12.5px] font-semibold text-[var(--ink-2)] hover:bg-black/5 dark:hover:bg-white/10">
              <LayoutList size={16} /><span className="tabular-nums">{idx + 1}/{tabs.length}</span>
            </button>
          </div>
        )}
      </nav>
      </div>
      {body}
      {showAll && (phone
        ? <BottomSheet open={all} onClose={() => setAll(false)} title="Semua tab">{list}</BottomSheet>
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
