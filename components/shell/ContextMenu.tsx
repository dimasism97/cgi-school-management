"use client";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { SHEET_OUT } from "@/lib/motion";
import clsx from "clsx";
import {
  ArrowLeft, ArrowRight, RotateCw, Plus, Upload, Link2, Printer, MoonStar, PanelLeft, ExternalLink, Copy, Pencil, Trash2,
  MessageCircle, Phone, FileDown, ChevronRight, Search, type LucideIcon,
} from "lucide-react";
import { RES } from "@/lib/resources";
import { useUndoDelete, duplicateHref } from "@/components/data/RecordActions";
import { useToast } from "@/components/glass/Toast";
import { waLink } from "@/components/contact/Contact";

export type CtxItem =
  | { sep: true }
  | { label: string; icon?: LucideIcon; onSelect?: () => void | Promise<unknown>; href?: string; newTab?: boolean; danger?: boolean; confirm?: string; hint?: string; children?: CtxItem[] };

type Ctx = { open: (e: React.MouseEvent | MouseEvent, items: CtxItem[], title?: string, opts?: { only?: boolean }) => void };
const C = createContext<Ctx>({ open: () => {} });
/** Element menus: call open(e, items) from onContextMenu. Page-level items are appended automatically. */
export const useContextMenu = () => useContext(C);

const ID = /^\/([a-z-]+)\/([0-9a-f]{8}-[0-9a-f-]{27})$/i;

