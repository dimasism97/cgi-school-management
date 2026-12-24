"use client";
import { Avatar } from "@/components/files/Avatar";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { Moon, Sun, LogOut, KeyRound, Search, Keyboard, ChevronLeft, Palette, Menu, History } from "lucide-react";
import Link from "next/link";
import { Sidebar } from "./Sidebar";
import { Breadcrumbs, useCrumbs } from "./Breadcrumbs";
import { StackView } from "./StackView";
import { CrumbProvider } from "./Crumbs";
import { ToastProvider } from "@/components/glass/Toast";
import { ContextMenuProvider } from "./ContextMenu";
import { NotificationBell } from "./Notifications";
import { CommandProvider, Kbd, isMac } from "./CommandPalette";
import { BottomNav, BottomBarProvider } from "./BottomNav";
import { PrefsProvider, usePrefs, useMediaNow } from "@/lib/prefs";
import { useHold, holdRingStyle } from "@/lib/hold";
import { setMorphOrigin } from "@/lib/morph";
import { ShellEffects } from "./ShellEffects";
import { ConfirmHost } from "@/components/glass/Confirm";
import type { NavItem } from "@/lib/resources";

const spring = { type: "spring" as const, stiffness: 340, damping: 34 };
type ShellProps = { nav: [string, NavItem[]][]; perms: Record<string, { read: boolean; write: boolean }>; user: { name: string; role: string; roleKey: string; title: string | null; avatar?: string | null }; children: React.ReactNode; signOut: () => Promise<void>; sheet?: React.ReactNode };

export function Shell(props: ShellProps) {
  return <PrefsProvider><ShellInner {...props} /></PrefsProvider>;
}

/** Hides header and bottom nav while scrolling down, brings them back on a small scroll up. */
function useScrollBars(enabled: boolean) {
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const last = useRef(0);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = window.scrollY;
        const d = y - last.current;
        setScrolled(y > 56);
        // locked page (sheet / dialog open) or near the top: always show
        if (!enabled || y < 96 || document.body.style.overflow === "hidden") setHidden(false);
        else if (d > 8) setHidden(true);
        else if (d < -6) setHidden(false);
        if (Math.abs(d) > 6 || y < 96) last.current = y;
      });
    };
    window.addEventListener("scroll", on, { passive: true });
    on();
    return () => { window.removeEventListener("scroll", on); cancelAnimationFrame(raf); };
  }, [enabled]);
  useEffect(() => { document.documentElement.style.setProperty("--hdr", hidden ? "var(--sat)" : "calc(56px + var(--hdr-pt))"); }, [hidden]);
  return { hidden, scrolled };
}

/** Back: browser history when we navigated inside the app, otherwise the parent page. */
const hist = { depth: 0, goingBack: false };
function useBack() {
  const router = useRouter();
  const path = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (hist.goingBack) { hist.depth = Math.max(0, hist.depth - 1); hist.goingBack = false; } else hist.depth++;
  }, [path]);
  return () => {
    if (hist.depth > 0) { hist.goingBack = true; router.back(); return; }
    const segs = path.split("/").filter(Boolean);
    router.push(segs.length > 1 ? "/" + segs.slice(0, -1).join("/") : "/dashboard");
  };
}

