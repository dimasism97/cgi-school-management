"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import { useMediaNow } from "@/lib/prefs";
import clsx from "clsx";
import { Bell, BellRing, X, MessageCircle, Check, Loader2, Sparkles, ChevronRight, Video } from "lucide-react";
import { getNotifications, runNoticeUpdate, type Notice, type NAction } from "@/app/(console)/notify-actions";
import { autofillReport } from "@/app/(console)/actions";
import { waLink } from "@/lib/wa";
import { useToast } from "@/components/glass/Toast";

const TONE = { red: "bg-red-500", amber: "bg-amber-400", blue: "bg-sky-500", green: "bg-emerald-500" };
const EASE = [0.32, 0.72, 0, 1] as const;

export function useNotifications() {
  const [items, setItems] = useState<Notice[] | null>(null);
  const load = useCallback(async () => { try { setItems(await getNotifications()); } catch { /* offline */ } }, []);
  useEffect(() => {
    load();
    const iv = setInterval(load, 3 * 60e3);
    const vis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", vis); };
  }, [load]);
  return { items, setItems, load };
}

function ActionButton({ a, onDone }: { a: NAction; onDone: () => void }) {
  const [busy, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  if (a.kind === "link" && a.newTab) return (
    <a href={a.href} target="_blank" rel="noopener noreferrer" onClick={onDone}
      className={a.join ? "inline-flex h-8 items-center gap-1.5 rounded-full bg-emerald-600 px-3 text-[12.5px] font-semibold text-white shadow-[0_6px_18px_-6px_rgba(5,150,105,.7)] transition hover:bg-emerald-700 active:scale-95" : clsx("btn btn-sm", a.primary && "btn-primary")}>
      {a.join && <Video size={13} />} {a.label}
    </a>
  );
  if (a.kind === "link") return <Link href={a.href} className={clsx("btn btn-sm", a.primary && "btn-primary")} onClick={onDone}>{a.label}</Link>;
  if (a.kind === "wa") return <a href={waLink(a.phone, a.text)} target="_blank" rel="noreferrer" className="btn btn-sm !border-[#25D366]/40 !bg-[#25D366]/15 !text-[#128C7E] dark:!text-[#4ce08a]"><MessageCircle size={13} /> {a.label}</a>;
  const run = () => start(async () => {
    const r = a.kind === "autofill" ? await autofillReport(a.id) : await runNoticeUpdate(a.res, a.id, a.patch);
    if (r && "error" in r && r.error) { toast(r.error, "err"); return; }
    toast(`${a.label} ✓`); onDone(); router.refresh();
  });
  return (
    <button className={clsx("btn btn-sm", a.kind === "update" && a.primary && "btn-primary")} onClick={run} disabled={busy}>
      {busy ? <Loader2 size={13} className="animate-spin" /> : a.kind === "autofill" ? <Sparkles size={13} /> : a.kind === "update" && a.primary ? <Check size={13} /> : null} {a.label}
    </button>
  );
}

export function NotificationBell() {
  const { items, setItems, load } = useNotifications();
  return <NotificationBellView items={items} setItems={setItems} load={load} />;
}

type Anchor = { top: number; left: number; right: number; tail: number };
const TAIL = 8; // half the tail's diagonal

/**
 * Bell + "speech bubble" popover that grows out of the bell (tail points at it).
 * Desktop: 400px card, no dimming. Phones: full-width card under the header, light dim, swipe up to close.
 */
export function NotificationBellView({ items, setItems, load }:
  { items: Notice[] | null; setItems: React.Dispatch<React.SetStateAction<Notice[] | null>>; load: () => void }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [at, setAt] = useState<Anchor | null>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const drag = useDragControls();
  const phone = useMediaNow("(max-width: 639px)");
  useEffect(() => setMounted(true), []);

  const place = useCallback(() => {
    const r = bell.current?.getBoundingClientRect();
    if (!r || !r.width || r.bottom < 0) { setAt(null); return; }
    const vw = window.innerWidth, cx = r.left + r.width / 2;
    const w = phone ? vw - 24 : Math.min(400, vw - 24);
    const right = phone ? 12 : Math.max(12, vw - r.right - 6);
    const left = vw - right - w;
    setAt({ top: r.bottom + 13, left, right, tail: Math.min(w - 22, Math.max(22, vw - right - cx)) });
  }, [phone]);
  const show = useCallback(() => { place(); setOpen(true); load(); }, [place, load]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const o = () => show();
    window.addEventListener("keydown", k); window.addEventListener("cgi:notifications", o);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("cgi:notifications", o); };
  }, [show]);
  useEffect(() => {
    if (!open) return;
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, place]);

  const n = items?.length ?? 0;
  const urgent = items?.filter((i) => i.tone === "red").length ?? 0;
  const groups = [...new Set((items ?? []).map((i) => i.group))];
  const remove = (id: string) => setItems((s) => s?.filter((x) => x.id !== id) ?? null);
  // bell hidden (e.g. header collapsed) → fall back to the top-right corner
  const a = at ?? { top: typeof window === "undefined" ? 72 : 12 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--hdr")) || 0), left: phone ? 12 : (typeof window !== "undefined" ? window.innerWidth - 412 : 0), right: 12, tail: 30 };

  return (
    <>
      {/* the badge sits outside the button: .btn clips its children (overflow: hidden) */}
      <span className="relative inline-flex shrink-0">
        <button ref={bell} className={clsx("btn btn-icon btn-sm", open && "!bg-none !bg-[var(--color-navy)] !text-white dark:!bg-white/25")} onClick={() => (open ? setOpen(false) : show())}
          aria-label={`Notifikasi (${n})`} aria-expanded={open} aria-haspopup="dialog" title="Yang perlu dikerjakan">
          <motion.span animate={open ? { rotate: [0, -16, 12, -6, 0] } : { rotate: 0 }} transition={{ duration: 0.45 }} className="flex"><Bell size={17} /></motion.span>
        </button>
        <AnimatePresence>{n > 0 && (
          <motion.span key={n} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}
            className={clsx("pointer-events-none absolute -top-1 -right-1 z-[1] flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none text-white tabular-nums shadow-sm ring-2 ring-[var(--bg-1,#f5f6f4)]", urgent ? "bg-red-500" : "bg-[var(--color-academic)]")}>{n > 99 ? "99+" : n}</motion.span>
        )}</AnimatePresence>
      </span>
      {mounted && createPortal(
        <AnimatePresence>
          {open && (
            <div className="fixed inset-0 z-[70]" key="notif">
              <motion.div className={clsx("absolute inset-0", phone && "bg-[#0b1724]/20")} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={() => setOpen(false)} />
              <motion.aside role="dialog" aria-label="Yang perlu dikerjakan"
                style={{ top: a.top, left: a.left, right: a.right, transformOrigin: `calc(100% - ${a.tail}px) -${TAIL}px`, maxHeight: phone ? `min(72dvh, calc(100dvh - ${a.top + 96}px))` : `calc(100dvh - ${a.top + 20}px)` }}
                initial={{ opacity: 0, scale: 0.4, y: -6 }} animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.6, y: -4, transition: { duration: 0.14, ease: [0.4, 0, 1, 1] } }}
                transition={{ type: "spring", stiffness: 640, damping: 38, mass: 0.7 }}
                drag={phone ? "y" : false} dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.6, bottom: 0.05 }} dragSnapToOrigin
                onDragEnd={(_, i) => { if (i.offset.y < -60 || i.velocity.y < -500) setOpen(false); }}
                className="absolute flex flex-col">
                {/* tail: a rotated square, clipped to its upper half so it reads as a speech-bubble point */}
                <span aria-hidden className="pointer-events-none absolute -top-[7px] z-[1] h-4 w-4 rotate-45 rounded-[3px] border border-r-0 border-b-0 border-[var(--glass-edge)] bg-[#f6f8fa]/95 shadow-[-2px_-2px_6px_-3px_rgba(11,23,36,.25)] [clip-path:polygon(0_0,100%_0,0_100%)] dark:bg-[#1b2d3f]/95"
                  style={{ right: a.tail - TAIL }} />
                <div className="glass flex min-h-0 flex-1 flex-col overflow-hidden rounded-[24px] shadow-[0_24px_60px_-20px_rgba(11,23,36,.45)]">
                  <header className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3" onPointerDown={(e) => { if (phone && !(e.target as HTMLElement).closest("button")) drag.start(e); }} style={phone ? { touchAction: "none" } : undefined}>
                    <BellRing size={19} className="text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" />
                    <div className="min-w-0 flex-1"><h2 className="text-base font-extrabold" style={{ fontFamily: "var(--font-display)" }}>Yang perlu dikerjakan</h2>
                      <p className="text-xs text-[var(--ink-2)]">{items === null ? "Memuat…" : n ? `${n} hal · ${urgent} mendesak` : "Semua beres 🎉"}</p></div>
                    <button className="btn btn-icon btn-sm" onClick={() => setOpen(false)} aria-label="Tutup"><X size={15} /></button>
                  </header>
                  <div className="scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-3">
                    {items === null && [0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-white/40 dark:bg-white/5" />)}
                    {groups.map((g, gi) => (
                      <section key={g}>
                        <h3 className="mb-2 px-1 text-[11px] font-bold tracking-wider text-[var(--ink-2)] uppercase">{g} · {items!.filter((i) => i.group === g).length}</h3>
                        <ul className="space-y-2">
                          <AnimatePresence initial={false}>
                            {items!.filter((i) => i.group === g).map((it, k) => (
                              <motion.li key={it.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.04 + Math.min(gi * 2 + k, 8) * 0.025, duration: 0.22 } }} exit={{ opacity: 0, x: 60, height: 0, marginTop: 0 }} transition={{ duration: 0.25, ease: EASE }}
                                className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white/45 p-3 dark:bg-white/5">
                                <div className="flex gap-2.5">
                                  <span className={clsx("mt-1.5 h-2 w-2 shrink-0 rounded-full", TONE[it.tone])} />
                                  <div className="min-w-0 flex-1">
                                    {it.href ? <Link href={it.href} onClick={() => setOpen(false)} className="group flex items-center gap-1 text-sm font-semibold hover:underline">{it.title}<ChevronRight size={13} className="opacity-0 transition group-hover:opacity-60" /></Link> : <p className="text-sm font-semibold">{it.title}</p>}
                                    <p className="text-xs text-[var(--ink-2)]">{it.detail}</p>
                                    {it.actions.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{it.actions.map((ac, j) => <ActionButton key={j} a={ac} onDone={() => (ac.kind === "link" ? setOpen(false) : remove(it.id))} />)}</div>}
                                  </div>
                                </div>
                              </motion.li>
                            ))}
                          </AnimatePresence>
                        </ul>
                      </section>
                    ))}
                    {items !== null && n === 0 && <div className="py-[var(--sp-sec)] text-center text-sm text-[var(--ink-2)]"><Check size={28} className="mx-auto mb-[var(--sp-item)] text-emerald-600" />Tidak ada yang perlu ditindaklanjuti.
                      <span className="mt-[var(--sp-head)] flex justify-center gap-[var(--sp-item)]"><Link href="/todo?l=hari-ini" onClick={() => setOpen(false)} className="btn btn-sm">Buka To Do</Link><Link href="/kalender" onClick={() => setOpen(false)} className="btn btn-sm">Lihat kalender</Link></span></div>}
                  </div>
                  {phone && <div className="flex shrink-0 touch-none cursor-grab justify-center pt-1.5 pb-2.5" onPointerDown={(e) => drag.start(e)} aria-hidden><span className="h-1.5 w-10 rounded-full bg-[var(--ink-2)]/30" /></div>}
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>, document.body)}
    </>
  );
}
