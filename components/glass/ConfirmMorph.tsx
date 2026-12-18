"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { Check, X } from "lucide-react";
import { useHold, holdRingStyle } from "@/lib/hold";

const morph = { type: "spring" as const, stiffness: 380, damping: 26, mass: 0.9 };

/**
 * Frosted button that morphs like liquid into a confirm pill on first click:
 * the pill stretches, a droplet (✕) splits off its edge, a liquid bridge snaps.
 * Second click on ✓ runs onConfirm. Reverts automatically after `timeout` ms.
 */
export function ConfirmMorph({ children, onConfirm, variant = "danger", size, confirmText = "Yakin?", disabled, className, timeout = 4000, title, holdToConfirm = variant === "danger" }:
  { children: React.ReactNode; onConfirm: () => void | Promise<unknown>; variant?: "danger" | "primary" | "gold"; size?: "sm"; confirmText?: string; disabled?: boolean; className?: string; timeout?: number; title?: string; holdToConfirm?: boolean }) {
  const [state, setState] = useState<"idle" | "ask" | "busy">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const clear = () => { if (timer.current) clearTimeout(timer.current); };
  const ask = () => { setState("ask"); clear(); timer.current = setTimeout(() => setState("idle"), timeout); };
  const run = async () => {
    clear(); setState("busy");
    try { await onConfirm(); } finally { setState("idle"); }
  };
  // press-and-hold the idle button = confirm in one gesture (ring fills while holding)
  const hold = useHold(() => { if (holdToConfirm && state === "idle") run(); }, 700);
  const color = variant === "danger" ? "btn-danger" : variant === "gold" ? "btn-gold" : "btn-primary";
  const sm = size === "sm" ? "btn-sm" : "";
  const asking = state !== "idle";
  return (
    <motion.span layout transition={morph} className={clsx("relative inline-flex items-center", className)}>
      <motion.button
        type="button" layout title={title ?? (holdToConfirm ? "Klik dua kali, atau tahan untuk langsung" : undefined)} disabled={disabled || state === "busy"}
        {...(holdToConfirm && state === "idle" ? hold.bind : {})}
        onClick={asking ? run : ask}
        transition={{ layout: morph, default: { duration: 0.55, ease: [0.32, 0.72, 0, 1] } }}
        whileTap={{ scale: 0.9, scaleX: 1.06 }}
        animate={asking ? { scaleY: [1, 0.86, 1.04, 1], scaleX: [1, 1.12, 0.97, 1] } : { scaleY: 1, scaleX: 1 }}
        className={clsx("btn relative", sm, asking ? color : variant === "danger" ? "" : color)}
      >
        {hold.progress > 0 && <span aria-hidden className="pointer-events-none absolute -inset-1 rounded-full" style={holdRingStyle(hold.progress)} />}
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={state === "idle" ? "a" : "b"} className="inline-flex items-center gap-1.5"
            initial={{ opacity: 0, y: 8, filter: "blur(4px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
            transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}>
            {state === "idle" ? children : (<><Check size={15} /> {state === "busy" ? "Memproses…" : confirmText}</>)}
          </motion.span>
        </AnimatePresence>
      </motion.button>
      <AnimatePresence>
        {asking && (
          <>
            {/* liquid bridge that stretches and snaps */}
            <motion.span key="bridge" aria-hidden
              className={clsx("pointer-events-none absolute right-[-6px] top-1/2 h-3 w-6 -translate-y-1/2 rounded-full", variant === "danger" ? "bg-red-400/70" : "bg-white/70")}
              initial={{ scaleX: 0.2, opacity: 0.9 }} animate={{ scaleX: [0.2, 1.4, 0], opacity: [0.9, 0.8, 0] }} exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }} />
            <motion.button key="cancel" type="button" aria-label="Batal"
              onClick={() => { clear(); setState("idle"); }}
              initial={{ x: -34, scale: 0.3, opacity: 0, borderRadius: "40%" }}
              animate={{ x: 0, scale: [0.3, 1.15, 0.95, 1], opacity: 1, borderRadius: "50%" }}
              exit={{ x: -34, scale: 0.3, opacity: 0 }}
              transition={{ default: { duration: 0.55, ease: [0.32, 0.72, 0, 1], delay: 0.05 }, x: { ...morph, delay: 0.05 } }} whileTap={{ scale: 0.85 }}
              className={clsx("btn btn-icon ml-1.5", sm)}>
              <X size={15} />
            </motion.button>
          </>
        )}
      </AnimatePresence>
    </motion.span>
  );
}
