"use client";
import { useFocusTrap } from "@/lib/focus";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import {
  Search, Loader2, Plus, Upload, MoonStar, PanelLeft, Keyboard, Bell, RotateCw, LogOut, History, CornerDownLeft, X, Mic, Pencil, Link2,
  GraduationCap, Presentation, UserPlus, ReceiptText, FileText, Sheet,
} from "lucide-react";
import { Icon } from "@/components/glass/Icon";
import { useToast } from "@/components/glass/Toast";
import { RES, RESOURCES, type NavItem, type Resource } from "@/lib/resources";
import { globalSearch, type SearchHit } from "@/app/(console)/search-actions";
import { revealFrom, takeMorphOrigin } from "@/lib/morph";
import { haptic } from "@/lib/prefs";

type Perms = Record<string, { read: boolean; write: boolean }>;
type Item = {
  id: string; group: string; label: string; sub?: string; icon: React.ReactNode; keywords?: string;
  href?: string; run?: () => void; hint?: string; recent?: Recent; editHref?: string;
};
type Recent = { href: string; title: string; sub: string; kind: string };

const EASE = [0.32, 0.72, 0, 1] as const;
const RECENT_KEY = "cgi-recent";
const ID_PATH = /^\/([a-z-]+)\/([0-9a-f]{8}-[0-9a-f-]{27})$/i;
/** Static pages whose "N"/"I" means a data module */
const PAGE_RES: Record<string, string> = { kalender: "jadwal", "papan-ppdb": "ppdb", "papan-ruang": "pakai-ruang", "cari-pendidik": "jadwal", "siapkan-laporan": "laporan", keuangan: "tagihan" };
/** "g" + key → page. t = Tagihan until the To Do page (backlog step 4) exists. */
export const GO: Record<string, { href: string; label: string }> = {
  d: { href: "/dashboard", label: "Dashboard" }, k: { href: "/kalender", label: "Kalender" }, t: { href: "/todo", label: "To Do" },
  s: { href: "/siswa", label: "Siswa" }, p: { href: "/ppdb", label: "Pendaftaran (PPDB)" }, r: { href: "/ringkasan", label: "Laporan Ringkasan" }, a: { href: "/aktivitas", label: "Log Aktivitas" },
};
const HIT_ICON: Record<SearchHit["kind"], React.ReactNode> = {
  siswa: <GraduationCap size={16} />, pendidik: <Presentation size={16} />, ppdb: <UserPlus size={16} />, tagihan: <ReceiptText size={16} />, dokumen: <FileText size={16} />,
};
const HIT_GROUP: Record<SearchHit["kind"], string> = { siswa: "Siswa", pendidik: "Pendidik", ppdb: "Calon siswa (PPDB)", tagihan: "Tagihan", dokumen: "Dokumen" };

const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** every word of the query must appear; earlier / word-start matches rank higher */
function score(q: string, text: string): number {
  const words = norm(q).split(/\s+/).filter(Boolean);
  const hay = norm(text);
  let sc = 0;
  for (const w of words) {
    const i = hay.indexOf(w);
    if (i < 0) return 0;
    sc += i === 0 ? 4 : /\s|[-/(]/.test(hay[i - 1]) ? 2 : 1;
  }
  return sc;
}

function readRecents(): Recent[] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as Recent[]; } catch { return []; }
}
function pushRecent(r: Recent) {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([r, ...readRecents().filter((x) => x.href !== r.href)].slice(0, 6))); } catch { /* private mode */ }
}

/** Is the user typing somewhere (form field, document editor, spreadsheet)? Single-key shortcuts must not fire then. */
function isTyping(t: EventTarget | null) {
  const el = t as HTMLElement | null;
  return !!el && (el.isContentEditable || !!el.closest?.("input, textarea, select, .ProseMirror, .sheet-host, [data-no-shortcuts]"));
}

export const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return <kbd className={clsx("inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-[var(--line)] bg-white/60 px-1.5 font-sans text-[10.5px] font-semibold text-[var(--ink-2)] shadow-[0_1px_0_rgba(21,59,89,.12)] dark:bg-white/10", className)}>{children}</kbd>;
}

