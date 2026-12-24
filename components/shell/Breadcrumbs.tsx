"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, Home } from "lucide-react";
import { RES, STATIC_PAGES } from "@/lib/resources";
import { useCrumbLabels } from "./Crumbs";

const SPECIAL: Record<string, string> = { new: "Baru", edit: "Edit", cetak: "Cetak", doc: "Dokumen", sheet: "Spreadsheet" };

/** Breadcrumb trail for the current path; the last item is the page title. */
export function useCrumbs() {
  const path = usePathname();
  const { labels } = useCrumbLabels();
  const segs = path.split("/").filter(Boolean);
  return segs.map((s, i) => {
    const href = "/" + segs.slice(0, i + 1).join("/");
    const label = labels[href] ?? (i === 0 ? (RES[s]?.title ?? STATIC_PAGES[s]?.label ?? s) : SPECIAL[s] ?? (s.length > 30 ? "…" : decodeURIComponent(s)));
    return { href, label };
  });
}

export function Breadcrumbs() {
  const items = useCrumbs();
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-sm">
      <Link href="/dashboard" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--ink-2)] transition hover:bg-white/50 dark:hover:bg-white/10" aria-label="Dashboard"><Home size={16} /></Link>
      <span data-dock-crumbs className="flex min-w-0 items-center gap-1">
      <AnimatePresence initial={false} mode="popLayout">
        {items.map((it, i) => (
          <motion.span key={it.href} layout className="flex min-w-0 items-center gap-1"
            initial={{ opacity: 0, x: 16, filter: "blur(4px)" }} animate={{ opacity: 1, x: 0, filter: "blur(0px)" }} exit={{ opacity: 0, x: 16, filter: "blur(4px)" }}
            transition={{ type: "spring", stiffness: 420, damping: 36 }}>
            <ChevronRight size={14} className="shrink-0 opacity-40" />
            {i === items.length - 1 ? (
              <span className="truncate rounded-full px-2.5 py-1 font-semibold" style={{ fontFamily: "var(--font-display)" }}>{it.label}</span>
            ) : (
              <Link href={it.href} className="truncate rounded-full px-2.5 py-1 text-[var(--ink-2)] transition hover:bg-white/50 hover:text-[var(--ink)] dark:hover:bg-white/10">{it.label}</Link>
            )}
          </motion.span>
        ))}
      </AnimatePresence>
      </span>
    </nav>
  );
}
