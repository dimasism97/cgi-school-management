"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { haptic } from "@/lib/prefs";

/**
 * Press-and-hold: returns props for the element plus `progress` (0..1) for a fill ring.
 * A hold fires `onHold` and swallows the click that follows; a short tap is a normal click.
 * Moving the finger more than 10px cancels (so scrolling never triggers it).
 */
export function useHold(onHold: (pt: { x: number; y: number }) => void, ms = 480) {
  const [progress, setProgress] = useState(0);
  const t0 = useRef(0);
  const raf = useRef(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const cb = useRef(onHold);
  cb.current = onHold;

  const stop = useCallback(() => { cancelAnimationFrame(raf.current); start.current = null; setProgress(0); }, []);
  useEffect(() => stop, [stop]);

  const tick = useCallback(() => {
    if (!start.current) return;
    const p = Math.min(1, (performance.now() - t0.current) / ms);
    setProgress(p);
    if (p >= 1) { fired.current = true; haptic(15); const pt = start.current; stop(); cb.current(pt); return; }
    raf.current = requestAnimationFrame(tick);
  }, [ms, stop]);

  return {
    progress,
    bind: {
      "data-hold": "",
      onPointerDown: (e: React.PointerEvent) => {
        if (e.button !== 0) return;
        fired.current = false; start.current = { x: e.clientX, y: e.clientY }; t0.current = performance.now();
        raf.current = requestAnimationFrame(tick);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) stop();
      },
      onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop,
      onContextMenu: (e: React.MouseEvent) => { if (e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType === "touch") e.preventDefault(); },
      onClickCapture: (e: React.MouseEvent) => { if (fired.current) { e.preventDefault(); e.stopPropagation(); fired.current = false; } },
    },
  };
}

/** Thin ring that fills while holding. Place inside a `relative` element. */
export function holdRingStyle(progress: number): React.CSSProperties | undefined {
  if (!progress) return undefined;
  return { background: `conic-gradient(var(--color-gold) ${progress * 360}deg, transparent 0)`, WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))", mask: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))" };
}
