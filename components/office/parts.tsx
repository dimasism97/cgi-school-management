"use client";
/** Pieces shared by the document viewer and editor: popovers, page surface with zoom, find bar, status bar, outline, versions. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EditorContent, type Editor } from "@tiptap/react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { ChevronDown, ChevronUp, X, Search, Replace, Minus, Plus, RotateCcw, Eye, CaseSensitive, ListTree } from "lucide-react";
import { ConfirmMorph } from "@/components/glass/ConfirmMorph";
import { tgl } from "@/lib/format";
import { searchOf, countOf, outlineOf } from "@/lib/office/extensions";

/* ---------- toolbar bits ---------- */
export function Btn({ on, active, title, children, disabled, className }: { on: () => void; active?: boolean; title: string; children: React.ReactNode; disabled?: boolean; className?: string }) {
  return (
    <button type="button" title={title} aria-label={title} aria-pressed={active} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={on}
      className={clsx("flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-lg px-1.5 text-[13px] transition active:scale-90 disabled:opacity-30",
        active ? "bg-[var(--color-navy)] text-white dark:bg-[var(--color-gold)] dark:text-[var(--color-navy)]" : "hover:bg-white/60 dark:hover:bg-white/10", className)}>
      {children}
    </button>
  );
}
export const Sep = () => <span className="mx-0.5 h-5 w-px shrink-0 bg-[var(--line)]" />;

/** Phone tool chips (Finansia-style): 36px, outlined, bold label; active = filled navy. */
export const CHIP = "flex h-9 shrink-0 items-center justify-center gap-1 rounded-[10px] border border-[#9FAEBB]/70 bg-white px-2.5 text-[12.5px] font-bold text-[#153B59] transition active:scale-95 disabled:opacity-35 dark:border-white/15 dark:bg-white/[.06] dark:text-white";
export const CHIP_ON = "!border-[#153B59] !bg-[#153B59] !text-white dark:!border-[var(--color-gold)] dark:!bg-[var(--color-gold)] dark:!text-[#153B59]";
export function Chip({ on, active, title, children, disabled, className }: { on: () => void; active?: boolean; title: string; children: React.ReactNode; disabled?: boolean; className?: string }) {
  return (
    <button type="button" title={title} aria-label={title} aria-pressed={active} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={on}
      className={clsx(CHIP, active && CHIP_ON, className)}>{children}</button>
  );
}

/** Button + floating panel in a portal (toolbars scroll sideways, so an absolute panel would be clipped). */
export function Pop({ label, title, children, active, width = 240, disabled, chip, btnClass }: {
  label: React.ReactNode; title: string; active?: boolean; width?: number; disabled?: boolean; chip?: boolean;
  /** replaces the trigger's own look (no caret) */ btnClass?: string;
  children: (close: () => void) => React.ReactNode;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const close = useCallback(() => setAt(null), []);
  const open = () => {
    const r = btn.current!.getBoundingClientRect();
    const w = Math.min(width, window.innerWidth - 16);
    setAt({ x: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), y: r.bottom + 6 });
  };
  useEffect(() => {
    if (!at) return;
    const down = (e: PointerEvent) => { const t = e.target as Node; if (!panel.current?.contains(t) && !btn.current?.contains(t)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close(); btn.current?.focus(); } };
    const away = () => close();
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key, true);
    window.addEventListener("resize", away);
    return () => { window.removeEventListener("pointerdown", down, true); window.removeEventListener("keydown", key, true); window.removeEventListener("resize", away); };
  }, [at, close]);
  return (
    <>
      <button ref={btn} type="button" title={title} aria-label={title} aria-haspopup="true" aria-expanded={!!at} disabled={disabled}
        onMouseDown={(e) => e.preventDefault()} onClick={() => (at ? close() : open())}
        className={btnClass ?? (chip ? clsx(CHIP, (active || at) && CHIP_ON) : clsx("flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 text-[13px] transition active:scale-95 disabled:opacity-30",
          active || at ? "bg-white/70 dark:bg-white/10" : "hover:bg-white/60 dark:hover:bg-white/10"))}>
        {label}{!btnClass && <ChevronDown size={12} className="opacity-60" />}
      </button>
      {at && typeof document !== "undefined" && createPortal(
        <div ref={panel} role="menu" className="glass fixed z-[70] rounded-2xl p-2 text-[13px] text-[var(--ink)] shadow-xl"
          style={{ left: at.x, top: at.y, width: Math.min(width, window.innerWidth - 16), maxHeight: `calc(100vh - ${at.y + 16}px)`, overflowY: "auto" }}>
          {children(close)}
        </div>, document.body)}
    </>
  );
}

