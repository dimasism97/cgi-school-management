"use client";
import { useState, useTransition } from "react";
import { morphFromCard } from "@/lib/morph";
import Link from "next/link";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import clsx from "clsx";
import { Phone, CalendarClock, MapPin, UserCheck, ChevronRight } from "lucide-react";
import { STAGES, MODE } from "@/lib/resources";
import { tgl } from "@/lib/format";
import { quickUpdate, convertLead } from "@/app/(console)/actions";
import { useToast } from "@/components/glass/Toast";
import { ConfirmMorph } from "@/components/glass/ConfirmMorph";
import { StifinBadge } from "@/components/stifin/StifinBadge";
import { useContextMenu } from "@/components/shell/ContextMenu";
import { waLink } from "@/lib/wa";
import { ArrowRightLeft, MessageCircle, UserCheck as UserCheckIcon, Check, BellRing } from "lucide-react";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { haptic, useMediaNow } from "@/lib/prefs";

export type Lead = {
  id: string; child_name: string | null; parent_name: string | null; phone: string | null; child_age: number | null;
  phase_interest: string | null; mode_interest: string | null; city: string | null; source: string | null; stage: string;
  pic: string | null; next_followup: string | null; received_at: string | null; student_id: string | null;
  stifin_type?: string | null; stifin_drive?: string | null;
};

const TINT: Record<string, string> = {
  lead: "from-sky-400/25", konsultasi: "from-blue-400/25", tes_stifin: "from-violet-400/25", asesmen: "from-fuchsia-400/20",
  plp: "from-amber-400/25", aktif: "from-emerald-400/25", batal: "from-slate-400/20",
};
const spring = { type: "spring" as const, stiffness: 420, damping: 34, mass: 0.8 };

