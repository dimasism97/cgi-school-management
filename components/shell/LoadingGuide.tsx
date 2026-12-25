"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Clock, Gamepad2, Lightbulb, PencilLine, SkipForward, type LucideIcon } from "lucide-react";
import { RES } from "@/lib/resources";
import { TIPS_DESK, TIPS_PHONE } from "@/lib/tips";
import { haptic, useMediaNow } from "@/lib/prefs";

const Arcade = dynamic(() => import("@/components/games/Arcade"), { ssr: false });
const PAGES: Record<string, string> = { dashboard: "Dashboard", "siapkan-laporan": "Siapkan Laporan", kalender: "Kalender", todo: "To Do", ringkasan: "Laporan Ringkasan", "papan-ppdb": "Papan PPDB", "papan-ruang": "Papan Ruang", "cari-pendidik": "Cari Pendidik", keuangan: "Keuangan", pengaturan: "Pengaturan", dokumen: "Dokumen" };
const MS = "cgi-load-ms";
const BAR = 120, CARD = 900, SLOW = 8000, GIVE_UP = 30000;

type Load = { id: number; label: string; t0: number; avg: number; card: boolean; slow: boolean; done: boolean; quiet: boolean };
type Tip = { icon: LucideIcon; kind: string; text: string; href?: string };

const seg = (p: string) => p.split("/").filter(Boolean);
/** "/siswa/<id>" and "/siswa" take different times, so they are remembered apart */
const routeKey = (p: string) => { const s = seg(p); return s.length > 1 ? `${s[0]}/*` : (s[0] ?? ""); };
const labelOf = (p: string) => { const s = seg(p); return PAGES[s[0]] ?? RES[s[0]]?.title ?? "halaman"; };
const readMs = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(MS) ?? "{}"); } catch { return {}; } };
/** Follows how long this page took before: 85% at the usual time, then slower and slower, never a false 100%. */
const estimate = (t: number, avg: number) => (t < avg ? 0.85 * (1 - (1 - t / avg) ** 1.6) : 0.85 + 0.12 * (1 - Math.exp(-(t - avg) / (avg * 1.5))));

/** What to offer meanwhile: work left unfinished first, then what was open last, then tips. */
function suggestions(phone: boolean, here: string): Tip[] {
  const out: Tip[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const m = /^cgi-draft-([a-z-]+?)(?:-([0-9a-f]{8}-[0-9a-f-]{27}))?$/.exec(localStorage.key(i) ?? ""), r = m && RES[m[1]];
      if (!m || !r) continue;
      const d = JSON.parse(localStorage.getItem(m[0]) ?? "null") as { at?: number } | null;
      if (d?.at && Date.now() - d.at < 7 * 864e5) out.push({ icon: PencilLine, kind: "Belum disimpan", text: `Lanjutkan isian ${r.singular}`, href: m[2] ? `/${m[1]}/${m[2]}/edit` : `/${m[1]}/new` });
    }
    const rec = JSON.parse(localStorage.getItem("cgi-recent") ?? "[]") as { href: string; title: string }[];
    rec.filter((x) => x.href.split("?")[0] !== here).slice(0, 2).forEach((x) => out.push({ icon: Clock, kind: "Terakhir dibuka", text: x.title, href: x.href }));
  } catch { /* private mode */ }
  const tips = phone ? TIPS_PHONE : TIPS_DESK, from = Math.floor(Math.random() * tips.length);
  return [...out.slice(0, 3), ...tips.map((_, i) => ({ icon: Lightbulb, kind: "Tips", text: tips[(from + i) % tips.length] }))];
}

/**
 * Shown while the next page's data is on its way: a progress line at the top right away, and after ~1 s a card with the
 * percentage and something useful to do. Watches the router's own page requests, so links need no extra code.
 */
