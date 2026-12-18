"use client";
import { useState, useTransition } from "react";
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
import { waLink } from "@/components/contact/Contact";
import { ArrowRightLeft, MessageCircle, UserCheck as UserCheckIcon } from "lucide-react";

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
      <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-4">
        {STAGES.map((st, ci) => {
          const col = items.filter((x) => x.stage === st.value);
          return (
            <motion.section key={st.value}
              initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1], delay: ci * 0.04 }}
              onDragOver={(e) => { if (!canWrite) return; e.preventDefault(); setOver(st.value); }}
              onDragLeave={() => setOver((o) => (o === st.value ? null : o))}
              onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain"); setOver(null); setDrag(null); if (id) move(id, st.value); }}
              className={clsx("glass-thin relative flex w-[272px] shrink-0 snap-start flex-col rounded-[22px] bg-gradient-to-b to-transparent p-2.5 transition-shadow", TINT[st.value],
                over === st.value && "ring-2 ring-[var(--color-gold)]/70")}>
              <header className="flex items-center justify-between px-2 pb-2 pt-1">
                <h2 className="text-sm font-bold">{st.label}</h2>
                <motion.span key={col.length} initial={{ scale: 1.4 }} animate={{ scale: 1 }} className="chip chip-gray tabular-nums">{col.length}</motion.span>
              </header>
              <div className="flex min-h-24 flex-col gap-2">
                <AnimatePresence initial={false}>
                  {col.map((l) => {
                    const due = l.next_followup && l.next_followup <= today && !["aktif", "batal"].includes(l.stage);
                    return (
                      <motion.article key={l.id} layout layoutId={l.id} transition={spring}
                        initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: drag === l.id ? 0.45 : 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                        draggable={canWrite}
                        onDragStartCapture={(e: React.DragEvent) => { e.dataTransfer.setData("text/plain", l.id); e.dataTransfer.effectAllowed = "move"; setDrag(l.id); }}
                        onDragEndCapture={() => { setDrag(null); setOver(null); }}
                        data-href={`/ppdb/${l.id}`} data-ctx-title={l.child_name ?? "Calon siswa"}
                        onContextMenu={(e: React.MouseEvent) => ctx.open(e, [
                          ...(canWrite ? [{ label: "Pindah ke tahap", icon: ArrowRightLeft, children: STAGES.filter((st) => st.value !== l.stage).map((st) => ({ label: st.label, onSelect: () => move(l.id, st.value) })) }] : []),
                          ...(l.phone ? [{ label: "Chat WhatsApp orang tua", icon: MessageCircle, href: waLink(l.phone, `Halo ${l.parent_name ?? "Bapak/Ibu"}, kami dari CGI Homeschool. `), newTab: true }] : []),
                          ...(canWrite && l.stage === "aktif" && !l.student_id ? [{ label: "Jadikan siswa", icon: UserCheckIcon, confirm: "Klik lagi untuk membuat data siswa", onSelect: async () => { const r = await convertLead(l.id); if (r?.error) toast(r.error, "err"); } }] : []),
                        ], l.child_name ?? "Calon siswa")}
                        className={clsx("glass group rounded-2xl p-3 text-sm", canWrite && "cursor-grab active:cursor-grabbing")}>
                        <div className="flex items-start justify-between gap-2">
                          <Link href={`/ppdb/${l.id}`} className="min-w-0 font-semibold leading-tight hover:underline">
                            {l.child_name ?? "(tanpa nama)"}{l.child_age ? <span className="font-normal text-[var(--ink-2)]"> · {l.child_age} th</span> : null}
                          </Link>
                          <ChevronRight size={15} className="mt-0.5 shrink-0 opacity-0 transition group-hover:opacity-60" />
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[var(--ink-2)]">{l.parent_name ?? "-"}{l.source ? ` · ${l.source}` : ""}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                          {l.mode_interest && <span className="chip chip-blue">{MODE.find((m) => m.value === l.mode_interest)?.label}</span>}
                          {l.phase_interest && <span className="chip chip-gray">{l.phase_interest}</span>}
                          {l.city && <span className="chip chip-gray"><MapPin size={10} /> {l.city}</span>}
                          {l.stifin_type && <StifinBadge type={l.stifin_type} drive={l.stifin_drive} who={l.child_name ?? ""} compact />}
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-2)]">
                          {l.next_followup ? (
                            <span className={clsx("inline-flex items-center gap-1", due && "font-semibold text-red-600 dark:text-red-400")}>
                              <CalendarClock size={12} /> {due ? "Follow-up " : ""}{tgl(l.next_followup)}
                            </span>
                          ) : <span />}
                          <span>{l.pic ?? ""}</span>
                        </div>
                        <div className="mt-2 flex items-center gap-1.5">
                          {l.phone && (
                            <a href={`https://wa.me/${l.phone.replace(/\D/g, "").replace(/^0/, "62")}`} target="_blank" rel="noreferrer" className="btn btn-sm btn-icon" title="WhatsApp">
                              <Phone size={13} />
                            </a>
                          )}
                          {canWrite && (
                            <select aria-label="Pindah tahap" value={l.stage} onChange={(e) => move(l.id, e.target.value)}
                              className="field !h-8 !min-h-0 flex-1 !rounded-xl !py-0 !text-xs md:hidden">
                              {STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                            </select>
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
                {col.length === 0 && <p className="rounded-2xl border border-dashed border-[var(--line)] px-3 py-6 text-center text-xs text-[var(--ink-2)]">Kosong</p>}
              </div>
            </motion.section>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