export function ContextMenuProvider({ children, onToggleSidebar, onToggleTheme }: { children: React.ReactNode; onToggleSidebar: () => void; onToggleTheme: () => void }) {
  const [menu, setMenu] = useState<{ x: number; y: number; items: CtxItem[]; title?: string; sheet?: boolean } | null>(null);
  const [armed, setArmed] = useState<string | null>(null);
  const [sub, setSub] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const router = useRouter();
  const path = usePathname();
  const toast = useToast();
  const undoDelete = useUndoDelete();

  const copy = useCallback((t: string, what = "Disalin") => { navigator.clipboard.writeText(t).then(() => toast(what)); }, [toast]);

  const pageItems = useCallback((): CtxItem[] => {
    const seg = path.split("/")[1] ?? "";
    const r = RES[seg];
    const items: CtxItem[] = [
      { label: "Kembali", icon: ArrowLeft, onSelect: () => router.back(), hint: "Alt ←" },
      { label: "Maju", icon: ArrowRight, onSelect: () => router.forward() },
      { label: "Muat ulang data", icon: RotateCw, onSelect: () => router.refresh() },
    ];
    if (r) items.push({ sep: true }, { label: `Tambah ${r.singular.toLowerCase()}`, icon: Plus, href: `/${r.key}/new`, hint: "N" }, { label: `Impor ${r.title.toLowerCase()}`, icon: Upload, href: `/${r.key}/impor`, hint: "I" });
    items.push({ sep: true },
      { label: "Cari & perintah", icon: Search, onSelect: () => { window.dispatchEvent(new Event("cgi:search")); }, hint: "Ctrl K" },
      { label: "Salin tautan halaman", icon: Link2, onSelect: () => copy(location.href, "Tautan disalin") },
      { label: "Cetak halaman", icon: Printer, onSelect: () => window.print(), hint: "Ctrl P" },
      { label: "Ganti tema terang/gelap", icon: MoonStar, onSelect: onToggleTheme },
      { label: "Ciutkan / buka sidebar", icon: PanelLeft, onSelect: onToggleSidebar });
    return items;
  }, [path, router, copy, onToggleSidebar, onToggleTheme]);

  /** Menu derived from whatever was right-clicked: links, record rows, phone numbers, selected text */
  const elementItems = useCallback((target: HTMLElement): { items: CtxItem[]; title?: string } => {
    const items: CtxItem[] = [];
    let title: string | undefined;
    const sel = window.getSelection()?.toString().trim();
    if (sel) items.push({ label: "Salin teks terpilih", icon: Copy, onSelect: () => copy(sel) });
    const phoneEl = target.closest<HTMLElement>("[data-ctx-phone]");
    if (phoneEl) {
      const ph = phoneEl.dataset.ctxPhone!;
      items.push({ label: "Chat WhatsApp", icon: MessageCircle, href: waLink(ph), newTab: true },
        { label: "Telepon", icon: Phone, onSelect: () => { location.href = `tel:${ph.replace(/[^\d+]/g, "")}`; } },
        { label: "Salin nomor", icon: Copy, onSelect: () => copy(ph) });
    }
    const linkEl = target.closest<HTMLElement>("a[href^='/'], [data-href]");
    const href = linkEl?.getAttribute("data-href") ?? linkEl?.getAttribute("href");
    if (href && !href.startsWith("/api/")) {
      title = linkEl?.getAttribute("data-ctx-title") ?? (linkEl?.textContent ?? "").trim().slice(0, 48);
      if (items.length) items.push({ sep: true });
      items.push({ label: "Buka", icon: ChevronRight, href }, { label: "Buka di tab baru", icon: ExternalLink, href, newTab: true });
      const m = href.split("?")[0].match(ID);
      if (m && RES[m[1]]) {
        const [, key, id] = m;
        items.push({ label: "Edit", icon: Pencil, href: `/${key}/${id}/edit` });
        if (key === "tagihan") items.push({ label: "Cetak invoice", icon: FileDown, href: `/cetak/invoice/${id}`, newTab: true });
        if (key === "pembayaran") items.push({ label: "Cetak kuitansi", icon: FileDown, href: `/cetak/kuitansi/${id}`, newTab: true });
        if (key === "laporan") items.push({ label: "Cetak laporan", icon: FileDown, href: `/cetak/laporan/${id}`, newTab: true });
        items.push({ label: "Salin tautan", icon: Link2, onSelect: () => copy(location.origin + href, "Tautan disalin") },
          { label: "Hapus", icon: Trash2, danger: true,
            onSelect: () => undoDelete(key, id, () => { if (path === href) router.push(`/${key}`); else router.refresh(); }, linkEl?.getAttribute("data-ctx-title") ?? undefined) });
      } else items.push({ label: "Salin tautan", icon: Link2, onSelect: () => copy(location.origin + href, "Tautan disalin") });
    }
    return { items, title };
  }, [copy, path, router, undoDelete]);

  const openedAt = useRef(0);
  const open = useCallback((e: React.MouseEvent | MouseEvent, extra: CtxItem[], title?: string, opts?: { only?: boolean }) => {
    e.preventDefault(); e.stopPropagation();
    const fromEl = opts?.only ? { items: [] as CtxItem[], title: undefined } : elementItems(e.target as HTMLElement);
    const items = opts?.only ? extra : [...extra, ...(extra.length && fromEl.items.length ? [{ sep: true } as CtxItem] : []), ...fromEl.items, { sep: true } as CtxItem, ...pageItems()];
    setArmed(null); setSub(null);
    openedAt.current = Date.now();
    setMenu({ x: e.clientX, y: e.clientY, items, title: title ?? fromEl.title, sheet: matchMedia("(pointer: coarse) and (max-width: 639px)").matches });
  }, [elementItems, pageItems]);

  // global right-click: native menu stays for text fields, editors, and Shift+right-click
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (e.defaultPrevented || e.shiftKey) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable='true'], .ProseMirror, .sheet-host, [data-native-menu]")) return;
      if (!document.querySelector("[data-app-shell]")) return;
      open(e, []);
    };
    const close = () => setMenu(null);
    // focusing the clicked element can nudge a scroll container; ignore scrolls right after opening
    const onScroll = (e: Event) => { if (Date.now() - openedAt.current < 300 || ref.current?.contains(e.target as Node)) return; setMenu(null); };
    document.addEventListener("contextmenu", h);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", onScroll, true);
    return () => { document.removeEventListener("contextmenu", h); window.removeEventListener("resize", close); window.removeEventListener("scroll", onScroll, true); };
  }, [open]);
  useEffect(() => { setMenu(null); }, [path]);
  useEffect(() => {
    if (!menu) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setMenu(null); };
    window.addEventListener("keydown", k); window.addEventListener("mousedown", down);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("mousedown", down); };
  }, [menu]);
  useLayoutEffect(() => {
    if (!menu || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    setPos({ x: Math.min(menu.x, window.innerWidth - r.width - 8), y: Math.min(menu.y, window.innerHeight - r.height - 8) });
  }, [menu]);

  const act = async (it: Exclude<CtxItem, { sep: true }>, idx: string) => {
    if (it.children) return;
    if (it.confirm && armed !== idx) { setArmed(idx); return; }
    setMenu(null);
    if (it.href) { if (it.newTab) window.open(it.href, "_blank", "noopener"); else router.push(it.href); return; }
    await it.onSelect?.();
  };

  const list = (items: CtxItem[], prefix = "") => items.map((it, i) => {
    if ("sep" in it) return i === 0 || "sep" in (items[i - 1] ?? { sep: true }) ? null : <div key={`s${prefix}${i}`} className="my-1 h-px bg-[var(--line)]" />;
    const idx = `${prefix}${i}`; const Icon = it.icon; const isArmed = armed === idx;
    return (
      <div key={idx} className="relative" onMouseEnter={() => setSub(it.children ? i : null)}>
        <button type="button" role="menuitem" onClick={() => act(it, idx)}
          className={clsx("flex w-full items-center gap-2.5 rounded-xl px-2.5 text-left transition", menu?.sheet ? "min-h-11 py-2 text-[14px]" : "py-1.5 text-[13px]",
            it.danger ? "text-red-600 hover:bg-red-500/10 dark:text-red-400" : "hover:bg-[var(--color-navy)]/8 dark:hover:bg-white/10",
            isArmed && "bg-red-500/15 font-semibold")}>
          {Icon ? <Icon size={15} className="shrink-0 opacity-80" /> : <span className="w-[15px]" />}
          <span className="flex-1 truncate">{isArmed ? it.confirm : it.label}</span>
          {it.hint && <span className="text-[10px] text-[var(--ink-2)]">{it.hint}</span>}
          {it.children && <ChevronRight size={13} className="opacity-60" />}
        </button>
        {it.children && sub === i && (
          <div className="glass absolute top-0 left-full ml-1 w-52 rounded-2xl p-1.5">{list(it.children, `${idx}.`)}</div>
        )}
      </div>
    );
  });

  return (
    <C.Provider value={{ open }}>
      {children}
      <AnimatePresence>
        {menu && menu.sheet && (
          <div key="ctx-sheet" className="fixed inset-0 z-[90]">
            <motion.div className="absolute inset-0 bg-[#0b1724]/30" onClick={() => setMenu(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            {/* phones: long-press opens a bottom sheet that slides up */}
            <motion.div ref={ref} role="menu" initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%", transition: SHEET_OUT }} transition={{ duration: 0.36, ease: [0.32, 0.72, 0, 1] }}
              drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(_, i) => { if (i.offset.y > 80 || i.velocity.y > 550) setMenu(null); }}
              onContextMenu={(e) => e.preventDefault()}
              className="glass absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-[28px] px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <span className="mx-auto mb-2 block h-1.5 w-11 rounded-full bg-[var(--ink-2)]/35" aria-hidden />
              {menu.title && <p className="truncate px-2.5 pb-1.5 text-[11px] font-semibold tracking-wide text-[var(--ink-2)] uppercase">{menu.title}</p>}
              {list(menu.items)}
            </motion.div>
          </div>
        )}
        {menu && !menu.sheet && (
          <motion.div key="ctx-pop" ref={ref} role="menu" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.14, ease: [0.32, 0.72, 0, 1] }} style={{ left: pos.x || menu.x, top: pos.y || menu.y, transformOrigin: "top left" }}
            onContextMenu={(e) => e.preventDefault()}
            className="glass fixed z-[90] w-60 rounded-2xl p-1.5 shadow-2xl">
            {menu.title && <p className="truncate px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-wide text-[var(--ink-2)] uppercase">{menu.title}</p>}
            {list(menu.items)}
            <p className="px-2.5 pt-1 text-[11px] text-[var(--ink-2)]">Shift + klik kanan = menu browser</p>
          </motion.div>
        )}
      </AnimatePresence>
    </C.Provider>
  );
}
