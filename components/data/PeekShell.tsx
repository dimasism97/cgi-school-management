"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { motion } from "motion/react";
import { ExternalLink, Pencil, X } from "lucide-react";

/** Right-hand record preview for wide screens (?peek=id). Esc or × closes it. */
export function PeekShell({ resKey, id, title, subtitle, canWrite, children }:
  { resKey: string; id: string; title: string; subtitle?: string; canWrite: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const closeHref = (() => { const p = new URLSearchParams(sp.toString()); p.delete("peek"); const q = p.toString(); return q ? `${path}?${q}` : path; })();
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (document.querySelector("[role=dialog]")) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select")) return;
      if (e.key === "Escape") router.replace(closeHref, { scroll: false });
      if (e.key.toLowerCase() === "e" && canWrite && !e.metaKey && !e.ctrlKey) router.push(`/${resKey}/${id}/edit`);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [router, closeHref, canWrite, resKey, id]);
  return (
    <motion.aside key={id} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
      aria-label={`Pratinjau ${title}`}
      className="glass sticky top-[calc(var(--hdr)+12px)] hidden max-h-[calc(100dvh-var(--hdr)-24px)] flex-col overflow-hidden rounded-[26px] transition-[top] duration-300 xl:flex">
      <header className="flex items-start gap-2 border-b border-[var(--line)] p-5">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold" style={{ fontFamily: "var(--font-display)" }}>{title}</h2>
          {subtitle && <p className="truncate text-xs text-[var(--ink-2)]">{subtitle}</p>}
        </div>
        <Link href={`/${resKey}/${id}`} className="btn btn-sm btn-icon" title="Buka halaman penuh" aria-label="Buka halaman penuh"><ExternalLink size={15} /></Link>
        {canWrite && <Link href={`/${resKey}/${id}/edit`} className="btn btn-sm btn-icon" title="Edit (E)" aria-label="Edit"><Pencil size={15} /></Link>}
        <Link href={closeHref} scroll={false} replace className="btn btn-sm btn-icon" title="Tutup (Esc)" aria-label="Tutup pratinjau"><X size={15} /></Link>
      </header>
      <div className="scroll-thin overflow-y-auto p-5">{children}</div>
    </motion.aside>
  );
}
