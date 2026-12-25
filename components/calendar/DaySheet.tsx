"use client";
import { askConfirm, UNDO_HINT } from "@/components/glass/Confirm";
import { Switch } from "@/components/glass/Switch";
import { useRecede } from "@/lib/recede";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import {
  ChevronLeft, ChevronRight, X, Plus, MapPin, Video, Clock, Users, Bell, Pencil, Trash2, CalendarPlus, MessageCircle,
  StickyNote, Lock, Globe2, GraduationCap, ExternalLink,
} from "lucide-react";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { useToast } from "@/components/glass/Toast";
import { useFocusTrap } from "@/lib/focus";
import { haptic, useMediaNow } from "@/lib/prefs";
import { addDays, fmtLong, jktToday } from "@/lib/calendar";
import { roomName } from "@/lib/rooms";
import { KIND_LABEL, VIS_LABEL, REMIND_OPTS, hmDot, jktHm, meetingState, platformOf, type AgendaItem, type AgendaKind, type Visibility } from "@/lib/agenda";
import { dayAgenda, saveAgenda, deleteAgenda, staffPeople, type DayData, type DaySess, type StaffPerson } from "@/app/(console)/kalender/actions";
import { AgendaChip, TodoChip, DayTodoAdd, useCalTodos, sessTone } from "./parts";
import { JoinButton, CopyLink, useNow } from "./Join";
import { ShareSchedule } from "@/components/schedule/ShareSchedule";

const EASE = [0.32, 0.72, 0, 1] as const;

/** URL state of the sheet: ?hari=YYYY-MM-DD[&agenda=new|<id>|edit:<id>][&jam=HH:MM] */
export function useDaySheet() {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const set = useCallback((patch: Record<string, string | null>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) { if (v) p.set(k, v); else p.delete(k); }
    const qs = p.toString();
    router.replace(qs ? `${path}?${qs}` : path, { scroll: false });
  }, [router, path, sp]);
  return {
    day: sp.get("hari"), mode: sp.get("agenda"), jam: sp.get("jam"),
    open: (d: string, extra: Record<string, string | null> = {}) => { haptic(6); set({ hari: d, agenda: null, jam: null, ...extra }); },
    set,
    close: () => set({ hari: null, agenda: null, jam: null }),
  };
}

type Filter = { t?: string; s?: string };

export function DaySheet({ filter, sessionParams }: { filter?: Filter; sessionParams?: string }) {
  const ds = useDaySheet();
  const wide = useMediaNow("(min-width: 768px)");
  const router = useRouter();
  const [data, setData] = useState<DayData | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const day = ds.day && /^\d{4}-\d{2}-\d{2}$/.test(ds.day) ? ds.day : null;
  const fkey = `${filter?.t ?? ""}|${filter?.s ?? ""}`;
  const load = useCallback(async (d: string) => {
    setLoading(true); setErr(null);
    try {
      const r = await dayAgenda(d, filter);
      if ("error" in r) setErr(r.error); else setData(r.data);
    } catch { setErr("Gagal memuat. Periksa koneksi."); }
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fkey]);
  useEffect(() => { if (day) load(day); else setData(null); }, [day, load]);
  const refresh = () => { if (day) load(day); router.refresh(); window.dispatchEvent(new Event("cgi:agenda")); };

  const today = jktToday();
  const title = day ? (
    <div className="flex min-w-0 items-center gap-1.5">
      <button type="button" className="btn btn-icon btn-sm" aria-label="Hari sebelumnya" onClick={() => day && ds.open(addDays(day, -1))}><ChevronLeft size={16} /></button>
      <div className="min-w-0 flex-1 text-center">
        <div className="truncate text-[15px] font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{fmtLong(day)}</div>
        <div className="text-[11px] font-normal text-[var(--ink-2)]">{day === today ? "Hari ini" : day === addDays(today, 1) ? "Besok" : day === addDays(today, -1) ? "Kemarin" : day.slice(0, 4)}</div>
      </div>
      <button type="button" className="btn btn-icon btn-sm" aria-label="Hari berikutnya" onClick={() => day && ds.open(addDays(day, 1))}><ChevronRight size={16} /></button>
      {data?.canSessions && (
        <ShareSchedule variant="icon" range="hari" anchor={day}
          scope={filter?.s ? { kind: "siswa", id: filter.s } : filter?.t ? { kind: "pendidik", id: filter.t } : undefined}
          label={filter?.s || filter?.t ? data.sessions[0]?.[filter.s ? "student" : "teacher"]?.full_name : undefined}
          pickScope={!(filter?.s || filter?.t)} />
      )}
    </div>
  ) : null;

  const body = day && (
    <DayBody day={day} data={data} err={err} loading={loading} mode={ds.mode} jam={ds.jam} person={!!(filter?.t || filter?.s)} sessionParams={sessionParams}
      setMode={(m, extra) => ds.set({ agenda: m, ...(extra ?? {}) })} onChanged={refresh} />
  );

  if (!wide) return <BottomSheet open={!!day} onClose={ds.close} title={title} className="sm:!max-w-lg" bare>{body}</BottomSheet>;
  return <SidePanel open={!!day} onClose={ds.close} title={title}>{body}</SidePanel>;
}

