"use client";
import { Switch } from "@/components/glass/Switch";
import { Avatar } from "@/components/files/Avatar";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SHEET_OUT } from "@/lib/motion";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { Plus, Search, Upload, LayoutGrid, Briefcase, BookOpen, Wallet, FolderOpen, Target, Settings, ListTodo, LayoutDashboard, UserRound, KeyRound, Palette, Moon, Sun, LogOut, Keyboard, Menu, ChevronRight, History, type LucideIcon } from "lucide-react";
import { BottomSheet } from "./BottomSheet";
import { todoBadge } from "@/app/(console)/todo/actions";
import { Icon } from "@/components/glass/Icon";
import { RES, type NavItem } from "@/lib/resources";
import { usePrefs, haptic, useMediaNow } from "@/lib/prefs";
import { useHold, holdRingStyle } from "@/lib/hold";
import { setMorphOrigin } from "@/lib/morph";

type Perms = Record<string, { read: boolean; write: boolean }>;
const spring = { type: "spring" as const, stiffness: 340, damping: 34 };
const EASE = [0.32, 0.72, 0, 1] as const;

/** Group shown in the second tab, per role (Pengaturan → Tampilan can override it). */
const ROLE_HUB: Record<string, string> = {
  pimpinan: "Operasional", operasional: "Operasional", manager: "Operasional",
  akademik: "Akademik", admin_akademik: "Akademik", pendidik: "Akademik", admin_keuangan: "Keuangan",
};
const HUB_ICON: Record<string, LucideIcon> = { Utama: LayoutGrid, Operasional: Briefcase, Akademik: BookOpen, Keuangan: Wallet, Administrasi: FolderOpen, Mutu: Target, Pengaturan: Settings };
/** Modules offered in the "+" sheet, most used first */
const QUICK = ["ppdb", "siswa", "jadwal", "tagihan", "kas", "insiden", "keluhan", "surat", "pendidik", "nilai", "portofolio", "inventaris"];
const SHORT: Record<string, string> = { ppdb: "Calon siswa", jadwal: "Sesi", kas: "Transaksi kas", nilai: "Nilai", inventaris: "Barang" };

