"use client";
import { useEffect } from "react";

const SEL = ".btn, [data-gaze], .ask-btn";
/** Mouse only: the control under the pointer gets a soft light that follows it (--gx/--gy, styles in globals.css). */
export function useGaze() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let raf = 0, last: PointerEvent | null = null;
    const paint = () => {
      raf = 0;
      const el = (last?.target as HTMLElement | null)?.closest?.<HTMLElement>(SEL);
      if (!el || !last) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--gx", `${last.clientX - r.left}px`);
      el.style.setProperty("--gy", `${last.clientY - r.top}px`);
    };
    const move = (e: PointerEvent) => { last = e; if (!raf) raf = requestAnimationFrame(paint); };
    window.addEventListener("pointermove", move, { passive: true });
    return () => { window.removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);
}
