"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import clsx from "clsx";
import { useHold, holdRingStyle } from "@/lib/hold";
import { useMediaNow } from "@/lib/prefs";
import { BottomSheet } from "@/components/shell/BottomSheet";

export type HoldItem = { label: string; sub?: string; icon?: LucideIcon; href?: string; newTab?: boolean; onSelect?: () => void | Promise<unknown>; danger?: boolean };

/**
 * "Double menu" button: a tap does the normal thing (the child's own click / link),
 * press-and-hold (or right-click) opens more actions — a popover on desktop, a bottom sheet on phones.
 */
export function HoldMenu({ items, title, children, className, align = "left" }:
  { items: HoldItem[]; title?: string; children: React.ReactNode; className?: string; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const phone = useMediaNow("(max-width: 639px)");
  const router = useRouter();
  const ref = useRef<HTMLSpanElement>(null);
  const hold = useHold(() => setOpen(true));
  useEffect(() => {
    if (!open || phone) return;
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", down); window.addEventListener("keydown", key);
    return () => { window.removeEventListener("pointerdown", down); window.removeEventListener("keydown", key); };
  }, [open, phone]);

  const run = async (it: HoldItem) => {
    setOpen(false);
    if (it.href) { if (it.newTab) window.open(it.href, "_blank", "noopener"); else router.push(it.href); return; }
    await it.onSelect?.();
  };
  const list = (
    <div role="menu" className="flex flex-col" onPointerDown={(e) => e.stopPropagation()}>
      {items.map((it) => {
        const I = it.icon;
        return (
          <button key={it.label} type="button" role="menuitem" onClick={() => run(it)}
            className={clsx("flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-black/5 dark:hover:bg-white/10", it.danger && "text-red-600 dark:text-red-400")}>
            {I && <I size={16} className="shrink-0 opacity-80" />}
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{it.label}</span>{it.sub && <span className="line-clamp-2 text-xs text-[var(--ink-2)]">{it.sub}</span>}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <span ref={ref} className={clsx("relative inline-flex", className)} {...hold.bind}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}>
      {hold.progress > 0 && <span aria-hidden className="pointer-events-none absolute -inset-1 z-10 rounded-full" style={holdRingStyle(hold.progress)} />}
      {children}
      {phone ? (
        <BottomSheet open={open} onClose={() => setOpen(false)} title={title ?? "Pilihan lain"}>{list}</BottomSheet>
      ) : (
        <AnimatePresence>
          {open && (
            <motion.div initial={{ opacity: 0, y: -4, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 520, damping: 34 }} style={{ transformOrigin: align === "right" ? "top right" : "top left" }}
              className={clsx("absolute top-full z-50 mt-2 w-64 rounded-2xl border border-[var(--line)] bg-[var(--th-bg)] p-1.5 shadow-2xl", align === "right" ? "right-0" : "left-0")}>
              {title && <p className="px-3 pt-1 pb-1.5 text-[11px] font-semibold tracking-wide text-[var(--ink-2)] uppercase">{title}</p>}
              {list}
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </span>
  );
}
