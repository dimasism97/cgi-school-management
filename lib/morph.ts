"use client";
/**
 * Where the next sheet/dialog should grow from: the tapped tile, button or row.
 * Set it right before navigating/opening; the opener reads it once (stale after 1.5 s).
 */
type Origin = { x: number; y: number; w: number; h: number; at: number; title?: string; id?: string };
let origin: Origin | null = null;

export function setMorphOrigin(r: DOMRect | { left: number; top: number; width: number; height: number }, extra?: { title?: string; id?: string }) {
  origin = { x: r.left, y: r.top, w: r.width, h: r.height, at: Date.now(), ...extra };
}
export function takeMorphOrigin(match?: string): Origin | null {
  const o = origin;
  if (!o || Date.now() - o.at > 1500) return null;
  if (match !== undefined && o.id !== match) return null;
  origin = null;
  return o;
}
export function peekMorphOrigin(): Origin | null {
  return origin && Date.now() - origin.at <= 1500 ? origin : null;
}

/**
 * Circle-reveal `el` out of the origin rect. The clip sits on the glass element itself (a clipped *ancestor*
 * would cut backdrop-filter off from the page behind it) and is removed when done.
 */
export function revealFrom(el: HTMLElement, o: { x: number; y: number; w: number; h: number }, duration = 0.45) {
  const r = el.getBoundingClientRect();
  const cx = o.x + o.w / 2 - r.left, cy = o.y + o.h / 2 - r.top;
  const r0 = Math.max(o.w, o.h) / 2;
  const r1 = Math.hypot(Math.max(cx, r.width - cx), Math.max(cy, r.height - cy)) + 2;
  const a = el.animate(
    [{ clipPath: `circle(${r0}px at ${cx}px ${cy}px)` }, { clipPath: `circle(${r1}px at ${cx}px ${cy}px)` }],
    { duration: duration * 1000, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
  );
  return a.finished.catch(() => {});
}
