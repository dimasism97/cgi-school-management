"use client";
import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertTriangle } from "lucide-react";

type Action = { label: string; onClick: () => void | Promise<unknown> };
type Opts = { action?: Action; duration?: number };
type T = { id: number; msg: string; kind: "ok" | "err"; action?: Action };
type Push = (msg: string, kind?: "ok" | "err", opts?: Opts) => void;
const Ctx = createContext<Push>(() => {});
/** toast("Tersimpan"), toast("Gagal", "err"), toast("Dihapus", "ok", { action: { label: "Urungkan", onClick } }) */
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const drop = useCallback((id: number) => setItems((s) => s.filter((x) => x.id !== id)), []);
  const push = useCallback<Push>((msg, kind = "ok", opts) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s.slice(-3), { id, msg, kind, action: opts?.action }]);
    if (kind === "err") { try { navigator.vibrate?.([12, 60, 12]); } catch { /* unsupported */ } }
    setTimeout(() => drop(id), opts?.duration ?? (opts?.action ? 6500 : kind === "err" ? 7000 : 3500));
  }, [drop]);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed right-3 left-3 bottom-[calc(6.25rem+env(safe-area-inset-bottom))] z-[100] flex flex-col items-center gap-2 sm:left-auto sm:right-5 sm:items-end lg:bottom-5">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div key={t.id} layout role={t.kind === "err" ? "alert" : "status"}
              initial={{ opacity: 0, y: 20, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 60, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.6} onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 80) drop(t.id); }}
              className="glass pointer-events-auto flex w-full max-w-sm touch-pan-y items-center gap-2.5 rounded-2xl px-4 py-3 text-sm">
              {t.kind === "ok" ? <CheckCircle2 size={18} className="shrink-0 text-emerald-600" /> : <AlertTriangle size={18} className="shrink-0 text-red-600" />}
              <span className="flex-1">{t.msg}</span>
              {t.action && (
                <button type="button" className="-my-1 shrink-0 rounded-full px-3 py-1.5 text-[13px] font-bold text-[var(--color-gold-dk)] hover:bg-[var(--color-gold)]/15 dark:text-[var(--color-gold)]"
                  onClick={async () => { drop(t.id); await t.action!.onClick(); }}>
                  {t.action.label}
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