type Ctx = { openSearch: () => void; openHelp: () => void };
const C = createContext<Ctx>({ openSearch: () => {}, openHelp: () => {} });
export const useCommand = () => useContext(C);

/** Ctrl+K command palette, "?" shortcut help and the global single-key shortcuts (N, I, E, /, g d …). */
export function CommandProvider({ nav, perms, onToggleTheme, onToggleSidebar, signOut, children }: {
  nav: [string, NavItem[]][]; perms: Perms; onToggleTheme: () => void; onToggleSidebar: () => void; signOut: () => Promise<void>; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [voice, setVoice] = useState(false);
  const [help, setHelp] = useState(false);
  const [mounted, setMounted] = useState(false);
  const router = useRouter();
  const path = usePathname();
  const toast = useToast();
  useEffect(() => setMounted(true), []);

  const openSearch = useCallback(() => { setHelp(false); setOpen(true); }, []);
  const openHelp = useCallback(() => { setOpen(false); setHelp(true); }, []);

  /** data module behind the current page, for N / I */
  const currentRes = useCallback(() => {
    const seg = path.split("/")[1] ?? "";
    return RES[seg] ?? RES[PAGE_RES[seg] ?? ""];
  }, [path]);

  const allowed = useMemo(() => new Set(nav.flatMap(([, items]) => items.map((i) => i.href))), [nav]);

  // global keyboard shortcuts
  const gAt = useRef(0);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey && k === "k") { e.preventDefault(); setHelp(false); setOpen((o) => !o); return; }
      if (open || help || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if (isTyping(e.target)) return;
      // side sheet, notification panel or another dialog has the keyboard
      if (document.querySelector("[role='dialog']")) return;

      if (gAt.current && Date.now() - gAt.current < 1200) {
        gAt.current = 0;
        const dest = GO[k];
        if (dest) {
          e.preventDefault();
          if (allowed.has(dest.href)) router.push(dest.href); else toast(`Anda tidak punya akses ke ${dest.label}`, "err");
        }
        return;
      }
      if (e.key === "/") { e.preventDefault(); openSearch(); return; }
      if (e.key === "?") { e.preventDefault(); openHelp(); return; }
      if (e.shiftKey) return;
      if (k === "g") { gAt.current = Date.now(); return; }
      if (k === "n" && path.startsWith("/todo")) { e.preventDefault(); window.dispatchEvent(new Event("cgi:new")); return; }
      if (k === "n" || k === "i") {
        const r = currentRes();
        if (!r) return;
        e.preventDefault();
        if (!perms[r.module]?.write) { toast(`Anda tidak punya akses mengubah ${r.title}`, "err"); return; }
        router.push(`/${r.key}/${k === "n" ? "new" : "impor"}`);
        return;
      }
      if (k === "e") {
        const m = path.match(ID_PATH);
        const r = m && RES[m[1]];
        if (!m || !r) return;
        e.preventDefault();
        if (!perms[r.module]?.write) { toast(`Anda tidak punya akses mengubah ${r.title}`, "err"); return; }
        router.push(`/${m[1]}/${m[2]}/edit`);
      }
    };
    const ev = () => { setVoice(false); openSearch(); };
    const evVoice = () => { setVoice(true); openSearch(); };
    const evHelp = () => openHelp();
    window.addEventListener("keydown", onKey);
    window.addEventListener("cgi:search", ev);
    window.addEventListener("cgi:voice", evVoice);
    window.addEventListener("cgi:shortcuts", evHelp);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("cgi:search", ev); window.removeEventListener("cgi:voice", evVoice); window.removeEventListener("cgi:shortcuts", evHelp); };
  }, [open, help, path, perms, allowed, router, toast, currentRes, openSearch, openHelp]);

  return (
    <C.Provider value={{ openSearch, openHelp }}>
      {children}
      {mounted && createPortal(
        <>
          <AnimatePresence>
            {open && <Palette key="palette" voice={voice} nav={nav} perms={perms} currentRes={currentRes()} onClose={() => setOpen(false)}
              onToggleTheme={onToggleTheme} onToggleSidebar={onToggleSidebar} signOut={signOut} openHelp={openHelp} />}
          </AnimatePresence>
          <AnimatePresence>{help && <ShortcutHelp key="help" onClose={() => setHelp(false)} />}</AnimatePresence>
        </>, document.body)}
    </C.Provider>
  );
}

