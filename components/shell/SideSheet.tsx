"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { Icon } from "@/components/glass/Icon";

const EASE = [0.32, 0.72, 0, 1] as const;
const SheetContext = createContext<(() => void) | null>(null);
/** Inside a side sheet returns its close function, otherwise null. */
export const useSheetClose = () => useContext(SheetContext);

/** Right-hand glass sheet used for add/edit forms; the list underneath stays in place. Closing = history back. */
export function SideSheet({ title, subtitle, icon, children }: { title: string; subtitle?: string; icon?: string; children: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [close]);
  return (
    <AnimatePresence onExitComplete={() => router.back()}>
      {open && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div className="absolute inset-0 bg-[#0b1724]/25 backdrop-blur-[2px]" onClick={close}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} />
          <motion.aside
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ duration: 0.42, ease: EASE }}
            className="glass absolute inset-y-0 right-0 flex w-full flex-col overflow-hidden sm:inset-y-3 sm:right-3 sm:w-[min(680px,calc(100vw-1.5rem))] sm:rounded-[28px]">
            <header className="flex items-center gap-3 border-b border-[var(--line)] px-5 py-4">
              {icon && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/50 text-[var(--color-gold-dk)] dark:bg-white/10 dark:text-[var(--color-gold)]"><Icon name={icon} size={19} /></span>}
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-lg font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{title}</h2>
                {subtitle && <p className="truncate text-xs text-[var(--ink-2)]">{subtitle}</p>}
              </div>
              <button className="btn btn-icon btn-sm" onClick={close} aria-label="Tutup (Esc)" title="Tutup (Esc)"><X size={16} /></button>
            </header>
            <div className="scroll-thin flex-1 overflow-y-auto px-5 pt-4">
              <SheetContext.Provider value={close}>{children}</SheetContext.Provider>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

