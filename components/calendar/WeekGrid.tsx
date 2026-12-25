"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { AlertTriangle, Video, MapPin, CheckCheck, CircleSlash, Plus, CalendarPlus, GraduationCap, CalendarDays } from "lucide-react";
import { useRouter } from "next/navigation";
import { TodoChip, AgendaChip, DayTodoAdd, useCalTodos, dropDay, type CalTodo } from "./parts";
import type { CalAgenda } from "@/lib/calendar";
import { useContextMenu } from "@/components/shell/ContextMenu";
import { quickUpdate } from "@/app/(console)/actions";
import { useToast } from "@/components/glass/Toast";
import { haptic } from "@/lib/prefs";
import { roomName, type RoomEmbed } from "@/lib/rooms";
import { KIND_LABEL, hmDot, jktYmd, meetingState, type AgendaItem } from "@/lib/agenda";
import { useDaySheet } from "./DaySheet";
import { JoinButton, useNow } from "./Join";

const pad = (n: number) => String(n).padStart(2, "0");
/** Jakarta wall-clock "YYYY-MM-DDTHH:MM" for day index + minutes from Monday */
const wall = (monday: string, day: number, min: number) => {
  const d = new Date(`${monday}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + day);
  return `${d.toISOString().slice(0, 10)}T${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
};
const SNAP = 15;

export type { CalTodo } from "./parts";

export type Sess = {
  id: string; subject: string | null; kind: string; mode: string; status: string; attendance: string | null;
  starts_at: string; ends_at: string; venue_note: string | null; meeting_link: string | null;
  student: { full_name: string; nickname: string | null } | null; teacher: { full_name: string } | null; location: { name: string } | null; room_bookings?: RoomEmbed | RoomEmbed[] | null;
};

const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const HOUR_PX = 56;

/** minutes since local (Jakarta) midnight + day index from monday */
function pos(iso: string, monday: string) {
  const ms = new Date(iso).getTime() + 7 * 36e5; // shift to Jakarta wall clock
  const base = new Date(`${monday}T00:00:00Z`).getTime();
  const mins = Math.round((ms - base) / 6e4);
  return { day: Math.floor(mins / 1440), min: mins % 1440 };
}
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;

/** a meeting / agenda item in the week view (emerald) */
export function MeetChip({ a, onOpen }: { a: AgendaItem; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} title={a.title}
      className="flex w-full items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-1.5 py-1 text-left text-[11px] leading-tight font-medium hover:bg-emerald-500/20">
      {a.meeting_link ? <Video size={11} className="shrink-0 text-emerald-700 dark:text-emerald-300" /> : <CalendarDays size={11} className="shrink-0 text-emerald-700 dark:text-emerald-300" />}
      <span className="min-w-0 flex-1 truncate">{a.all_day ? "" : `${hmDot(a.starts_at)} `}{a.title}</span>
    </button>
  );
}

type It = { id: string; s?: Sess; a?: AgendaItem; day: number; start: number; end: number; lane: number; lanes: number };

export function WeekGrid({ monday, sessions, clash, canWrite, todos = [], agenda = [], meetings = [], showSessions = true, showTodos = true, showAgenda = showSessions, newSess, returnTo = "/kalender", onChanged }:
  { monday: string; sessions: Sess[]; clash: Record<string, string[]>; canWrite?: boolean; todos?: CalTodo[]; agenda?: CalAgenda[]; meetings?: AgendaItem[];
    showSessions?: boolean; showTodos?: boolean; showAgenda?: boolean; newSess?: string; returnTo?: string; onChanged?: () => void }) {
  const ctx = useContextMenu();
  const ds = useDaySheet();
  const grid = showSessions || showAgenda;
  const sessUrl = (day: number, start: number) => `/jadwal/new?starts_at=${wall(monday, day, start)}&ends_at=${wall(monday, day, start + 60)}${newSess ? `&${newSess}` : ""}&_return=${encodeURIComponent(returnTo)}`;
  const router = useRouter();
  const toast = useToast();
  const mark = async (id: string, patch: Record<string, unknown>) => {
    const r = await quickUpdate("jadwal", id, patch);
    if (r?.error) toast(r.error, "err"); else { toast("Absensi disimpan"); router.refresh(); onChanged?.(); }
  };
  const todayJkt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const { list: todoList, toggle: toggleTodo, move: moveTodo } = useCalTodos(todos);
  const [hot, setHot] = useState<string | null>(null);
  // desktop drag-to-move
  const gridRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; day: number; start: number; len: number } | null>(null);
  const dragMoved = useRef(false);
  const move = async (id: string, day: number, start: number, len: number) => {
    const r = await quickUpdate("jadwal", id, { starts_at: `${wall(monday, day, start)}:00+07:00`, ends_at: `${wall(monday, day, start + len)}:00+07:00` });
    if (r?.error) toast(r.error, "err"); else { toast(`Sesi dipindah ke ${DAYS[day]} ${hhmm(start)}`); router.refresh(); onChanged?.(); }
  };
  const span = (starts: string, ends: string | null) => {
    const a = pos(starts, monday), b = ends ? pos(ends, monday) : { day: a.day, min: a.min + 60 };
    const end = b.day === a.day ? b.min : 1440;
    return { day: a.day, start: a.min, end: Math.max(end, a.min + 20), lane: 0, lanes: 1 };
  };
  const allDayMeet = showAgenda ? meetings.filter((m) => m.all_day) : [];
  const items: It[] = [
    ...(showSessions ? sessions.map((s) => ({ id: s.id, s, ...span(s.starts_at, s.ends_at) })) : []),
    ...(showAgenda ? meetings.filter((m) => !m.all_day).map((a) => ({ id: a.id, a, ...span(a.starts_at, a.ends_at) })) : []),
  ].filter((x) => x.day >= 0 && x.day < 7);
  // lane layout per day
  for (let d = 0; d < 7; d++) {
    const day = items.filter((x) => x.day === d).sort((p, q) => p.start - q.start);
    let group: typeof day = []; let groupEnd = -1;
    const flush = () => { const n = Math.max(1, ...group.map((g) => g.lane + 1)); group.forEach((g) => (g.lanes = n)); group = []; };
    for (const it of day) {
      if (it.start >= groupEnd) { flush(); groupEnd = -1; }
      const used = new Set(group.filter((g) => g.end > it.start).map((g) => g.lane));
      let l = 0; while (used.has(l)) l++;
      it.lane = l; group.push(it); groupEnd = Math.max(groupEnd, it.end);
    }
    flush();
  }
  const minH = Math.min(7, ...items.map((x) => Math.floor(x.start / 60)));
  const maxH = Math.max(21, ...items.map((x) => Math.ceil(x.end / 60)));
  const hours = Array.from({ length: maxH - minH }, (_, i) => minH + i);
  const dates = DAYS.map((_, i) => { const d = new Date(`${monday}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });

  const meetCard = (it: It, i: number, absolute: boolean) => <MeetBlock key={it.id} it={it} i={i} absolute={absolute} minH={minH} onOpen={() => ds.open(dates[it.day], { agenda: it.a!.id })} />;
  const card = (it: It, i: number, absolute: boolean) => {
    if (it.a) return meetCard(it, i, absolute);
    const s = it.s!; const bad = clash[s.id];
    const tone = s.status === "batal" ? "bg-slate-400/25 line-through opacity-70" : s.mode === "online" ? "bg-sky-500/20" : "bg-amber-400/25";
    return (
      <motion.div key={s.id}
        onPointerDown={absolute && canWrite ? (e) => {
          if (e.button !== 0 || !gridRef.current) return;
          const col = gridRef.current.getBoundingClientRect();
          const colW = (col.width - 56) / 7;
          const sx = e.clientX, sy = e.clientY; dragMoved.current = false;
          const len = it.end - it.start;
          const mv = (ev: PointerEvent) => {
            const dx = ev.clientX - sx, dy = ev.clientY - sy;
            if (!dragMoved.current && Math.hypot(dx, dy) < 6) return;
            dragMoved.current = true;
            const day = Math.max(0, Math.min(6, it.day + Math.round(dx / colW)));
            const start = Math.max(0, Math.min(1440 - len, Math.round((it.start + (dy / HOUR_PX) * 60) / SNAP) * SNAP));
            setDrag({ id: s.id, dx: (day - it.day) * colW, dy: ((start - it.start) / 60) * HOUR_PX, day, start, len });
          };
          const up = () => {
            window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up);
            setDrag((d) => { if (d && dragMoved.current && (d.day !== it.day || d.start !== it.start)) { haptic(10); move(d.id, d.day, d.start, d.len); } return null; });
          };
          window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
        } : undefined}
        onClickCapture={(e) => { if (dragMoved.current) { e.preventDefault(); e.stopPropagation(); dragMoved.current = false; } }}
        onContextMenu={(e) => ctx.open(e, [
          { label: "Tandai absensi", icon: CheckCheck, children: [["hadir", "Hadir"], ["izin", "Izin"], ["sakit", "Sakit"], ["alpa", "Alpa"], ["batal_pendidik", "Batal (pendidik)"]].map(([v, l]) => ({ label: l, onSelect: () => mark(s.id, { attendance: v, status: v === "batal_pendidik" ? "batal" : "selesai" }) })) },
          { label: "Batalkan sesi", icon: CircleSlash, danger: true, confirm: "Klik lagi untuk membatalkan", onSelect: () => mark(s.id, { status: "batal" }) },
        ], `${s.subject ?? "Sesi"} · ${s.student?.nickname || s.student?.full_name || ""}`)} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1], delay: Math.min(i * 0.015, 0.4) }}
        style={absolute ? { top: (it.start / 60 - minH) * HOUR_PX, height: Math.max(26, ((it.end - it.start) / 60) * HOUR_PX - 3), left: `calc(${(it.lane / it.lanes) * 100}% + 2px)`, width: `calc(${100 / it.lanes}% - 4px)`,
          x: drag?.id === s.id ? drag.dx : 0, y: drag?.id === s.id ? drag.dy : 0,
          ...(drag?.id === s.id ? { zIndex: 30, boxShadow: "0 14px 30px -12px rgba(11,23,36,.5)" } : {}) } : undefined}
        className={clsx(absolute && "absolute", absolute && canWrite && "cursor-grab active:cursor-grabbing", "group overflow-hidden rounded-xl border border-white/40 dark:border-white/10", tone, bad && "ring-2 ring-red-500")}>
        {drag?.id === s.id && <span className="absolute top-0 right-1 z-10 rounded bg-[var(--color-navy)] px-1 text-[10px] font-bold text-white">{DAYS[drag.day].slice(0, 3)} {hhmm(drag.start)}</span>}
        <Link href={`/jadwal/${s.id}`} draggable={false} className="block h-full px-2 py-1 text-[11px] leading-tight transition group-hover:bg-white/30 dark:group-hover:bg-white/5" title={bad?.join("; ")}>
          <div className="flex items-center gap-1 font-semibold">
            {bad && <AlertTriangle size={11} className="shrink-0 text-red-600" />}
            <span className="truncate">{hhmm(it.start)} {s.subject ?? "Sesi"}</span>
          </div>
          <div className="truncate">{s.student?.nickname || s.student?.full_name || "-"}</div>
          <div className="truncate text-[var(--ink-2)]">{s.teacher?.full_name ?? ""}</div>
          <div className="mt-0.5 flex items-center gap-1 truncate text-[var(--ink-2)]">
            {s.mode === "online" ? <Video size={10} /> : <MapPin size={10} />}
            <span className="truncate">{s.mode === "online" ? "Online" : [roomName(s.room_bookings), s.location?.name].filter(Boolean).join(" · ") || s.venue_note || "Tatap muka"}</span>
          </div>
        </Link>
      </motion.div>
    );
  };

  return (
    <>
      {/* desktop week grid */}
      <div className="glass hidden overflow-hidden rounded-[24px] md:block">
        <div className={clsx("grid border-b border-[var(--line)]", grid ? "grid-cols-[56px_repeat(7,minmax(0,1fr))]" : "grid-cols-7")}>
          {grid && <div />}
          {DAYS.map((d, i) => (
            <button type="button" key={d} onClick={() => ds.open(dates[i])} title="Buka agenda hari ini"
              className={clsx("px-2 py-2.5 text-center text-xs transition hover:bg-[var(--color-navy)]/6", dates[i] === todayJkt && "font-bold text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]")}>
              {d}<div className="text-lg font-bold tabular-nums">{Number(dates[i].slice(8))}</div>
            </button>
          ))}
        </div>
        {grid && (todoList.length > 0 || agenda.length > 0 || allDayMeet.length > 0 || showTodos) && (
          <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-[var(--line)]">
            <div className="flex flex-col items-end gap-0.5 pt-1.5 pr-2 text-[11px] leading-tight text-[var(--ink-2)]">{(agenda.length > 0 || allDayMeet.length > 0) && <span>Agenda</span>}{showTodos && <span>To Do</span>}</div>
            {dates.map((d) => (
              <div key={d} {...(showTodos ? dropDay(d, moveTodo, setHot) : {})} className={clsx("group/ad max-h-32 space-y-1 overflow-y-auto border-l border-[var(--line)] p-1 transition-colors", hot === d && "bg-violet-500/10")}>
                {allDayMeet.filter((m) => jktYmd(m.starts_at) === d).map((m) => <MeetChip key={m.id} a={m} onOpen={() => ds.open(d, { agenda: m.id })} />)}
                {agenda.filter((a) => a.date === d).map((a) => <AgendaChip key={a.id} a={a} />)}
                {todoList.filter((t) => t.due_date === d).map((t) => <TodoChip key={t.id} t={t} onToggle={toggleTodo} draggable />)}
                {showTodos && <div className="opacity-0 transition-opacity group-hover/ad:opacity-100 focus-within:opacity-100"><DayTodoAdd date={d} compact /></div>}
              </div>
            ))}
          </div>
        )}
        {!grid && (
          <div className="grid min-h-[56vh] grid-cols-7">
            {dates.map((d) => {
              const ts = todoList.filter((t) => t.due_date === d);
              return (
                <div key={d} {...dropDay(d, moveTodo, setHot)} className={clsx("space-y-1 border-l border-[var(--line)] p-1.5 transition-colors first:border-l-0", d === todayJkt && "bg-[var(--color-gold)]/5", hot === d && "bg-violet-500/10")}>
                  {ts.map((t) => <TodoChip key={t.id} t={t} onToggle={toggleTodo} draggable />)}
                  <DayTodoAdd date={d} />
                </div>
              );
            })}
          </div>
        )}
        {grid && <div className="max-h-[68vh] overflow-y-auto">
          <div ref={gridRef} className="relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))]" style={{ height: hours.length * HOUR_PX }}>
            <div>{hours.map((h) => <div key={h} style={{ height: HOUR_PX }} className="pr-2 text-right text-[11px] text-[var(--ink-2)] tabular-nums">{String(h).padStart(2, "0")}.00</div>)}</div>
            {DAYS.map((d, di) => (
              <div key={d} className={clsx("group/day relative cursor-cell border-l border-[var(--line)]", dates[di] === todayJkt && "bg-[var(--color-gold)]/5")}
                title="Klik slot kosong untuk menambah agenda atau sesi"
                onClick={(e) => {
                  if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.slot) return;
                  const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                  const start = Math.max(0, Math.min(23 * 60, Math.round((minH * 60 + (y / HOUR_PX) * 60 - 30) / 30) * 30));
                  const hm = `${pad(Math.floor(start / 60))}:${pad(start % 60)}`;
                  ctx.open(e, [
                    ...(showAgenda ? [{ label: `Agenda / rapat · ${hhmm(start)}`, icon: CalendarPlus, onSelect: () => ds.open(dates[di], { agenda: "new", jam: hm }) }] : []),
                    ...(canWrite && showSessions ? [{ label: `Sesi belajar · ${hhmm(start)}`, icon: GraduationCap, onSelect: () => router.push(sessUrl(di, start)) }] : []),
                    { label: showAgenda ? "Lihat agenda hari ini" : "Lihat detail hari ini", icon: CalendarDays, onSelect: () => ds.open(dates[di]) },
                  ], `${DAYS[di]}, ${Number(dates[di].slice(8))} · ${hhmm(start)}`, { only: true });
                }}>
                {hours.map((h) => <div key={h} data-slot="1" style={{ height: HOUR_PX }} className="border-b border-dashed border-[var(--line)]/70 hover:bg-[var(--color-gold)]/5" />)}
                {items.filter((x) => x.day === di).map((it, i) => card(it, i, true))}
              </div>
            ))}
          </div>
        </div>}
      </div>
      {/* phones: week strip + one day at a time (swipe left/right) */}
      <MobileDay dates={dates} todayJkt={todayJkt} items={items} card={card} canWrite={!!canWrite && showSessions} sessUrl={sessUrl} todos={todoList} onToggle={toggleTodo} agenda={agenda}
        allDay={allDayMeet} grid={grid} showAgenda={showAgenda} showTodos={showTodos} onOpen={(d, extra) => ds.open(d, extra)} />
      <CalLegend sessions={showSessions} todos={showTodos} agenda={showAgenda && agenda.length > 0} meet={showAgenda} clash={showSessions} />
    </>
  );
}

function MeetBlock({ it, i, absolute, minH, onOpen }: { it: It; i: number; absolute: boolean; minH: number; onOpen: () => void }) {
  const a = it.a!;
  const now = useNow();
  const st = meetingState(a.starts_at, a.ends_at, now);
  const tall = absolute ? ((it.end - it.start) / 60) * HOUR_PX > 60 : true;
  return (
    <motion.div role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
      initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1], delay: Math.min(i * 0.015, 0.4) }}
      style={absolute ? { top: (it.start / 60 - minH) * HOUR_PX, height: Math.max(26, ((it.end - it.start) / 60) * HOUR_PX - 3), left: `calc(${(it.lane / it.lanes) * 100}% + 2px)`, width: `calc(${100 / it.lanes}% - 4px)` } : undefined}
      className={clsx(absolute && "absolute", "cursor-pointer overflow-hidden rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-2 py-1 text-[11px] leading-tight transition hover:bg-emerald-500/22",
        st === "selesai" && "opacity-60", st === "berlangsung" && "ring-2 ring-emerald-500/60")}>
      <div className="flex items-center gap-1 font-semibold text-emerald-900 dark:text-emerald-200">
        {a.meeting_link && <Video size={11} className="shrink-0" />}
        <span className="truncate">{hhmm(it.start)} {a.title}</span>
      </div>
      <div className="truncate text-[var(--ink-2)]">{KIND_LABEL[a.kind]}{a.location ? ` · ${a.location}` : ""}</div>
      {a.meeting_link && st !== "selesai" && tall && <JoinButton link={a.meeting_link} starts={a.starts_at} ends={a.ends_at} size="sm" label="Gabung" className="mt-1" />}
    </motion.div>
  );
}

function MobileDay({ dates, todayJkt, items, card, canWrite, sessUrl, todos, onToggle, agenda, allDay, grid, showAgenda, showTodos, onOpen }:
  { dates: string[]; todayJkt: string; items: It[]; card: (it: It, i: number, absolute: boolean) => React.ReactNode; canWrite: boolean; sessUrl: (day: number, start: number) => string;
    todos: CalTodo[]; onToggle: (t: CalTodo) => void; agenda: CalAgenda[]; allDay: AgendaItem[]; grid: boolean; showAgenda: boolean; showTodos: boolean; onOpen: (d: string, extra?: Record<string, string | null>) => void }) {
  const [day, setDay] = useState(() => Math.max(0, dates.indexOf(todayJkt)));
  const [dir, setDir] = useState(0);
  useEffect(() => { setDay(Math.max(0, dates.indexOf(todayJkt))); }, [dates, todayJkt]);
  const go = (d: number) => { if (d < 0 || d > 6) return; setDir(d > day ? 1 : -1); setDay(d); haptic(6); };
  const list = items.filter((x) => x.day === day).sort((a, b) => a.start - b.start);
  return (
    <div className="md:hidden">
      <div className="glass mb-[var(--sp-top)] grid grid-cols-7 gap-1 rounded-[24px] p-2" role="tablist" aria-label="Hari">
        {DAYS.map((d, i) => {
          const n = items.filter((x) => x.day === i).length + todos.filter((t) => t.due_date === dates[i] && !t.done_at).length + agenda.filter((a) => a.date === dates[i]).length + allDay.filter((m) => jktYmd(m.starts_at) === dates[i]).length;
          return (
            <button key={d} role="tab" aria-selected={day === i} aria-label={`${d} ${Number(dates[i].slice(8))}, ${n} item`} onClick={() => go(i)}
              className={clsx("relative flex min-h-14 flex-col items-center justify-center rounded-2xl text-[11px]", day === i ? "text-white" : dates[i] === todayJkt ? "text-[var(--color-gold-dk)]" : "text-[var(--ink-2)]")}>
              {day === i && <motion.span layoutId="cal-day" className="absolute inset-0 rounded-2xl bg-[var(--color-navy)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <span className="relative">{d.slice(0, 3)}</span>
              <span className="relative text-base font-bold tabular-nums">{Number(dates[i].slice(8))}</span>
              <span className="relative flex h-1.5 gap-0.5">{Array.from({ length: Math.min(n, 3) }, (_, k) => <i key={k} className={clsx("h-1 w-1 rounded-full", day === i ? "bg-white/80" : "bg-[var(--color-gold)]")} />)}</span>
            </button>
          );
        })}
      </div>
      <AnimatePresence mode="popLayout" initial={false} custom={dir}>
        <motion.section key={day} custom={dir} className="sec touch-pan-y"
          initial={{ x: dir * 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: dir * -60, opacity: 0 }} transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
          drag="x" dragConstraints={{ left: 0, right: 0 }} dragElastic={0.25} dragDirectionLock
          onDragEnd={(_, i) => { if (i.offset.x < -60) go(day + 1); else if (i.offset.x > 60) go(day - 1); }}>
          <div className="sec-head">
            <h3 className="sec-title text-[17px]">{DAYS[day]}, {new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${dates[day]}T00:00:00Z`))}</h3>
            {grid && <button type="button" onClick={() => onOpen(dates[day])} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-navy-2)] dark:text-[var(--color-academic)]"><CalendarDays size={13} /> Detail hari</button>}
          </div>
          <div className="sec-body glass space-y-[var(--sp-head)]">
          {(agenda.some((a) => a.date === dates[day]) || allDay.some((m) => jktYmd(m.starts_at) === dates[day])) && (
            <div className="space-y-1.5">
              {allDay.filter((m) => jktYmd(m.starts_at) === dates[day]).map((m) => <MeetChip key={m.id} a={m} onOpen={() => onOpen(dates[day], { agenda: m.id })} />)}
              {agenda.filter((a) => a.date === dates[day]).map((a) => <AgendaChip key={a.id} a={a} />)}
            </div>
          )}
          {showTodos && (
            <div className="space-y-1.5">
              {todos.filter((t) => t.due_date === dates[day]).map((t) => <TodoChip key={t.id} t={t} onToggle={onToggle} />)}
              <DayTodoAdd date={dates[day]} />
            </div>
          )}
          {grid && (list.length ? <div className="flex flex-col gap-[var(--sp-item)]">{list.map((it, i) => card(it, i, false))}</div> : <p className="px-1 py-6 text-center text-sm text-[var(--ink-2)]">Tidak ada jadwal.</p>)}
          {(canWrite || showAgenda) && (
            <div className="flex gap-2">
              {showAgenda && <button type="button" onClick={() => onOpen(dates[day], { agenda: "new" })} className="btn btn-sm flex-1"><CalendarPlus size={14} /> Agenda</button>}
              {canWrite && <Link href={sessUrl(day, 9 * 60)} className="btn btn-sm flex-1"><Plus size={14} /> Sesi</Link>}
            </div>
          )}
          </div>
        </motion.section>
      </AnimatePresence>
    </div>
  );
}

export function CalLegend({ sessions, todos, agenda, meet, clash }: { sessions?: boolean; todos?: boolean; agenda?: boolean; meet?: boolean; clash?: boolean }) {
  return (
    <div className="mt-[var(--sp-gap)] flex flex-wrap gap-x-4 gap-y-2 px-1 text-xs text-[var(--ink-2)]">
      {sessions && <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-sky-500/40" /> Online</span>}
      {sessions && <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-amber-400/50" /> Tatap muka</span>}
      {clash && <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded ring-2 ring-red-500" /> Bentrok jadwal</span>}
      {meet && <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded border border-emerald-500/60 bg-emerald-500/25" /> Agenda & rapat<span className="hidden md:inline"> · klik tanggal/slot untuk menambah</span></span>}
      {agenda && <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded border border-[var(--color-gold)] bg-[var(--color-gold)]/25" /> Acara sekolah (LC Day, ujian)</span>}
      {todos && <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-violet-500/40" /> To Do (pribadi & bersama)<span className="hidden md:inline"> · seret untuk pindah tanggal</span></span>}
    </div>
  );
}
