"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { cardInfo } from "@/app/(console)/list-actions";
import { Icon } from "@/components/glass/Icon";

// ---------- previous / next record (ids remembered from the list you came from) ----------
export const rememberListOrder = (resKey: string, ids: string[]) => {
  try { sessionStorage.setItem(`cgi-nav-${resKey}`, JSON.stringify(ids)); } catch { /* ignore */ }
};

export function PrevNext({ resKey, id }: { resKey: string; id: string }) {
  const router = useRouter();
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => { try { setIds(JSON.parse(sessionStorage.getItem(`cgi-nav-${resKey}`) || "[]")); } catch { /* */ } }, [resKey]);
  const i = ids.indexOf(id);
  const prev = i > 0 ? ids[i - 1] : null;
  const next = i >= 0 && i < ids.length - 1 ? ids[i + 1] : null;
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || t?.closest("input, textarea, select, [contenteditable='true']") || document.querySelector("[role=dialog]")) return;
      if (e.key === "[" && prev) router.push(`/${resKey}/${prev}`);
      if (e.key === "]" && next) router.push(`/${resKey}/${next}`);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [prev, next, resKey, router]);
  if (i < 0 || ids.length < 2) return null;
  const btn = "btn btn-sm btn-icon";
  return (
    <nav aria-label="Data sebelumnya / berikutnya" className="inline-flex items-center gap-1 text-xs text-[var(--ink-2)]">
      {prev ? <Link href={`/${resKey}/${prev}`} className={btn} aria-label="Sebelumnya" title="Sebelumnya ( [ )"><ChevronLeft size={15} /></Link> : <span className={`${btn} opacity-40`} aria-hidden><ChevronLeft size={15} /></span>}
      <span className="min-w-12 text-center tabular-nums">{i + 1} / {ids.length}</span>
      {next ? <Link href={`/${resKey}/${next}`} className={btn} aria-label="Berikutnya" title="Berikutnya ( ] )"><ChevronRight size={15} /></Link> : <span className={`${btn} opacity-40`} aria-hidden><ChevronRight size={15} /></span>}
    </nav>
  );
}

// ---------- hover card for linked records (desktop pointers only) ----------
type Card = Awaited<ReturnType<typeof cardInfo>>;
const cache = new Map<string, Promise<Card>>();

export function RefHover({ resKey, id, children }: { resKey: string; id: string; children: React.ReactNode }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [card, setCard] = useState<Card | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const show = (el: HTMLElement) => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const r = el.getBoundingClientRect();
      setPos({ x: Math.min(r.left, window.innerWidth - 300), y: r.bottom + 8 });
      const key = `${resKey}:${id}`;
      if (!cache.has(key)) cache.set(key, cardInfo(resKey, id).catch(() => null));
      cache.get(key)!.then(setCard);
    }, 380);
  };
  const hide = () => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => setPos(null), 120); };
  return (
    <span onMouseEnter={(e) => show(e.currentTarget)} onMouseLeave={hide} onFocus={(e) => show(e.currentTarget)} onBlur={hide}>
      {children}
      {mounted && createPortal(
        <AnimatePresence>
          {pos && card !== null && (
            <motion.div role="tooltip" initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.16 }}
              onMouseEnter={() => timer.current && clearTimeout(timer.current)} onMouseLeave={hide}
              style={{ left: pos.x, top: pos.y }}
              className="fixed z-[85] w-72 rounded-2xl border border-[var(--line)] bg-[var(--th-bg)] p-3.5 text-sm shadow-2xl">
              {!card ? <span className="flex items-center gap-2 text-[var(--ink-2)]"><Loader2 size={14} className="animate-spin" /> Memuat…</span> : (
                <>
                  <div className="mb-2 flex items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--color-navy)]/8 text-[var(--color-navy)] dark:bg-white/10 dark:text-white"><Icon name={card.icon} size={17} /></span>
                    <span className="min-w-0"><b className="block truncate">{card.title}</b><span className="block truncate text-xs text-[var(--ink-2)]">{card.subtitle}</span></span>
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                    {card.fields.map((f) => <div key={f.label} className="contents"><dt className="text-[var(--ink-2)]">{f.label}</dt><dd className="truncate">{f.value}</dd></div>)}
                  </dl>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>, document.body)}
    </span>
  );
}
