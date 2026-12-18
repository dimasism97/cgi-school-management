"use client";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Menu, Moon, Sun, LogOut, KeyRound } from "lucide-react";
import Link from "next/link";
import { Sidebar } from "./Sidebar";
import { Breadcrumbs } from "./Breadcrumbs";
import { StackView } from "./StackView";
import { CrumbProvider } from "./Crumbs";
import { ToastProvider } from "@/components/glass/Toast";
import { ContextMenuProvider } from "./ContextMenu";
import { NotificationBell } from "./Notifications";
import type { NavItem } from "@/lib/resources";

const spring = { type: "spring" as const, stiffness: 340, damping: 34 };

export function Shell({ nav, user, children, signOut, sheet }:
  { nav: [string, NavItem[]][]; user: { name: string; role: string; title: string | null }; children: React.ReactNode; signOut: () => Promise<void>; sheet?: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [dark, setDark] = useState(false);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    setCollapsed(localStorage.getItem("cgi-sidebar") === "1");
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  const toggle = () => setCollapsed((c) => { localStorage.setItem("cgi-sidebar", c ? "0" : "1"); return !c; });
  const toggleTheme = () => {
    const d = !dark; setDark(d);
    document.documentElement.classList.toggle("dark", d);
    localStorage.setItem("cgi-theme", d ? "dark" : "light");
  };
  const initials = user.name.split(" ").map((x) => x[0]).slice(0, 2).join("");
  return (
    <ToastProvider>
      <ContextMenuProvider onToggleSidebar={toggle} onToggleTheme={toggleTheme}>
      <CrumbProvider>
        <Sidebar nav={nav} collapsed={collapsed} onToggle={toggle} mobileOpen={mobile} onClose={() => setMobile(false)} />
        <div data-app-shell className={`min-h-screen transition-[padding] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${collapsed ? "lg:pl-[100px]" : "lg:pl-[288px]"}`}>
          <header className="sticky top-0 z-30 px-3 pt-3 lg:pr-3 lg:pl-0">
            <div className="glass flex h-14 items-center gap-2 rounded-[22px] px-2.5">
              <button className="btn btn-icon btn-sm lg:hidden" onClick={() => setMobile(true)} aria-label="Menu"><Menu size={16} /></button>
              <div className="min-w-0 flex-1"><Breadcrumbs /></div>
              <NotificationBell />
              <button className="btn btn-icon btn-sm" onClick={toggleTheme} aria-label="Ganti tema">{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
              <div className="relative">
                <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 transition hover:bg-white/40 dark:hover:bg-white/10" aria-haspopup="menu" aria-expanded={menu}>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-navy)] text-xs font-bold text-white">{initials}</span>
                  <span className="hidden text-left leading-tight sm:block">
                    <span className="block text-[13px] font-semibold">{user.name}</span>
                    <span className="block text-[11px] text-[var(--ink-2)]">{user.title ?? user.role}</span>
                  </span>
                </button>
                {menu && (
                  <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring}
                    className="glass absolute right-0 mt-2 w-56 rounded-2xl p-1.5 text-sm" role="menu" onMouseLeave={() => setMenu(false)}>
                    <Link href="/pengaturan" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 hover:bg-white/50 dark:hover:bg-white/10"><KeyRound size={15} /> Profil & password</Link>
                    <form action={signOut}><button className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-red-600 hover:bg-white/50 dark:hover:bg-white/10"><LogOut size={15} /> Keluar</button></form>
                  </motion.div>
                )}
              </div>
            </div>
          </header>
          <main className="px-3 pt-4 pb-10 lg:pr-3 lg:pl-0">
            <StackView>{children}</StackView>
          </main>
        </div>
        {sheet}
      </CrumbProvider>
      </ContextMenuProvider>
    </ToastProvider>
  );
}
