"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { Plus, Menu, Search, Upload, Check, X } from "lucide-react";
import { Icon } from "@/components/glass/Icon";
import { RES, type NavItem } from "@/lib/resources";
import { usePrefs, haptic } from "@/lib/prefs";
import { useHold, holdRingStyle } from "@/lib/hold";
import { setMorphOrigin } from "@/lib/morph";

type Perms = Record<string, { read: boolean; write: boolean }>;
const spring = { type: "spring" as const, stiffness: 340, damping: 34 };
const EASE = [0.32, 0.72, 0, 1] as const;

/** Preferred bottom-bar pages, in order; the first three the user can open are shown. */
const SLOTS: [string, string][] = [
  ["/dashboard", "Beranda"], ["/siswa", "Siswa"], ["/kalender", "Kalender"], ["/ppdb", "PPDB"], ["/jadwal", "Jadwal"],
  ["/keuangan", "Keuangan"], ["/tagihan", "Tagihan"], ["/dokumen", "Dokumen"], ["/papan-ppdb", "Papan PPDB"],
];
const SHORT_PAGE = Object.fromEntries(SLOTS);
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

function Tab({ it, on, onHold }: { it: NavItem; on: boolean; onHold: () => void }) {
  const { bind, progress } = useHold(onHold, 550);
  return (
    <Link href={it.href} {...bind} className={clsx("relative flex select-none flex-col items-center justify-center gap-0.5 rounded-2xl text-[10.5px] font-semibold transition-colors", on ? "text-[var(--color-navy)] dark:text-white" : "text-[var(--ink-2)]")} aria-current={on ? "page" : undefined}>
      {on && <motion.span layoutId="bnav-pill" transition={spring} className="absolute inset-x-1 inset-y-1.5 rounded-2xl border border-white/70 bg-white/70 dark:border-white/15 dark:bg-white/12" />}
      <span className="relative">
        <Icon name={it.icon} size={20} className={clsx(on && "text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]")} />
        {progress > 0 && <span className="absolute -inset-2 rounded-full" style={holdRingStyle(progress)} />}
      </span>
      <span className="nav-label relative max-w-full truncate px-1">{it.label}</span>
    </Link>
  );
}

