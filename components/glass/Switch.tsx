"use client";
import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform, useVelocity } from "motion/react";
import clsx from "clsx";
import { haptic } from "@/lib/prefs";

/* Track and thumb in px. The thumb is a wide capsule (iOS 26 and later), not a circle. */
const SIZE = { md: { w: 64, h: 28, tw: 39, th: 24 }, sm: { w: 52, h: 24, tw: 31, th: 20 } } as const;
const PAD = 2;
const still = () => typeof document !== "undefined" && document.documentElement.classList.contains("reduce-motion");

/**
 * iOS-style switch. Pressing lifts the thumb and turns it into clear glass; it stretches while it travels and squashes
 * against the end of the track before it settles. Tap, drag, Space, or tap its <label>.
 * It is a real checkbox underneath, so `name` submits "on" with a form (uncontrolled: `defaultChecked`).
 */
export function Switch({ checked, defaultChecked, onChange, name, label, disabled, size = "md", className }: {
  checked?: boolean; defaultChecked?: boolean; onChange?: (v: boolean) => void; name?: string; label?: string; disabled?: boolean; size?: keyof typeof SIZE; className?: string;
}) {
  const { w, h, tw, th } = SIZE[size];
  const T = w - tw - PAD * 2; // distance the thumb travels
  const [own, setOwn] = useState(!!defaultChecked);
  const on = checked ?? own;
  const input = useRef<HTMLInputElement>(null);
  const x = useMotionValue(on ? T : 0);
  const press = useMotionValue(0);
  const speed = useVelocity(x);

  // x may overshoot the track: the part past the end is not shown as movement but as squash against that end
  const pos = useTransform(() => Math.min(T, Math.max(0, x.get())));
  const over = useTransform(() => Math.min(9, Math.abs(x.get() - pos.get())));
  const stretch = useTransform(() => Math.min(0.26, Math.abs(speed.get()) / 1600));
  const scaleX = useTransform(() => (1 + stretch.get() - (over.get() / tw) * 1.5) * (1 + press.get() * 0.16));
  const scaleY = useTransform(() => (1 - stretch.get() * 0.5 + (over.get() / th) * 0.75) * (1 + press.get() * 0.3));
  const originX = useTransform(() => (x.get() > T ? 1 : x.get() < 0 ? 0 : 0.5));
  const fill = useTransform(() => pos.get() / T);
  const solid = useTransform(() => 1 - press.get() * 0.72);

  useEffect(() => {
    if (drag.current?.moved) return;
    const c = still() ? (x.set(on ? T : 0), null) : animate(x, on ? T : 0, { type: "spring", stiffness: 430, damping: 19, mass: 0.8 });
    return () => c?.stop();
  }, [on, T, x]);

  const drag = useRef<{ x0: number; from: number; moved: boolean } | null>(null);
  const skipClick = useRef(false);
  const lift = (v: number) => { if (still()) press.set(0); else animate(press, v, { type: "spring", stiffness: 520, damping: v ? 26 : 20 }); };
  const down = (e: React.PointerEvent) => {
    if (disabled || e.button !== 0) return;
    drag.current = { x0: e.clientX, from: on ? T : 0, moved: false };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    lift(1);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x0;
    if (!d.moved && Math.abs(dx) < 4) return;
    d.moved = true;
    const p = d.from + dx;
    x.set(p < 0 ? p * 0.25 : p > T ? T + (p - T) * 0.25 : p); // past the end it only squashes
  };
  const up = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    drag.current = null; lift(0);
    if (!d.moved) return; // a plain tap: the checkbox handles it
    const want = e.type !== "pointercancel" && (x.get() > T / 2);
    const next = e.type === "pointercancel" ? on : want;
    if (next !== on) input.current?.click(); // goes through the checkbox, so forms and labels hear a real change
    else animate(x, on ? T : 0, { type: "spring", stiffness: 430, damping: 19, mass: 0.8 });
    skipClick.current = true; // the browser may still send its own click for this gesture
    setTimeout(() => { skipClick.current = false; }, 60);
  };

  return (
    <span className={clsx("relative inline-block shrink-0 align-middle", disabled && "opacity-45", className)} style={{ width: w, height: h }}>
      <input ref={input} type="checkbox" role="switch" name={name} checked={on} aria-label={label} disabled={disabled}
        onClick={(e) => { if (skipClick.current) { skipClick.current = false; e.preventDefault(); } }}
        onChange={(e) => { const v = e.target.checked; haptic(8); setOwn(v); onChange?.(v); }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
        className="peer absolute -inset-x-1 -inset-y-2 z-10 m-0 cursor-pointer touch-pan-y opacity-0 disabled:cursor-not-allowed" />
      <span aria-hidden className="sw-track absolute inset-0 rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--color-gold)]">
        <motion.span className="sw-on absolute inset-0 rounded-full" style={{ opacity: fill }} />
      </span>
      <motion.span aria-hidden className="absolute" style={{ left: PAD, top: PAD, width: tw, height: th, x: pos, scaleX, scaleY, originX }}>
        <span className="sw-glass absolute inset-0 rounded-full" />
        <motion.span className="sw-thumb absolute inset-0 rounded-full" style={{ opacity: solid }} />
      </motion.span>
    </span>
  );
}
