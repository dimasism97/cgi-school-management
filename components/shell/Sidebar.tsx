"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { ChevronsLeft, Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePrefs, haptic } from "@/lib/prefs";
import clsx from "clsx";
import { Icon } from "@/components/glass/Icon";
import type { NavItem } from "@/lib/resources";

const spring = { type: "spring" as const, stiffness: 340, damping: 34 };

export function Sidebar({ nav, collapsed, onToggle, mobileOpen, onClose }:
  { nav: [string, NavItem[]][]; collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onClose: () => void }) {
  const path = usePathname();
  const active = (href: string) => path === href || path.startsWith(href + "/");
  const { prefs, set } = usePrefs();
  const width = Math.min(360, Math.max(220, prefs.sidebarWidth || 264));
  const [resizing, setResizing] = useState(false);
  const raf = useRef(0);
  // collapsed: rest the pointer on it (or tab into it) and it opens over the page, without moving the page
  const [look, setLook] = useState(false);
  const wait = useRef(0);
  const lookAt = (on: boolean, ms: number) => { clearTimeout(wait.current); wait.current = window.setTimeout(() => setLook(on), ms); };
  useEffect(() => { setLook(false); return () => clearTimeout(wait.current); }, [collapsed, path]);
  const small = collapsed && !look;
  const startResize = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const x0 = e.clientX, w0 = width;
    setResizing(true);
    document.body.style.cursor = "col-resize"; document.body.style.userSelect = "none";
    const mv = (ev: PointerEvent) => {
      cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(() => set("sidebarWidth", Math.round(Math.min(360, Math.max(220, w0 + ev.clientX - x0)))));
    };
    const up = () => {
      window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up);
      document.body.style.cursor = ""; document.body.style.userSelect = ""; setResizing(false);
    };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  const favs = prefs.favorites ?? [];
  const toggleFav = (href: string) => { haptic(6); set("favorites", favs.includes(href) ? favs.filter((h) => h !== href) : [...favs, href].slice(-8)); };
  const allItems = nav.flatMap(([, items]) => items);
  const favItems = favs.map((h) => allItems.find((it) => it.href === h)).filter((x): x is NavItem => !!x);
  const groups: [string, NavItem[]][] = favItems.length ? [["Favorit", favItems], ...nav] : nav;
  const body = (isMobile: boolean) => {
    const mini = small && !isMobile;
    return (
      <div className="flex h-full flex-col">
        <div className={clsx("flex items-center gap-3 px-4 pt-5 pb-4", mini && "justify-center px-0")}>
          <img src="/brand/icon_color.png" alt="" className="h-8 w-auto dark:hidden" />
          <img src="/brand/icon_white.png" alt="" className="hidden h-8 w-auto dark:block" />
          <AnimatePresence initial={false}>
            {!mini && (
              <motion.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: 0.2 }} className="min-w-0 leading-tight">
                <p className="truncate text-[13px] font-extrabold tracking-wide text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>CGI School</p>
                <p className="truncate text-[11px] text-[var(--ink-2)]">Management System</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <nav className="scroll-thin flex flex-1 flex-col gap-[var(--sp-navsec)] overflow-y-auto px-2.5 pb-4">
          {groups.map(([group, items]) => (
            <div key={group}>
              {!mini ? (
                <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--ink-2)]" style={{ fontFamily: "var(--font-display)" }}>{group}</p>
              ) : <div className="mx-auto mb-1.5 h-px w-6 bg-[var(--line)]" />}
              <ul className="space-y-0.5">
                {items.map((it) => {
                  const on = active(it.href);
                  const fav = favs.includes(it.href);
                  return (
                    <li key={it.href} className="group/item relative">
                      <Link href={it.href} onClick={isMobile ? onClose : undefined} title={mini ? it.label : undefined}
                        data-gaze className={clsx("group relative flex h-[var(--sp-nav)] items-center gap-3 rounded-full px-3 text-[13.5px] transition-colors",
                          mini && "justify-center px-0", !mini && !isMobile && "pr-8", on ? "font-semibold text-[var(--color-navy)] dark:text-white" : "text-[var(--ink-2)] hover:text-[var(--ink)]")}>
                        {on && (
                          <motion.span layoutId={group === "Favorit" ? undefined : isMobile ? "nav-pill-m" : "nav-pill"} transition={spring}
                            className="sel absolute inset-0 rounded-full" />
                        )}
                        <Icon name={it.icon} size={18} className={clsx("relative shrink-0", on && "text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]")} />
                        {!mini && <span className="relative truncate">{it.label}</span>}
                      </Link>
                      {!mini && !isMobile && (
                        <button type="button" onClick={() => toggleFav(it.href)} aria-label={fav ? `Lepas ${it.label} dari favorit` : `Sematkan ${it.label} ke favorit`} title={fav ? "Lepas dari favorit" : "Sematkan ke favorit"}
                          className={clsx("absolute top-1/2 right-1.5 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-lg transition-opacity hover:bg-white/60 dark:hover:bg-white/10",
                            fav && group === "Favorit" ? "opacity-0 group-hover/item:opacity-100" : fav ? "opacity-50 group-hover/item:opacity-100" : "opacity-0 group-hover/item:opacity-70 focus-visible:opacity-100")}>
                          <Star size={13} className={fav ? "fill-[var(--color-gold)] text-[var(--color-gold)]" : ""} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        {!isMobile && (
          <button onClick={onToggle} className="m-2.5 flex h-9 items-center justify-center gap-2 rounded-xl text-xs text-[var(--ink-2)] transition hover:bg-white/50 dark:hover:bg-white/10" aria-label={collapsed ? "Buka sidebar" : "Ciutkan sidebar"}>
            <motion.span animate={{ rotate: collapsed ? 180 : 0 }} transition={spring}><ChevronsLeft size={16} /></motion.span>
            {!collapsed && "Ciutkan"}
          </button>
        )}
      </div>
    );
  };
  return (
    <>
      <motion.aside animate={{ width: small ? 76 : width, borderRadius: small ? 38 : 32 }} transition={resizing ? { duration: 0 } : spring}
        onMouseEnter={() => collapsed && lookAt(true, 140)} onMouseLeave={() => lookAt(false, 220)}
        onFocus={(e) => { if (collapsed && e.target.matches(":focus-visible")) lookAt(true, 0); }} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) lookAt(false, 0); }}
        className="glass orn fixed inset-y-3 left-3 z-40 hidden overflow-hidden lg:block">
        {body(false)}
        {!collapsed && (
          <div role="separator" aria-orientation="vertical" aria-label="Ubah lebar sidebar" aria-valuenow={width} aria-valuemin={220} aria-valuemax={360} tabIndex={0}
            onPointerDown={startResize} onDoubleClick={() => set("sidebarWidth", 264)}
            onKeyDown={(e) => { if (e.key === "ArrowLeft") set("sidebarWidth", Math.max(220, width - 16)); if (e.key === "ArrowRight") set("sidebarWidth", Math.min(360, width + 16)); }}
            title="Seret untuk mengubah lebar · klik dua kali untuk bawaan"
            className={clsx("absolute inset-y-6 right-0 w-1.5 cursor-col-resize rounded-full transition-colors hover:bg-[var(--color-gold)]/50 focus-visible:bg-[var(--color-gold)]/60", resizing && "bg-[var(--color-gold)]/60")} />
        )}
      </motion.aside>
      <AnimatePresence>
        {mobileOpen && (
          <>
            {/* dims + lightly blurs the pushed-aside page; tap it (or swipe the menu left) to close */}
            <motion.div data-drawer-dim className="fixed inset-0 z-40 bg-[#0b1724]/25 backdrop-blur-[3px] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }} onClick={onClose} />
            <motion.aside data-panel initial={{ x: "-105%" }} animate={{ x: 0 }} exit={{ x: "-105%" }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
              drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0.7, right: 0 }} onDragEnd={(_, i) => { if (i.offset.x < -70 || i.velocity.x < -500) onClose(); }}
              role="dialog" aria-modal="true" aria-label="Menu"
              className="glass orn fixed top-[max(0.75rem,calc(var(--sat)+4px))] bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 z-50 w-[min(74vw,288px)] overflow-hidden rounded-[32px] lg:hidden">
              {body(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