type Rec = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
const SpeechRec = () => (typeof window === "undefined" ? undefined : ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => Rec) | undefined);

function Palette({ voice, nav, perms, currentRes, onClose, onToggleTheme, onToggleSidebar, signOut, openHelp }: {
  voice?: boolean; nav: [string, NavItem[]][]; perms: Perms; currentRes: Resource | undefined; onClose: () => void;
  onToggleTheme: () => void; onToggleSidebar: () => void; signOut: () => Promise<void>; openHelp: () => void;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const [recents, setRecents] = useState<Recent[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const reqId = useRef(0);
  const mod = isMac() ? "⌘" : "Ctrl";
  // phones and tablets have no keyboard shortcuts to show
  const [touch] = useState(() => typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches);

  useEffect(() => { setRecents(readRecents()); if (!voice) inputRef.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // grow out of the search button when it was the opener
  // phones: a top sheet that slides down; larger screens: grows out of the search button
  const [phone] = useState(() => typeof window !== "undefined" && matchMedia("(max-width: 639px)").matches);
  const [origin] = useState(() => { if (typeof window === "undefined") return null; const o = takeMorphOrigin("palette"); return phone ? null : o; });
  const panel = useRef<HTMLDivElement>(null);
  useFocusTrap(panel, true);
  useLayoutEffect(() => { if (origin && panel.current) revealFrom(panel.current, origin, 0.4); }, [origin]);
  // voice search (Chrome / Safari, Bahasa Indonesia)
  const [listening, setListening] = useState(false);
  const rec = useRef<Rec | null>(null);
  const canVoice = !!SpeechRec();
  const listen = useCallback(() => {
    const R = SpeechRec();
    if (!R) return;
    rec.current?.abort();
    const r = new R(); rec.current = r;
    r.lang = "id-ID"; r.interimResults = true; r.continuous = false;
    r.onresult = (e) => { const t = Array.from(e.results).map((x) => x[0].transcript).join(" "); setQ(t); };
    r.onend = () => { setListening(false); inputRef.current?.focus(); };
    r.onerror = () => setListening(false);
    setListening(true); haptic(12);
    try { r.start(); } catch { setListening(false); }
  }, []);
  useEffect(() => { if (voice) listen(); return () => rec.current?.abort(); }, [voice, listen]);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  // server search, debounced; late answers for an older query are dropped
  useEffect(() => {
    const term = q.trim();
    const id = ++reqId.current;
    if (term.length < 2) { setHits([]); setLoading(false); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await globalSearch(term);
        if (id === reqId.current) setHits(r);
      } catch { if (id === reqId.current) setHits([]); }
      finally { if (id === reqId.current) setLoading(false); }
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const pages: Item[] = useMemo(() => nav.flatMap(([group, items]) => items.map((it) => ({
    id: `p:${it.href}`, group: "Halaman", label: it.label, sub: group, icon: <Icon name={it.icon} size={16} />, href: it.href, keywords: `${group} ${it.href.slice(1)}`,
  }))), [nav]);

  const actions: Item[] = useMemo(() => {
    const out: Item[] = [];
    const navHrefs = new Set(nav.flatMap(([, items]) => items.map((i) => i.href)));
    // the module on screen first
    const writable = RESOURCES.filter((r) => navHrefs.has(`/${r.key}`) && perms[r.module]?.write)
      .sort((a, b) => Number(b.key === currentRes?.key) - Number(a.key === currentRes?.key));
    for (const r of writable) {
      const here = r.key === currentRes?.key;
      out.push({ id: `a:new:${r.key}`, group: "Aksi", label: `Tambah ${r.singular.toLowerCase()}`, sub: r.title, icon: <Plus size={16} />, href: `/${r.key}/new`, keywords: `baru new buat ${r.title}`, hint: here ? "N" : undefined });
      out.push({ id: `a:imp:${r.key}`, group: "Aksi", label: `Impor ${r.title[0].toLowerCase()}${r.title.slice(1)}`, sub: "Excel / CSV", icon: <Upload size={16} />, href: `/${r.key}/impor`, keywords: `import excel csv unggah ${r.title}`, hint: here ? "I" : undefined });
    }
    out.push(
      { id: "a:theme", group: "Aksi", label: "Ganti tema terang / gelap", icon: <MoonStar size={16} />, run: onToggleTheme, keywords: "dark mode light gelap terang tema" },
      { id: "a:sidebar", group: "Aksi", label: "Ciutkan / buka sidebar", icon: <PanelLeft size={16} />, run: onToggleSidebar, keywords: "menu sidebar" },
      { id: "a:notif", group: "Aksi", label: "Buka notifikasi", icon: <Bell size={16} />, run: () => window.dispatchEvent(new Event("cgi:notifications")), keywords: "notifikasi lonceng tugas" },
      { id: "a:refresh", group: "Aksi", label: "Muat ulang data", icon: <RotateCw size={16} />, run: () => router.refresh(), keywords: "refresh reload" },
      { id: "a:help", group: "Aksi", label: "Pintasan keyboard", icon: <Keyboard size={16} />, run: openHelp, keywords: "shortcut bantuan help keyboard", hint: "?" },
      { id: "a:logout", group: "Aksi", label: "Keluar", icon: <LogOut size={16} />, run: () => { void signOut(); }, keywords: "logout sign out keluar" },
    );
    return out;
  }, [nav, perms, currentRes, onToggleTheme, onToggleSidebar, openHelp, router, signOut]);

  const items: Item[] = useMemo(() => {
    const term = q.trim();
    if (!term) {
      const rec: Item[] = recents.map((r) => ({
        id: `r:${r.href}`, group: "Terakhir dibuka", label: r.title, sub: r.sub, href: r.href, recent: r,
        editHref: r.kind === "dokumen" ? (perms.dokumen?.write ? `${r.href}/editor` : undefined) : RES[r.kind] && perms[RES[r.kind].module]?.write ? `${r.href}/edit` : undefined,
        icon: r.kind === "page" ? <History size={16} /> : HIT_ICON[r.kind as SearchHit["kind"]] ?? <History size={16} />,
      }));
      const quick = actions.filter((a) => (a.hint && !touch) || (a.id === "a:help" && !touch));
      return [...rec, ...quick, ...pages];
    }
    const rank = (list: Item[], max: number) => list
      .map((it) => ({ it, sc: score(term, it.label) * 2 + (score(term, `${it.label} ${it.sub ?? ""} ${it.keywords ?? ""}`) ? 1 : 0) }))
      .filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, max).map((x) => x.it);
    const data: Item[] = hits.map((h) => ({
      id: `d:${h.kind}:${h.id}`, group: HIT_GROUP[h.kind], label: h.title, sub: h.subtitle, href: h.href,
      icon: h.kind === "dokumen" && h.subtitle.startsWith("Spreadsheet") ? <Sheet size={16} /> : HIT_ICON[h.kind],
      recent: { href: h.href, title: h.title, sub: h.subtitle, kind: h.kind },
      editHref: h.kind === "dokumen" ? (perms.dokumen?.write ? `${h.href}/editor` : undefined) : RES[h.kind] && perms[RES[h.kind].module]?.write ? `${h.href}/edit` : undefined,
    }));
    const found = [...rank(pages, 6), ...data, ...rank(touch ? actions.filter((a) => a.id !== "a:help") : actions, 6)];
    if (found.length || loading || term.length < 3) return found;
    // nothing by this name: offer to make it
    const make = (res: string, field: string, label: string): Item[] => RES[res] && perms[RES[res].module]?.write
      ? [{ id: `n:${res}`, group: `Buat “${term}”`, label, sub: RES[res].title, icon: <Icon name={RES[res].icon} size={16} />, href: `/${res}/new?${field}=${encodeURIComponent(term)}` }] : [];
    return [...make("ppdb", "child_name", "Catat sebagai calon siswa"), ...make("siswa", "full_name", "Tambah sebagai siswa"), ...make("pendidik", "full_name", "Tambah sebagai pendidik"),
      ...(pages.some((p) => p.href === "/todo") ? [{ id: "n:todo", group: `Buat “${term}”`, label: "Tulis sebagai tugas", sub: "To Do, hari ini", icon: <Icon name="ListTodo" size={16} />, href: `/todo?l=hari-ini&tambah=${encodeURIComponent(term)}` }] : [])];
  }, [q, hits, pages, actions, recents, touch, perms, loading]);

  useEffect(() => setActive(0), [q, hits]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const toastP = useToast();
  const copyLink = (it: Item) => {
    if (!it.href) return;
    void navigator.clipboard?.writeText(location.origin + it.href).then(() => toastP("Tautan disalin"), () => toastP("Gagal menyalin", "err"));
  };
  const edit = (it: Item) => {
    if (!it.editHref) return;
    pushRecent(it.recent ?? { href: it.href!, title: it.label, sub: it.sub ?? "", kind: "page" });
    onClose(); router.push(it.editHref);
  };
  const choose = (it: Item | undefined, newTab = false) => {
    if (!it) return;
    if (it.href) {
      pushRecent(it.recent ?? { href: it.href, title: it.label, sub: it.sub ?? "", kind: "page" });
      if (newTab) { window.open(it.href, "_blank", "noopener"); return; }
      onClose();
      router.push(it.href);
      return;
    }
    onClose();
    it.run?.();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Home" && !q) { e.preventDefault(); setActive(0); }
    else if (e.key === "End" && !q) { e.preventDefault(); setActive(items.length - 1); }
    else if (e.key === "Enter" && e.shiftKey && items[active]?.editHref) { e.preventDefault(); edit(items[active]); }
    else if (e.key === "Enter") { e.preventDefault(); choose(items[active], e.ctrlKey || e.metaKey); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c" && !window.getSelection()?.toString() && (e.currentTarget as HTMLInputElement).selectionStart === (e.currentTarget as HTMLInputElement).selectionEnd && items[active]?.href) { e.preventDefault(); copyLink(items[active]); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
  };

  let lastGroup = "";
  const term = q.trim();
  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Cari & perintah">
      <motion.div className="absolute inset-0 bg-[#0b1724]/30" onClick={onClose}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
      <motion.div ref={panel}
        {...(phone
          ? { initial: { y: "-105%" }, animate: { y: 0 }, exit: { y: "-105%" }, transition: { duration: 0.38, ease: EASE } }
          : { initial: origin ? false : { opacity: 0, y: -12, scale: 0.98 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: -8, scale: 0.98 }, transition: { duration: 0.22, ease: EASE } })}
        className={phone
          ? "glass absolute inset-x-0 top-0 flex max-h-[85dvh] flex-col overflow-hidden rounded-b-[26px] pt-[var(--sat)]"
          : "glass absolute inset-x-3 top-3 mx-auto flex max-h-[calc(100dvh-1.5rem)] max-w-[640px] flex-col overflow-hidden rounded-[24px] sm:top-[12vh] sm:max-h-[72vh]"}>
        <div className="flex items-center gap-2.5 border-b border-[var(--line)] px-4">
          {loading ? <Loader2 size={18} className="shrink-0 animate-spin text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" /> : <Search size={18} className="shrink-0 text-[var(--ink-2)]" />}
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown}
            placeholder="Cari siswa, pendidik, calon siswa, no. invoice, dokumen, halaman…"
            className="h-14 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[var(--ink-2)]/70"
            role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-activedescendant={items[active] ? `cmd-${active}` : undefined}
            autoComplete="off" spellCheck={false} enterKeyHint="go" />
          {canVoice && (
            <button type="button" onClick={() => (listening ? rec.current?.stop() : listen())} aria-label={listening ? "Berhenti mendengarkan" : "Cari dengan suara"} aria-pressed={listening}
              className={clsx("btn btn-icon btn-sm relative", listening && "!bg-red-500 !text-white")}>
              {listening && <span aria-hidden className="absolute inset-0 animate-ping rounded-full bg-red-500/40" />}
              <Mic size={15} />
            </button>
          )}
          <button className="btn btn-icon btn-sm sm:hidden" onClick={onClose} aria-label="Tutup"><X size={15} /></button>
          <span className="hidden sm:inline-flex"><Kbd>Esc</Kbd></span>
        </div>
        <div ref={listRef} id="cmd-list" role="listbox" className="scroll-thin flex-1 overflow-y-auto p-2">
          {items[0]?.id.startsWith("n:") && <p className="px-3 pt-3 text-sm text-[var(--ink-2)]">Tidak ada hasil untuk “{term}”.</p>}
          {items.map((it, i) => {
            const head = it.group !== lastGroup ? it.group : null;
            lastGroup = it.group;
            return (
              <div key={it.id}>
                {head && <p className="px-3 pt-2.5 pb-1 text-[10.5px] font-bold tracking-[0.12em] text-[var(--ink-2)] uppercase" style={{ fontFamily: "var(--font-display)" }}>{head}</p>}
                <button type="button" id={`cmd-${i}`} data-idx={i} role="option" aria-selected={i === active}
                  onMouseMove={() => active !== i && setActive(i)} onClick={(e) => choose(it, e.ctrlKey || e.metaKey)}
                  className={clsx("relative flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors", i === active ? "bg-white/70 shadow-[0_6px_18px_-12px_rgba(21,59,89,.5)] dark:bg-white/12" : "hover:bg-white/35 dark:hover:bg-white/5")}>
                  <span className={clsx("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line)] bg-white/50 dark:bg-white/5", i === active ? "text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" : "text-[var(--color-navy-2)] dark:text-[var(--color-academic)]")}>{it.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold"><Highlight text={it.label} q={term} /></span>
                    {it.sub && <span className="block truncate text-[11.5px] text-[var(--ink-2)]">{it.sub}</span>}
                  </span>
                  {it.hint && !touch && <Kbd>{it.hint}</Kbd>}
                  {i === active && (it.editHref || it.recent) && (
                    <span className="flex shrink-0 items-center gap-1">
                      {it.editHref && (
                        <span role="button" tabIndex={-1} onClick={(e) => { e.stopPropagation(); edit(it); }} title="Edit (Shift+Enter)"
                          className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--line)] bg-white/60 px-2 text-[11px] font-semibold hover:bg-white dark:bg-white/10"><Pencil size={12} /> Edit</span>
                      )}
                      <span role="button" tabIndex={-1} onClick={(e) => { e.stopPropagation(); copyLink(it); }} title={`Salin tautan`} aria-label="Salin tautan"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--line)] bg-white/60 hover:bg-white dark:bg-white/10"><Link2 size={12} /></span>
                    </span>
                  )}
                  {i === active && <CornerDownLeft size={14} className="shrink-0 text-[var(--ink-2)]" />}
                </button>
              </div>
            );
          })}
          {term.length >= 2 && !loading && items.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-[var(--ink-2)]">Tidak ada hasil untuk “{term}”.</div>
          )}
          {term.length === 1 && <p className="px-3 pt-2 pb-1 text-[11.5px] text-[var(--ink-2)]">Ketik minimal 2 huruf untuk mencari data.</p>}
        </div>
        <div className="hidden items-center gap-3 border-t border-[var(--line)] px-4 py-2 text-[11px] text-[var(--ink-2)] sm:flex">
          <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> pilih</span>
          <span className="flex items-center gap-1"><Kbd>Enter</Kbd> buka</span>
          <span className="flex items-center gap-1"><Kbd>{mod}</Kbd><Kbd>Enter</Kbd> tab baru</span>
          <span className="flex items-center gap-1"><Kbd>⇧</Kbd><Kbd>Enter</Kbd> edit</span>
          <span className="ml-auto flex items-center gap-1"><Kbd>?</Kbd> semua pintasan</span>
        </div>
      </motion.div>
    </div>
  );
}

function Highlight({ text, q }: { text: string; q: string }) {
  if (!q) return <>{text}</>;
  const words = norm(q).split(/\s+/).filter(Boolean);
  const n = norm(text);
  // NFD-normalising can change length for accented text; only highlight when it doesn't
  if (n.length !== text.length) return <>{text}</>;
  const marks = new Array(text.length).fill(false);
  for (const w of words) { const i = n.indexOf(w); if (i >= 0) for (let j = i; j < i + w.length; j++) marks[j] = true; }
  const out: React.ReactNode[] = [];
  let i = 0;
  while (i < text.length) {
    let j = i;
    while (j < text.length && marks[j] === marks[i]) j++;
    const part = text.slice(i, j);
    out.push(marks[i] ? <span key={i} className="text-[var(--color-gold-dk)] underline decoration-[var(--color-gold)]/60 underline-offset-2 dark:text-[var(--color-gold)]">{part}</span> : part);
    i = j;
  }
  return <>{out}</>;
}

function ShortcutHelp({ onClose }: { onClose: () => void }) {
  const mod = isMac() ? "⌘" : "Ctrl";
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" || e.key === "?") { e.preventDefault(); onClose(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  const groups: [string, [React.ReactNode, string][]][] = [
    ["Umum", [
      [<><Kbd>{mod}</Kbd><Kbd>K</Kbd></>, "Cari & jalankan perintah"],
      [<Kbd key="s">/</Kbd>, "Cari"],
      [<Kbd key="q">?</Kbd>, "Tampilkan pintasan ini"],
      [<Kbd key="e">Esc</Kbd>, "Tutup panel atau formulir"],
    ]],
    ["Data di halaman ini", [
      [<Kbd key="n">N</Kbd>, "Tambah data baru"],
      [<Kbd key="i">I</Kbd>, "Impor dari Excel / CSV"],
      [<Kbd key="e">E</Kbd>, "Edit data yang sedang dibuka"],
    ]],
    ["Pindah halaman", Object.entries(GO).map(([k, v]) => [<><Kbd>G</Kbd><Kbd>{k.toUpperCase()}</Kbd></>, v.label] as [React.ReactNode, string])],
  ];
  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Pintasan keyboard">
      <motion.div className="absolute inset-0 bg-[#0b1724]/30" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-3">
      <motion.div initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} transition={{ duration: 0.22, ease: EASE }}
        className="glass pointer-events-auto max-h-full w-full max-w-[520px] overflow-y-auto rounded-[24px] p-5">
        <div className="mb-3 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/50 text-[var(--color-gold-dk)] dark:bg-white/10 dark:text-[var(--color-gold)]"><Keyboard size={19} /></span>
          <div className="flex-1">
            <h2 className="text-lg font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>Pintasan keyboard</h2>
            <p className="text-xs text-[var(--ink-2)]">Huruf tunggal tidak aktif saat sedang mengetik.</p>
          </div>
          <button className="btn btn-icon btn-sm" onClick={onClose} aria-label="Tutup"><X size={16} /></button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {groups.map(([g, rows]) => (
            <section key={g} className={g === "Umum" ? "sm:col-span-2" : undefined}>
              <h3 className="mb-1.5 text-[10.5px] font-bold tracking-[0.12em] text-[var(--ink-2)] uppercase" style={{ fontFamily: "var(--font-display)" }}>{g}</h3>
              <ul className="space-y-1">
                {rows.map(([keys, label], i) => (
                  <li key={i} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-[13px] odd:bg-white/30 dark:odd:bg-white/5">
                    <span>{label}</span><span className="flex shrink-0 items-center gap-1">{keys}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </motion.div>
      </div>
    </div>
  );
}
