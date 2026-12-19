"use client";
/**
 * Where the next sheet/dialog should grow from: the tapped tile, button or row.
 * Set it right before navigating/opening; the opener reads it once (stale after 1.5 s).
 */
type Rect = { x: number; y: number; w: number; h: number };
type Origin = Rect & { at: number; title?: string; id?: string; parts?: { card?: Rect & { r: number }; avatar?: Rect; sub?: Rect } };
let origin: Origin | null = null;

export function setMorphOrigin(r: DOMRect | { left: number; top: number; width: number; height: number }, extra?: { title?: string; id?: string; parts?: Origin["parts"] }) {
  origin = { x: r.left, y: r.top, w: r.width, h: r.height, at: Date.now(), ...extra };
}
// a record page may need a server round trip first, so a card → page morph waits a little longer
const ttl = (o: Origin) => (o.parts ? 2500 : 1500);
export function takeMorphOrigin(match?: string): Origin | null {
  const o = origin;
  if (!o || Date.now() - o.at > ttl(o)) return null;
  if (match !== undefined && o.id !== match) return null;
  origin = null;
  return o;
}
const rectOf = (el: Element | null | undefined): Rect | undefined => {
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  return r.width && r.height ? { x: r.left, y: r.top, w: r.width, h: r.height } : undefined;
};
/**
 * Shared-element origin for opening a record from a card/row: the card itself plus its
 * `[data-morph-title]`, `[data-morph-avatar]` and `[data-morph-sub]` pieces, which the record's PageHeader flies in from.
 */
export function morphFromCard(card: HTMLElement, id: string, title?: string) {
  const t = card.querySelector("[data-morph-title]") ?? card;
  const c = rectOf(card);
  setMorphOrigin(t.getBoundingClientRect(), {
    id, title,
    parts: {
      card: c && { ...c, r: parseFloat(getComputedStyle(card).borderTopLeftRadius) || 16 },
      avatar: rectOf(card.querySelector("[data-morph-avatar]")),
      sub: rectOf(card.querySelector("[data-morph-sub]")),
    },
  });
}
export function peekMorphOrigin(): Origin | null {
  return origin && Date.now() - origin.at <= ttl(origin) ? origin : null;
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
