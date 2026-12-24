"use client";
import Link from "next/link";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import clsx from "clsx";
import { addDays, addMonths, monthEnd, DOW, MONTHS, fmtLong, asDate } from "@/lib/calendar";
import { haptic } from "@/lib/prefs";
import { useDaySheet } from "./DaySheet";

export type DayCount = { day: string; sessions: number; todos: number; todos_done: number; agenda: number };

const NAVY = ["", "bg-[var(--color-academic)]/25", "bg-[var(--color-academic)]/50", "bg-[var(--color-academic)]/80 text-white", "bg-[var(--color-navy)] text-white"];
const VIOLET = ["", "bg-violet-500/20", "bg-violet-500/40", "bg-violet-500/70 text-white", "bg-violet-700 text-white"];

export function YearGrid({ from, today, counts, showSessions, showTodos, qs, prevHref, nextHref }: {
  from: string; today: string; counts: DayCount[]; showSessions: boolean; showTodos: boolean; qs: string; prevHref: string; nextHref: string;
}) {
  const router = useRouter();
  const ds = useDaySheet();
  const by = useMemo(() => Object.fromEntries(counts.map((c) => [c.day, c])), [counts]);
  const todoOnly = !showSessions;
  const val = (c?: DayCount) => (!c ? 0 : todoOnly ? c.todos : c.sessions + c.agenda);
  const max = Math.max(1, ...counts.map(val));
  const level = (v: number) => (v <= 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4)));
  const months = Array.from({ length: 12 }, (_, i) => addMonths(from, i));
  const href = (p: string) => `/kalender?${qs}${qs ? "&" : ""}${p}`;

  const tot = counts.reduce((a, c) => ({ s: a.s + c.sessions, a: a.a + c.agenda, t: a.t + c.todos, d: a.d + c.todos_done }), { s: 0, a: 0, t: 0, d: 0 });
  const busiest = counts.reduce<DayCount | null>((b, c) => (val(c) > val(b ?? undefined) ? c : b), null);
  const label = (c?: DayCount) => {
    if (!c) return "kosong";
    const p: string[] = [];
    if (showSessions && c.sessions) p.push(`${c.sessions} sesi`);
    if (showSessions && c.agenda) p.push(`${c.agenda} agenda`);
    if (showTodos && c.todos) p.push(`${c.todos} tugas (${c.todos_done} selesai)`);
    return p.join(" · ") || "kosong";
  };

  return (
    <>
      <div className="mb-[var(--sp-bar)] grid grid-cols-2 gap-[var(--sp-gap)] sm:grid-cols-4">
        {showSessions && <Stat label="Sesi" value={tot.s} />}
        {showSessions && <Stat label="Agenda" value={tot.a} />}
        {showTodos && <Stat label="Tugas selesai" value={`${tot.d}/${tot.t}`} bar={tot.t ? tot.d / tot.t : 0} />}
        {busiest && val(busiest) > 0 && <Stat label="Hari tersibuk" value={new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(asDate(busiest.day))} sub={label(busiest)} />}
      </div>
      <motion.div className="grid touch-pan-y grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-[var(--sp-gap)] xl:grid-cols-4"
        drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.15} dragDirectionLock
        onDragEnd={(_, i) => { if (i.offset.x < -80) { haptic(6); router.push(nextHref); } else if (i.offset.x > 80) { haptic(6); router.push(prevHref); } }}>
        {months.map((m, mi) => {
          const lead = (asDate(m).getUTCDay() + 6) % 7;
          const n = Number(monthEnd(m).slice(8));
          const days = Array.from({ length: n }, (_, i) => addDays(m, i));
          const mTot = days.reduce((a, d) => a + val(by[d]), 0);
          const mOpen = days.reduce((a, d) => a + ((by[d]?.todos ?? 0) - (by[d]?.todos_done ?? 0)), 0);
          return (
            <motion.section key={m} className="glass rounded-[20px] p-2.5 sm:p-4" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: Math.min(mi * 0.025, 0.3) }}>
              <Link href={href(`v=bulan&d=${m}`)} className="mb-1.5 flex items-baseline justify-between gap-1 rounded-lg px-1 hover:bg-[var(--color-navy)]/5">
                <span className={clsx("text-sm font-bold", m.slice(0, 7) === today.slice(0, 7) && "text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]")}>
                  {MONTHS[Number(m.slice(5, 7)) - 1]}{m.slice(0, 4) !== from.slice(0, 4) || mi === 0 ? <span className="ml-1 hidden font-normal text-[var(--ink-2)] sm:inline">{m.slice(0, 4)}</span> : null}
                </span>
                <span className="shrink-0 text-[11px] whitespace-nowrap text-[var(--ink-2)] tabular-nums">{mTot ? `${mTot}${todoOnly ? " tugas" : ""}` : ""}<span className="hidden sm:inline">{mTot && !todoOnly ? " item" : ""}{!todoOnly && showTodos && mOpen > 0 ? ` · ${mOpen} tugas` : ""}</span></span>
              </Link>
              <div className="grid grid-cols-7 gap-[3px]">
                {DOW.map((d) => <span key={d} className="text-center text-[10px] font-semibold text-[var(--ink-2)]">{d.slice(0, 1)}</span>)}
                {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
                {days.map((d) => {
                  const c = by[d]; const lv = level(val(c));
                  const open = showTodos && !todoOnly && c && c.todos > c.todos_done;
                  return (
                    <button type="button" key={d} onClick={() => ds.open(d)} title={`${fmtLong(d)}: ${label(c)}`} aria-label={`${fmtLong(d)}: ${label(c)}`}
                      className={clsx("relative flex aspect-square items-center justify-center rounded-[5px] text-[10px] tabular-nums transition hover:scale-110 hover:ring-2 hover:ring-[var(--color-navy)]/30 sm:text-[10px]",
                        lv ? (todoOnly ? VIOLET : NAVY)[lv] : "bg-[var(--ink)]/[.045] text-[var(--ink-2)]",
                        d === today && "ring-2 ring-[var(--color-gold)]")}>
                      {Number(d.slice(8))}
                      {open && <i className="absolute top-[2px] right-[2px] h-[5px] w-[5px] rounded-full bg-violet-500 ring-1 ring-white/80" />}
                    </button>
                  );
                })}
              </div>
            </motion.section>
          );
        })}
      </motion.div>
      <div className="mt-[var(--sp-gap)] flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-xs text-[var(--ink-2)]">
        <span className="inline-flex items-center gap-1">Sedikit {[1, 2, 3, 4].map((l) => <i key={l} className={clsx("h-3 w-3 rounded-[3px]", (todoOnly ? VIOLET : NAVY)[l])} />)} Banyak</span>
        <span>{todoOnly ? "Jumlah tugas bertenggat per hari" : "Sesi + agenda per hari"}</span>
        {showTodos && !todoOnly && <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-violet-500" /> Ada tugas belum selesai</span>}
        <span className="hidden sm:inline">Klik tanggal → agenda hari itu · klik nama bulan → tampilan bulan</span>
      </div>
    </>
  );
}

function Stat({ label, value, sub, bar }: { label: string; value: string | number; sub?: string; bar?: number }) {
  return (
    <div className="glass rounded-[20px] p-[var(--sp-kpi)]">
      <div className="text-[11px] text-[var(--ink-2)]">{label}</div>
      <div className="text-lg font-bold tabular-nums">{value}</div>
      {sub && <div className="truncate text-[11px] text-[var(--ink-2)]">{sub}</div>}
      {bar !== undefined && <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--ink)]/10"><div className="h-full rounded-full bg-violet-500" style={{ width: `${Math.round(bar * 100)}%` }} /></div>}
    </div>
  );
}