export function LoadingGuide() {
  const [load, setLoad] = useState<Load | null>(null);
  const [play, setPlay] = useState(false), [arcade, setArcade] = useState(false);
  const cur = useRef<Load | null>(null), keep = useRef(false), shownAt = useRef(0), timers = useRef<number[]>([]);
  const path = usePathname(), phone = useMediaNow("(max-width: 1023px)");
  const pathRef = useRef({ path, at: 0 });
  if (pathRef.current.path !== path) pathRef.current = { path, at: performance.now() };

  const patch = useCallback((id: number, p: Partial<Load>) => { if (cur.current?.id !== id) return; cur.current = { ...cur.current, ...p }; setLoad(cur.current); }, []);
  const clear = useCallback((id: number) => { if (cur.current?.id === id) { cur.current = null; setLoad(null); } }, []);
  const finish = useCallback((id: number, ok = true) => {
    const l = cur.current; if (!l || l.id !== id || l.done) return;
    timers.current.forEach(clearTimeout);
    const took = performance.now() - l.t0;
    if (ok && !l.quiet) { try { const m = readMs(), k = l.label; m[k] = Math.round(m[k] ? m[k] * 0.7 + took * 0.3 : took); localStorage.setItem(MS, JSON.stringify(m)); } catch { /* */ } }
    if (took < BAR) { cur.current = null; return; } // quick enough: nothing was shown
    patch(id, { done: true });
    // a card that just appeared stays long enough to read, and as long as the pointer rests on it
    const go = () => { if (keep.current) { window.setTimeout(go, 400); return; } clear(id); };
    window.setTimeout(go, l.card ? Math.max(500, 1800 - (performance.now() - shownAt.current)) : 260);
  }, [clear, patch]);

  useEffect(() => {
    const orig = window.fetch; let n = 0;
    const wait = new Map<string, number>();
    const begin = (url: URL): number => {
      const id = ++n, key = routeKey(url.pathname);
      timers.current.forEach(clearTimeout); keep.current = false;
      // same page again (filters, refresh after saving): only the line, no card. A page with a skeleton changes the
      // address first and asks for its data right after, so a path that changed a moment ago is still a new page.
      const quiet = url.pathname === pathRef.current.path && performance.now() - pathRef.current.at > 400;
      const l: Load = { id, label: key, t0: performance.now(), avg: Math.max(350, readMs()[key] ?? 900), card: false, slow: false, done: false, quiet };
      cur.current = l;
      timers.current = [
        window.setTimeout(() => patch(id, {}), BAR),
        window.setTimeout(() => { if (quiet || document.querySelector("[aria-modal='true']")) return; shownAt.current = performance.now(); patch(id, { card: true }); }, CARD),
        window.setTimeout(() => { if (!cur.current?.card) shownAt.current = performance.now(); patch(id, { slow: true, card: true }); }, SLOW),
        window.setTimeout(() => finish(id, false), GIVE_UP),
      ];
      return id;
    };
    window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
      const h = init?.headers as Record<string, string> | undefined;
      const page = !!h && !(h instanceof Headers) && !Array.isArray(h) && (h.RSC ?? h.rsc) === "1" && !h["Next-Router-Prefetch"] && !h["next-router-prefetch"] && !h["Next-Router-Segment-Prefetch"] && !h["next-router-segment-prefetch"] && (init?.method ?? "GET") === "GET";
      if (!page) return orig.call(window, input, init);
      let id = 0;
      try { const u = new URL(typeof input === "string" || input instanceof URL ? input : input.url, location.href); id = begin(u); wait.set(u.href, id); } catch { /* unusual input */ }
      const r = orig.call(window, input, init);
      r.catch(() => finish(id, false));
      return r;
    };
    // a resource entry is written once the whole response has arrived, streamed parts included
    let po: PerformanceObserver | null = null;
    try { po = new PerformanceObserver((list) => { for (const e of list.getEntries()) { const id = wait.get(e.name); if (id) { wait.delete(e.name); finish(id); } } }); po.observe({ type: "resource" }); } catch { /* old browser: GIVE_UP ends it */ }
    return () => { window.fetch = orig; po?.disconnect(); timers.current.forEach(clearTimeout); };
  }, [finish, patch]);

  const showBar = !!load;
  return (
    <>
      <AnimatePresence>
        {showBar && <motion.div key="bar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }} className="pointer-events-none fixed inset-x-0 top-[var(--sat)] z-[97] h-[3px] print:hidden"><Fill load={load!} className="h-full origin-left bg-[linear-gradient(90deg,#cf9d46,#f0cd8c)]" /></motion.div>}
      </AnimatePresence>
      <AnimatePresence>
        {load?.card && <Card key="card" load={load} phone={!!phone} here={path} keep={keep} onPlay={() => { setArcade(true); setPlay(true); clear(load.id); }} />}
      </AnimatePresence>
      <p className="sr-only" role="status">{load?.card ? (load.done ? "Selesai dimuat" : `Memuat ${labelOf(load.label)}`) : ""}</p>
      {arcade && <Arcade open={play} onClose={() => setPlay(false)} />}
    </>
  );
}

/** Progress drawn straight to the element each frame; `onPct` only when the whole number changes. */
function Fill({ load, className, onPct }: { load: Load; className: string; onPct?: (n: number) => void }) {
  const ref = useRef<HTMLDivElement>(null), at = useRef(0);
  const pct = useRef(onPct); pct.current = onPct;
  useEffect(() => { at.current = 0; }, [load.id]);
  useEffect(() => {
    let raf = 0, last = -1;
    const tick = () => {
      const goal = load.done ? 1 : estimate(performance.now() - load.t0, load.avg);
      at.current += (goal - at.current) * (load.done ? 0.3 : 0.18);
      if (load.done && at.current > 0.995) at.current = 1;
      if (ref.current) ref.current.style.transform = `scaleX(${at.current})`;
      const n = Math.round(at.current * 100); if (n !== last) { last = n; pct.current?.(n); }
      if (at.current < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [load.id, load.t0, load.avg, load.done]);
  return <div ref={ref} className={className} style={{ transform: "scaleX(0)" }} />;
}

function Card({ load, phone, here, keep, onPlay }: { load: Load; phone: boolean; here: string; keep: React.RefObject<boolean>; onPlay: () => void }) {
  const router = useRouter();
  const tips = useMemo(() => suggestions(phone, here), [phone]); // eslint-disable-line react-hooks/exhaustive-deps
  const [i, setI] = useState(0), [pct, setPct] = useState(0);
  const next = () => setI((x) => (x + 1) % tips.length);
  useEffect(() => { const t = setInterval(() => { if (!keep.current) next(); }, 4500); return () => clearInterval(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { keep.current = false; }, [keep]);
  const t = tips[i];
  const body = (
    <>
      <t.icon size={18} className="mt-0.5 shrink-0 text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" />
      <span className="min-w-0 flex-1"><span className="block text-[12px] text-[var(--ink-2)]">{t.kind}</span><span className="block text-[14px] leading-snug font-semibold text-pretty">{t.text}</span></span>
      {t.href && <ArrowRight size={16} className="mt-2.5 shrink-0" />}
    </>
  );
  return (
    <motion.div data-panel onPointerEnter={(e) => { if (e.pointerType === "mouse") keep.current = true; }} onPointerLeave={() => { keep.current = false; }}
      initial={{ y: 36, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 24, opacity: 0, scale: 0.97, transition: { duration: 0.2 } }} transition={{ type: "spring", stiffness: 380, damping: 32 }}
      className="glass fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+112px)] z-[88] mx-auto max-w-[400px] rounded-[26px] p-3 text-[var(--ink)] lg:bottom-6 print:hidden">
      <div className="flex items-baseline justify-between px-2 pt-0.5">
        <p className="truncate text-[14px] font-bold" style={{ fontFamily: "var(--font-display)" }}>{load.done ? "Selesai" : load.slow ? "Koneksi sedang lambat" : `Memuat ${labelOf(load.label)}`}</p>
        <p className="text-[14px] font-bold tabular-nums" aria-hidden>{pct}%</p>
      </div>
      <div className="mx-2 mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--line)]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Memuat halaman"><Fill load={load} onPct={setPct} className="h-full w-full origin-left rounded-full bg-[var(--color-gold)]" /></div>
      <div className="mt-2.5 flex items-stretch gap-1.5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={i} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }} transition={{ duration: 0.16 }} className="min-w-0 flex-1">
            {t.href
              ? <button type="button" onClick={() => { haptic(6); keep.current = false; router.push(t.href!); }} className="flex min-h-14 w-full items-start gap-2.5 rounded-[18px] bg-[var(--ink)]/5 px-3 py-2 text-left hover:bg-[var(--ink)]/9">{body}</button>
              : <div className="flex min-h-14 items-start gap-2.5 px-3 py-2">{body}</div>}
          </motion.div>
        </AnimatePresence>
        <button type="button" onClick={() => { haptic(4); next(); }} aria-label="Saran berikutnya" className="grid w-11 shrink-0 place-items-center rounded-[18px] text-[var(--ink-2)] hover:bg-[var(--ink)]/7 active:scale-95"><SkipForward size={17} /></button>
      </div>
      {load.slow && !load.done && <button type="button" onClick={onPlay} className="btn mt-2 h-11 w-full"><Gamepad2 size={17} /> Main sebentar sambil menunggu</button>}
    </motion.div>
  );
}