/** Row inside a Pop panel. */
export function MenuItem({ on, children, disabled, danger, active }: { on: () => void; children: React.ReactNode; disabled?: boolean; danger?: boolean; active?: boolean }) {
  return (
    <button type="button" role="menuitem" disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={on}
      className={clsx("flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-white/60 disabled:opacity-35 dark:hover:bg-white/10",
        danger && "text-red-600", active && "font-semibold text-[var(--color-navy)] dark:text-[var(--color-gold)]")}>
      {children}
    </button>
  );
}

export function Swatches({ colors, onPick, onNone, noneLabel, custom }: { colors: string[]; onPick: (c: string) => void; onNone?: () => void; noneLabel?: string; custom?: boolean }) {
  return (
    <div>
      <div className="grid grid-cols-6 gap-1.5">
        {colors.map((c) => (
          <button key={c} type="button" title={c} aria-label={`Warna ${c}`} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(c)}
            className="h-7 w-full rounded-md border border-black/10 transition hover:scale-110" style={{ background: c }} />
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2">
        {onNone && <button type="button" className="btn btn-sm flex-1" onMouseDown={(e) => e.preventDefault()} onClick={onNone}>{noneLabel ?? "Tanpa warna"}</button>}
        {custom && (
          <label className="btn btn-sm relative cursor-pointer">Lainnya…
            <input type="color" className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => onPick(e.target.value)} />
          </label>
        )}
      </div>
    </div>
  );
}

/* ---------- phone or not (null until mounted, so the server render never picks the wrong screen) ---------- */
export function useIsPhone() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  const phone = useMediaNowLocal("(max-width: 767px)");
  return m ? phone : null;
}
function useMediaNowLocal(q: string) {
  const [v, setV] = useState(false);
  useEffect(() => { const mq = matchMedia(q); setV(mq.matches); const f = () => setV(mq.matches); mq.addEventListener("change", f); return () => mq.removeEventListener("change", f); }, [q]);
  return v;
}
export function DocSkeleton() {
  return (
    <div aria-busy className="animate-pulse">
      <div className="glass mb-3 h-[60px] rounded-[22px]" />
      <div className="doc-page mx-auto space-y-3"><div className="h-6 w-2/3 rounded bg-[#e4eaee]" /><div className="h-3 rounded bg-[#eef2f5]" /><div className="h-3 w-5/6 rounded bg-[#eef2f5]" /><div className="h-3 w-4/6 rounded bg-[#eef2f5]" /></div>
    </div>
  );
}

/* ---------- re-render on editor changes ---------- */
export function useEdTick(ed: Editor | null, ev: "transaction" | "update" = "transaction") {
  const [, force] = useState(0);
  useEffect(() => {
    if (!ed) return;
    let raf = 0;
    const f = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => force((x) => x + 1)); };
    ed.on(ev, f);
    return () => { cancelAnimationFrame(raf); ed.off(ev, f); };
  }, [ed, ev]);
}

/* ---------- zoom ---------- */
const ZKEY = "cgi-doc-zoom";
export function useZoom() {
  const [z, setZ] = useState(1);
  useEffect(() => { const v = Number(localStorage.getItem(ZKEY)); if (v >= 0.5 && v <= 2) setZ(v); }, []);
  const set = useCallback((v: number) => {
    const n = Math.round(Math.min(2, Math.max(0.5, v)) * 10) / 10;
    setZ(n); try { localStorage.setItem(ZKEY, String(n)); } catch {}
  }, []);
  return [z, set] as const;
}

/** A4 page holding the editor. Zoom scales it (transform keeps ProseMirror's click mapping right) and the sizer reserves the scaled room. */
export function DocSurface({ ed, zoom }: { ed: Editor | null; zoom: number }) {
  const outer = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 794, h: 1123 });
  useLayoutEffect(() => {
    const o = outer.current, p = page.current;
    if (!o || !p) return;
    const measure = () => setBox({ w: Math.min(794, o.clientWidth), h: p.offsetHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o); ro.observe(p);
    return () => ro.disconnect();
  }, []);
  const scaled = zoom !== 1;
  return (
    <div ref={outer} className={clsx("doc-zoom", scaled && "overflow-x-auto pb-2")}>
      <div className="doc-sizer mx-auto" style={scaled ? { width: box.w * zoom, height: box.h * zoom } : undefined}>
        <div ref={page} className="doc-page" style={scaled ? { width: box.w, margin: 0, transform: `scale(${zoom})`, transformOrigin: "top left" } : undefined}>
          <EditorContent editor={ed} />
        </div>
      </div>
    </div>
  );
}

