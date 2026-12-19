"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, Star, Users, Plus, Flag, GraduationCap, Sparkles, Video } from "lucide-react";
import { addTodo, setDone, updateTodo } from "@/app/(console)/todo/actions";
import { useToast } from "@/components/glass/Toast";
import { haptic } from "@/lib/prefs";
import type { CalAgenda } from "@/lib/calendar";

export type CalTodo = { id: string; title: string; due_date: string; due_time: string | null; done_at: string | null; important: boolean; shared: boolean; list_name: string };
/** compact session for month view / day lists */
export type MiniSess = { id: string; subject: string | null; mode: string; status: string; starts_at: string; student: { full_name: string; nickname: string | null } | null };

export const jktDate = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(iso));
export const jktTime = (iso: string) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

/** optimistic tick + move for to-dos shown on the calendar */
export function useCalTodos(todos: CalTodo[]) {
  const router = useRouter();
  const toast = useToast();
  const [over, setOver] = useState<Record<string, Partial<CalTodo>>>({});
  const list = todos.map((t) => (over[t.id] ? { ...t, ...over[t.id] } : t));
  const toggle = async (t: CalTodo) => {
    const done = !t.done_at; haptic(done ? 12 : 6);
    setOver((m) => ({ ...m, [t.id]: { ...m[t.id], done_at: done ? "x" : null } }));
    const r = await setDone(t.id, done);
    if ("error" in r) { toast(r.error, "err"); setOver((m) => ({ ...m, [t.id]: { ...m[t.id], done_at: done ? null : "x" } })); return; }
    if (done) toast(r.data.next ? "Tugas selesai · berikutnya sudah dijadwalkan" : "Tugas selesai");
    router.refresh();
  };
  const move = async (id: string, due_date: string) => {
    const t = list.find((x) => x.id === id); if (!t || t.due_date === due_date) return;
    haptic(10);
    setOver((m) => ({ ...m, [id]: { ...m[id], due_date } }));
    const r = await updateTodo(id, { due_date });
    if ("error" in r) { toast(r.error, "err"); setOver((m) => ({ ...m, [id]: { ...m[id], due_date: t.due_date } })); return; }
    toast(`Tenggat dipindah ke ${new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${due_date}T00:00:00Z`))}`);
    router.refresh();
  };
  return { list, toggle, move };
}

/** A to-do on the calendar: tick to complete, tap to open it in To Do. Draggable on desktop to change the due date. */
export function TodoChip({ t, onToggle, draggable }: { t: CalTodo; onToggle: (t: CalTodo) => void; draggable?: boolean }) {
  return (
    <div draggable={draggable && !t.done_at} onDragStart={(e) => { e.dataTransfer.setData("text/cgi-todo", t.id); e.dataTransfer.effectAllowed = "move"; }}
      className={clsx("flex items-center gap-1.5 rounded-lg border border-violet-400/40 bg-violet-500/12 px-1.5 py-1 text-[11px] leading-tight", t.done_at && "opacity-60", draggable && !t.done_at && "cursor-grab active:cursor-grabbing")}>
      <button type="button" role="checkbox" aria-checked={!!t.done_at} aria-label={`${t.done_at ? "Batalkan selesai" : "Selesaikan"}: ${t.title}`} onClick={() => onToggle(t)}
        className={clsx("flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border", t.done_at ? "border-violet-600 bg-violet-600 text-white" : "border-violet-600/70")}>
        {t.done_at && <Check size={9} strokeWidth={3.5} />}
      </button>
      <Link href={`/todo?t=${t.id}`} draggable={false} className={clsx("min-w-0 flex-1 truncate font-medium hover:underline", t.done_at && "line-through")} title={`${t.title} · ${t.list_name}`}>
        {t.due_time ? `${t.due_time.slice(0, 5).replace(":", ".")} ` : ""}{t.title}
      </Link>
      {t.important && <Star size={10} className="shrink-0 fill-rose-500 text-rose-500" />}
      {t.shared && <Users size={10} className="shrink-0 text-[var(--ink-2)]" />}
    </div>
  );
}

const AG = {
  lc: { icon: Sparkles, label: "Learning Center Day" },
  deadline: { icon: Flag, label: "Batas daftar ujian" },
  ujian: { icon: GraduationCap, label: "Ujian" },
} as const;
export function AgendaChip({ a }: { a: CalAgenda }) {
  const I = AG[a.kind].icon;
  return (
    <Link href={a.href} title={`${AG[a.kind].label}: ${a.title}`}
      className="flex items-center gap-1.5 rounded-lg border border-[var(--color-gold)]/50 bg-[var(--color-gold)]/15 px-1.5 py-1 text-[11px] leading-tight font-medium hover:underline">
      <I size={11} className="shrink-0 text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" />
      <span className="min-w-0 flex-1 truncate">{a.kind === "deadline" ? "Batas daftar: " : ""}{a.title}</span>
    </Link>
  );
}

export const sessTone = (s: { mode: string; status: string }) =>
  s.status === "batal" ? "bg-slate-400/25 line-through opacity-70" : s.mode === "online" ? "bg-sky-500/20" : "bg-amber-400/25";

export function SessLine({ s }: { s: MiniSess }) {
  return (
    <Link href={`/jadwal/${s.id}`} draggable={false} title={`${s.subject ?? "Sesi"} · ${s.student?.full_name ?? ""}`}
      className={clsx("flex items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[11px] leading-tight hover:brightness-95", sessTone(s))}>
      {s.mode === "online" && <Video size={10} className="shrink-0" />}
      <span className="shrink-0 font-semibold tabular-nums">{jktTime(s.starts_at)}</span>
      <span className="truncate">{s.student?.nickname || s.student?.full_name || s.subject || "Sesi"}</span>
    </Link>
  );
}

/** "+ Tugas" for a given day: tap → inline title input, Enter adds a to-do due that day */
export function DayTodoAdd({ date, compact, startOpen, onDone }: { date: string; compact?: boolean; startOpen?: boolean; onDone?: () => void }) {
  const [open, setOpen] = useState(!!startOpen);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const toast = useToast();
  const save = async () => {
    const v = title.trim(); if (!v || busy) return;
    setBusy(true);
    const r = await addTodo({ title: v, due_date: date });
    setBusy(false);
    if ("error" in r) { toast(r.error, "err"); return; }
    haptic(10); setTitle(""); toast("Tugas ditambahkan"); router.refresh(); ref.current?.focus();
  };
  if (!open) return (
    <button type="button" onClick={() => { setOpen(true); setTimeout(() => ref.current?.focus(), 0); }}
      className={clsx("flex w-full items-center gap-1 rounded-lg text-[11px] text-[var(--ink-2)] hover:bg-violet-500/10 hover:text-violet-700 dark:hover:text-violet-300", compact ? "px-1 py-0.5" : "px-1.5 py-1.5")}>
      <Plus size={12} /> Tugas
    </button>
  );
  return (
    <input ref={ref} autoFocus value={title} disabled={busy} onChange={(e) => setTitle(e.target.value)} placeholder="Judul tugas, Enter"
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } if (e.key === "Escape") { setOpen(false); setTitle(""); onDone?.(); } }}
      onBlur={() => { if (!title.trim()) { setOpen(false); onDone?.(); } }}
      className="w-full rounded-lg border border-violet-400/60 bg-white/70 px-1.5 py-1 text-[11px] outline-none focus:ring-2 focus:ring-violet-400/40 dark:bg-white/5" />
  );
}

/** drop target props for moving a dragged to-do onto a day */
export function dropDay(date: string, onMove: (id: string, date: string) => void, setHot: (d: string | null) => void) {
  return {
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes("text/cgi-todo")) { e.preventDefault(); setHot(date); } },
    onDragLeave: () => setHot(null),
    onDrop: (e: React.DragEvent) => { const id = e.dataTransfer.getData("text/cgi-todo"); setHot(null); if (id) { e.preventDefault(); onMove(id, date); } },
  };
}