/** Phone-only bottom bar: three pages, a centre "+" (tap: quick-add sheet, hold: favourites), Menu. */
export function BottomNav({ nav, perms, hidden, onMenu, onSearch }: { nav: [string, NavItem[]][]; perms: Perms; hidden: boolean; onMenu: () => void; onSearch: () => void }) {
  const path = usePathname();
  const { prefs, set } = usePrefs();
  const bar = useContext(BarC);
  const [add, setAdd] = useState(false);
  const [fan, setFan] = useState(false);
  const [pick, setPick] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => { setAdd(false); setFan(false); setPick(null); }, [path]);
  useEffect(() => {
    if (!add && !fan && pick === null) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { setAdd(false); setFan(false); setPick(null); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [add, fan, pick]);

  const items = useMemo(() => nav.flatMap(([, it]) => it), [nav]);
  const byHref = useMemo(() => new Map(items.map((i) => [i.href, i])), [items]);
  const slots = useMemo(() => {
    const label = (it: NavItem) => ({ ...it, label: SHORT_PAGE[it.href] ?? it.label });
    const chosen = prefs.navSlots.map((h) => byHref.get(h)).filter(Boolean) as NavItem[];
    const picked: NavItem[] = [];
    for (let i = 0; i < 3; i++) if (chosen[i]) picked[i] = label(chosen[i]);
    const auto = [...SLOTS.map(([h]) => byHref.get(h)).filter(Boolean) as NavItem[], ...items];
    for (let i = 0; i < 3; i++) if (!picked[i]) { const n = auto.find((a) => !picked.some((p) => p?.href === a.href)); if (n) picked[i] = label(n); }
    return picked.filter(Boolean);
  }, [prefs.navSlots, byHref, items]);
  const quick = useMemo(() => QUICK.map((k) => RES[k]).filter((r) => r && perms[r.module]?.write && byHref.has(`/${r.key}`)), [perms, byHref]);
  const favs = useMemo(() => {
    const f = prefs.quickFavs.map((k) => quick.find((r) => r.key === k)).filter(Boolean) as typeof quick;
    return (f.length ? f : quick).slice(0, 4);
  }, [prefs.quickFavs, quick]);
  const seg = path.split("/")[1] ?? "";
  const here = RES[seg] && perms[RES[seg].module]?.write ? RES[seg] : undefined;
  const active = (href: string) => path === href || path.startsWith(href + "/");
  const hasActions = bar.count > 0;
  const compact = prefs.navSize === "compact";

  const plus = useHold(() => { if (favs.length) setFan(true); }, 450);
  const openAdd = (e: React.MouseEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setMorphOrigin(r);
    haptic(); setAdd(true);
  };
  const setSlot = (i: number, href: string) => {
    const next = slots.map((s) => s.href);
    next[i] = href;
    set("navSlots", next);
    setPick(null); haptic();
  };
  const toggleFav = (key: string) => {
    const cur = prefs.quickFavs.length ? prefs.quickFavs : favs.map((f) => f.key);
    set("quickFavs", cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key].slice(-4));
  };

  return (
    <>
      <nav aria-label="Navigasi utama" className={clsx("fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] lg:hidden print:hidden", hidden && !hasActions && "translate-y-[calc(100%+12px)]")}>
        <div className={clsx("glass relative mx-auto max-w-md rounded-[24px] px-1", compact ? "h-14" : "h-16")}>
          {/* page action bar (detail pages) */}
          <div ref={bar.setSlot} className={clsx("absolute inset-0 items-center gap-1.5 px-2", hasActions ? "flex" : "hidden")} />
          <div className={clsx("grid h-full grid-cols-5 items-stretch", hasActions && "invisible")}>
            {slots.slice(0, 2).map((it, i) => <Tab key={it.href} it={it} on={active(it.href)} onHold={() => setPick(i)} />)}
            <div className="flex items-center justify-center">
              <button {...plus.bind} onClick={openAdd} aria-label="Tambah cepat (tahan untuk favorit)" aria-haspopup="dialog"
                className={clsx("relative flex items-center justify-center rounded-full border-2 border-[var(--color-gold)]/70 bg-[linear-gradient(160deg,#2c5577,#153b59)] text-white shadow-[0_12px_28px_-10px_rgba(21,59,89,.7)] transition active:scale-95", compact ? "-mt-5 h-12 w-12" : "-mt-7 h-14 w-14")}>
                <motion.span animate={{ rotate: add || fan ? 45 : 0 }} transition={spring}><Plus size={compact ? 22 : 26} strokeWidth={2.2} /></motion.span>
                {plus.progress > 0 && <span className="absolute -inset-1 rounded-full" style={holdRingStyle(plus.progress)} />}
              </button>
            </div>
            {slots.slice(2, 3).map((it) => <Tab key={it.href} it={it} on={active(it.href)} onHold={() => setPick(2)} />)}
            <button onClick={onMenu} className="flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold text-[var(--ink-2)]" aria-label="Buka menu">
              <Menu size={20} /><span className="nav-label">Menu</span>
            </button>
          </div>
        </div>
      </nav>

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
                <motion.div initial={{ clipPath: "circle(28px at 50% calc(100% - 50px))" }} animate={{ clipPath: "circle(160% at 50% calc(100% - 50px))" }} exit={{ clipPath: "circle(28px at 50% calc(100% - 50px))", opacity: 0 }}
                  transition={{ duration: 0.45, ease: EASE }}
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

          {/* hold a tab: choose which page sits in that slot */}
          <AnimatePresence>
            {pick !== null && (
              <div className="fixed inset-0 z-[65] lg:hidden" role="dialog" aria-modal="true" aria-label="Ganti halaman di navigasi bawah">
                <motion.div className="absolute inset-0 bg-[#0b1724]/30" onClick={() => setPick(null)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
                <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ duration: 0.38, ease: EASE }}
                  drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(_, i) => { if (i.offset.y > 90) setPick(null); }}
                  className="glass absolute inset-x-0 bottom-0 max-h-[75dvh] overflow-y-auto rounded-t-[28px] px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
                  <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--ink-2)]/30" />
                  <div className="mb-2 flex items-center gap-2 px-1">
                    <h2 className="flex-1 text-lg font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>Ganti tab {pick + 1}</h2>
                    {prefs.navSlots.length > 0 && <button className="btn btn-sm" onClick={() => { set("navSlots", []); setPick(null); }}>Otomatis</button>}
                    <button className="btn btn-icon btn-sm" onClick={() => setPick(null)} aria-label="Tutup"><X size={15} /></button>
                  </div>
                  <ul className="space-y-1">
                    {items.map((it) => {
                      const cur = slots[pick]?.href === it.href;
                      return (
                        <li key={it.href}>
                          <button onClick={() => setSlot(pick, it.href)} className={clsx("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm", cur ? "bg-white/70 font-semibold dark:bg-white/12" : "hover:bg-white/40")}>
                            <Icon name={it.icon} size={18} className="text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" />
                            <span className="flex-1">{it.label}</span>{cur && <Check size={16} />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </>, document.body)}
    </>
  );
}
