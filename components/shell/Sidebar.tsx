"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import { ChevronsLeft } from "lucide-react";
import clsx from "clsx";
import { Icon } from "@/components/glass/Icon";
import type { NavItem } from "@/lib/resources";

const spring = { type: "spring" as const, stiffness: 340, damping: 34 };

export function Sidebar({ nav, collapsed, onToggle, mobileOpen, onClose }:
  { nav: [string, NavItem[]][]; collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onClose: () => void }) {
  const path = usePathname();
  const active = (href: string) => path === href || path.startsWith(href + "/");
  const body = (isMobile: boolean) => {
    const mini = collapsed && !isMobile;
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
        <nav className="scroll-thin flex-1 space-y-4 overflow-y-auto px-2.5 pb-4">
          {nav.map(([group, items]) => (
            <div key={group}>
              {!mini ? (
                <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ink-2)]/80" style={{ fontFamily: "var(--font-display)" }}>{group}</p>
              ) : <div className="mx-auto mb-1.5 h-px w-6 bg-[var(--line)]" />}
              <ul className="space-y-0.5">
                {items.map((it) => {
                  const on = active(it.href);
                  return (
                    <li key={it.href}>
                      <Link href={it.href} onClick={isMobile ? onClose : undefined} title={mini ? it.label : undefined}
                        className={clsx("group relative flex h-9 items-center gap-3 rounded-xl px-3 text-[13.5px] transition-colors",
                          mini && "justify-center px-0", on ? "font-semibold text-[var(--color-navy)] dark:text-white" : "text-[var(--ink-2)] hover:text-[var(--ink)]")}>
                        {on && (
                          <motion.span layoutId={isMobile ? "nav-pill-m" : "nav-pill"} transition={spring}
                            className="absolute inset-0 rounded-xl border border-white/70 bg-white/70 shadow-[0_6px_18px_-10px_rgba(21,59,89,.45)] dark:border-white/15 dark:bg-white/12" />
                        )}
                        <Icon name={it.icon} size={18} className={clsx("relative shrink-0", on && "text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]")} />
                        {!mini && <span className="relative truncate">{it.label}</span>}
                      </Link>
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
      <motion.aside animate={{ width: collapsed ? 76 : 264 }} transition={spring}
        className="glass glass-refract fixed inset-y-3 left-3 z-40 hidden overflow-hidden rounded-[26px] lg:block">
        {body(false)}
      </motion.aside>
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/25 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
            <motion.aside initial={{ x: "-110%" }} animate={{ x: 0 }} exit={{ x: "-110%" }} transition={spring}
              className="glass fixed inset-y-3 left-3 z-50 w-[272px] overflow-hidden rounded-[26px] lg:hidden">
              {body(true)}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
