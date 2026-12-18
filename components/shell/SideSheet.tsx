"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion, useDragControls, type PanInfo } from "motion/react";
import { X } from "lucide-react";
import clsx from "clsx";
import { Icon } from "@/components/glass/Icon";
import { takeMorphOrigin } from "@/lib/morph";
import { haptic, useMediaNow } from "@/lib/prefs";

const EASE = [0.32, 0.72, 0, 1] as const;
const SheetContext = createContext<(() => void) | null>(null);
/** Inside a side sheet returns its close function, otherwise null. */
export const useSheetClose = () => useContext(SheetContext);

/**
 * Add/edit/import sheet; the list underneath stays in place. Closing = history back.
 * Tablet/desktop: glass panel from the right. Phone: bottom sheet — drag the handle down to close, up to go full height.
 * If the opener left a morph origin (the "+" button, a tile), the sheet grows out of it.
 */
export function SideSheet({ title, subtitle, icon, children }: { title: string; subtitle?: string; icon?: string; children: React.ReactNode }) {
  const router = useRouter();
  const phone = useMediaNow("(max-width: 639px)");
  const [open, setOpen] = useState(true);
  const [full, setFull] = useState(false);
  const [origin] = useState(() => (typeof window !== "undefined" ? takeMorphOrigin() : null));
  const drag = useDragControls();
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) close(); };
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [close]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 110 || info.velocity.y > 600) { haptic(8); close(); }
    else if (info.offset.y < -50 || info.velocity.y < -500) { if (!full) haptic(8); setFull(true); }
  };
  const startDrag = (e: React.PointerEvent) => { if (phone && !(e.target as HTMLElement).closest("button, a, input")) drag.start(e); };

  // grow out of the tapped element (circle reveal in viewport coordinates)
  const at = origin ? `${Math.round(origin.x + origin.w / 2)}px ${Math.round(origin.y + origin.h / 2)}px` : null;
  const morph = at ? {
    initial: { clipPath: `circle(${Math.max(origin!.w, origin!.h) / 2}px at ${at})` },
    animate: { clipPath: `circle(150% at ${at})` },
    exit: { clipPath: `circle(${Math.max(origin!.w, origin!.h) / 2}px at ${at})` },
    transition: { duration: 0.5, ease: EASE },
  } : null;
  // both axes in every variant, so switching phone ⇄ desktop mid-animation can never leave the sheet off-screen
  const slide = phone
    ? { initial: { x: 0, y: "100%" }, animate: { x: 0, y: 0 }, exit: { x: 0, y: "100%" }, transition: { duration: 0.42, ease: EASE } }
    : { initial: { x: "100%", y: 0 }, animate: { x: 0, y: 0 }, exit: { x: "100%", y: 0 }, transition: { duration: 0.42, ease: EASE } };
  const anim = morph ?? slide;

  return (
    <AnimatePresence onExitComplete={() => router.back()}>
      {open && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div className="absolute inset-0 bg-[#0b1724]/30 backdrop-blur-[2px]" onClick={close}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
          <motion.div className="pointer-events-none absolute inset-0" {...anim}>
            <motion.aside
              drag={phone ? "y" : false} dragControls={drag} dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.06, bottom: 0.75 }} onDragEnd={onDragEnd}
              className={clsx("glass pointer-events-auto absolute flex flex-col overflow-hidden",
                phone
                  ? clsx("inset-x-0 bottom-0 rounded-t-[28px] pb-[env(safe-area-inset-bottom)] transition-[height] duration-300", full ? "h-[calc(100dvh-env(safe-area-inset-top)-8px)]" : "max-h-[88dvh]")
                  : "inset-y-3 right-3 w-[min(680px,calc(100vw-1.5rem))] rounded-[28px]")}>
              {phone && (
                <div className="flex shrink-0 touch-none justify-center pt-2.5 pb-1" onPointerDown={startDrag} onDoubleClick={() => setFull((f) => !f)}>
                  <span className="h-1.5 w-11 rounded-full bg-[var(--ink-2)]/35" aria-hidden />
                </div>
              )}
              <header className={clsx("flex shrink-0 items-center gap-3 border-b border-[var(--line)] px-5", phone ? "touch-none pb-3 pt-1" : "py-4")} onPointerDown={startDrag}>
                {icon && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/50 text-[var(--color-gold-dk)] dark:bg-white/10 dark:text-[var(--color-gold)]"><Icon name={icon} size={19} /></span>}
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-lg font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{title}</h2>
                  {subtitle && <p className="truncate text-xs text-[var(--ink-2)]">{subtitle}</p>}
                </div>
                <button className="btn btn-icon btn-sm" onClick={close} aria-label="Tutup (Esc)" title="Tutup (Esc)"><X size={16} /></button>
              </header>
              <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4">
                <SheetContext.Provider value={close}>{children}</SheetContext.Provider>
              </div>
            </motion.aside>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
