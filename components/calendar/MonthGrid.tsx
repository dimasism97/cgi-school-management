"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { Plus, CalendarRange, CalendarPlus, GraduationCap, ListTodo, CalendarDays } from "lucide-react";
import { addDays, DOW, fmtLong, type CalAgenda } from "@/lib/calendar";
import { haptic } from "@/lib/prefs";
import { TodoChip, AgendaChip, SessLine, DayTodoAdd, useCalTodos, dropDay, jktDate, type CalTodo, type MiniSess } from "./parts";
import { CalLegend, MeetChip } from "./WeekGrid";
import { useDaySheet } from "./DaySheet";
import { useContextMenu } from "@/components/shell/ContextMenu";
import { jktYmd, type AgendaItem } from "@/lib/agenda";

const MAX = 4;

export function MonthGrid({ anchor, from, today, sessions, todos, agenda, meetings = [], showSessions, showTodos, showAgenda = showSessions, canWrite, qs, prevHref, nextHref, onPrev, onNext, newSess, returnTo = "/kalender" }: {
  anchor: string; from: string; today: string; sessions: MiniSess[]; todos: CalTodo[]; agenda: CalAgenda[]; meetings?: AgendaItem[];
  showSessions: boolean; showTodos: boolean; showAgenda?: boolean; canWrite: boolean; qs: string; prevHref?: string; nextHref?: string;
  onPrev?: () => void; onNext?: () => void; newSess?: string; returnTo?: string;
}) {
  const router = useRouter();
  const ds = useDaySheet();
  const ctx = useContextMenu();
  const sessUrl = (d: string) => `/jadwal/new?starts_at=${d}T09:00&ends_at=${d}T10:00${newSess ? `&${newSess}` : ""}&_return=${encodeURIComponent(returnTo)}`;
  const goPrev = () => { haptic(6); if (onPrev) onPrev(); else if (prevHref) router.push(prevHref); };
  const goNext = () => { haptic(6); if (onNext) onNext(); else if (nextHref) router.push(nextHref); };
  const addMenu = (e: React.MouseEvent, d: string) => ctx.open(e, [
    ...(showAgenda ? [{ label: "Agenda / rapat", icon: CalendarPlus, onSelect: () => ds.open(d, { agenda: "new" }) }] : []),
    ...(showTodos ? [{ label: "Tugas (To Do)", icon: ListTodo, onSelect: () => setAdding(d) }] : []),
    ...(showSessions && canWrite ? [{ label: "Sesi belajar", icon: GraduationCap, onSelect: () => router.push(sessUrl(d)) }] : []),
    { label: "Lihat agenda hari ini", icon: CalendarDays, onSelect: () => ds.open(d) },
  ], fmtLong(d), { only: true });
  const { list: todoList, toggle, move } = useCalTodos(todos);
  const [hot, setHot] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const month = anchor.slice(0, 7);
  const days = useMemo(() => Array.from({ length: 42 }, (_, i) => addDays(from, i)), [from]);
  const byDay = useMemo(() => {
    const m: Record<string, { s: MiniSess[]; t: CalTodo[]; a: CalAgenda[]; m: AgendaItem[] }> = {};
    for (const d of days) m[d] = { s: [], t: [], a: [], m: [] };
    for (const s of sessions) m[jktDate(s.starts_at)]?.s.push(s);
    for (const t of todoList) m[t.due_date]?.t.push(t);
    for (const a of agenda) m[a.date]?.a.push(a);
    for (const x of meetings) m[jktYmd(x.starts_at)]?.m.push(x);
    return m;
  }, [days, sessions, todoList, agenda, meetings]);
  // drop the 6th row when the month fits in five
  const rows = days.slice(35).some((d) => d.slice(0, 7) === month) ? 6 : 5;
  const week = (d: string) => `/kalender?${qs}${qs ? "&" : ""}v=minggu&d=${d}`;
  const [sel, setSel] = useState(() => (today.slice(0, 7) === month ? today : `${month}-01`));
  const selDay = byDay[sel] ?? { s: [], t: [], a: [], m: [] };

  return (
    <>
      {/* desktop / tablet month grid */}
      <div className="glass hidden overflow-hidden rounded-[24px] md:block">
        <div className="grid grid-cols-7 border-b border-[var(--line)]">
          {DOW.map((d) => <div key={d} className="py-2 text-center text-xs font-semibold text-[var(--ink-2)]">{d}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.slice(0, rows * 7).map((d, i) => {
            const c = byDay[d]; const out = d.slice(0, 7) !== month;
            const entries = [
              ...c.m.map((x) => <MeetChip key={x.id} a={x} onOpen={() => ds.open(d, { agenda: x.id })} />),
              ...c.a.map((a) => <AgendaChip key={a.id} a={a} />),
              ...c.t.map((t) => <TodoChip key={t.id} t={t} onToggle={toggle} draggable />),
              ...c.s.map((s) => <SessLine key={s.id} s={s} />),
            ];
            const more = entries.length - MAX;
            return (
              <div key={d} {...(showTodos ? dropDay(d, move, setHot) : {})}
                onClick={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.cell) ds.open(d); }}
                className={clsx("group/cell relative flex min-h-[118px] cursor-pointer flex-col gap-1 border-[var(--line)] p-1.5 transition-colors hover:bg-[var(--color-navy)]/[.03]", i % 7 && "border-l", i >= 7 && "border-t",
                  out && "bg-black/[.025] dark:bg-white/[.02]", d === today && "bg-[var(--color-gold)]/6", hot === d && "!bg-violet-500/12")}>
                <div className="flex items-center justify-between" data-cell="1">
                  <button type="button" onClick={() => ds.open(d)} title="Buka agenda hari ini"
                    className={clsx("flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums hover:bg-[var(--color-navy)]/10",
                      d === today ? "bg-[var(--color-navy)] text-white hover:bg-[var(--color-navy)]" : out ? "text-[var(--ink-2)]/60" : "")}>
                    {Number(d.slice(8))}{d.slice(8) === "01" && <span className="ml-1 font-semibold">{new Intl.DateTimeFormat("id-ID", { month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`))}</span>}
                  </button>
                  <button type="button" aria-label={`Tambah di ${fmtLong(d)}`} onClick={(e) => addMenu(e, d)}
                    className="flex h-6 w-6 items-center justify-center rounded-full text-[var(--ink-2)] opacity-0 transition hover:bg-[var(--color-navy)]/10 hover:text-[var(--ink)] group-hover/cell:opacity-100 focus-visible:opacity-100"><Plus size={14} /></button>
                </div>
                <div className="flex min-w-0 flex-col gap-0.5">{entries.slice(0, more > 0 ? MAX - 1 : MAX)}</div>
                {more > 0 && <button type="button" onClick={() => ds.open(d)} className="px-1 text-left text-[11px] font-semibold text-[var(--ink-2)] hover:text-[var(--ink)] hover:underline">+{more + 1} lagi</button>}
                {adding === d && <DayTodoAdd key={d} date={d} compact startOpen onDone={() => setAdding(null)} />}
              </div>
            );
          })}
        </div>
      </div>

      {/* phones: compact month (swipe for prev/next) + list of the selected day */}
      <div className="md:hidden">
        <motion.div className="glass touch-pan-y rounded-[22px] p-2" drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.2} dragDirectionLock
          onDragEnd={(_, i) => { if (i.offset.x < -70) goNext(); else if (i.offset.x > 70) goPrev(); }}>
          <div className="grid grid-cols-7 pb-1">{DOW.map((d) => <div key={d} className="text-center text-[11px] font-semibold text-[var(--ink-2)]">{d.slice(0, 2)}</div>)}</div>
          <div className="grid grid-cols-7 gap-y-0.5">
            {days.slice(0, rows * 7).map((d) => {
              const c = byDay[d]; const out = d.slice(0, 7) !== month;
              const open = c.t.filter((t) => !t.done_at).length;
              return (
                <button key={d} type="button" onClick={() => { setSel(d); haptic(6); }} aria-pressed={sel === d}
                  aria-label={`${fmtLong(d)}: ${c.s.length} sesi, ${c.a.length + c.m.length} agenda, ${open} tugas`}
                  className={clsx("relative mx-auto flex h-12 w-full max-w-12 flex-col items-center justify-center rounded-2xl text-sm tabular-nums",
                    sel === d ? "text-white" : d === today ? "font-bold text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" : out ? "text-[var(--ink-2)]/50" : "")}>
                  {sel === d && <motion.span layoutId="cal-month-sel" className="absolute inset-0 rounded-2xl bg-[var(--color-navy)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
                  <span className="relative font-semibold">{Number(d.slice(8))}</span>
                  <span className="relative mt-0.5 flex h-1.5 gap-0.5">
                    {c.m.length > 0 && <i className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                    {c.a.length > 0 && <i className="h-1.5 w-1.5 rounded-full bg-[var(--color-gold)]" />}
                    {c.s.length > 0 && <i className={clsx("h-1.5 w-1.5 rounded-full", sel === d ? "bg-white/85" : "bg-[var(--color-academic)]")} />}
                    {open > 0 && <i className="h-1.5 w-1.5 rounded-full bg-violet-500" />}
                  </span>
                </button>
              );
            })}
          </div>
        </motion.div>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.section key={sel} className="glass mt-3 rounded-[22px] p-3" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.22 }}>
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <h3 className="text-sm font-bold">{fmtLong(sel)}</h3>
              <div className="flex items-center gap-3">
                {showAgenda && <button type="button" onClick={() => ds.open(sel)} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-navy-2)] dark:text-[var(--color-academic)]"><CalendarDays size={13} /> Detail</button>}
                {!onPrev && <Link href={week(sel)} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ink-2)]"><CalendarRange size={13} /> Minggu</Link>}
              </div>
            </div>
            <div className="space-y-1.5">
              {selDay.m.map((x) => <MeetChip key={x.id} a={x} onOpen={() => ds.open(sel, { agenda: x.id })} />)}
              {selDay.a.map((a) => <AgendaChip key={a.id} a={a} />)}
              {selDay.t.map((t) => <TodoChip key={t.id} t={t} onToggle={toggle} />)}
              {showTodos && <DayTodoAdd key={sel} date={sel} />}
              {selDay.s.map((s) => <SessLine key={s.id} s={s} />)}
              {!selDay.a.length && !selDay.m.length && !selDay.t.length && !selDay.s.length && !showTodos && <p className="py-5 text-center text-sm text-[var(--ink-2)]">Tidak ada jadwal.</p>}
              {(showAgenda || (showSessions && canWrite)) && (
                <div className="mt-2 flex gap-2">
                  {showAgenda && <button type="button" onClick={() => ds.open(sel, { agenda: "new" })} className="btn btn-sm flex-1"><CalendarPlus size={14} /> Agenda</button>}
                  {showSessions && canWrite && <Link href={sessUrl(sel)} className="btn btn-sm flex-1"><Plus size={14} /> Sesi</Link>}
                </div>
              )}
            </div>
          </motion.section>
        </AnimatePresence>
      </div>
      <CalLegend sessions={showSessions} todos={showTodos} agenda={showAgenda && agenda.length > 0} meet={showAgenda} />
    </>
  );
}
