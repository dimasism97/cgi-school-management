"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "motion/react";
import { ChevronLeft, Pencil, MoreHorizontal, CopyPlus, Link2, Printer, Trash2, MessageCircle } from "lucide-react";
import clsx from "clsx";
import { BottomActions } from "@/components/shell/BottomNav";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { useToast } from "@/components/glass/Toast";
import { waLink } from "@/components/contact/Contact";
import { duplicateHref, useUndoDelete } from "@/components/data/RecordActions";

/** Phone action bar on record pages (replaces the bottom tabs): Kembali · Edit · WhatsApp · ⋯ */
export function DetailBar({ resKey, id, row, canWrite, phone, waText, printHref }:
  { resKey: string; id: string; row: Record<string, unknown>; canWrite: boolean; phone?: string | null; waText?: string; printHref?: string }) {
  const router = useRouter();
  const toast = useToast();
  const undoDelete = useUndoDelete();
  const [more, setMore] = useState(false);
  const [armed, setArmed] = useState(false);
  const item = "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] hover:bg-black/5 dark:hover:bg-white/10";
  return (
    <BottomActions>
      <button onClick={() => router.back()} aria-label="Kembali" className="btn btn-icon shrink-0"><ChevronLeft size={18} /></button>
      {canWrite
        ? <Link href={`/${resKey}/${id}/edit`} className="btn btn-primary h-11 flex-1"><Pencil size={16} /> Edit</Link>
        : <span className="flex-1" />}
      {phone && <a href={waLink(phone, waText)} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="btn btn-icon shrink-0 !bg-[#25D366] !text-white !border-[#25D366]"><MessageCircle size={17} /></a>}
      <button onClick={() => { setArmed(false); setMore(true); }} aria-label="Pilihan lain" className="btn btn-icon shrink-0"><MoreHorizontal size={18} /></button>
      <BottomSheet open={more} onClose={() => setMore(false)} title="Pilihan">
        <div className="flex flex-col">
          {canWrite && <Link href={duplicateHref(resKey, row)} onClick={() => setMore(false)} className={item}><CopyPlus size={18} /> Duplikat</Link>}
          <button className={item} onClick={() => { navigator.clipboard.writeText(`${location.origin}/${resKey}/${id}`).then(() => toast("Tautan disalin")); setMore(false); }}><Link2 size={18} /> Salin tautan</button>
          {printHref
            ? <a href={printHref} target="_blank" rel="noreferrer" className={item} onClick={() => setMore(false)}><Printer size={18} /> Cetak</a>
            : <button className={item} onClick={() => { setMore(false); setTimeout(() => window.print(), 300); }}><Printer size={18} /> Cetak halaman</button>}
          {canWrite && (
            <button className={clsx(item, "text-red-600 dark:text-red-400", armed && "bg-red-500/10 font-semibold")}
              onClick={() => { if (!armed) { setArmed(true); return; } setMore(false); undoDelete(resKey, id, () => router.push(`/${resKey}`)); }}>
              <Trash2 size={18} /> {armed ? "Ketuk lagi untuk menghapus" : "Hapus"}
            </button>
          )}
        </div>
      </BottomSheet>
    </BottomActions>
  );
}

/** Sticky section strip: jump between sections, the one in view is highlighted. */
export function DetailTabs({ tabs }: { tabs: { id: string; label: string; count?: number }[] }) {
  const [active, setActive] = useState(tabs[0]?.id);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const els = tabs.map((t) => document.getElementById(t.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver((es) => {
      const vis = es.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) setActive(vis.target.id);
    }, { rootMargin: "-140px 0px -55% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [tabs]);
  useEffect(() => { strip.current?.querySelector<HTMLElement>(`[data-tab="${active}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); }, [active]);
  if (tabs.length < 3) return null;
  return (
    <div className="sticky top-[calc(var(--hdr)+10px)] z-20 mb-4 transition-[top] duration-300">
      <div ref={strip} className="glass scroll-thin flex gap-1 overflow-x-auto rounded-full p-1" role="tablist" aria-label="Bagian">
        {tabs.map((t) => (
          <button key={t.id} data-tab={t.id} role="tab" aria-selected={active === t.id}
            onClick={() => { const el = document.getElementById(t.id); if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 150, behavior: "smooth" }); setActive(t.id); }}
            className={clsx("relative shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap transition-colors", active === t.id ? "text-[var(--color-navy)] dark:text-[var(--color-navy)]" : "text-[var(--ink-2)]")}>
            {active === t.id && <motion.span layoutId="detail-tab" className="absolute inset-0 rounded-full bg-white shadow-sm dark:bg-[var(--color-gold)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="relative">{t.label}{t.count !== undefined && <span className="ml-1 opacity-60">{t.count}</span>}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