/** desktop: panel sliding in from the right edge */
function SidePanel({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: React.ReactNode; children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => setMounted(true), []);
  useFocusTrap(box, open && mounted);
  useRecede(open);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !(e.target as HTMLElement)?.closest?.("input,textarea,select")) { e.preventDefault(); onClose(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div ref={box} className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Agenda hari">
          <motion.div className="absolute inset-0 bg-[#0b1724]/20" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.aside initial={{ x: "105%" }} animate={{ x: 0 }} exit={{ x: "105%" }} transition={{ duration: 0.38, ease: EASE }}
            className="glass absolute top-3 right-3 bottom-3 flex w-[440px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-[26px]">
            <header className="flex shrink-0 items-center gap-2 border-b border-[var(--line)] px-3 py-3">
              <div className="min-w-0 flex-1">{title}</div>
              <button type="button" className="btn btn-icon btn-sm" onClick={onClose} aria-label="Tutup (Esc)"><X size={16} /></button>
            </header>
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

type Entry =
  | { k: "a"; t: number; a: AgendaItem }
  | { k: "s"; t: number; s: DaySess };

function DayBody({ day, data, err, loading, mode, jam, person, sessionParams, setMode, onChanged }: {
  day: string; data: DayData | null; err: string | null; loading: boolean; mode: string | null; jam: string | null; person: boolean; sessionParams?: string;
  setMode: (m: string | null, extra?: Record<string, string | null>) => void; onChanged: () => void;
}) {
  if (err) return <p className="p-6 text-center text-sm text-red-600">{err}</p>;
  if (!data) return <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-[var(--ink)]/5" />)}</div>;
  if (mode === "new" || mode?.startsWith("edit:")) {
    const item = mode.startsWith("edit:") ? data.agenda.find((a) => a.id === mode.slice(5)) : undefined;
    return <AgendaForm key={mode} day={day} jam={jam} item={item} onCancel={() => setMode(item ? item.id : null)} onSaved={(a) => { onChanged(); setMode(a.id); }} />;
  }
  if (mode) {
    const a = data.agenda.find((x) => x.id === mode);
    if (a) return <AgendaDetail a={a} me={data.me} isPimpinan={data.isPimpinan} onBack={() => setMode(null)} onEdit={() => setMode(`edit:${a.id}`)} onChanged={() => { onChanged(); setMode(null); }} />;
  }
  return <DayList day={day} data={data} loading={loading} person={person} sessionParams={sessionParams} onOpen={(id) => setMode(id)} onNew={() => setMode("new")} />;
}

function DayList({ day, data, loading, person, sessionParams, onOpen, onNew }: {
  day: string; data: DayData; loading: boolean; person: boolean; sessionParams?: string; onOpen: (id: string) => void; onNew: () => void;
}) {
  const now = useNow();
  const { list: todos, toggle } = useCalTodos(data.todos);
  const allDay = data.agenda.filter((a) => a.all_day);
  const timed: Entry[] = useMemo(() => [
    ...data.agenda.filter((a) => !a.all_day).map((a) => ({ k: "a" as const, t: new Date(a.starts_at).getTime(), a })),
    ...data.sessions.map((s) => ({ k: "s" as const, t: new Date(s.starts_at).getTime(), s })),
  ].sort((x, y) => x.t - y.t), [data]);
  const isToday = day === jktToday();
  const nowIdx = isToday ? timed.findIndex((e) => e.t > now) : -1;
  const empty = !timed.length && !allDay.length && !data.events.length && !todos.length;
  const newSess = `/jadwal/new?starts_at=${day}T09:00&ends_at=${day}T10:00${sessionParams ? `&${sessionParams}` : ""}&_return=${encodeURIComponent(typeof window !== "undefined" ? window.location.pathname + window.location.search : "/kalender")}`;

  return (
    <div className={clsx("flex min-h-full flex-col p-4 transition-opacity", loading && "opacity-60")}>
      {(allDay.length > 0 || data.events.length > 0 || (!person && todos.length > 0)) && (
        <section className="mb-4">
          <h3 className="mb-1.5 px-1 text-[11px] font-bold tracking-wider text-[var(--ink-2)] uppercase">Sepanjang hari</h3>
          <div className="space-y-1.5">
            {allDay.map((a) => <AgendaRow key={a.id} a={a} onOpen={() => onOpen(a.id)} />)}
            {data.events.map((e) => <AgendaChip key={e.id} a={e} />)}
            {todos.map((t) => <TodoChip key={t.id} t={t} onToggle={toggle} />)}
          </div>
        </section>
      )}
      {timed.length > 0 && (
        <section className="mb-4">
          <h3 className="mb-1.5 px-1 text-[11px] font-bold tracking-wider text-[var(--ink-2)] uppercase">Jadwal</h3>
          <ol className="space-y-2">
            {timed.map((e, i) => (
              <li key={e.k + (e.k === "a" ? e.a.id : e.s.id)}>
                {i === nowIdx && <NowLine />}
                {e.k === "a" ? <AgendaRow a={e.a} onOpen={() => onOpen(e.a.id)} /> : <SessRow s={e.s} person={person} />}
              </li>
            ))}
            {isToday && nowIdx === -1 && timed.length > 0 && <li><NowLine /></li>}
          </ol>
        </section>
      )}
      {empty && (
        <div className="py-8 text-center">
          <CalendarPlus className="mx-auto mb-2 text-[var(--ink-2)]/60" size={30} />
          <p className="text-sm text-[var(--ink-2)]">{person ? "Tidak ada sesi di tanggal ini." : "Tanggal ini masih kosong. Tambah rapat, sesi, atau tugas di bawah."}</p>
        </div>
      )}
      <div className="sticky bottom-0 -mx-4 -mb-4 mt-auto flex flex-wrap items-center gap-2 bg-[linear-gradient(to_top,var(--th-bg)_58%,transparent)] px-4 pt-7 pb-4">
        {!person && <button type="button" className="btn btn-primary btn-sm" onClick={onNew}><Plus size={15} /> Agenda / rapat</button>}
        {data.canWriteSessions && <Link href={newSess} className="btn btn-sm"><GraduationCap size={15} /> Sesi belajar</Link>}
        {!person && <div className="min-w-[8rem] flex-1"><DayTodoAdd date={day} /></div>}
      </div>
    </div>
  );
}

function NowLine() {
  return <div className="my-1 flex items-center gap-2 text-[10px] font-bold text-red-600"><span className="h-2 w-2 rounded-full bg-red-600" /><span className="h-px flex-1 bg-red-600/50" />Sekarang</div>;
}

function timeRange(starts: string, ends: string | null) { return `${hmDot(starts)}${ends ? `–${hmDot(ends)}` : ""}`; }

function AgendaRow({ a, onOpen }: { a: AgendaItem; onOpen: () => void }) {
  const now = useNow();
  const st = a.all_day ? "nanti" : meetingState(a.starts_at, a.ends_at, now);
  return (
    <div className={clsx("flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-2.5 pl-3", st === "selesai" && "opacity-60", st === "berlangsung" && "ring-2 ring-emerald-500/50")}>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
          {a.all_day ? "Sepanjang hari" : timeRange(a.starts_at, a.ends_at)} · {KIND_LABEL[a.kind]}
          {st === "berlangsung" && <span className="rounded-full bg-emerald-600 px-1.5 text-[9.5px] text-white">BERLANGSUNG</span>}
          {st === "segera" && <span className="rounded-full bg-amber-500 px-1.5 text-[9.5px] text-white">SEGERA</span>}
        </div>
        <div className="truncate text-[14px] font-semibold">{a.title}</div>
        {(a.location || a.meeting_link) && (
          <div className="flex items-center gap-1 truncate text-[11.5px] text-[var(--ink-2)]">
            {a.meeting_link ? <><Video size={11} /> {platformOf(a.meeting_link).name}</> : <><MapPin size={11} /> {a.location}</>}
            {a.meeting_link && a.location && <> · {a.location}</>}
          </div>
        )}
      </button>
      {a.meeting_link && st !== "selesai" && <JoinButton link={a.meeting_link} starts={a.starts_at} ends={a.ends_at} size="sm" label="Gabung" />}
    </div>
  );
}

function SessRow({ s, person }: { s: DaySess; person: boolean }) {
  const now = useNow();
  const st = meetingState(s.starts_at, s.ends_at, now);
  const who = [s.student?.nickname || s.student?.full_name, !person || !s.teacher ? s.teacher?.full_name : null].filter(Boolean).join(" · ");
  return (
    <div className={clsx("flex items-center gap-3 rounded-2xl border border-white/40 p-2.5 pl-3 dark:border-white/10", sessTone(s), st === "selesai" && s.status !== "batal" && "opacity-75")}>
      <Link href={`/jadwal/${s.id}`} className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold text-[var(--ink-2)]">{timeRange(s.starts_at, s.ends_at)} · Sesi {s.mode === "online" ? "online" : "tatap muka"}{s.attendance ? ` · ${s.attendance}` : ""}</div>
        <div className="truncate text-[14px] font-semibold">{s.subject ?? "Sesi"}{s.topic ? <span className="font-normal text-[var(--ink-2)]"> — {s.topic}</span> : null}</div>
        <div className="truncate text-[11.5px] text-[var(--ink-2)]">{[who, ...(s.mode !== "online" ? [roomName(s.room_bookings), s.location?.name ?? s.venue_note] : [])].filter(Boolean).join(" · ")}</div>
      </Link>
      {s.meeting_link && s.status !== "batal" && st !== "selesai" && <JoinButton link={s.meeting_link} starts={s.starts_at} ends={s.ends_at} size="sm" label="Gabung" />}
    </div>
  );
}

/* ───────────── detail ───────────── */

function AgendaDetail({ a, me, isPimpinan, onBack, onEdit, onChanged }: { a: AgendaItem; me: string; isPimpinan: boolean; onBack: () => void; onEdit: () => void; onChanged: () => void }) {
  const toast = useToast();
  const [people, setPeople] = useState<StaffPerson[]>([]);
  useEffect(() => { if (a.visibility === "peserta" || a.owner !== me) staffPeople().then(setPeople).catch(() => {}); }, [a.visibility, a.owner, me]);
  const name = (id: string) => people.find((p) => p.id === id)?.full_name ?? "…";
  const canEdit = a.owner === me || (isPimpinan && a.visibility === "semua");
  const del = async () => {
    if (!(await askConfirm({ title: `Hapus agenda “${a.title}”?`, message: a.visibility === "pribadi" ? UNDO_HINT : `Agenda ini juga hilang dari kalender ${a.visibility === "semua" ? "semua staf" : "para peserta"}. ${UNDO_HINT}` }))) return;
    const r = await deleteAgenda(a.id);
    if ("error" in r) { toast(r.error, "err"); return; }
    onChanged();
    toast("Agenda dihapus", "ok", { action: { label: "Urungkan", onClick: async () => { const u = await deleteAgenda(a.id, true); if ("error" in u) toast(u.error, "err"); else onChanged(); } } });
  };
  const when = `${fmtLong(jktYmdSafe(a.starts_at))}${a.all_day ? " · sepanjang hari" : ` · ${timeRange(a.starts_at, a.ends_at)} WIB`}`;
  const wa = `*${a.title}*\n${when}${a.location ? `\n📍 ${a.location}` : ""}${a.meeting_link ? `\n🔗 ${a.meeting_link}` : ""}${a.notes ? `\n\n${a.notes}` : ""}`;
  return (
    <div className="p-4">
      <button type="button" onClick={onBack} className="mb-3 flex items-center gap-1 text-xs font-semibold text-[var(--ink-2)] hover:text-[var(--ink)]"><ChevronLeft size={14} /> Semua agenda hari ini</button>
      <span className="chip chip-green mb-1.5">{KIND_LABEL[a.kind]}</span>
      <h2 className="text-xl font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{a.title}</h2>
      <ul className="mt-3 space-y-2 text-sm">
        <li className="flex gap-2.5"><Clock size={16} className="mt-0.5 shrink-0 text-[var(--ink-2)]" />{when}</li>
        {a.location && <li className="flex gap-2.5"><MapPin size={16} className="mt-0.5 shrink-0 text-[var(--ink-2)]" />{a.location}</li>}
        {a.meeting_link && <li className="flex gap-2.5"><Video size={16} className="mt-0.5 shrink-0 text-[var(--ink-2)]" /><span className="min-w-0 break-all">{platformOf(a.meeting_link).name} · <a href={a.meeting_link} target="_blank" rel="noopener noreferrer" className="text-[var(--color-navy-2)] underline dark:text-[var(--color-academic)]">{a.meeting_link.replace(/^https:\/\//, "")}</a></span></li>}
        <li className="flex gap-2.5">{a.visibility === "pribadi" ? <Lock size={16} className="mt-0.5 shrink-0 text-[var(--ink-2)]" /> : a.visibility === "semua" ? <Globe2 size={16} className="mt-0.5 shrink-0 text-[var(--ink-2)]" /> : <Users size={16} className="mt-0.5 shrink-0 text-[var(--ink-2)]" />}
          <span>{VIS_LABEL[a.visibility]}{a.visibility === "peserta" && a.attendees.length ? `: ${a.attendees.map(name).join(", ")}` : ""}{a.owner !== me && people.length ? ` · dibuat oleh ${name(a.owner)}` : ""}</span></li>
        {a.remind_min !== null && !a.all_day && <li className="flex gap-2.5"><Bell size={16} className="mt-0.5 shrink-0 text-[var(--ink-2)]" />Pengingat {a.remind_min ? `${a.remind_min} menit sebelum` : "saat mulai"}</li>}
        {a.notes && <li className="flex gap-2.5"><StickyNote size={16} className="mt-0.5 shrink-0 text-[var(--ink-2)]" /><span className="whitespace-pre-wrap">{a.notes}</span></li>}
      </ul>
      {a.meeting_link && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <JoinButton link={a.meeting_link} starts={a.all_day ? undefined : a.starts_at} ends={a.ends_at} />
          <CopyLink link={a.meeting_link} />
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--line)] pt-4">
        <a className="btn btn-sm" href={`https://wa.me/?text=${encodeURIComponent(wa)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /> Bagikan WA</a>
        {canEdit && <button type="button" className="btn btn-sm" onClick={onEdit}><Pencil size={14} /> Edit</button>}
        {canEdit && <button type="button" className="btn btn-sm text-red-600" onClick={del}><Trash2 size={14} /> Hapus</button>}
      </div>
    </div>
  );
}
const jktYmdSafe = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(iso));

/* ───────────── form ───────────── */

const KINDS: AgendaKind[] = ["rapat", "acara", "pengingat", "lainnya"];
const pill = (on: boolean) => clsx("chip cursor-pointer !py-1 transition active:scale-95", on ? "!border-[var(--color-navy)] !bg-[var(--color-navy)] !text-white" : "!border-[var(--line)] bg-[var(--field)] hover:!border-[var(--color-academic)]");
const addHour = (hm: string) => { const [h, m] = hm.split(":").map(Number); return `${String(Math.min(23, h + 1)).padStart(2, "0")}:${String(m).padStart(2, "0")}`; };

function AgendaForm({ day, jam, item, onCancel, onSaved }: { day: string; jam: string | null; item?: AgendaItem; onCancel: () => void; onSaved: (a: AgendaItem) => void }) {
  const toast = useToast();
  const startDef = item && !item.all_day ? jktHm(item.starts_at) : jam && /^\d{2}:\d{2}$/.test(jam) ? jam : "09:00";
  const [f, setF] = useState({
    title: item?.title ?? "", kind: (item?.kind ?? "rapat") as AgendaKind,
    date: item ? jktYmdSafe(item.starts_at) : day, all_day: item?.all_day ?? false,
    start: startDef, end: item?.ends_at ? jktHm(item.ends_at) : item ? "" : addHour(startDef),
    location: item?.location ?? "", meeting_link: item?.meeting_link ?? "", notes: item?.notes ?? "",
    visibility: (item?.visibility ?? "semua") as Visibility, attendees: item?.attendees ?? [] as string[],
    remind_min: item ? item.remind_min : 10 as number | null,
  });
  const [people, setPeople] = useState<StaffPerson[]>([]);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  useEffect(() => { staffPeople().then(setPeople).catch(() => {}); }, []);
  const up = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault(); if (busy) return;
    setBusy(true);
    const r = await saveAgenda({ id: item?.id, ...f, start: f.all_day ? null : f.start, end: f.all_day ? null : f.end || null });
    setBusy(false);
    if ("error" in r) { toast(r.error, "err"); return; }
    haptic(12); toast(item ? "Agenda diperbarui" : "Agenda ditambahkan");
    // reminders pop up as system notifications too, once allowed
    if (f.remind_min !== null && !f.all_day) { try { if ("Notification" in window && Notification.permission === "default") Notification.requestPermission(); } catch { /* unsupported */ } }
    onSaved(r.data);
  };
  const lbl = "mb-1 block text-[11px] font-bold tracking-wider text-[var(--ink-2)] uppercase";
  return (
    <form onSubmit={submit} className="space-y-4 p-4" onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit(); }}>
      <div>
        <input autoFocus className="field w-full !text-[16px] font-semibold" placeholder="Judul, mis. Rapat koordinasi pendidik" value={f.title} onChange={(e) => up({ title: e.target.value })} aria-label="Judul agenda" maxLength={200} />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {KINDS.map((k) => <button key={k} type="button" onClick={() => up({ kind: k })} className={pill(f.kind === k)}>{KIND_LABEL[k]}</button>)}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="col-span-2 sm:col-span-1"><span className={lbl}>Tanggal</span><input type="date" className="field w-full" value={f.date} onChange={(e) => up({ date: e.target.value })} required /></label>
        <label className="col-span-2 flex min-h-11 items-center justify-between gap-3 self-end sm:col-span-1"><span className="text-sm font-medium">Sepanjang hari</span><Switch checked={f.all_day} onChange={(v) => up({ all_day: v })} /></label>
        {!f.all_day && <>
          <label><span className={lbl}>Mulai</span><input type="time" className="field w-full" value={f.start} onChange={(e) => up({ start: e.target.value, end: !f.end || f.end <= e.target.value ? addHour(e.target.value) : f.end })} required /></label>
          <label><span className={lbl}>Selesai</span><input type="time" className="field w-full" value={f.end} onChange={(e) => up({ end: e.target.value })} /></label>
        </>}
      </div>
      <div>
        <label className={lbl} htmlFor="ag-link">Link meeting (opsional)</label>
        <div className="flex gap-2">
          <input id="ag-link" className="field min-w-0 flex-1" inputMode="url" placeholder="https://meet.google.com/…  ·  zoom.us/j/…" value={f.meeting_link} onChange={(e) => up({ meeting_link: e.target.value })} />
          {f.meeting_link.trim() && <a href={/^https?:\/\//.test(f.meeting_link) ? f.meeting_link : `https://${f.meeting_link}`} target="_blank" rel="noopener noreferrer" className="btn btn-icon" title="Coba buka link"><ExternalLink size={15} /></a>}
        </div>
        {!f.meeting_link.trim() && (
          <p className="mt-1.5 text-[11.5px] text-[var(--ink-2)]">Belum punya link? Buat di{" "}
            <a className="font-semibold underline" href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer">Google Meet</a> atau{" "}
            <a className="font-semibold underline" href="https://zoom.us/meeting/schedule" target="_blank" rel="noopener noreferrer">Zoom</a>, lalu tempel di sini.</p>
        )}
      </div>
      <label className="block"><span className={lbl}>Lokasi (opsional)</span><input className="field w-full" placeholder="mis. Ruang rapat Kemang" value={f.location} onChange={(e) => up({ location: e.target.value })} maxLength={200} /></label>
      <div>
        <span className={lbl}>Siapa yang melihat</span>
        <div className="flex flex-wrap gap-1.5">
          {(["semua", "peserta", "pribadi"] as Visibility[]).map((v) => <button key={v} type="button" onClick={() => up({ visibility: v })} className={pill(f.visibility === v)}>{VIS_LABEL[v]}</button>)}
        </div>
        {f.visibility === "peserta" && (
          <div className="mt-2 rounded-2xl border border-[var(--line)] p-2">
            <input className="field mb-2 !h-9 w-full" placeholder="Cari nama…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="max-h-44 space-y-0.5 overflow-y-auto">
              {people.filter((p) => p.full_name.toLowerCase().includes(q.toLowerCase())).map((p) => (
                <label key={p.id} className="flex cursor-pointer items-center gap-2 rounded-xl px-2 py-1.5 text-sm hover:bg-[var(--ink)]/5">
                  <input type="checkbox" className="h-4 w-4 accent-[var(--color-navy)]" checked={f.attendees.includes(p.id)}
                    onChange={(e) => up({ attendees: e.target.checked ? [...f.attendees, p.id] : f.attendees.filter((x) => x !== p.id) })} />
                  <span className="min-w-0 flex-1 truncate">{p.full_name}</span><span className="text-[11px] text-[var(--ink-2)]">{p.role.replace("_", " ")}</span>
                </label>
              ))}
              {!people.length && <p className="p-2 text-xs text-[var(--ink-2)]">Memuat…</p>}
            </div>
            <p className="mt-1 px-1 text-[11px] text-[var(--ink-2)]">{f.attendees.length} peserta dipilih · peserta melihat agenda ini & mendapat pengingat</p>
          </div>
        )}
      </div>
      {!f.all_day && (
        <div>
          <span className={lbl}>Pengingat</span>
          <div className="flex flex-wrap gap-1.5">
            {[null, ...REMIND_OPTS].map((m) => <button key={String(m)} type="button" onClick={() => up({ remind_min: m })} className={pill(f.remind_min === m)}>{m === null ? "Tidak" : m === 0 ? "Saat mulai" : m >= 60 ? `${m / 60} jam` : `${m} menit`}</button>)}
          </div>
        </div>
      )}
      <label className="block"><span className={lbl}>Catatan / agenda rapat</span><textarea className="field min-h-24 w-full py-2" placeholder={"1. Evaluasi minggu ini\n2. …"} value={f.notes} onChange={(e) => up({ notes: e.target.value })} maxLength={5000} /></label>
      <div className="sticky bottom-0 -mx-4 -mb-4 flex gap-2 bg-[linear-gradient(to_top,var(--th-bg)_58%,transparent)] px-4 pt-7 pb-3">
        <button type="button" className="btn" onClick={onCancel}>Batal</button>
        <button type="submit" className="btn btn-primary ml-auto" disabled={busy}>{busy ? "Menyimpan…" : item ? "Simpan perubahan" : "Tambah agenda"}</button>
      </div>
    </form>
  );
}

export function OpenDayButton({ date, className, children }: { date: string; className?: string; children: React.ReactNode }) {
  const ds = useDaySheet();
  return <button type="button" className={className} onClick={() => ds.open(date)}>{children}</button>;
}