/* ---------- find (& replace) ---------- */
const scrollToHit = () => requestAnimationFrame(() => document.querySelector(".search-hit-now")?.scrollIntoView({ block: "center", behavior: "smooth" }));

export function FindBar({ ed, open, withReplace, onClose, className }: { ed: Editor; open: boolean; withReplace: boolean; onClose: () => void; className?: string }) {
  useEdTick(ed);
  const s = searchOf(ed);
  const [repl, setRepl] = useState(withReplace);
  const [term, setTerm] = useState(s.term);
  const q = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) { setRepl(withReplace); requestAnimationFrame(() => { q.current?.focus(); q.current?.select(); }); } }, [open, withReplace]);
  useEffect(() => { if (!open && s.term) { ed.commands.setSearchTerm(""); setTerm(""); } }, [open, ed, s.term]);
  const editable = ed.isEditable;
  const n = s.results.length;
  const go = (step: 1 | -1) => { if (ed.commands.gotoResult(step)) scrollToHit(); };
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }}
          role="search" className={clsx("glass z-30 w-[min(26rem,calc(100vw-1.5rem))] rounded-2xl p-2 shadow-xl", className)}
          onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } }}>
          <div className="flex items-center gap-1">
            <Search size={15} className="ml-1 shrink-0 text-[var(--ink-2)]" />
            <input ref={q} value={term} placeholder="Cari di dokumen" aria-label="Cari di dokumen" enterKeyHint="search"
              onChange={(e) => { setTerm(e.target.value); ed.commands.setSearchTerm(e.target.value); scrollToHit(); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); go(e.shiftKey ? -1 : 1); } }}
              className="h-9 min-w-0 flex-1 bg-transparent px-1 text-sm outline-none" />
            <span className="shrink-0 text-xs tabular-nums text-[var(--ink-2)]">{term ? (n ? `${s.index + 1}/${n}` : "0") : ""}</span>
            <Btn title="Huruf besar/kecil sama persis" active={s.caseSensitive} on={() => ed.commands.setCaseSensitive(!s.caseSensitive)}><CaseSensitive size={16} /></Btn>
            <Btn title="Sebelumnya (Shift+Enter)" disabled={!n} on={() => go(-1)}><ChevronUp size={15} /></Btn>
            <Btn title="Berikutnya (Enter)" disabled={!n} on={() => go(1)}><ChevronDown size={15} /></Btn>
            {editable && <Btn title="Ganti" active={repl} on={() => setRepl((r) => !r)}><Replace size={15} /></Btn>}
            <Btn title="Tutup (Esc)" on={onClose}><X size={15} /></Btn>
          </div>
          {editable && repl && (
            <div className="mt-1 flex items-center gap-1 border-t border-[var(--line)] pt-1.5">
              <Replace size={15} className="ml-1 shrink-0 text-[var(--ink-2)]" />
              <input defaultValue={s.replace} placeholder="Ganti dengan" aria-label="Ganti dengan"
                onChange={(e) => ed.commands.setReplaceTerm(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); ed.commands.replaceCurrent(); scrollToHit(); } }}
                className="h-9 min-w-0 flex-1 bg-transparent px-1 text-sm outline-none" />
              <button type="button" className="btn btn-sm" disabled={!n} onClick={() => { ed.commands.replaceCurrent(); scrollToHit(); }}>Ganti</button>
              <button type="button" className="btn btn-sm" disabled={!n} onClick={() => ed.commands.replaceAll()}>Semua</button>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Ctrl/⌘+F (and +H for replace) open the find bar; the page's own shortcut, not the browser's. */
export function useFindKeys(onOpen: (replace: boolean) => void, canReplace: boolean) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "f") { e.preventDefault(); onOpen(false); }
      else if (key === "h" && canReplace) { e.preventDefault(); onOpen(true); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onOpen, canReplace]);
}

