"use client";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Icon } from "@/components/glass/Icon";
import { dockSource, onDock, type DockSource } from "@/lib/dock";

const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** scroll distance of the trip from page to header */
const TRIP = 46;

/**
 * Shrinking header, "magic move" part: as the page title reaches the header, its icon and text leave the page, shrink and
 * land in the header bar, following the finger; scrolling back returns them. The copy lives here, in the header; the
 * originals are only faded, so nothing in the page moves. Progress is also published as --dock (0 → 1) on the header,
 * which folds the phone search pill into a round button.
 */
export function DockTitle({ fallback, icon, className }: { fallback: string; icon?: string; className?: string }) {
  const [src, setSrc] = useState<DockSource | null>(null);
  const [docked, setDocked] = useState(false);
  const slot = useRef<HTMLButtonElement>(null), ic = useRef<HTMLSpanElement>(null), txt = useRef<HTMLSpanElement>(null), ctx = useRef<HTMLSpanElement>(null);
  const cur = useRef(0);
  useEffect(() => { const f = () => setSrc(dockSource()); f(); return onDock(f); }, []);

  useEffect(() => {
    const root = slot.current, bar = root?.closest<HTMLElement>("header"), t = txt.current, i = ic.current;
    if (!root || !bar || !t) return;
    const calm = () => document.documentElement.classList.contains("reduce-motion") || matchMedia("(prefers-reduced-motion: reduce)").matches;
    let still = calm(), raf = 0;
    const font = (el: Element) => parseFloat(getComputedStyle(el).fontSize) || 16;
    const lineOf = (el: Element) => parseFloat(getComputedStyle(el).lineHeight) || font(el) * 1.2;
    let sFont = 0, sLine = 0, tFont = 0, many = false;
    const measure = () => {
      still = calm(); tFont = font(t);
      if (src) { sFont = font(src.title); sLine = lineOf(src.title); many = src.title.getBoundingClientRect().height > sLine * 1.6; }
    };
    const frame = () => {
      raf = 0;
      // where the bar ends when it is full height; the trip starts as the title is about to slide under it
      const edge = bar.getBoundingClientRect().top + bar.offsetHeight + 6;
      const s = src?.title.isConnected ? src.title.getBoundingClientRect() : null;
      const goal = s && s.height ? (edge - s.top) / TRIP : (window.scrollY - 24) / 40;
      const to = Math.min(1, Math.max(0, goal));
      // a fast flick would skip the trip: let it catch up over a few frames instead of jumping
      const step = still ? 1 : 0.13;
      cur.current = Math.abs(to - cur.current) <= step ? to : cur.current + Math.sign(to - cur.current) * step;
      const p = cur.current, e = smooth(p);
      bar.style.setProperty("--dock", String(still ? Math.round(p) : +p.toFixed(3)));
      setDocked(p > 0.6);
      // same words on both ends: one object that travels. Otherwise the two texts swap halfway, overlapping, so that a
      // scroll that stops midway never leaves the page without a title; with reduced motion they simply change places
      const swap = !src || many || src.label !== src.title.textContent || still;
      const half = p > 0.5 ? 1 : 0;
      const copy = still ? half : p === 0 ? 0 : swap ? smooth((p - 0.12) / 0.4) : 1;
      t.style.opacity = String(copy);
      if (ctx.current) ctx.current.style.opacity = String(smooth((p - 0.7) / 0.3));
      if (i) i.style.opacity = p === 0 ? "0" : src?.media && !still ? "1" : String(copy);
      if (src) {
        src.title.style.opacity = String(still ? 1 - half : p === 0 ? 1 : swap ? 1 - smooth(p / 0.42) : 0);
        if (src.media) src.media.style.opacity = p === 0 ? "1" : still ? String(1 - half) : "0";
        if (src.sub) src.sub.style.opacity = String(still ? 1 - half : 1 - smooth(p / 0.4));
      }
      const r = root.getBoundingClientRect();
      const move = (el: HTMLElement, from: DOMRect, size: number, sLineH: number) => {
        // resting place, without the transform that is on it now. Sideways runs ahead, so the icon passes beside the ☰ button, not over it
        const x = r.left + el.offsetLeft, cy = r.top + el.offsetTop + el.offsetHeight / 2;
        const top = Math.max(from.top, edge - TRIP - 8);
        el.style.transform = p === 1 ? "" : `translate(${lerp(from.left - x, 0, smooth(p / 0.5)).toFixed(2)}px, ${lerp(top + sLineH / 2 - cy, 0, e).toFixed(2)}px) scale(${lerp(size, 1, e).toFixed(4)})`;
      };
      if (s && s.height && !still) {
        t.style.maxWidth = p === 1 || p === 0 ? "" : `${lerp(Math.max(s.width, 0) / (sFont / tFont) + 2, Math.max(40, r.width - t.offsetLeft), e * e * e)}px`;
        move(t, s, sFont / tFont, sLine);
        if (i && src!.media) { const m = src!.media.getBoundingClientRect(); move(i, m, m.width / i.offsetWidth, m.height); }
      } else { const y = still || p === 1 ? "" : `translateY(${(1 - e) * 12}px)`; t.style.transform = y; if (i) i.style.transform = y; }
      if (cur.current !== to) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const again = () => { measure(); kick(); };
    measure(); kick();
    // the page may still be sliding in, and fonts or photos may still arrive
    const later = [350, 700].map((ms) => setTimeout(again, ms));
    window.addEventListener("scroll", kick, { passive: true }); window.addEventListener("resize", again);
    return () => { window.removeEventListener("scroll", kick); window.removeEventListener("resize", again); later.forEach(clearTimeout); cancelAnimationFrame(raf); };
  }, [src, fallback]);

  const label = src?.label ?? fallback, name = src ? src.icon : icon;
  return (
    <button ref={slot} type="button" tabIndex={docked ? 0 : -1} aria-hidden={!docked} title="Kembali ke atas"
      aria-label={`${label}${src?.context ? `, ${src.context}` : ""}. Kembali ke atas halaman`} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className={clsx("absolute inset-y-0 flex min-w-0 items-center gap-2 text-left", !docked && "pointer-events-none", className)}>
      {(src?.mediaNode || name) && (
        <span ref={ic} className="grid h-8 w-8 shrink-0 origin-left place-items-center opacity-0">
          {src?.mediaNode ?? <span className="grid h-full w-full place-items-center rounded-[10px] bg-white/70 text-[var(--color-gold-dk)] shadow-[0_1px_3px_rgba(21,59,89,.12)] dark:bg-white/10 dark:text-[var(--color-gold)]"><Icon name={name!} size={16} /></span>}
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col items-start justify-center">
        <span ref={txt} className="block max-w-full origin-left truncate text-[15px] leading-[1.25] font-extrabold tracking-tight text-[var(--color-navy)] opacity-0 md:text-[16px] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{label}</span>
        {src?.context && <span ref={ctx} className="block max-w-full truncate text-[11.5px] leading-[1.25] text-[var(--ink-2)] opacity-0">{src.context}</span>}
      </span>
    </button>
  );
}