function ShellInner({ nav, perms, user, children, signOut, sheet }: ShellProps) {
  const { prefs } = usePrefs();
  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [dark, setDark] = useState(false);
  const [menu, setMenu] = useState(false);
  const [mod, setMod] = useState("Ctrl");
  const menuRef = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const crumbs = useCrumbs();
  const back = useBack();
  const { hidden, scrolled } = useScrollBars(prefs.collapseBars);
  useEffect(() => {
    setMod(isMac() ? "⌘" : "Ctrl");
    setCollapsed(localStorage.getItem("cgi-sidebar") === "1");
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  // avatar menu: close on outside tap / Esc / navigation (it used to close only on mouse leave)
  useEffect(() => {
    if (!menu) return;
    const down = (e: PointerEvent) => { if (!menuRef.current?.contains(e.target as Node)) setMenu(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("pointerdown", down); window.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); window.removeEventListener("keydown", key); };
  }, [menu]);
  useEffect(() => setMenu(false), [path]);

  const toggle = () => setCollapsed((c) => { localStorage.setItem("cgi-sidebar", c ? "0" : "1"); return !c; });
  const toggleTheme = () => {
    const d = !dark; setDark(d);
    document.documentElement.classList.toggle("dark", d);
    localStorage.setItem("cgi-theme", d ? "dark" : "light");
  };
  // phone drawer pushes the page aside (styles in globals.css: html[data-drawer])
  const wide = useMediaNow("(min-width: 1024px)");
  useEffect(() => { if (wide) setMobile(false); }, [wide]);
  useEffect(() => {
    const el = document.documentElement;
    if (!mobile) return;
    el.style.setProperty("--push-oy", `${window.scrollY + window.innerHeight / 2}px`);
    el.setAttribute("data-drawer", "");
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setMobile(false); };
    window.addEventListener("keydown", k);
    return () => { el.removeAttribute("data-drawer"); document.body.style.overflow = prev; window.removeEventListener("keydown", k); };
  }, [mobile]);
  useEffect(() => setMobile(false), [path]);
  const isHome = path === "/" || path === "/dashboard";
  const title = crumbs.at(-1)?.label ?? "";
  const sbw = collapsed ? 76 : prefs.sidebarWidth;
  // search button: tap = palette (grows out of the button), hold = voice search
  const searchFrom = (el: HTMLElement, ev: string) => { setMorphOrigin(el.getBoundingClientRect(), { id: "palette" }); window.dispatchEvent(new Event(ev)); };
  const searchBtn = useRef<HTMLButtonElement>(null);
  const searchHold = useHold(() => { if (searchBtn.current) searchFrom(searchBtn.current, "cgi:voice"); });
  const pillBtn = useRef<HTMLButtonElement>(null);
  const pillHold = useHold(() => { if (pillBtn.current) searchFrom(pillBtn.current, "cgi:voice"); });

  return (
    <ToastProvider>
      <ContextMenuProvider onToggleSidebar={toggle} onToggleTheme={toggleTheme}>
      <CommandProvider nav={nav} perms={perms} onToggleTheme={toggleTheme} onToggleSidebar={toggle} signOut={signOut}>
      <CrumbProvider>
      <BottomBarProvider>
        <ShellEffects />
        <ConfirmHost />
        <Sidebar nav={nav} collapsed={collapsed} onToggle={toggle} mobileOpen={mobile} onClose={() => setMobile(false)} />
        <div data-app-shell className="min-h-screen lg:pl-[var(--sbw)]"
          style={{ "--sbw": `${sbw + 24}px` } as React.CSSProperties}>
          {/* page content fades out behind the status bar and the gap above the header; stays put while the header is collapsed */}
          <div data-statusfade aria-hidden className="pointer-events-none sticky top-0 z-[29] h-0 print:hidden">
            <div className={clsx("absolute inset-x-0 top-0 transition-[opacity,height] duration-300", scrolled ? "opacity-100" : "opacity-0", hidden ? "h-[calc(var(--sat)*1.15)]" : "h-[calc(var(--hdr-pt)+14px)]")}
              style={{ background: "linear-gradient(to bottom, var(--bg-1) calc(100% - 18px), transparent)" }} />
          </div>
          <header className={clsx("sticky top-0 z-30 px-3 pt-[var(--hdr-pt)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] lg:pr-3 lg:pl-0 print:hidden", hidden && "-translate-y-[calc(100%+28px)]")}>
            <div className="glass orn flex h-14 items-center gap-2 rounded-full px-2.5">
              {/* phones: back (every page but Beranda) + ☰ · a wide search pill that gives way to the page title once it scrolls away */}
              <div className="flex min-w-0 flex-1 items-center gap-1.5 md:hidden">
                {!isHome && <button onClick={back} className="btn btn-icon btn-sm shrink-0" aria-label="Kembali"><ChevronLeft size={19} /></button>}
                <button onClick={() => setMobile(true)} className="btn btn-icon btn-sm shrink-0" aria-label="Buka menu" aria-expanded={mobile}><Menu size={18} /></button>
                <div className="relative h-10 min-w-0 flex-1">
                  <motion.button ref={pillBtn} {...pillHold.bind} onClick={(e) => searchFrom(e.currentTarget, "cgi:search")} data-search-btn
                    initial={false} animate={{ opacity: scrolled ? 0 : 1, y: scrolled ? -8 : 0 }} transition={{ duration: 0.22 }}
                    aria-label="Cari — tahan untuk cari dengan suara" tabIndex={scrolled ? -1 : 0}
                    className={clsx("absolute inset-0 flex items-center gap-2 rounded-full border border-[var(--line)] bg-white/45 px-3.5 text-left text-[13.5px] text-[var(--ink-2)] dark:bg-white/[.06]", scrolled && "pointer-events-none")}>
                    {pillHold.progress > 0 && <span aria-hidden className="pointer-events-none absolute -inset-1 rounded-full" style={holdRingStyle(pillHold.progress)} />}
                    <Search size={16} className="shrink-0" /><span className="truncate">Cari siswa, tagihan, menu…</span>
                  </motion.button>
                  <motion.p initial={false} animate={{ opacity: scrolled ? 1 : 0, y: scrolled ? 0 : 8 }} transition={{ duration: 0.22 }} aria-hidden={!scrolled}
                    className={clsx("absolute inset-0 flex items-center truncate px-1 text-[16px] font-bold text-[var(--color-navy)] dark:text-white", !scrolled && "pointer-events-none")} style={{ fontFamily: "var(--font-display)" }}>
                    <span className="truncate">{title}</span>
                  </motion.p>
                </div>
                <motion.div initial={false} animate={{ width: scrolled ? 36 : 0, opacity: scrolled ? 1 : 0 }} transition={{ duration: 0.22 }} className="shrink-0 overflow-visible">
                  <button tabIndex={scrolled ? 0 : -1} onClick={(e) => searchFrom(e.currentTarget, "cgi:search")} aria-label="Cari" className={clsx("btn btn-icon btn-sm", !scrolled && "pointer-events-none")}><Search size={16} /></button>
                </motion.div>
              </div>
              {!isHome && <button onClick={back} className="btn btn-icon btn-sm hidden shrink-0 md:inline-flex lg:hidden" aria-label="Kembali"><ChevronLeft size={19} /></button>}
              <button onClick={() => setMobile(true)} className="btn btn-icon btn-sm hidden shrink-0 md:inline-flex lg:hidden" aria-label="Buka menu"><Menu size={18} /></button>
              <div className="hidden min-w-0 flex-1 md:block"><Breadcrumbs /></div>
              <button ref={searchBtn} {...searchHold.bind} onClick={(e) => searchFrom(e.currentTarget, "cgi:search")} aria-label="Cari (Ctrl K) — tahan untuk cari dengan suara" title={`Cari & perintah (${mod} K) · tahan = suara`} data-search-btn
                className="btn btn-icon btn-sm relative hidden md:inline-flex md:!w-auto md:min-w-52 md:justify-start md:gap-2 md:!px-3 md:!font-normal md:text-[var(--ink-2)]">
                {searchHold.progress > 0 && <span aria-hidden className="pointer-events-none absolute -inset-1 rounded-full" style={holdRingStyle(searchHold.progress)} />}
                <Search size={16} /><span className="hidden flex-1 text-left md:inline">Cari…</span>
                <span className="hidden items-center gap-0.5 md:flex"><Kbd>{mod}</Kbd><Kbd>K</Kbd></span>
              </button>
              <NotificationBell />
              <button className="btn btn-icon btn-sm hidden lg:inline-flex" onClick={toggleTheme} aria-label="Ganti tema">{dark ? <Sun size={16} /> : <Moon size={16} />}</button>
              <div className="relative hidden lg:block" ref={menuRef}>
                <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2 rounded-full py-1 pr-1 pl-1 transition hover:bg-white/40 sm:pr-3 dark:hover:bg-white/10" aria-haspopup="menu" aria-expanded={menu} aria-label="Menu akun">
                  <Avatar path={user.avatar} name={user.name} size={32} tint={false} />
                  <span className="hidden text-left leading-tight lg:block">
                    <span className="block text-[13px] font-semibold">{user.name}</span>
                    <span className="block text-[11px] text-[var(--ink-2)]">{user.title ?? user.role}</span>
                  </span>
                </button>
                <AnimatePresence>
                  {menu && (
                    <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.98 }} transition={spring}
                      style={{ transformOrigin: "top right" }} className="glass orn absolute right-0 mt-3 w-60 rounded-[22px] p-1.5 text-sm" role="menu">
                      <div className="px-3 pt-1.5 pb-2 lg:hidden"><p className="truncate font-semibold">{user.name}</p><p className="truncate text-xs text-[var(--ink-2)]">{user.title ?? user.role}</p></div>
                      <Link href="/pengaturan" role="menuitem" className="flex items-center gap-2 rounded-xl px-3 py-2.5 hover:bg-white/50 dark:hover:bg-white/10"><KeyRound size={15} /> Profil & password</Link>
                      <Link href="/pengaturan?tab=tampilan" role="menuitem" className="flex items-center gap-2 rounded-xl px-3 py-2.5 hover:bg-white/50 dark:hover:bg-white/10"><Palette size={15} /> Tampilan</Link>
                      <Link href="/aktivitas?orang=saya" role="menuitem" className="flex items-center gap-2 rounded-xl px-3 py-2.5 hover:bg-white/50 dark:hover:bg-white/10"><History size={15} /> Aktivitas saya</Link>
                      <button role="menuitem" onClick={() => { setMenu(false); toggleTheme(); }} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left hover:bg-white/50 sm:hidden dark:hover:bg-white/10">{dark ? <Sun size={15} /> : <Moon size={15} />} Tema {dark ? "terang" : "gelap"}</button>
                      <button role="menuitem" onClick={() => { setMenu(false); window.dispatchEvent(new Event("cgi:shortcuts")); }} className="hidden w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left hover:bg-white/50 sm:flex dark:hover:bg-white/10"><Keyboard size={15} /> Pintasan keyboard <span className="ml-auto"><Kbd>?</Kbd></span></button>
                      <form action={signOut}><button role="menuitem" className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-red-600 hover:bg-white/50 dark:hover:bg-white/10"><LogOut size={15} /> Keluar</button></form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </header>
          <main className="px-3 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pt-3 lg:pr-3 lg:pb-3 lg:pl-0">
            <div className="win"><StackView>{children}</StackView></div>
          </main>
        </div>
        <BottomNav nav={nav} perms={perms} hidden={hidden} user={user} dark={dark} onToggleTheme={toggleTheme} signOut={signOut} onMenu={() => setMobile(true)} onSearch={() => window.dispatchEvent(new Event("cgi:search"))} />
        {sheet}
      </BottomBarProvider>
      </CrumbProvider>
      </CommandProvider>
      </ContextMenuProvider>
    </ToastProvider>
  );
}