/* ---------- status bar ---------- */
const nf = new Intl.NumberFormat("id-ID");
export function StatusBar({ ed, zoom, setZoom, extra, className }: { ed: Editor; zoom: number; setZoom: (z: number) => void; extra?: React.ReactNode; className?: string }) {
  useEdTick(ed);
  const c = countOf(ed);
  const { from, to, empty } = ed.state.selection;
  const selWords = empty ? 0 : (ed.state.doc.textBetween(from, to, " ", " ").match(/\S+/g)?.length ?? 0);
  const words = c?.words() ?? 0;
  return (
    <div className={clsx("no-print glass z-10 !border-[var(--line)] mx-auto mt-3 flex w-fit max-w-full items-center gap-2 rounded-full px-3 py-1 text-xs text-[var(--ink-2)] lg:sticky lg:bottom-3", className)}>
      <span className="tabular-nums">{selWords ? `${nf.format(selWords)} dari ` : ""}{nf.format(words)} kata · {nf.format(c?.characters() ?? 0)} karakter</span>
      {extra}
      <span className="hidden items-center gap-0.5 md:flex">
        <span className="mx-1 h-4 w-px bg-[var(--line)]" />
        <Btn title="Perkecil" disabled={zoom <= 0.5} on={() => setZoom(zoom - 0.1)}><Minus size={13} /></Btn>
        <button type="button" title="Kembali ke 100%" onClick={() => setZoom(1)} className="w-11 rounded-md py-1 text-center tabular-nums hover:bg-white/60 dark:hover:bg-white/10">{Math.round(zoom * 100)}%</button>
        <Btn title="Perbesar" disabled={zoom >= 2} on={() => setZoom(zoom + 0.1)}><Plus size={13} /></Btn>
      </span>
    </div>
  );
}

/* ---------- outline ---------- */
export function useOutline(ed: Editor | null) {
  useEdTick(ed, "update");
  return ed ? outlineOf(ed) : [];
}
export function goHeading(ed: Editor, i: number) {
  const hs = ed.view.dom.querySelectorAll("h1,h2,h3,h4,h5,h6");
  (hs[i] as HTMLElement | undefined)?.scrollIntoView({ behavior: "smooth", block: "start" });
}
export function Outline({ ed, items, onPick, className }: { ed: Editor; items: ReturnType<typeof outlineOf>; onPick?: () => void; className?: string }) {
  return (
    <nav aria-label="Daftar isi" className={className}>
      <p className="mb-1.5 flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)]"><ListTree size={13} /> Daftar isi</p>
      {items.length ? (
        <ul className="space-y-0.5 text-[13px]">
          {items.map((h) => (
            <li key={h.i}>
              <button type="button" onClick={() => { goHeading(ed, h.i); onPick?.(); }}
                className={clsx("w-full truncate rounded-lg py-1 pr-2 text-left transition hover:bg-white/60 dark:hover:bg-white/10", h.level === 1 ? "pl-2 font-semibold" : h.level === 2 ? "pl-5" : "pl-8 text-[var(--ink-2)]")}>
                {h.text}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="px-2 text-xs text-[var(--ink-2)]">Belum ada judul. Pakai Judul 1–3 agar muncul di sini.</p>}
    </nav>
  );
}

/* ---------- versions ---------- */
export type Ver = { id: number; at: string; by: string };
export function VersionsPanel({ open, onClose, versions, viewing, onView, onRestore }: {
  open: boolean; onClose: () => void; versions: Ver[]; viewing?: number | null;
  onView?: (v: Ver) => void; onRestore?: (v: Ver) => Promise<void>;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.aside initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} transition={{ type: "spring", stiffness: 380, damping: 34 }}
          className="glass fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-40 rounded-[24px] p-4 shadow-xl sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-28 sm:w-80">
          <div className="mb-2 flex items-center justify-between"><h3 className="font-bold">Riwayat versi</h3><button className="btn btn-icon btn-sm" onClick={onClose} aria-label="Tutup"><X size={14} /></button></div>
          <p className="mb-2 text-xs text-[var(--ink-2)]">Versi disimpan otomatis setiap 10 menit saat dokumen diubah.</p>
          <ul className="max-h-[55vh] space-y-1 overflow-y-auto text-sm">
            {versions.map((v) => (
              <li key={v.id} className={clsx("flex items-center justify-between gap-2 rounded-xl px-2 py-1.5", viewing === v.id ? "bg-[var(--color-gold)]/15" : "hover:bg-white/40 dark:hover:bg-white/5")}>
                <span className="min-w-0">{tgl(v.at, true)}<span className="block truncate text-xs text-[var(--ink-2)]">{v.by}</span></span>
                <span className="flex shrink-0 gap-1">
                  {onView && <button type="button" className="btn btn-icon btn-sm" title="Lihat versi ini" aria-label="Lihat versi ini" onClick={() => onView(v)}><Eye size={13} /></button>}
                  {onRestore && <ConfirmMorph size="sm" variant="primary" confirmText="Pulihkan?" onConfirm={() => onRestore(v)}><RotateCcw size={13} /></ConfirmMorph>}
                </span>
              </li>
            ))}
            {!versions.length && <li className="py-6 text-center text-xs text-[var(--ink-2)]">Belum ada versi tersimpan.</li>}
          </ul>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
