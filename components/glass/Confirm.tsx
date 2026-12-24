"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { haptic, useMediaNow } from "@/lib/prefs";
import { DIM_OUT, SHEET_OUT } from "@/lib/motion";

export type Ask = { title: string; message?: string; /** the verb, e.g. "Hapus" */ action?: string; danger?: boolean };
type Pending = Ask & { done: (ok: boolean) => void };

let show: ((p: Pending) => void) | null = null;

/** Ask before something is deleted or thrown away: `if (!(await askConfirm({ title: "Hapus tugas ini?" }))) return;` */
export function askConfirm(a: Ask): Promise<boolean> {
  if (!show) return Promise.resolve(window.confirm([a.title, a.message].filter(Boolean).join("\n\n")));
  return new Promise((done) => show!({ danger: true, action: "Hapus", ...a, done }));
}
/** Standard wording for records that can be brought back from the toast. */
export const UNDO_HINT = "Setelah dihapus, masih bisa dikembalikan lewat tombol Urungkan yang muncul sebentar.";

/**
 * One confirmation for the whole app (mounted once in the shell). Comes forward over everything, open sheets included.
 * Phones: at the bottom within thumb reach, action on top, Batal below. Larger screens: centred, Batal left, action right.
 * Neither button is the default, so a stray Enter deletes nothing.
 */
export function ConfirmHost() {
  const [cur, setCur] = useState<Pending | null>(null);
  const [mounted, setMounted] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const phone = useMediaNow("(max-width: 639px)");
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    show = (p) => { haptic(10); setCur((old) => { old?.done(false); return p; }); };
    return () => { show = null; };
  }, []);
  const close = (ok: boolean) => { if (!cur) return; if (ok) haptic(14); cur.done(ok); setCur(null); };
  const closeRef = useRef(close); closeRef.current = close;

  useEffect(() => {
    if (!cur) return;
    const opener = document.activeElement as HTMLElement | null;
    const raf = requestAnimationFrame(() => box.current?.focus({ preventScroll: true }));
    // capture phase: sheets and shortcuts underneath must not react to keys while this is open
    const key = (e: KeyboardEvent) => {
      e.stopImmediatePropagation();
      if (e.key === "Escape") { e.preventDefault(); closeRef.current(false); return; }
      const b = [...(box.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
      const at = b.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === "Tab" || e.key.startsWith("Arrow")) {
        e.preventDefault();
        const back = e.shiftKey || e.key === "ArrowLeft" || e.key === "ArrowUp";
        b[at < 0 ? 0 : (at + (back ? b.length - 1 : 1)) % b.length]?.focus();
      } else if ((e.key === "Enter" || e.key === " ") && at < 0) e.preventDefault();
    };
    window.addEventListener("keydown", key, true);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", key, true); if (opener && document.contains(opener)) opener.focus({ preventScroll: true }); };
  }, [cur]);

  if (!mounted) return null;
  const go = cur && (
    <button type="button" onClick={() => close(true)}
      className={cur.danger ? "ask-btn bg-red-600/12 text-red-700 hover:bg-red-600/20 dark:bg-red-400/18 dark:text-red-300 dark:hover:bg-red-400/28" : "ask-btn bg-[var(--color-navy)] text-white dark:bg-[var(--color-academic)] dark:text-[#0b1724]"}>{cur.action}</button>
  );
  const no = <button type="button" onClick={() => close(false)} className="ask-btn bg-[var(--ink)]/7 text-[var(--ink)] hover:bg-[var(--ink)]/12">Batal</button>;
  return createPortal(
    <AnimatePresence>
      {cur && (
        <div className="fixed inset-0 z-[130] flex items-end justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:items-center sm:p-6">
          <motion.div className="absolute inset-0 bg-[#0b1724]/45" onClick={() => close(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: DIM_OUT }} />
          <motion.div ref={box} role="alertdialog" aria-modal="true" aria-labelledby="ask-t" aria-describedby={cur.message ? "ask-m" : undefined} tabIndex={-1}
            initial={phone ? { y: "115%" } : { opacity: 0, scale: 0.88 }} animate={phone ? { y: 0 } : { opacity: 1, scale: 1 }}
            exit={phone ? { y: "115%", transition: SHEET_OUT } : { opacity: 0, scale: 0.94, transition: DIM_OUT }} transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="ask-card relative w-full max-w-sm rounded-[30px] p-5 text-center outline-none">
            <h2 id="ask-t" className="text-[17px] leading-snug font-bold text-balance break-words" style={{ fontFamily: "var(--font-display)" }}>{cur.title}</h2>
            {cur.message && <p id="ask-m" className="mt-1.5 text-[13.5px] leading-relaxed text-pretty text-[var(--ink-2)]">{cur.message}</p>}
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">{phone ? <>{go}{no}</> : <>{no}{go}</>}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
