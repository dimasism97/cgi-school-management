"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { animate, motion } from "motion/react";
import { peekMorphOrigin, takeMorphOrigin } from "@/lib/morph";
import { Icon } from "@/components/glass/Icon";

/**
 * Page title. With `morphId`, the title flies in from the list row that was tapped (FLIP),
 * while StackView cross-fades instead of sliding (see StackView: morph navigation).
 */
export function PageHeader({ title, subtitle, icon, children, morphId, media }: { title: string; subtitle?: string; icon?: string; children?: React.ReactNode; morphId?: string; media?: React.ReactNode }) {
  const h1 = useRef<HTMLHeadingElement>(null);
  const [morphing] = useState(() => (typeof window !== "undefined" && morphId ? peekMorphOrigin()?.id === morphId : false));
  useLayoutEffect(() => {
    if (!morphing || !h1.current) return;
    const o = takeMorphOrigin(morphId);
    if (!o) return;
    const el = h1.current;
    window.scrollTo({ top: 0 }); // StackView scrolls to top after this effect; measure where the title will really be
    const r = el.getBoundingClientRect();
    const s = Math.min(1, o.h / r.height);
    animate(el, { x: [o.x - r.left, 0], y: [o.y - r.top, 0], scale: [s, 1] }, { duration: 0.5, ease: [0.32, 0.72, 0, 1] });
  }, [morphing, morphId]);
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <motion.div initial={morphing ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1], delay: 0.05 }} className="flex min-w-0 items-center gap-3.5">
        {media ?? (icon && (
          <span className="glass flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]">
            <Icon name={icon} size={22} />
          </span>
        ))}
        <div className="min-w-0">
          <h1 ref={h1} className="truncate text-2xl font-extrabold tracking-tight text-[var(--color-navy)] sm:text-[28px] dark:text-white" style={{ fontFamily: "var(--font-display)", transformOrigin: "left top" }}>{title}</h1>
          {subtitle && <p className="mt-0.5 truncate text-sm text-[var(--ink-2)]">{subtitle}</p>}
        </div>
      </motion.div>
      {children && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1], delay: 0.1 }} className="flex flex-wrap items-center gap-2">{children}</motion.div>}
    </div>
  );
}
