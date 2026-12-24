"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Trophy } from "lucide-react";
import { haptic } from "@/lib/prefs";

/** What every minigame gets. `end` shows the result card; `score` updates the number at the top. */
export type GameProps = { score: (n: number) => void; end: (r: { score: number; title: string; note?: string; won?: boolean }) => void; best: number | null };

const KEY = "cgi-games";
export type Bests = Record<string, number>;
export const readBests = (): Bests => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch { return {}; } };
/** Keeps the best result; `low` = fewer is better. Returns true when it is a new record. */
export function saveBest(id: string, n: number, low?: boolean) {
  const b = readBests(); const old = b[id];
  if (old !== undefined && (low ? n >= old : n <= old)) return false;
  b[id] = n; try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* private mode */ }
  return true;
}

export const rand = (n: number) => Math.floor(Math.random() * n);
export const shuffle = <T,>(a: T[]) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = rand(i + 1); [x[i], x[j]] = [x[j], x[i]]; } return x; };
export type Dir = "u" | "d" | "l" | "r";
const KEYS: Record<string, Dir> = { ArrowUp: "u", ArrowDown: "d", ArrowLeft: "l", ArrowRight: "r", w: "u", s: "d", a: "l", d: "r" };

/** Swipe on `ref` or arrow keys / WASD. `live` = fire while the finger is still moving (snake), otherwise once per swipe. */
export function useDirs(ref: React.RefObject<HTMLElement | null>, on: (d: Dir) => void, live = false) {
  const cb = useRef(on); cb.current = on;
  useEffect(() => {
    const el = ref.current; if (!el) return;
    let sx = 0, sy = 0, down = false;
    const pd = (e: PointerEvent) => { sx = e.clientX; sy = e.clientY; down = true; };
    const pm = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      cb.current(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : dy > 0 ? "d" : "u");
      if (live) { sx = e.clientX; sy = e.clientY; } else down = false;
    };
    const pu = () => { down = false; };
    const k = (e: KeyboardEvent) => { const d = KEYS[e.key]; if (d) { e.preventDefault(); cb.current(d); } };
    el.addEventListener("pointerdown", pd); window.addEventListener("pointermove", pm); window.addEventListener("pointerup", pu); window.addEventListener("pointercancel", pu); window.addEventListener("keydown", k);
    return () => { el.removeEventListener("pointerdown", pd); window.removeEventListener("pointermove", pm); window.removeEventListener("pointerup", pu); window.removeEventListener("pointercancel", pu); window.removeEventListener("keydown", k); };
  }, [ref, live]);
}

/** Canvas that fills its box at the device's resolution. `frame(ctx, w, h, dt)` runs every frame (dt in seconds, paused while the tab is hidden). */
export function useStage(frame: (c: CanvasRenderingContext2D, w: number, h: number, dt: number) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cb = useRef(frame); cb.current = frame;
  useEffect(() => {
    const cv = ref.current!, c = cv.getContext("2d")!;
    let raf = 0, last = 0, w = 0, h = 0;
    const fit = () => { const r = cv.getBoundingClientRect(), q = Math.min(3, devicePixelRatio || 1); w = r.width; h = r.height; cv.width = Math.round(w * q); cv.height = Math.round(h * q); c.setTransform(q, 0, 0, q, 0, 0); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(cv);
    const tick = (t: number) => { raf = requestAnimationFrame(tick); const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t; if (w && !document.hidden) cb.current(c, w, h, dt); };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return ref;
}

export const C = { navy: "#153b59", navy2: "#2c5577", blue: "#6d91ac", silver: "#d4dde5", ivory: "#f5f6f4", gold: "#cf9d46", goldLt: "#f0cd8c", red: "#d65454", green: "#2ea069" };
export const isDark = () => document.documentElement.classList.contains("dark");
export function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 - Math.PI / 2, q = i % 2 ? r * 0.38 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }

/** Countdown in seconds; calls `done` once at 0. */
export function useCountdown(secs: number, running: boolean, done: () => void) {
  const [left, setLeft] = useState(secs);
  const cb = useRef(done); cb.current = done;
  useEffect(() => {
    if (!running) return;
    const end = Date.now() + left * 1000;
    const t = setInterval(() => { const l = Math.max(0, (end - Date.now()) / 1000); setLeft(l); if (l <= 0) { clearInterval(t); cb.current(); } }, 100);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  const add = useCallback((n: number) => setLeft((l) => Math.min(secs, l + n)), [secs]);
  return { left, add };
}
export function TimeBar({ left, of }: { left: number; of: number }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--line)]" role="timer" aria-label={`Sisa ${Math.ceil(left)} detik`}>
      <div className={left < of * 0.25 ? "h-full rounded-full bg-red-500" : "h-full rounded-full bg-[var(--color-gold)]"} style={{ width: `${(left / of) * 100}%`, transition: "width .1s linear" }} />
    </div>
  );
}

export function Result({ title, note, score, unit, record, onAgain, onBack }: { title: string; note?: string; score: string; unit: string; record: boolean; onAgain: () => void; onBack: () => void }) {
  useEffect(() => { haptic(record ? 20 : 10); }, [record]);
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center rounded-[26px] bg-[#0b1724]/35 p-4">
      <div role="alertdialog" aria-label={title} className="ask-card w-full max-w-xs rounded-[28px] p-5 text-center">
        <h3 className="text-lg font-extrabold" style={{ fontFamily: "var(--font-display)" }}>{title}</h3>
        {note && <p className="mt-1 text-[13.5px] text-pretty text-[var(--ink-2)]">{note}</p>}
        <p className="mt-3 text-[34px] leading-none font-extrabold tabular-nums" style={{ fontFamily: "var(--font-display)" }}>{score}</p>
        <p className="mt-1 text-[12.5px] text-[var(--ink-2)]">{unit}</p>
        {record && <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-gold)]/20 px-3 py-1 text-[12.5px] font-bold text-[var(--color-gold-dk)] dark:text-[var(--color-goldLt,#f0cd8c)]"><Trophy size={13} /> Rekor baru di perangkat ini</p>}
        <div className="mt-5 flex flex-col gap-2">
          <button type="button" autoFocus onClick={onAgain} className="ask-btn bg-[var(--color-navy)] text-white dark:bg-white dark:text-[#0b1724]"><span className="inline-flex items-center gap-2"><RotateCcw size={16} /> Main lagi</span></button>
          <button type="button" onClick={onBack} className="ask-btn bg-[var(--ink)]/7 hover:bg-[var(--ink)]/12">Pilih game lain</button>
        </div>
      </div>
    </div>
  );
}
