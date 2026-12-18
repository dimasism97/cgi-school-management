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
