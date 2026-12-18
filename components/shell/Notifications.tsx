"use client";
import { useCallback, useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useDragControls } from "motion/react";
import clsx from "clsx";
import { Bell, BellRing, X, MessageCircle, Check, Loader2, Sparkles, ChevronRight } from "lucide-react";
import { getNotifications, runNoticeUpdate, type Notice, type NAction } from "@/app/(console)/notify-actions";
import { autofillReport } from "@/app/(console)/actions";
import { waLink } from "@/components/contact/Contact";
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
  if (a.kind === "link") return <Link href={a.href} className="btn btn-sm" onClick={onDone}>{a.label}</Link>;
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
  const [open, setOpen] = useState(false);
  const drag = useDragControls();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const o = () => { setOpen(true); load(); };
    window.addEventListener("keydown", k); window.addEventListener("cgi:notifications", o);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("cgi:notifications", o); };
  }, [load]);
  const n = items?.length ?? 0;
  const urgent = items?.filter((i) => i.tone === "red").length ?? 0;
  const groups = [...new Set((items ?? []).map((i) => i.group))];
  const remove = (id: string) => setItems((s) => s?.filter((x) => x.id !== id) ?? null);

  return (
    <>
      <button className="btn btn-icon btn-sm relative" onClick={() => { setOpen(true); load(); }} aria-label={`Notifikasi (${n})`} title="Yang perlu dikerjakan">
        <Bell size={17} />
        <AnimatePresence>{n > 0 && (
          <motion.span key={n} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}
            className={clsx("pointer-events-none absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9.5px] font-bold leading-none text-white ring-2 ring-[#f5f6f4] dark:ring-[#132232]", urgent ? "bg-red-500" : "bg-[var(--color-academic)]")}>{n > 99 ? "99+" : n}</motion.span>
        )}</AnimatePresence>
      </button>
      {mounted && createPortal(
        <AnimatePresence>
          {open && (
            <div className="fixed inset-0 z-[70]">
              <motion.div className="absolute inset-0 bg-[#0b1724]/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
              {/* upper sheet: slides down from the top edge; drag it back up (or tap outside) to close */}
              <motion.aside role="dialog" aria-label="Yang perlu dikerjakan" initial={{ y: "-105%" }} animate={{ y: 0 }} exit={{ y: "-105%" }} transition={{ duration: 0.4, ease: EASE }}
                drag="y" dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.7, bottom: 0.04 }} onDragEnd={(_, i) => { if (i.offset.y < -80 || i.velocity.y < -550) setOpen(false); }}
                className="glass absolute inset-x-0 top-0 flex max-h-[85dvh] flex-col overflow-hidden rounded-b-[28px] pt-[env(safe-area-inset-top)] sm:top-3 sm:right-3 sm:left-auto sm:max-h-[80vh] sm:w-[440px] sm:rounded-[28px] sm:pt-0">
                <header className="flex items-center gap-3 border-b border-[var(--line)] px-5 py-4">
                  <BellRing size={20} className="text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" />
                  <div className="flex-1"><h2 className="text-lg font-extrabold" style={{ fontFamily: "var(--font-display)" }}>Yang perlu dikerjakan</h2>
                    <p className="text-xs text-[var(--ink-2)]">{items === null ? "Memuat…" : n ? `${n} hal · ${urgent} mendesak · eksekusi langsung dari sini` : "Semua beres 🎉"}</p></div>
                  <button className="btn btn-icon btn-sm" onClick={() => setOpen(false)} aria-label="Tutup"><X size={16} /></button>
                </header>
                <div className="scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
                  {items === null && [0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-white/40 dark:bg-white/5" />)}
                  {groups.map((g) => (
                    <section key={g}>
                      <h3 className="mb-2 px-1 text-[11px] font-bold tracking-wider text-[var(--ink-2)] uppercase">{g} · {items!.filter((i) => i.group === g).length}</h3>
                      <ul className="space-y-2">
                        <AnimatePresence initial={false}>
                          {items!.filter((i) => i.group === g).map((it) => (
                            <motion.li key={it.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 60, height: 0, marginTop: 0 }} transition={{ duration: 0.3, ease: EASE }}
                              className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white/45 p-3 dark:bg-white/5">
                              <div className="flex gap-2.5">
                                <span className={clsx("mt-1.5 h-2 w-2 shrink-0 rounded-full", TONE[it.tone])} />
                                <div className="min-w-0 flex-1">
                                  {it.href ? <Link href={it.href} onClick={() => setOpen(false)} className="group flex items-center gap-1 text-sm font-semibold hover:underline">{it.title}<ChevronRight size={13} className="opacity-0 transition group-hover:opacity-60" /></Link> : <p className="text-sm font-semibold">{it.title}</p>}
                                  <p className="text-xs text-[var(--ink-2)]">{it.detail}</p>
                                  {it.actions.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{it.actions.map((a, k) => <ActionButton key={k} a={a} onDone={() => (a.kind === "link" ? setOpen(false) : remove(it.id))} />)}</div>}
                                </div>
                              </div>
                            </motion.li>
                          ))}
                        </AnimatePresence>
                      </ul>
                    </section>
                  ))}
                  {items !== null && n === 0 && <div className="py-12 text-center text-sm text-[var(--ink-2)]"><Check size={32} className="mx-auto mb-2 text-emerald-500" />Tidak ada yang perlu ditindaklanjuti.</div>}
                </div>
                <div className="flex shrink-0 touch-none cursor-grab justify-center pt-1.5 pb-2.5" onPointerDown={(e) => drag.start(e)} aria-hidden>
                  <span className="h-1.5 w-11 rounded-full bg-[var(--ink-2)]/35" />
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>, document.body)}
    </>
  );
}