export function Board({ leads, canWrite }: { leads: Lead[]; canWrite: boolean }) {
  const [items, setItems] = useState(leads);
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [, start] = useTransition();
  const toast = useToast();
  const ctx = useContextMenu();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const phone = useMediaNow("(max-width: 767px)");
  const [tab, setTab] = useState(STAGES[0].value);
  const [mover, setMover] = useState<Lead | null>(null);
  const isDue = (l: Lead) => !!l.next_followup && l.next_followup <= today && !["aktif", "batal"].includes(l.stage);
  const stIdx = STAGES.findIndex((s) => s.value === tab);
  const goTab = (i: number) => { const st = STAGES[i]; if (st) { setTab(st.value); haptic(6); } };

  const move = (id: string, stage: string) => {
    const prev = items;
    const cur = items.find((x) => x.id === id);
    if (!cur || cur.stage === stage) return;
    setItems((s) => s.map((x) => (x.id === id ? { ...x, stage } : x)));
    start(async () => {
      const r = await quickUpdate("ppdb", id, { stage });
      if (r?.error) { setItems(prev); toast(r.error, "err"); }
      else toast(`${cur.child_name ?? "Calon siswa"} → ${STAGES.find((s) => s.value === stage)?.label}`);
    });
  };

  return (
    <LayoutGroup>
      {phone && (
        <div className="no-scrollbar sp-bleed mb-[calc(var(--sp-head)-4px)] flex gap-[var(--sp-item)] overflow-x-auto pt-1 pb-1" role="tablist" aria-label="Tahap PPDB">
          {STAGES.map((st) => {
            const n = items.filter((x) => x.stage === st.value).length;
            const d = items.filter((x) => x.stage === st.value && isDue(x)).length;
            return (
              <button key={st.value} role="tab" aria-selected={tab === st.value} onClick={() => { setTab(st.value); haptic(6); }}
                className={clsx("relative flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold", tab === st.value ? "text-white" : "pane")}>
                {tab === st.value && <motion.span layoutId="ppdb-tab" className="absolute inset-0 rounded-full bg-[var(--color-navy)]" transition={spring} />}
                <span className="relative">{st.label}</span>
                <span className={clsx("relative rounded-full px-1.5 text-[11px] tabular-nums", tab === st.value ? "bg-white/20" : "bg-[var(--line)]")}>{n}</span>
                {d > 0 && <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white" title={`${d} follow-up jatuh tempo`}>{d}</span>}
              </button>
            );
          })}
        </div>
      )}
      <motion.div className={clsx(phone ? "pb-4 touch-pan-y" : "-mx-1 flex snap-x gap-[var(--sp-head)] overflow-x-auto px-1 pb-4")}
        drag={phone ? "x" : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.2} dragDirectionLock
        onDragEnd={(_, i) => { if (!phone) return; if (i.offset.x < -70) goTab(stIdx + 1); else if (i.offset.x > 70) goTab(stIdx - 1); }}>
        {STAGES.filter((st) => !phone || st.value === tab).map((st, ci) => {
          const col = items.filter((x) => x.stage === st.value);
          return (
            <motion.section key={st.value}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1], delay: ci * 0.04 }}
              onDragOver={(e) => { if (!canWrite) return; e.preventDefault(); setOver(st.value); }}
              onDragLeave={() => setOver((o) => (o === st.value ? null : o))}
              onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain"); setOver(null); setDrag(null); if (id) move(id, st.value); }}
              className={clsx("glass-thin relative flex shrink-0 snap-start flex-col", phone ? "w-full p-[var(--sp-row)]" : "w-[288px] p-[var(--sp-row)]", "rounded-[24px] bg-gradient-to-b to-transparent transition-shadow", TINT[st.value],
                over === st.value && "ring-2 ring-[var(--color-gold)]/70")}>
              <header className="flex items-center justify-between pb-[var(--sp-head)]">
                <h2 className="flex items-center gap-1.5 text-sm font-bold">{st.label}
                  {col.some(isDue) && <span className="chip chip-red !px-1.5 text-[11px]" title="Follow-up jatuh tempo"><BellRing size={10} /> {col.filter(isDue).length}</span>}
                </h2>
                <motion.span key={col.length} initial={{ scale: 1.4 }} animate={{ scale: 1 }} className="chip chip-gray tabular-nums">{col.length}</motion.span>
              </header>
              <div className="flex min-h-24 flex-col gap-[var(--sp-item)]">
                <AnimatePresence initial={false}>
                  {col.map((l) => {
                    const due = isDue(l);
                    return (
                      <motion.article key={l.id} layout layoutId={l.id} transition={spring}
                        initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: drag === l.id ? 0.45 : 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                        draggable={canWrite && !phone}
                        onDragStartCapture={(e: React.DragEvent) => { e.dataTransfer.setData("text/plain", l.id); e.dataTransfer.effectAllowed = "move"; setDrag(l.id); }}
                        onDragEndCapture={() => { setDrag(null); setOver(null); }}
                        data-href={`/ppdb/${l.id}`} data-ctx-title={l.child_name ?? "Calon siswa"}
                        onContextMenu={(e: React.MouseEvent) => ctx.open(e, [
                          ...(canWrite ? [{ label: "Pindah ke tahap", icon: ArrowRightLeft, children: STAGES.filter((st) => st.value !== l.stage).map((st) => ({ label: st.label, onSelect: () => move(l.id, st.value) })) }] : []),
                          ...(l.phone ? [{ label: "Chat WhatsApp orang tua", icon: MessageCircle, href: waLink(l.phone, `Halo ${l.parent_name ?? "Bapak/Ibu"}, kami dari CGI Homeschool. `), newTab: true }] : []),
                          ...(canWrite && l.stage === "aktif" && !l.student_id ? [{ label: "Jadikan siswa", icon: UserCheckIcon, confirm: "Klik lagi untuk membuat data siswa", onSelect: async () => { const r = await convertLead(l.id); if (r?.error) toast(r.error, "err"); } }] : []),
                        ], l.child_name ?? "Calon siswa")}
                        className={clsx("lift pane group relative rounded-2xl p-[var(--sp-row)] text-sm", canWrite && !phone && "cursor-grab active:cursor-grabbing", due && "outline outline-red-400/60")}>
                        {due && <span className="absolute top-2 right-2 h-2 w-2 animate-pulse rounded-full bg-red-500" aria-label="Follow-up jatuh tempo" />}
                        <div className="flex items-start justify-between gap-2">
                          <Link href={`/ppdb/${l.id}`} data-morph-title onClickCapture={(e) => { const card = e.currentTarget.closest("article"); if (card) morphFromCard(card as HTMLElement, l.id, l.child_name ?? undefined); }} className="min-w-0 font-semibold leading-tight hover:underline">
                            {l.child_name ?? "(tanpa nama)"}{l.child_age ? <span className="font-normal text-[var(--ink-2)]"> · {l.child_age} th</span> : null}
                          </Link>
                          <ChevronRight size={15} className="mt-0.5 shrink-0 opacity-0 transition group-hover:opacity-60" />
                        </div>
                        <p data-morph-sub className="mt-0.5 truncate text-xs text-[var(--ink-2)]">{l.parent_name ?? "-"}{l.source ? ` · ${l.source}` : ""}</p>
                        <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] empty:hidden">
                          {l.mode_interest && <span className="chip chip-blue">{MODE.find((m) => m.value === l.mode_interest)?.label}</span>}
                          {l.phase_interest && <span className="chip chip-gray">{l.phase_interest}</span>}
                          {l.city && <span className="chip chip-gray"><MapPin size={10} /> {l.city}</span>}
                          {l.stifin_type && <StifinBadge type={l.stifin_type} drive={l.stifin_drive} who={l.child_name ?? ""} compact />}
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-2)]">
                          {l.next_followup ? (
                            <span className={clsx("inline-flex items-center gap-1", due && "font-semibold text-red-600 dark:text-red-400")}>
                              <CalendarClock size={12} /> {due ? "Follow-up " : ""}{tgl(l.next_followup)}
                            </span>
                          ) : <span />}
                          <span>{l.pic ?? ""}</span>
                        </div>
                        <div className="mt-3 flex items-center gap-1.5">
                          {l.phone && (
                            <a href={`https://wa.me/${l.phone.replace(/\D/g, "").replace(/^0/, "62")}`} target="_blank" rel="noreferrer" className="btn btn-sm btn-icon" title="WhatsApp">
                              <Phone size={13} />
                            </a>
                          )}
                          {canWrite && (
                            <button type="button" onClick={() => { setMover(l); haptic(8); }} className="btn btn-sm flex-1 md:hidden"><ArrowRightLeft size={13} /> Pindah tahap</button>
                          )}
                          {canWrite && l.stage === "aktif" && !l.student_id && (
                            <ConfirmMorph variant="gold" size="sm" confirmText="Jadikan siswa?" onConfirm={async () => { const r = await convertLead(l.id); if (r?.error) toast(r.error, "err"); }}>
                              <UserCheck size={13} /> Jadikan siswa
                            </ConfirmMorph>
                          )}
                          {l.student_id && <Link href={`/siswa/${l.student_id}`} className="btn btn-sm"><UserCheck size={13} /> Data siswa</Link>}
                        </div>
                      </motion.article>
                    );
                  })}
                </AnimatePresence>
                {col.length === 0 && <p className="rounded-2xl border border-dashed border-[var(--line)] px-3 py-6 text-center text-xs text-[var(--ink-2)]">{canWrite && !phone ? "Seret kartu ke sini" : "Belum ada di tahap ini"}</p>}
              </div>
            </motion.section>
          );
        })}
      </motion.div>
      <BottomSheet open={!!mover} onClose={() => setMover(null)} title={mover ? `Pindahkan ${mover.child_name ?? "calon siswa"}` : ""}>
        <div className="flex flex-col gap-1.5 pb-2">
          {STAGES.map((st) => (
            <button key={st.value} type="button" disabled={mover?.stage === st.value}
              onClick={() => { if (mover) { move(mover.id, st.value); haptic(10); setTab(st.value); } setMover(null); }}
              className={clsx("pane flex min-h-12 items-center justify-between rounded-2xl px-4 text-left text-sm font-semibold bg-gradient-to-r to-transparent", TINT[st.value], mover?.stage === st.value && "opacity-60")}>
              {st.label}
              {mover?.stage === st.value ? <span className="flex items-center gap-1 text-xs font-normal"><Check size={14} /> Tahap saat ini</span> : <ChevronRight size={16} className="opacity-50" />}
            </button>
          ))}
        </div>
      </BottomSheet>
    </LayoutGroup>
  );
}
