"use client";
import { askConfirm } from "@/components/glass/Confirm";
import { Switch } from "@/components/glass/Switch";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import {
  Plus, Sun, Star, CalendarDays, CalendarClock, UserRound, Repeat as RepeatIcon, FolderInput, Clock, Settings2, BookmarkPlus, Trash2,
  AlertTriangle, History, ChevronRight, Check, Loader2, ListChecks,
} from "lucide-react";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { useHold, holdRingStyle } from "@/lib/hold";
import { haptic } from "@/lib/prefs";
import { REPEAT_LABEL, addDays, dueLabel, nextMonday, type Person, type Repeat, type Todo, type TodoList } from "@/lib/todo";

const TILE = "border border-white/60 bg-white/55 dark:border-white/10 dark:bg-white/[.06]";

/* ============================== today summary ============================== */

/** Progress ring + counters for today. Tapping a counter jumps to the matching view. */
export function TodaySummary({ todos, me, today, onGo, onOpen, onAdd, compact }:
  { todos: Todo[]; me: string; today: string; onGo: (k: string) => void; onOpen?: () => void; /** phone lists screen: the button for a day without tasks */ onAdd?: () => void; compact?: boolean }) {
  const mine = (t: Todo) => t.owner === me || t.assigned_to === me;
  const s = useMemo(() => {
    const my = todos.filter(mine);
    const day = my.filter((t) => t.my_day === today);
    const doneToday = my.filter((t) => t.done_at && isTodayJkt(t.done_at, today)).length;
    return {
      dayTotal: day.length, dayDone: day.filter((t) => t.done_at).length, doneToday,
      dueToday: my.filter((t) => !t.done_at && t.due_date === today).length,
      overdue: my.filter((t) => !t.done_at && !!t.due_date && t.due_date < today).length,
      important: my.filter((t) => !t.done_at && t.important).length,
      assigned: todos.filter((t) => !t.done_at && t.assigned_to === me && t.owner !== me).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todos, me, today]);
  const pct = s.dayTotal ? s.dayDone / s.dayTotal : 0;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Jakarta" }).format(new Date()));
  const greet = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";
  const left = s.dayTotal - s.dayDone;
  const line = !s.dayTotal ? "Belum ada tugas untuk hari ini." : left === 0 ? "Semua tugas hari ini selesai." : `${left} dari ${s.dayTotal} tugas hari ini belum selesai.`;
  const stats: [string, number, string, React.ComponentType<{ size?: number; className?: string }>, string][] = [
    ["tempo", s.dueToday, "Jatuh tempo hari ini", CalendarClock, "terjadwal"],
    ["telat", s.overdue, "Terlambat", AlertTriangle, "#carry"],
    ["penting", s.important, "Penting", Star, "penting"],
    ["saya", s.assigned, "Dari rekan", UserRound, "untuk-saya"],
  ];
  return (
    <section className={clsx("glass rounded-[24px]", compact ? "p-[var(--sp-card)]" : "p-[var(--sp-card)]")} aria-label="Ringkasan hari ini">
      <Top onOpen={onOpen}>
        <Ring pct={pct} size={compact ? 52 : 64} label={s.dayTotal ? `${s.dayDone}/${s.dayTotal}` : "0"} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-wide text-[var(--ink-2)] uppercase" suppressHydrationWarning>{greet}</p>
          <p className={clsx("font-bold text-[var(--color-navy)] dark:text-white", compact ? "text-[15px]" : "text-lg")} style={{ fontFamily: "var(--font-display)" }}>{line}</p>
          {!compact && s.doneToday > 0 && <p className="text-xs text-[var(--ink-2)]">{s.doneToday} tugas diselesaikan hari ini</p>}
        </div>
        {compact && <ChevronRight size={18} className="text-[var(--ink-2)]" />}
      </Top>
      {onAdd && !s.dayTotal && <button type="button" className="btn btn-primary mt-[var(--sp-head)] w-full" onClick={onAdd}><Plus size={16} /> Tambah tugas sekarang</button>}
      <div className={clsx("mt-[var(--sp-head)] grid gap-2", compact ? "grid-cols-4" : "grid-cols-2 @2xl:grid-cols-4")}>
        {stats.map(([k, n, label, I, target]) => (
          <button key={k} type="button" onClick={(e) => { e.stopPropagation(); haptic(6); onGo(target); }}
            className={clsx(TILE, "flex min-w-0 items-center gap-2 rounded-2xl text-left transition hover:brightness-[1.03]", compact ? "flex-col !items-start gap-0.5 px-2.5 py-2.5" : "p-[var(--sp-row)]",
              k === "telat" && n > 0 && "!border-red-400/50 !bg-red-500/10")}>
            <I size={compact ? 14 : 16} className={clsx("shrink-0", k === "telat" && n > 0 ? "text-red-600" : k === "penting" ? "text-rose-500" : "text-[var(--color-academic)]")} />
            <span className={clsx("font-bold tabular-nums", compact ? "text-base leading-none" : "text-lg leading-none", k === "telat" && n > 0 && "text-red-600")}>{n}</span>
            <span className={clsx("text-[var(--ink-2)]", compact ? "w-full min-w-0 truncate text-[10.5px] leading-tight" : "min-w-0 text-xs leading-tight")}>{compact && k === "tempo" ? "Tenggat" : label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** summary header: a button (opens Hari Ini) on the phone lists screen, plain otherwise — never wraps the counter buttons */
function Top({ onOpen, children }: { onOpen?: () => void; children: React.ReactNode }) {
  const cls = "flex w-full items-center gap-4 text-left";
  return onOpen ? <button type="button" className={cls} onClick={() => { haptic(6); onOpen(); }} aria-label="Buka Hari Ini">{children}</button> : <div className={cls}>{children}</div>;
}

const isTodayJkt = (iso: string, today: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(iso)) === today;

function Ring({ pct, size, label }: { pct: number; size: number; label: string }) {
  const r = size / 2 - 5, c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={6} className="stroke-[var(--color-navy)]/10 dark:stroke-white/10" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={6} strokeLinecap="round" className="stroke-[var(--color-gold)]"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ duration: 0.8, ease: [0.32, 0.72, 0, 1] }} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[13px] font-bold tabular-nums">{label}</span>
    </div>
  );
}

/* ============================== carried over ============================== */

/** Unfinished work from earlier days: overdue tasks and earlier "Hari Ini" picks that were not done. */
export function CarryOver({ todos, me, today, onBring, onBringAll, onOpen, onMoveDue }:
  { todos: Todo[]; me: string; today: string; onBring: (t: Todo) => void; onBringAll: (ts: Todo[]) => void; onOpen: (t: Todo) => void; onMoveDue: (t: Todo) => void }) {
  const [all, setAll] = useState(false);
  const items = todos
    .filter((t) => !t.done_at && (t.owner === me || t.assigned_to === me) && t.my_day !== today && ((!!t.due_date && t.due_date < today) || (!!t.my_day && t.my_day < today)))
    .sort((a, b) => (a.due_date ?? a.my_day ?? "") < (b.due_date ?? b.my_day ?? "") ? -1 : 1);
  if (!items.length) return null;
  const shown = all ? items : items.slice(0, 4);
  return (
    <section id="carry" className="sec scroll-mt-28" aria-label="Belum selesai dari sebelumnya">
      <header className="sec-head flex-wrap">
        <h2 className="sec-title flex-1 basis-56"><History size={18} className="shrink-0 text-[var(--color-academic)]" /> <span>Belum selesai dari sebelumnya <span className="font-medium text-[var(--ink-2)]">{items.length}</span></span></h2>
        <button type="button" className="btn btn-sm" onClick={() => { haptic(10); onBringAll(items); }}><Sun size={14} /> Bawa semua ke Hari Ini</button>
      </header>
      <div className="sec-body glass">
      <ul className="-my-[var(--sp-row)] divide-y divide-[var(--line)]">
        <AnimatePresence initial={false}>
          {shown.map((t) => {
            const late = !!t.due_date && t.due_date < today;
            const days = late ? Math.round((Date.parse(today) - Date.parse(t.due_date!)) / 864e5) : 0;
            return (
              <motion.li key={t.id} layout initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22 }}
                className="flex items-center gap-3 py-[var(--sp-row)]">
                <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onOpen(t)}>
                  <span className="block truncate text-sm font-medium">{t.title}</span>
                  <span className={clsx("text-[11.5px]", late ? "font-semibold text-red-600" : "text-[var(--ink-2)]")}>
                    {late ? `Terlambat ${days} hari · tenggat ${dueLabel(t.due_date!, today).toLowerCase()}` : `Dari Hari Ini ${dueLabel(t.my_day!, today).toLowerCase()}`} · {t.list_name}
                  </span>
                </button>
                {late && <button type="button" className="btn btn-sm hidden @lg:inline-flex" title="Pindahkan tenggat ke hari ini" onClick={() => onMoveDue(t)}><CalendarDays size={13} /> Tenggat hari ini</button>}
                <button type="button" className="btn btn-sm" onClick={() => { haptic(8); onBring(t); }} aria-label={`Bawa ${t.title} ke Hari Ini`}><Sun size={13} /><span className="hidden @lg:inline">Hari Ini</span></button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {items.length > 4 && (
        <button type="button" className="mt-[var(--sp-head)] border-t border-[var(--line)] pt-3 text-left text-[13px] font-semibold text-[var(--color-academic)] w-full" onClick={() => setAll(!all)}>{all ? "Tampilkan lebih sedikit" : `Lihat semua ${items.length}`}</button>
      )}
      </div>
    </section>
  );
}

/* ============================== quick add ============================== */

export type Draft = { title: string; my_day: boolean; important: boolean; due_date: string | null; due_time: string | null; repeat: Repeat | null; assigned_to: string | null; list_id: string | null; notes: string };
type DueRel = "today" | "tomorrow" | "nextweek" | null;
export type Preset = { id: string; label: string; icon?: string; my_day?: boolean; important?: boolean; due?: DueRel; time?: string | null; repeat?: Repeat | null; assign?: "pick" | string | null; list_id?: string | null; custom?: boolean };

const ICONS: Record<string, React.ComponentType<{ size?: number; className?: string }>> = { Sun, Star, CalendarClock, UserRound, RepeatIcon, FolderInput, Clock, Plus, ListChecks };
export const BUILTIN: Preset[] = [
  { id: "hari-ini", label: "Tugas hari ini", icon: "Sun", my_day: true },
  { id: "penting", label: "Penting hari ini", icon: "Star", my_day: true, important: true },
  { id: "besok", label: "Tenggat besok", icon: "CalendarClock", due: "tomorrow" },
  { id: "rekan", label: "Tugaskan ke rekan", icon: "UserRound", assign: "pick", due: "today" },
  { id: "rutin", label: "Tugas rutin mingguan", icon: "RepeatIcon", repeat: "mingguan", due: "today" },
  { id: "rapat", label: "Agenda jam tertentu", icon: "Clock", due: "today", time: "09:00" },
];
const STORE = "cgi-todo-presets";
type Store = { hidden: string[]; custom: Preset[] };
const readStore = (): Store => { try { return { hidden: [], custom: [], ...JSON.parse(localStorage.getItem(STORE) || "{}") }; } catch { return { hidden: [], custom: [] }; } };

export function usePresets() {
  const [st, setSt] = useState<Store>({ hidden: [], custom: [] });
  useEffect(() => setSt(readStore()), []);
  const save = (s: Store) => { setSt(s); try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* private mode */ } };
  return {
    all: [...BUILTIN, ...st.custom],
    visible: [...BUILTIN.filter((p) => !st.hidden.includes(p.id)), ...st.custom.filter((p) => !st.hidden.includes(p.id))],
    hidden: st.hidden,
    toggle: (id: string) => save({ ...st, hidden: st.hidden.includes(id) ? st.hidden.filter((x) => x !== id) : [...st.hidden, id] }),
    add: (p: Preset) => save({ ...st, custom: [...st.custom, p].slice(-12) }),
    remove: (id: string) => save({ hidden: st.hidden.filter((x) => x !== id), custom: st.custom.filter((p) => p.id !== id) }),
  };
}

const dueOf = (rel: DueRel | undefined, today: string) => rel === "today" ? today : rel === "tomorrow" ? addDays(today, 1) : rel === "nextweek" ? nextMonday(today) : null;
export function draftFrom(p: Partial<Preset>, today: string): Draft {
  return {
    title: "", my_day: !!p.my_day, important: !!p.important, due_date: dueOf(p.due, today), due_time: p.time ?? null, repeat: p.repeat ?? null,
    assigned_to: p.assign && p.assign !== "pick" ? p.assign : null, list_id: p.list_id ?? null, notes: "",
  };
}

/**
 * Floating "+" (bottom right, above the phone bottom bar). Tap = quick add with the current view's defaults;
 * press-and-hold = a fan of task presets (customisable) that open the same sheet pre-filled.
 */
export function QuickAddFab({ onTap, onPreset, presets, onManage }:
  { onTap: () => void; onPreset: (p: Preset) => void; presets: Preset[]; onManage: () => void }) {
  const [fan, setFan] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const hold = useHold(() => setFan(true), 420);
  useEffect(() => {
    if (!fan) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setFan(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [fan]);
  const pick = (f: () => void) => { setFan(false); haptic(8); f(); };
  if (!mounted) return null;
  return createPortal(
    <>
      <AnimatePresence>
        {fan && (
          <motion.div key="dim" className="fixed inset-0 z-[44] bg-[#0b1724]/35 print:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={() => setFan(false)} />
        )}
      </AnimatePresence>
      <div className="fixed right-4 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[45] flex flex-col items-end gap-2 lg:right-7 lg:bottom-7 print:hidden">
        <AnimatePresence>
          {fan && (
            <motion.ul key="fan" className="mb-1 flex flex-col items-end gap-2" role="menu" aria-label="Jenis tugas" initial="h" animate="s" exit="h"
              variants={{ s: { transition: { staggerChildren: 0.035, staggerDirection: -1 } }, h: { transition: { staggerChildren: 0.02 } } }}>
              {[...presets.map((p) => ({ key: p.id, label: p.label, I: ICONS[p.icon ?? "Plus"] ?? Plus, run: () => onPreset(p), sub: false })),
                { key: "_manage", label: "Atur pintasan…", I: Settings2, run: onManage, sub: true }].map((it) => (
                <motion.li key={it.key} variants={{ h: { opacity: 0, y: 14, scale: 0.9 }, s: { opacity: 1, y: 0, scale: 1 } }} transition={{ type: "spring", stiffness: 520, damping: 32 }}>
                  <button type="button" role="menuitem" onClick={() => pick(it.run)}
                    className={clsx("flex h-11 items-center gap-2.5 rounded-full pr-4 pl-3 text-sm font-semibold shadow-[0_10px_24px_-10px_rgba(11,23,36,.55)]",
                      it.sub ? "bg-white/85 text-[var(--ink-2)] dark:bg-[#1b2d3f]/90" : "bg-white text-[var(--color-navy)] dark:bg-[#22374b] dark:text-white")}>
                    <span className={clsx("flex h-7 w-7 items-center justify-center rounded-full", it.sub ? "bg-black/5 dark:bg-white/10" : "bg-[var(--color-gold)]/20 text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]")}><it.I size={15} /></span>
                    {it.label}
                  </button>
                </motion.li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
        <motion.button type="button" {...hold.bind} whileTap={{ scale: 0.92 }}
          onClick={() => { if (fan) { setFan(false); return; } haptic(8); onTap(); }}
          onContextMenu={(e) => { e.preventDefault(); setFan(true); }}
          aria-label="Tambah tugas (tahan untuk pilihan lain)" title="Tambah tugas · tahan untuk jenis tugas lain"
          className="relative flex h-14 w-14 items-center justify-center rounded-full bg-[linear-gradient(160deg,#2c5577,#153b59)] text-white shadow-[0_14px_30px_-10px_rgba(21,59,89,.7)] ring-1 ring-white/40">
          {hold.progress > 0 && <span aria-hidden className="pointer-events-none absolute -inset-1.5 rounded-full" style={holdRingStyle(hold.progress)} />}
          <motion.span animate={{ rotate: fan ? 45 : 0 }} transition={{ type: "spring", stiffness: 500, damping: 28 }} className="flex"><Plus size={26} strokeWidth={2.4} /></motion.span>
        </motion.button>
      </div>
    </>,
    document.body,
  );
}

export function QuickAddSheet({ open, onClose, initial, presetName, expand, onAdd, lists, people, me, today, onSavePreset }: {
  open: boolean; onClose: () => void; initial: Draft; presetName?: string; expand?: boolean; onAdd: (d: Draft) => Promise<boolean>;
  lists: TodoList[]; people: Person[]; me: string; today: string; onSavePreset: (p: Preset) => void;
}) {
  const [d, setD] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(0);
  const [more, setMore] = useState(false);
  const [naming, setNaming] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (open) { setD(initial); setAdded(0); setMore(!!(expand || initial.assigned_to || initial.repeat || initial.list_id || initial.due_time)); setNaming(null); setTimeout(() => input.current?.focus(), 350); } }, [open, initial, expand]);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const submit = async () => {
    if (!d.title.trim() || busy) return;
    setBusy(true);
    const ok = await onAdd({ ...d, title: d.title.trim() });
    setBusy(false);
    if (ok) { setAdded((n) => n + 1); set({ title: "", notes: "" }); input.current?.focus(); }
  };
  const dueChip = (label: string, v: string | null) => (
    <Chip key={label} on={d.due_date === v && v !== null} onClick={() => set({ due_date: d.due_date === v ? null : v, ...(d.due_date === v ? { due_time: null } : {}) })}>{label}</Chip>
  );
  const asPreset = (name: string): Preset => ({
    id: `c-${Date.now().toString(36)}`, label: name, icon: d.important ? "Star" : d.repeat ? "RepeatIcon" : d.my_day ? "Sun" : d.due_date ? "CalendarClock" : "Plus", custom: true,
    my_day: d.my_day, important: d.important, repeat: d.repeat, time: d.due_time, list_id: d.list_id, assign: d.assigned_to,
    due: d.due_date === today ? "today" : d.due_date === addDays(today, 1) ? "tomorrow" : d.due_date === nextMonday(today) ? "nextweek" : null,
  });
  return (
    <BottomSheet open={open} onClose={onClose} title={presetName ? `Tambah · ${presetName}` : "Tambah tugas"}
      footer={
        <div className="flex items-center gap-2">
          {naming === null ? (
            <button type="button" className="btn btn-sm" onClick={() => setNaming("")} title="Simpan kombinasi ini sebagai pintasan tombol +"><BookmarkPlus size={14} /><span className="hidden sm:inline">Jadikan pintasan</span></button>
          ) : (
            <form className="flex min-w-0 flex-1 gap-1.5" onSubmit={(e) => { e.preventDefault(); if (naming.trim()) { onSavePreset(asPreset(naming.trim())); setNaming(null); } }}>
              <input autoFocus className="field !h-9 min-w-0 flex-1 text-sm" placeholder="Nama pintasan" maxLength={30} value={naming} onChange={(e) => setNaming(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setNaming(null)} />
              <button className="btn btn-sm" disabled={!naming.trim()}><Check size={14} /></button>
            </form>
          )}
          {naming === null && <span className="min-w-0 flex-1 truncate text-xs text-emerald-700 dark:text-emerald-400">{added ? `✓ ${added} tugas ditambahkan` : ""}</span>}
          <button type="button" className="btn btn-primary" disabled={!d.title.trim() || busy} onClick={submit}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Tambah</button>
        </div>
      }>
      <form className="space-y-3 pt-1 pb-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <input ref={input} className="field !h-12 w-full !text-[16px] font-semibold" placeholder="Apa yang perlu dikerjakan?" value={d.title} maxLength={300}
          onChange={(e) => set({ title: e.target.value })} enterKeyHint="done" aria-label="Judul tugas" />
        <div className="flex flex-wrap gap-1.5">
          <Chip on={d.my_day} onClick={() => set({ my_day: !d.my_day })}><Sun size={13} /> Hari Ini</Chip>
          <Chip on={d.important} onClick={() => set({ important: !d.important })} tone="rose"><Star size={13} className={d.important ? "fill-current" : ""} /> Penting</Chip>
          <span className="mx-0.5 w-px self-stretch bg-[var(--line)]" />
          {dueChip("Tenggat hari ini", today)}
          {dueChip("Besok", addDays(today, 1))}
          {dueChip("Senin depan", nextMonday(today))}
          <label className={clsx("chip cursor-pointer", d.due_date && ![today, addDays(today, 1), nextMonday(today)].includes(d.due_date) ? "chip-blue" : "chip-gray")}>
            <CalendarDays size={13} /> {d.due_date && ![today, addDays(today, 1), nextMonday(today)].includes(d.due_date) ? dueLabel(d.due_date, today) : "Pilih tanggal"}
            <input type="date" className="sr-only" value={d.due_date ?? ""} onChange={(e) => set({ due_date: e.target.value || null })} />
          </label>
        </div>
        {!more ? (
          <button type="button" className="text-xs font-semibold text-[var(--color-academic)]" onClick={() => setMore(true)}>+ Jam, ulangi, tugaskan, daftar, catatan</button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="label flex items-center gap-1"><Clock size={12} /> Jam</span>
              <input type="time" className="field !h-10 w-full text-sm" value={d.due_time?.slice(0, 5) ?? ""} disabled={!d.due_date} onChange={(e) => set({ due_time: e.target.value || null })} /></label>
            <label className="block"><span className="label flex items-center gap-1"><RepeatIcon size={12} /> Ulangi</span>
              <select className="field !h-10 w-full text-sm" value={d.repeat ?? ""} onChange={(e) => set({ repeat: (e.target.value || null) as Repeat | null, ...(e.target.value && !d.due_date ? { due_date: today } : {}) })}>
                <option value="">Tidak</option>{(Object.keys(REPEAT_LABEL) as Repeat[]).map((r) => <option key={r} value={r}>{REPEAT_LABEL[r]}</option>)}
              </select></label>
            <label className="block"><span className="label flex items-center gap-1"><UserRound size={12} /> Tugaskan ke</span>
              <select className="field !h-10 w-full text-sm" value={d.assigned_to ?? ""} onChange={(e) => set({ assigned_to: e.target.value || null })}>
                <option value="">Belum ditugaskan</option><option value={me}>Saya sendiri</option>
                {people.filter((p) => p.id !== me).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
              </select></label>
            <label className="block"><span className="label flex items-center gap-1"><FolderInput size={12} /> Daftar</span>
              <select className="field !h-10 w-full text-sm" value={d.list_id ?? ""} onChange={(e) => set({ list_id: e.target.value || null })}>
                <option value="">Tugas</option>{lists.map((l) => <option key={l.id} value={l.id}>{l.emoji ? `${l.emoji} ` : ""}{l.name}</option>)}
              </select></label>
            <label className="col-span-2 block"><span className="label">Catatan</span>
              <textarea className="field min-h-16 w-full py-2 text-sm" value={d.notes} maxLength={5000} onChange={(e) => set({ notes: e.target.value })} /></label>
          </div>
        )}
      </form>
    </BottomSheet>
  );
}

function Chip({ on, onClick, children, tone }: { on: boolean; onClick: () => void; children: React.ReactNode; tone?: "rose" }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={clsx("chip cursor-pointer gap-1 transition", on ? (tone === "rose" ? "chip-red" : "chip-blue") : "chip-gray hover:brightness-95")}>{children}</button>
  );
}

export function PresetSheet({ open, onClose, presets }: { open: boolean; onClose: () => void; presets: ReturnType<typeof usePresets> }) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Pintasan tombol +">
      <p className="pb-3 text-sm text-[var(--ink-2)]">Tahan tombol + untuk memilih jenis tugas. Nyalakan yang ingin ditampilkan. Pintasan baru dibuat dari lembar Tambah tugas → <b>Jadikan pintasan</b>.</p>
      <ul className="space-y-1 pb-3">
        {presets.all.map((p) => {
          const I = ICONS[p.icon ?? "Plus"] ?? Plus;
          return (
            <li key={p.id} className={clsx(TILE, "flex items-center gap-3 rounded-2xl px-3 py-2")}>
              <I size={16} className="text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.label}{p.custom && <span className="ml-1.5 text-xs text-[var(--ink-2)]">(buatan Anda)</span>}</span>
              {p.custom && <button type="button" className="flex h-8 w-8 items-center justify-center rounded-full text-red-600 hover:bg-red-500/10" aria-label={`Hapus pintasan ${p.label}`} onClick={async () => { if (await askConfirm({ title: `Hapus pintasan “${p.label}”?`, message: "Tugas yang pernah dibuat dengan pintasan ini tidak ikut terhapus." })) presets.remove(p.id); }}><Trash2 size={14} /></button>}
              <Switch checked={!presets.hidden.includes(p.id)} onChange={() => presets.toggle(p.id)} label={`Tampilkan ${p.label}`} />
            </li>
          );
        })}
      </ul>
    </BottomSheet>
  );
}

