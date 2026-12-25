"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { animate, motion } from "motion/react";
import { peekMorphOrigin, takeMorphOrigin } from "@/lib/morph";
import { Icon } from "@/components/glass/Icon";
import { useDockSource } from "@/lib/dock";

const EASE = [0.32, 0.72, 0, 1] as const;
const EASE_CSS = "cubic-bezier(0.32, 0.72, 0, 1)";

/**
 * Page title. With `morphId`, opening a record from a card is a shared-element ("magic move") transition:
 * the tapped card grows into the header while its avatar, name and subtitle fly to their new places (FLIP).
 * StackView cross-fades the pages meanwhile instead of sliding (see StackView: morph navigation).
 * While scrolling, icon and title fly into the header (lib/dock.ts); `dock` = other words for there, `context` = its second line.
 */
export function PageHeader({ title, subtitle, icon, children, morphId, media, dock, context, dockMedia, chips }: {
  title: string; subtitle?: string; icon?: string; children?: React.ReactNode; morphId?: string; media?: React.ReactNode; dock?: string; context?: string; dockMedia?: React.ReactNode; /** status chips beside the subtitle */ chips?: React.ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const h1 = useRef<HTMLHeadingElement>(null);
  const mediaEl = useRef<HTMLSpanElement>(null);
  const sub = useRef<HTMLParagraphElement>(null);
  const mediaIn = useRef<HTMLSpanElement>(null);
  useDockSource({ title: h1, media: mediaIn, sub }, { label: dock ?? title, context, icon, mediaNode: dockMedia });
  const [morphing] = useState(() => (typeof window !== "undefined" && morphId ? peekMorphOrigin()?.id === morphId : false));
  useLayoutEffect(() => {
    if (!morphing || !h1.current) return;
    const o = takeMorphOrigin(morphId);
    if (!o) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    window.scrollTo({ top: 0 }); // StackView scrolls to top after this effect; measure where things will really be
    const opts = { duration: 0.55, ease: EASE };
    const fly = (el: HTMLElement, from: { x: number; y: number; w: number; h: number }, by: "w" | "h", extra?: Record<string, number[]>) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      el.style.transformOrigin = "left top";
      const s = by === "w" ? from.w / r.width : Math.min(1.2, from.h / r.height);
      animate(el, { x: [from.x - r.left, 0], y: [from.y - r.top, 0], scale: [s, 1], ...extra }, opts);
    };
    // the card itself: a plain surface that grows from the tapped card into the header and dissolves
    const c = o.parts?.card, host = root.current;
    if (c && host) {
      const f = host.getBoundingClientRect();
      const pad = 12;
      const g = document.createElement("div");
      g.setAttribute("aria-hidden", "true");
      Object.assign(g.style, {
        position: "fixed", zIndex: "0", pointerEvents: "none", left: "0", top: "0",
        background: "var(--th-bg)", border: "1px solid var(--line)", boxShadow: "0 18px 40px -18px rgba(21,59,89,.45)",
      });
      host.prepend(g);
      const a = g.animate([
        { left: `${c.x}px`, top: `${c.y}px`, width: `${c.w}px`, height: `${c.h}px`, borderRadius: `${c.r}px`, opacity: 1 },
        { opacity: 0.9, offset: 0.55 },
        { left: `${f.left - pad}px`, top: `${f.top - pad}px`, width: `${f.width + pad * 2}px`, height: `${f.height + pad * 2}px`, borderRadius: "28px", opacity: 0 },
      ], { duration: 600, easing: EASE_CSS, fill: "forwards" });
      a.finished.finally(() => g.remove()).catch(() => {});
    }
    fly(h1.current, o, "h");
    const av = o.parts?.avatar;
    if (mediaEl.current) {
      if (av) fly(mediaEl.current, av, "w");
      else animate(mediaEl.current, { opacity: [0, 1], scale: [0.6, 1] }, { ...opts, delay: 0.12 });
    }
    if (sub.current) {
      if (o.parts?.sub) fly(sub.current, o.parts.sub, "h", { opacity: [0.3, 1] });
      else animate(sub.current, { opacity: [0, 1], y: [6, 0] }, { ...opts, delay: 0.12 });
    }
  }, [morphing, morphId]);
  return (
    <div ref={root} className="mb-[var(--sp-part)] flex flex-wrap items-end justify-between gap-3 sm:gap-4">
      <motion.div initial={morphing ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: 0.05 }} className={morphing ? "relative z-[1] flex min-w-0 items-center gap-3.5" : "flex min-w-0 items-center gap-3.5"}>
        {(media || icon) && (
          <span ref={mediaEl} className="inline-flex shrink-0">
            <span ref={mediaIn} className="inline-flex">{media ?? (
              <span className="glass flex h-11 w-11 shrink-0 sm:h-12 sm:w-12 items-center justify-center rounded-2xl text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]">
                <Icon name={icon!} size={22} />
              </span>
            )}</span>
          </span>
        )}
        <div className="min-w-0">
          <h1 ref={h1} className="line-clamp-2 text-[22px] leading-[1.15] font-extrabold tracking-tight text-[var(--color-navy)] sm:truncate sm:text-[28px] sm:leading-tight dark:text-white" style={{ fontFamily: "var(--font-display)", transformOrigin: "left top" }}>{title}</h1>
          <div className={chips ? "mt-1 flex flex-wrap items-center gap-x-2 gap-y-1.5" : "contents"}>
            {subtitle && <p ref={sub} className={`line-clamp-2 min-w-0 text-sm text-[var(--ink-2)] sm:truncate${chips ? "" : " mt-1"}`}>{subtitle}</p>}
            {chips}
          </div>
        </div>
      </motion.div>
      {children && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE, delay: morphing ? 0.18 : 0.1 }} className={morphing ? "relative z-[1] flex flex-wrap items-center gap-2" : "flex flex-wrap items-center gap-2"}>{children}</motion.div>}
    </div>
  );
}
