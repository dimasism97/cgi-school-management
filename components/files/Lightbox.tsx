"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Download, X } from "lucide-react";

/** Full-screen image viewer: tap the backdrop, swipe down or Esc to close. */
export function Lightbox({ src, title, download, onClose }: { src: string | null; title?: string; download?: string; onClose: () => void }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!src) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [src, onClose]);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {src && (
        <motion.div className="fixed inset-0 z-[95] flex flex-col bg-[#071019]/92" role="dialog" aria-modal="true" aria-label={title ?? "Foto"}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose}>
          <div className="flex shrink-0 items-center gap-2 px-4 pt-[max(.75rem,env(safe-area-inset-top))] pb-2 text-white" onClick={(e) => e.stopPropagation()}>
            <p className="min-w-0 flex-1 truncate text-sm font-semibold">{title}</p>
            {download && <a href={download} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10" aria-label="Unduh"><Download size={18} /></a>}
            <button onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10" aria-label="Tutup"><X size={20} /></button>
          </div>
          <motion.div className="flex min-h-0 flex-1 items-center justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={0.7} onDragEnd={(_, i) => { if (Math.abs(i.offset.y) > 110) onClose(); }}
            initial={{ scale: 0.94, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0 }} transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={title ?? ""} draggable={false} onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full rounded-xl object-contain shadow-2xl" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