/* ---------- detail pages can swap the tabs for their own action bar ---------- */
type BarCtx = { slot: HTMLElement | null; setSlot: (e: HTMLElement | null) => void; count: number; setCount: (f: (n: number) => number) => void };
const BarC = createContext<BarCtx>({ slot: null, setSlot: () => {}, count: 0, setCount: () => {} });
export function BottomBarProvider({ children }: { children: React.ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [count, setCount] = useState(0);
  return <BarC.Provider value={{ slot, setSlot, count, setCount }}>{children}</BarC.Provider>;
}
/** Phone-only actions shown in place of the bottom tabs while this page is open (e.g. Edit · WhatsApp · ⋯). */
export function BottomActions({ children }: { children: React.ReactNode }) {
  const { slot, setCount } = useContext(BarC);
  useEffect(() => { setCount((n) => n + 1); return () => setCount((n) => n - 1); }, [setCount]);
  return slot ? createPortal(children, slot) : null;
}

const tabCls = (on: boolean) => clsx("relative flex select-none flex-col items-center justify-center gap-0.5 rounded-2xl text-[10.5px] font-semibold tracking-[-0.01em] transition-colors", on ? "text-[var(--color-navy)] dark:text-white" : "text-[var(--ink-2)]");
function Pill({ on }: { on: boolean }) {
  return on ? <motion.span layoutId="bnav-pill" transition={spring} className="sel absolute inset-x-0 inset-y-1.5 rounded-[24px]" /> : null;
}
function TabIcon({ I, on, badge }: { I: LucideIcon; on: boolean; badge?: number }) {
  return (
    <span className="relative">
      <I size={20} className={clsx(on && "text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]")} />
      {!!badge && <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--color-gold)] px-1 text-[9.5px] font-bold leading-none text-[#1d1405] ring-2 ring-white/80 dark:ring-[#132232]">{badge > 99 ? "99+" : badge}</span>}
    </span>
  );
}

type User = { name: string; role: string; roleKey: string; title: string | null; avatar?: string | null };

/** Phone/tablet bottom bar: Beranda · role group (sheet) · + · To Do · Akun. */
export function BottomNav({ nav, perms, hidden, user, dark, onToggleTheme, signOut, onMenu, onSearch }:
  { nav: [string, NavItem[]][]; perms: Perms; hidden: boolean; user: User; dark: boolean; onToggleTheme: () => void; signOut: () => Promise<void>; onMenu: () => void; onSearch: () => void }) {
  const path = usePathname();
  const { prefs, set } = usePrefs();
  const bar = useContext(BarC);
  const small = useMediaNow("(max-width: 1023px)");
  const [add, setAdd] = useState(false);
  const [fan, setFan] = useState(false);
  const [hub, setHub] = useState(false);
  const [view, setView] = useState<string | null>(null);
  const [acct, setAcct] = useState(false);
  const [badge, setBadge] = useState(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => { setAdd(false); setFan(false); setHub(false); setAcct(false); }, [path]);
  useEffect(() => {
    if (!add && !fan) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setAdd(false); setFan(false); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [add, fan]);

  // To Do badge: refreshed on navigation (at most every 30 s, always after leaving /todo) and when the app comes back
  const lastFetch = useRef({ at: 0, path: "" });
  useEffect(() => {
    if (!small) return;
    const run = (force: boolean) => {
      const l = lastFetch.current;
      if (!force && Date.now() - l.at < 30_000) return;
      l.at = Date.now();
      todoBadge().then(setBadge).catch(() => {});
    };
    run(lastFetch.current.path.startsWith("/todo") && !path.startsWith("/todo"));
    lastFetch.current.path = path;
    const vis = () => { if (document.visibilityState === "visible") run(false); };
    document.addEventListener("visibilitychange", vis);
    return () => document.removeEventListener("visibilitychange", vis);
  }, [path, small]);

  const items = useMemo(() => nav.flatMap(([, it]) => it), [nav]);
  const byHref = useMemo(() => new Map(items.map((i) => [i.href, i])), [items]);
  const groups = useMemo(() => nav.filter(([g]) => g !== "Utama" && g !== "Pengaturan"), [nav]);
  const hubGroup = useMemo(() => {
    const want = prefs.hubGroup || ROLE_HUB[user.roleKey] || "Operasional";
    return (groups.find(([g]) => g === want) ?? groups[0] ?? nav[0])?.[0] ?? "Utama";
  }, [prefs.hubGroup, user.roleKey, groups, nav]);
  const shown = view ?? hubGroup;
  const shownItems = nav.find(([g]) => g === shown)?.[1] ?? [];
  const hubItems = nav.find(([g]) => g === hubGroup)?.[1] ?? [];
  const quick = useMemo(() => QUICK.map((k) => RES[k]).filter((r) => r && perms[r.module]?.write && byHref.has(`/${r.key}`)), [perms, byHref]);
  const favs = useMemo(() => {
    const f = prefs.quickFavs.map((k) => quick.find((r) => r.key === k)).filter(Boolean) as typeof quick;
    return (f.length ? f : quick).slice(0, 4);
  }, [prefs.quickFavs, quick]);
  const seg = path.split("/")[1] ?? "";
  const here = RES[seg] && perms[RES[seg].module]?.write ? RES[seg] : undefined;
  const active = (href: string) => path === href || path.startsWith(href + "/");
  const hubOn = hubItems.some((it) => active(it.href));
  const hasActions = bar.count > 0;
  const compact = prefs.navSize === "compact";
  const HubI = HUB_ICON[hubGroup] ?? LayoutGrid;

  const plus = useHold(() => { if (favs.length) setFan(true); }, 450);
  const openAdd = () => { haptic(); setAdd(true); };
  const toggleFav = (key: string) => {
    const cur = prefs.quickFavs.length ? prefs.quickFavs : favs.map((f) => f.key);
    set("quickFavs", cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key].slice(-4));
  };
  const row = "flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-[14px] font-semibold active:bg-white/60 dark:active:bg-white/10";

  return (
    <>
      <nav data-bnav aria-label="Navigasi utama" className={clsx("fixed inset-x-0 bottom-0 z-30 px-[min(var(--sp-page),16px)] pb-[max(0.6rem,env(safe-area-inset-bottom))] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] lg:hidden print:hidden", hidden && !hasActions && "translate-y-[calc(100%+12px)]")}>
        <div className={clsx("glass orn relative mx-auto max-w-md rounded-full px-2", compact ? "h-14" : "h-16")}>
          {/* page action bar (detail pages) */}
          <div ref={bar.setSlot} className={clsx("absolute inset-0 items-center gap-1.5 px-2", hasActions ? "flex" : "hidden")} />
          <div className={clsx("grid h-full items-stretch", quick.length ? "grid-cols-5" : "grid-cols-4", hasActions && "invisible")}>
            <Link href="/dashboard" className={tabCls(active("/dashboard"))} aria-current={active("/dashboard") ? "page" : undefined}>
              <Pill on={active("/dashboard")} /><TabIcon I={LayoutDashboard} on={active("/dashboard")} /><span className="nav-label relative">Beranda</span>
            </Link>
            <button onClick={() => { haptic(6); setView(null); setHub(true); }} className={tabCls(hubOn)} aria-haspopup="dialog" aria-label={`Menu ${hubGroup}`}>
              <Pill on={hubOn} /><TabIcon I={HubI} on={hubOn} /><span className="nav-label relative max-w-full truncate">{hubGroup}</span>
            </button>
            {quick.length > 0 && <div className="flex items-center justify-center">
              <button {...plus.bind} onClick={openAdd} aria-label="Tambah cepat (tahan untuk favorit)" aria-haspopup="dialog"
                className={clsx("relative flex items-center justify-center rounded-full border-2 border-[var(--color-gold)]/70 bg-[linear-gradient(160deg,#2c5577,#153b59)] text-white shadow-[0_12px_28px_-10px_rgba(21,59,89,.7)] transition active:scale-95", compact ? "-mt-5 h-12 w-12" : "-mt-7 h-14 w-14")}>
                <motion.span animate={{ rotate: add || fan ? 45 : 0 }} transition={spring}><Plus size={compact ? 22 : 26} strokeWidth={2.2} /></motion.span>
                {plus.progress > 0 && <span className="absolute -inset-1 rounded-full" style={holdRingStyle(plus.progress)} />}
              </button>
            </div>}
            <Link href="/todo" className={tabCls(active("/todo"))} aria-current={active("/todo") ? "page" : undefined} aria-label={badge ? `To Do, ${badge} tugas hari ini` : "To Do"}>
              <Pill on={active("/todo")} /><TabIcon I={ListTodo} on={active("/todo")} badge={badge} /><span className="nav-label relative">To Do</span>
            </Link>
            <button onClick={() => { haptic(6); setAcct(true); }} className={tabCls(active("/pengaturan"))} aria-haspopup="dialog" aria-label="Akun">
              <Pill on={active("/pengaturan")} />
              <span className="relative flex rounded-full ring-1 ring-white/70">{user.name ? <Avatar path={user.avatar} name={user.name} size={20} tint={false} /> : <UserRound size={13} />}</span>
              <span className="nav-label relative">Akun</span>
            </button>
          </div>
        </div>
      </nav>

      {/* group tab: that group's pages, other groups one tap away */}
      <BottomSheet open={hub} onClose={() => setHub(false)} title={shown}>
        {groups.length > 1 && (
          <div className="-mx-5 mb-3 flex gap-1.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [mask-image:linear-gradient(to_right,transparent,#000_20px,#000_calc(100%-36px),transparent)]">
            {groups.map(([g]) => {
              const I = HUB_ICON[g] ?? LayoutGrid;
              return (
                <button key={g} onClick={() => setView(g)} aria-pressed={g === shown}
                  className={clsx("flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors", g === shown ? "border-[var(--color-navy)] bg-[var(--color-navy)] text-white dark:border-white/30 dark:bg-white/15" : "border-[var(--line)] text-[var(--ink-2)]")}>
                  <I size={13} /> {g}
                </button>
              );
            })}
          </div>
        )}
        <div className="grid grid-cols-3 gap-2">
          {shownItems.map((it) => (
            <Link key={it.href} href={it.href} onClick={() => setHub(false)}
              className={clsx("pane flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-center text-[12px] font-semibold active:scale-[.97]", active(it.href) && "ring-2 ring-[var(--color-gold)]/60")}>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/60 text-[var(--color-gold-dk)] dark:bg-white/10 dark:text-[var(--color-gold)]"><Icon name={it.icon} size={19} /></span>
              <span className="line-clamp-2 leading-tight">{it.label}</span>
            </Link>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {shown !== hubGroup && <button className="btn btn-sm" onClick={() => { set("hubGroup", shown); haptic(); }}>Jadikan tab bawah</button>}
          <button className="btn btn-sm ml-auto" onClick={() => { setHub(false); onMenu(); }}><Menu size={14} /> Semua menu</button>
        </div>
      </BottomSheet>

      {/* account tab */}
      <BottomSheet open={acct} onClose={() => setAcct(false)}>
        <div className="mb-2 flex items-center gap-3 px-1 pt-1">
          <Avatar path={user.avatar} name={user.name} size={48} tint={false} />
          <div className="min-w-0">
            <p className="truncate text-base font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{user.name}</p>
            <p className="truncate text-xs text-[var(--ink-2)]">{user.title ?? user.role}</p>
          </div>
        </div>
        <div className="space-y-0.5">
          <Link href="/pengaturan" onClick={() => setAcct(false)} className={row}><KeyRound size={18} className="text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" /><span className="flex-1">Profil & password</span><ChevronRight size={16} className="text-[var(--ink-2)]" /></Link>
          <Link href="/pengaturan?tab=tampilan" onClick={() => setAcct(false)} className={row}><Palette size={18} className="text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" /><span className="flex-1">Tampilan</span><ChevronRight size={16} className="text-[var(--ink-2)]" /></Link>
          <Link href="/aktivitas?orang=saya" onClick={() => setAcct(false)} className={row}><History size={18} className="text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" /><span className="flex-1">Aktivitas saya</span><ChevronRight size={16} className="text-[var(--ink-2)]" /></Link>
          {byHref.has("/pengaturan") && perms.pengaturan?.read && <Link href="/pengaturan?tab=pengguna" onClick={() => setAcct(false)} className={row}><Settings size={18} className="text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" /><span className="flex-1">Pengaturan sekolah</span><ChevronRight size={16} className="text-[var(--ink-2)]" /></Link>}
          <label className={clsx(row, "cursor-pointer")}><Moon size={18} className="text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" /><span className="flex-1">Tema gelap</span><Switch checked={dark} onChange={onToggleTheme} /></label>
          <button onClick={() => { setAcct(false); window.dispatchEvent(new Event("cgi:shortcuts")); }} className={clsx(row, "hidden [@media(pointer:fine)]:flex")}><Keyboard size={18} className="text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" /><span className="flex-1">Pintasan keyboard</span></button>
          <form action={signOut}><button className={clsx(row, "text-red-600")}><LogOut size={18} /><span className="flex-1">Keluar</span></button></form>
        </div>
      </BottomSheet>

      {mounted && createPortal(
        <>
          {/* hold "+": favourite modules fan out above the button */}
          <AnimatePresence>
            {fan && (
              <div className="fixed inset-0 z-[65] lg:hidden" role="dialog" aria-label="Tambah favorit">
                <motion.div className="absolute inset-0 bg-[#0b1724]/30" onClick={() => setFan(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
                {favs.map((r, i) => {
                  const n = favs.length;
                  const a = (Math.PI * (n === 1 ? 0.5 : 0.15 + (0.7 * i) / (n - 1)));
                  const x = -Math.cos(a) * 118, y = -Math.sin(a) * 118;
                  return (
                    <motion.div key={r.key} className="absolute bottom-[calc(2.6rem+env(safe-area-inset-bottom))] left-1/2"
                      initial={{ x: -28, y: 0, scale: 0.3, opacity: 0 }} animate={{ x: x - 28, y, scale: 1, opacity: 1 }} exit={{ x: -28, y: 0, scale: 0.3, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 420, damping: 26, delay: i * 0.03 }}>
                      <Link href={`/${r.key}/new`} onClick={(e) => { setMorphOrigin((e.currentTarget as HTMLElement).getBoundingClientRect()); setFan(false); }}
                        className="flex w-14 flex-col items-center gap-1 text-center text-[10.5px] font-semibold text-white drop-shadow">
                        <span className="pane flex h-14 w-14 items-center justify-center rounded-full text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]"><Icon name={r.icon} size={22} /></span>
                        <span className="leading-tight">{SHORT[r.key] ?? r.singular}</span>
                      </Link>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </AnimatePresence>

          {/* tap "+": quick-add sheet grows out of the button */}
          <AnimatePresence>
            {add && (
              <div className="fixed inset-0 z-[65] lg:hidden" role="dialog" aria-modal="true" aria-label="Tambah cepat">
                <motion.div className="absolute inset-0 bg-[#0b1724]/30" onClick={() => setAdd(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
                <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%", transition: SHEET_OUT }}
                  transition={{ duration: 0.4, ease: EASE }}
                  drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(_, i) => { if (i.offset.y > 90 || i.velocity.y > 600) setAdd(false); }}
                  className="glass absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[28px] px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
                  <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--ink-2)]/30" />
                  <div className="flex items-end justify-between px-1">
                    <div>
                      <h2 className="text-lg font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>Tambah cepat</h2>
                      <p className="mb-3 text-xs text-[var(--ink-2)]">Ketuk untuk menambah · ★ = muncul saat tombol + ditahan</p>
                    </div>
                  </div>
                  {quick.length ? (
                    <div className="grid grid-cols-3 gap-2">
                      {quick.map((r, i) => {
                        const isFav = favs.some((f) => f.key === r.key);
                        return (
                          <motion.div key={r.key} initial={{ opacity: 0, y: 14, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.06 + i * 0.02, duration: 0.35, ease: EASE }} className="relative">
                            <Link href={`/${r.key}/new`} onClick={(e) => { setMorphOrigin((e.currentTarget as HTMLElement).getBoundingClientRect()); setAdd(false); }}
                              className="pane flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3 text-center text-[12px] font-semibold active:scale-[.97]">
                              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/60 text-[var(--color-gold-dk)] dark:bg-white/10 dark:text-[var(--color-gold)]"><Icon name={r.icon} size={19} /></span>
                              <span className="leading-tight">{SHORT[r.key] ?? r.singular}</span>
                            </Link>
                            <button onClick={() => toggleFav(r.key)} aria-label={isFav ? "Hapus dari favorit" : "Jadikan favorit"} aria-pressed={isFav}
                              className={clsx("absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full text-[13px]", isFav ? "text-[var(--color-gold)]" : "text-[var(--ink-2)]/40")}>★</button>
                          </motion.div>
                        );
                      })}
                    </div>
                  ) : <p className="pane rounded-2xl p-4 text-center text-sm text-[var(--ink-2)]">Tidak ada modul yang bisa Anda tambah.</p>}
                  <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: here ? "1fr 1fr" : "1fr" }}>
                    <button className="btn" onClick={() => { setAdd(false); onSearch(); }}><Search size={15} /> Cari</button>
                    {here && <Link href={`/${here.key}/impor`} onClick={() => setAdd(false)} className="btn"><Upload size={15} /> Impor data</Link>}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

        </>, document.body)}
    </>
  );
}
