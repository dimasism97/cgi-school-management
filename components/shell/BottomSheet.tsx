"use client";
import { useFocusTrap } from "@/lib/focus";
import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls, type PanInfo } from "motion/react";
import { X } from "lucide-react";
import clsx from "clsx";
import { haptic } from "@/lib/prefs";
import { useRecede } from "@/lib/recede";
import { DIM_OUT, SHEET_OUT } from "@/lib/motion";

const EASE = [0.32, 0.72, 0, 1] as const;

/**
 * Generic sheet: bottom sheet on phones (drag the handle down to close), centred card on larger screens.
 * Rendered in a portal so it sits above the shell (and the bottom nav).
 */
export function BottomSheet({ open, onClose, title, children, footer, className, bare }:
  { open: boolean; onClose: () => void; title?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; className?: string; /** children bring their own padding (edge-to-edge sticky footers) */ bare?: boolean }) {
  const [mounted, setMounted] = useState(false);
  const drag = useDragControls();
  const box = useRef<HTMLDivElement>(null);
  useFocusTrap(box, open && mounted);
  useRecede(open);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  const onDragEnd = (_: unknown, i: PanInfo) => { if (i.offset.y > 90 || i.velocity.y > 550) { haptic(8); onClose(); } };
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div ref={box} className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
          <motion.div className="absolute inset-0 bg-[#0b1724]/30" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: DIM_OUT }} />
          <motion.div
            drag="y" dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.04, bottom: 0.8 }} onDragEnd={onDragEnd}
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%", transition: SHEET_OUT }} transition={{ duration: 0.4, ease: EASE }}
            className={clsx("glass relative flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-[28px] pb-[env(safe-area-inset-bottom)] sm:max-w-md sm:rounded-[28px] sm:pb-0", className)}>
            <div className="shrink-0 touch-none cursor-grab pt-2.5 sm:hidden" onPointerDown={(e) => drag.start(e)}>
              <span className="mx-auto block h-1.5 w-11 rounded-full bg-[var(--ink-2)]/35" aria-hidden />
            </div>
            {title && (
              <header className="flex shrink-0 touch-none items-center gap-2 px-5 pt-2 pb-2 sm:pt-4" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest("button")) drag.start(e); }}>
                <h2 className="min-w-0 flex-1 truncate text-base font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{title}</h2>
                <button className="btn btn-icon btn-sm" onClick={onClose} aria-label="Tutup"><X size={15} /></button>
              </header>
            )}
            <div className={clsx("scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain", !bare && "px-5 pb-4")}>{children}</div>
            {footer && <div className="shrink-0 border-t border-[var(--line)] px-5 py-3">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
