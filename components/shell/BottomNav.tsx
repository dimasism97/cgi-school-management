"use client";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { Plus, Menu, Search, Upload } from "lucide-react";
import { Icon } from "@/components/glass/Icon";
import { RES, type NavItem } from "@/lib/resources";

type Perms = Record<string, { read: boolean; write: boolean }>;
const spring = { type: "spring" as const, stiffness: 340, damping: 34 };
const EASE = [0.32, 0.72, 0, 1] as const;

/** Preferred bottom-bar pages, in order; the first three the user can open are shown. */
const SLOTS: [string, string][] = [
  ["/dashboard", "Beranda"], ["/siswa", "Siswa"], ["/kalender", "Kalender"], ["/ppdb", "PPDB"], ["/jadwal", "Jadwal"],
  ["/keuangan", "Keuangan"], ["/tagihan", "Tagihan"], ["/dokumen", "Dokumen"], ["/papan-ppdb", "Papan PPDB"],
];
/** Modules offered in the "+" sheet, most used first */
const QUICK = ["ppdb", "siswa", "jadwal", "tagihan", "kas", "insiden", "keluhan", "surat", "pendidik", "nilai", "portofolio", "inventaris"];
const SHORT: Record<string, string> = { ppdb: "Calon siswa", jadwal: "Sesi", kas: "Transaksi kas", nilai: "Nilai", inventaris: "Barang" };

function Tab({ it, on }: { it: NavItem; on: boolean }) {
  return (
    <Link href={it.href} className={clsx("relative flex flex-col items-center justify-center gap-0.5 rounded-2xl text-[10.5px] font-semibold transition-colors", on ? "text-[var(--color-navy)] dark:text-white" : "text-[var(--ink-2)]")} aria-current={on ? "page" : undefined}>
      {on && <motion.span layoutId="bnav-pill" transition={spring} className="absolute inset-x-1 inset-y-1.5 rounded-2xl border border-white/70 bg-white/70 dark:border-white/15 dark:bg-white/12" />}
      <Icon name={it.icon} size={20} className={clsx("relative", on && "text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]")} />
      <span className="relative max-w-full truncate px-1">{it.label}</span>
    </Link>
  );
}

/** Phone-only bottom bar: three pages, a centre "+" quick-add sheet and the menu drawer. */
export function BottomNav({ nav, perms, onMenu, onSearch }: { nav: [string, NavItem[]][]; perms: Perms; onMenu: () => void; onSearch: () => void }) {
  const path = usePathname();
  const [add, setAdd] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => setAdd(false), [path]);
  useEffect(() => {
    if (!add) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setAdd(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [add]);

  const items = useMemo(() => nav.flatMap(([, it]) => it), [nav]);
  const slots = useMemo(() => {
    const byHref = new Map(items.map((i) => [i.href, i]));
    const picked = SLOTS.filter(([h]) => byHref.has(h)).map(([h, label]) => ({ ...byHref.get(h)!, label }));
    for (const it of items) if (picked.length < 3 && !picked.some((p) => p.href === it.href)) picked.push(it);
    return picked.slice(0, 3);
  }, [items]);
  const quick = useMemo(() => QUICK.map((k) => RES[k]).filter((r) => r && perms[r.module]?.write && items.some((i) => i.href === `/${r.key}`)), [perms, items]);
  const seg = path.split("/")[1] ?? "";
  const here = RES[seg] && perms[RES[seg].module]?.write ? RES[seg] : undefined;
  const active = (href: string) => path === href || path.startsWith(href + "/");

  return (
    <>
      <nav aria-label="Navigasi utama" className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] lg:hidden print:hidden">
        <div className="glass mx-auto grid h-16 max-w-md grid-cols-5 items-stretch rounded-[24px] px-1">
          {slots.slice(0, 2).map((it) => <Tab key={it.href} it={it} on={active(it.href)} />)}
          <div className="flex items-center justify-center">
            <button onClick={() => setAdd(true)} aria-label="Tambah cepat" aria-haspopup="dialog"
              className="-mt-7 flex h-14 w-14 items-center justify-center rounded-full border-2 border-[var(--color-gold)]/70 bg-[linear-gradient(160deg,#2c5577,#153b59)] text-white shadow-[0_12px_28px_-10px_rgba(21,59,89,.7)] transition active:scale-95">
              <motion.span animate={{ rotate: add ? 45 : 0 }} transition={spring}><Plus size={26} strokeWidth={2.2} /></motion.span>
            </button>
          </div>
          {slots.slice(2, 3).map((it) => <Tab key={it.href} it={it} on={active(it.href)} />)}
          <button onClick={onMenu} className="flex flex-col items-center justify-center gap-0.5 text-[10.5px] font-semibold text-[var(--ink-2)]" aria-label="Buka menu">
            <Menu size={20} /><span>Menu</span>
          </button>
        </div>
      </nav>

      {mounted && createPortal(
        <AnimatePresence>
          {add && (
            <div className="fixed inset-0 z-[65] lg:hidden" role="dialog" aria-modal="true" aria-label="Tambah cepat">
              <motion.div className="absolute inset-0 bg-[#0b1724]/30" onClick={() => setAdd(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
              <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ duration: 0.38, ease: EASE }}
                drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }} onDragEnd={(_, i) => { if (i.offset.y > 90) setAdd(false); }}
                className="glass absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[28px] px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--ink-2)]/30" />
                <h2 className="px-1 text-lg font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>Tambah cepat</h2>
                <p className="mb-3 px-1 text-xs text-[var(--ink-2)]">Pilih data yang ingin ditambahkan.</p>
                {quick.length ? (
                  <div className="grid grid-cols-3 gap-2">
                    {quick.map((r) => (
                      <Link key={r.key} href={`/${r.key}/new`} onClick={() => setAdd(false)}
                        className="flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--line)] bg-white/45 px-2 py-3 text-center text-[12px] font-semibold active:scale-[.97] dark:bg-white/5">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/60 text-[var(--color-gold-dk)] dark:bg-white/10 dark:text-[var(--color-gold)]"><Icon name={r.icon} size={19} /></span>
                        <span className="leading-tight">{SHORT[r.key] ?? r.singular}</span>
                      </Link>
                    ))}
                  </div>
                ) : <p className="rounded-2xl border border-[var(--line)] bg-white/40 p-4 text-center text-sm text-[var(--ink-2)] dark:bg-white/5">Tidak ada modul yang bisa Anda tambah.</p>}
                <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: here ? "1fr 1fr" : "1fr" }}>
                  <button className="btn" onClick={() => { setAdd(false); onSearch(); }}><Search size={15} /> Cari</button>
                  {here && <Link href={`/${here.key}/impor`} onClick={() => setAdd(false)} className="btn"><Upload size={15} /> Impor data</Link>}
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>, document.body)}
    </>
  );
}
