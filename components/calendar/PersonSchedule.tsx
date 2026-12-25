"use client";
import { Switch } from "@/components/glass/Switch";
import { ShareSchedule } from "@/components/schedule/ShareSchedule";
import Link from "next/link";
import { EmptyLine } from "@/components/data/EmptyState";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, CalendarDays, List, CalendarRange, History, Plus, Video, MapPin, StickyNote, Loader2, ExternalLink, UserSearch } from "lucide-react";
import { personSessions, personHistory, personStats, type DaySess, type PersonStats } from "@/app/(console)/kalender/actions";
import { addDays, addMonths, fmtLong, jktToday, mondayOf, monthStart, fmtMonth, fmtDay } from "@/lib/calendar";
import { hmDot, jktYmd, meetingState } from "@/lib/agenda";
import { haptic } from "@/lib/prefs";
import { WeekGrid, type Sess } from "./WeekGrid";
import { MonthGrid } from "./MonthGrid";
import { DaySheet } from "./DaySheet";
import { JoinButton, useNow } from "./Join";
import type { MiniSess } from "./parts";

type Who = "siswa" | "pendidik";
type View = "daftar" | "minggu" | "bulan" | "riwayat";
const VIEWS: { key: View; label: string; icon: typeof List }[] = [
  { key: "daftar", label: "Daftar", icon: List },
  { key: "minggu", label: "Minggu", icon: CalendarRange },
  { key: "bulan", label: "Bulan", icon: CalendarDays },
  { key: "riwayat", label: "Riwayat", icon: History },
];
const ATT: Record<string, { label: string; cls: string }> = {
  hadir: { label: "Hadir", cls: "chip-green" },
  izin: { label: "Izin", cls: "chip-blue" },
  sakit: { label: "Sakit", cls: "chip-amber" },
  alpa: { label: "Alpa", cls: "chip-red" },
  batal_pendidik: { label: "Batal (pendidik)", cls: "chip-red" },
  kosong: { label: "Belum diisi", cls: "" },
};
const ATT_FILTERS = ["", "hadir", "izin", "sakit", "alpa", "kosong"] as const;

/** Schedule + learning history of one student or teacher, shown on their detail page. */
export function PersonSchedule({ who, id, name, fullName, total, canWrite, canShare = true }: { who: Who; id: string; name: string; fullName?: string; total: number; canWrite: boolean; canShare?: boolean }) {
  const [view, setView] = useState<View>("daftar");
  useEffect(() => { try { const v = localStorage.getItem("cgi-person-view") as View | null; if (v && VIEWS.some((x) => x.key === v)) setView(v); } catch { /* private */ } }, []);
  const pick = (v: View) => { setView(v); haptic(6); try { localStorage.setItem("cgi-person-view", v); } catch { /* private */ } };
  const fk = who === "siswa" ? "student_id" : "teacher_id";
  const filter = who === "siswa" ? { s: id } : { t: id };
  const newSess = `${fk}=${id}`;
  const [stats, setStats] = useState<PersonStats | null>(null);
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);
  useEffect(() => { personStats(who, id).then((r) => { if ("data" in r) setStats(r.data); }).catch(() => {}); }, [who, id, tick]);

  return (
    <div>
      <div className="mb-[var(--sp-head)] flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-sm text-[var(--ink-2)]"><span className="sr-only">{who === "siswa" ? "Jadwal dan riwayat belajar: " : "Jadwal dan riwayat mengajar: "}</span>{total} sesi</h2>
        <Link href={`/kalender?v=minggu&src=umum&${who === "siswa" ? "s" : "t"}=${id}`} className="btn btn-sm"><ExternalLink size={14} /> <span className="max-sm:sr-only">Di kalender</span></Link>
        {canShare && <ShareSchedule variant="small" scope={{ kind: who === "siswa" ? "siswa" : "pendidik", id }} label={fullName ?? name} />}
        {canWrite && who === "siswa" && <Link href={`/cari-pendidik?siswa=${id}`} className="btn btn-sm"><UserSearch size={14} /> <span className="max-sm:hidden">Cari pendidik</span></Link>}
        {canWrite && <Link href={`/jadwal/new?${newSess}&_return=/${who}/${id}`} className="btn btn-sm btn-primary"><Plus size={14} /> Sesi</Link>}
      </div>
      <Stats who={who} s={stats} />
      <div className="glass mt-[var(--sp-gap)] mb-[var(--sp-head)] inline-flex rounded-full p-1" role="tablist" aria-label="Tampilan jadwal">
        {VIEWS.map((v) => (
          <button key={v.key} type="button" role="tab" aria-selected={view === v.key} onClick={() => pick(v.key)}
            className={clsx("relative inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[13px] sm:px-3 font-semibold", view === v.key ? "text-white" : "text-[var(--ink-2)] hover:text-[var(--ink)]")}>
            {view === v.key && <motion.span layoutId={`ps-${id}`} className="absolute inset-0 rounded-full bg-[var(--color-navy)]" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <v.icon size={14} className="relative max-[380px]:hidden" /><span className="relative">{v.label}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={view} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
          {view === "daftar" && <Upcoming who={who} id={id} tick={tick} canWrite={canWrite} />}
          {view === "minggu" && <WeekView who={who} id={id} canWrite={canWrite} newSess={newSess} tick={tick} onChanged={reload} />}
          {view === "bulan" && <MonthView who={who} id={id} canWrite={canWrite} newSess={newSess} tick={tick} />}
          {view === "riwayat" && <HistoryView who={who} id={id} name={name} />}
        </motion.div>
      </AnimatePresence>
      <DaySheet filter={filter} sessionParams={newSess} />
    </div>
  );
}

function Stats({ who, s }: { who: Who; s: PersonStats | null }) {
  if (!s) return <div className="grid grid-cols-2 gap-[var(--sp-gap)] sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="glass h-[96px] animate-pulse rounded-[20px]" />)}</div>;
  const filled = ["hadir", "izin", "sakit", "alpa"].reduce((a, k) => a + (s.att[k] ?? 0), 0);
  const up = s.upcoming;
  return (
    <div className="grid grid-cols-2 gap-[var(--sp-gap)] sm:grid-cols-4">
      <Tile label="Bulan ini" value={`${s.monthCount} sesi`} sub={`${s.monthHours} jam`} />
      <Tile label="Kehadiran 90 hari" value={s.attRate === null ? "—" : `${s.attRate}%`} sub={filled ? `${s.att.hadir ?? 0} hadir dari ${filled}${s.att.kosong ? ` · ${s.att.kosong} belum diisi` : ""}` : "belum ada data"}>
        {filled > 0 && (
          <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-[var(--ink)]/10">
            {(["hadir", "izin", "sakit", "alpa"] as const).map((k) => s.att[k] ? <i key={k} style={{ width: `${(s.att[k] / filled) * 100}%` }} className={k === "hadir" ? "bg-emerald-500" : k === "izin" ? "bg-sky-500" : k === "sakit" ? "bg-amber-400" : "bg-red-500"} /> : null)}
          </div>
        )}
      </Tile>
      <Tile label="Sesi berikutnya" value={up ? `${fmtDay(jktYmd(up.starts_at))} · ${hmDot(up.starts_at)}` : "—"}
        sub={up ? `${up.subject ?? "Sesi"} · ${who === "siswa" ? up.teacher?.full_name ?? "" : up.student?.nickname || up.student?.full_name || ""}` : "belum dijadwalkan"}>
        {up?.meeting_link && <JoinButton link={up.meeting_link} starts={up.starts_at} ends={up.ends_at} size="sm" className="mt-1.5" />}
      </Tile>
      <Tile label={who === "siswa" ? "Mata pelajaran" : "Siswa terbanyak"} value={`${s.total} sesi total`}
        sub={(who === "siswa" ? s.subjects : s.partners).slice(0, 3).map(([n, c]) => `${n} (${c})`).join(" · ") || "—"} />
    </div>
  );
}

function Tile({ label, value, sub, children }: { label: string; value: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="glass min-w-0 rounded-[20px] p-[var(--sp-card)]">
      <div className="text-[11px] text-[var(--ink-2)]">{label}</div>
      <div className="truncate text-[15px] font-bold tabular-nums">{value}</div>
      {sub && <div className="line-clamp-2 text-[11px] text-[var(--ink-2)]" title={sub}>{sub}</div>}
      {children}
    </div>
  );
}

/** fetch sessions of one person for a date range; refetches when range or tick changes */
function useRange(who: Who, id: string, from: string, to: string, tick: number) {
  const [rows, setRows] = useState<DaySess[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setErr(null);
    personSessions(who, id, from, to).then((r) => { if (!live) return; if ("error" in r) setErr(r.error); else setRows(r.data); }).catch(() => live && setErr("Gagal memuat jadwal"));
    return () => { live = false; };
  }, [who, id, from, to, tick]);
  return { rows, err };
}

function Upcoming({ who, id, tick, canWrite }: { who: Who; id: string; tick: number; canWrite: boolean }) {
  const today = jktToday();
  const [weeks, setWeeks] = useState(2);
  const { rows, err } = useRange(who, id, today, addDays(today, weeks * 7 - 1), tick);
  const now = useNow();
  if (err) return <p className="glass rounded-[22px] p-6 text-center text-sm text-red-600">{err}</p>;
  if (!rows) return <Skeleton />;
  const list = rows.filter((s) => new Date(s.ends_at).getTime() > now - 30 * 6e4);
  const days = [...new Set(list.map((s) => jktYmd(s.starts_at)))];
  return (
    <div className="glass rounded-[24px] p-[var(--sp-card)]">
      {!days.length && (
        <EmptyLine className="mb-[var(--sp-part)]" text={`Belum ada sesi dalam ${weeks} minggu ke depan.`} action={canWrite ? { label: "Tambah sesi", icon: "Plus", href: `/jadwal/new?${who === "siswa" ? "student_id" : "teacher_id"}=${id}&_return=/${who}/${id}` } : null}
          second={canWrite && who === "siswa" ? { label: "Cari pendidik yang cocok", icon: "UserSearch", href: `/cari-pendidik?siswa=${id}` } : null} />
      )}
      <div className="space-y-[var(--sp-part)]">
        {days.map((d) => (
          <section key={d}>
            <h3 className={clsx("mb-[var(--sp-item)] text-[13px] font-bold", d === today ? "text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" : "text-[var(--ink-2)]")}>{d === today ? "Hari ini · " : d === addDays(today, 1) ? "Besok · " : ""}{fmtLong(d)}</h3>
            <div className="space-y-[var(--sp-item)]">{list.filter((s) => jktYmd(s.starts_at) === d).map((s) => <SessRow key={s.id} s={s} who={who} now={now} />)}</div>
          </section>
        ))}
      </div>
      <button type="button" className="btn btn-sm mt-[var(--sp-head)] w-full" onClick={() => setWeeks((w) => w + 2)}>Tampilkan 2 minggu berikutnya</button>
    </div>
  );
}

function SessRow({ s, who, now, history }: { s: DaySess; who: Who; now: number; history?: boolean }) {
  const st = meetingState(s.starts_at, s.ends_at, now);
  const partner = who === "siswa" ? s.teacher?.full_name : s.student?.nickname || s.student?.full_name;
  const att = s.attendance ?? (st === "selesai" && s.status !== "batal" ? "kosong" : null);
  return (
    <div className={clsx("rounded-2xl border border-[var(--line)] bg-white/30 p-2.5 dark:bg-white/[.03]", s.status === "batal" && "opacity-60")}>
      <div className="flex items-center gap-3">
        <div className="w-12 shrink-0 text-center">
          <div className="text-[13px] font-bold tabular-nums">{hmDot(s.starts_at)}</div>
          <div className="text-[10.5px] text-[var(--ink-2)] tabular-nums">{hmDot(s.ends_at)}</div>
        </div>
        <Link href={`/jadwal/${s.id}`} className="min-w-0 flex-1">
          <div className={clsx("truncate text-[14px] font-semibold", s.status === "batal" && "line-through")}>{s.subject ?? "Sesi"}{history ? <span className="font-normal text-[var(--ink-2)]"> · {fmtDay(jktYmd(s.starts_at))}</span> : null}</div>
          <div className="flex items-center gap-1 truncate text-[12px] text-[var(--ink-2)]">
            {s.mode === "online" ? <Video size={11} className="shrink-0" /> : <MapPin size={11} className="shrink-0" />}
            <span className="truncate">{partner ?? ""}{partner ? " · " : ""}{s.mode === "online" ? "Online" : s.location?.name ?? s.venue_note ?? "Tatap muka"}</span>
          </div>
        </Link>
        {att && ATT[att] && <span className={clsx("chip shrink-0", ATT[att].cls || "border-[var(--line)] text-[var(--ink-2)]")}>{ATT[att].label}</span>}
        {s.meeting_link && s.status !== "batal" && st !== "selesai" && <JoinButton link={s.meeting_link} starts={s.starts_at} ends={s.ends_at} size="sm" label="Gabung" />}
      </div>
      {(s.topic || s.notes) && (
        <div className="mt-2 ml-15 space-y-1 border-l-2 border-[var(--color-gold)]/50 pl-2.5 text-[12.5px]">
          {s.topic && <p><span className="font-semibold">Topik:</span> {s.topic}</p>}
          {s.notes && <p className="flex gap-1.5 whitespace-pre-wrap text-[var(--ink-2)]"><StickyNote size={12} className="mt-0.5 shrink-0" />{s.notes}</p>}
        </div>
      )}
    </div>
  );
}

function Nav({ title, onPrev, onNext, onNow, nowLabel }: { title: string; onPrev: () => void; onNext: () => void; onNow: () => void; nowLabel: string }) {
  return (
    <div className="mb-2 flex items-center gap-1.5">
      <button type="button" className="btn btn-icon btn-sm" onClick={onPrev} aria-label="Sebelumnya"><ChevronLeft size={16} /></button>
      <button type="button" className="btn btn-sm" onClick={onNow}>{nowLabel}</button>
      <button type="button" className="btn btn-icon btn-sm" onClick={onNext} aria-label="Berikutnya"><ChevronRight size={16} /></button>
      <span className="ml-2 text-sm font-bold">{title}</span>
    </div>
  );
}

function WeekView({ who, id, canWrite, newSess, tick, onChanged }: { who: Who; id: string; canWrite: boolean; newSess: string; tick: number; onChanged: () => void }) {
  const [monday, setMonday] = useState(() => mondayOf(jktToday()));
  const [own, setOwn] = useState(0);
  const { rows, err } = useRange(who, id, monday, addDays(monday, 6), tick + own);
  const title = `${fmtDay(monday)} – ${fmtDay(addDays(monday, 6))} ${addDays(monday, 6).slice(0, 4)}`;
  return (
    <div>
      <Nav title={title} nowLabel="Minggu ini" onPrev={() => setMonday((m) => addDays(m, -7))} onNext={() => setMonday((m) => addDays(m, 7))} onNow={() => setMonday(mondayOf(jktToday()))} />
      {err ? <p className="glass rounded-[22px] p-6 text-center text-sm text-red-600">{err}</p> : !rows ? <Skeleton /> : (
        <WeekGrid monday={monday} sessions={rows as unknown as Sess[]} clash={{}} canWrite={canWrite} showSessions showAgenda={false} showTodos={false}
          newSess={newSess} returnTo={`/${who}/${id}`} onChanged={() => { setOwn((n) => n + 1); onChanged(); }} />
      )}
    </div>
  );
}

function MonthView({ who, id, canWrite, newSess, tick }: { who: Who; id: string; canWrite: boolean; newSess: string; tick: number }) {
  const today = jktToday();
  const [anchor, setAnchor] = useState(() => monthStart(today));
  const from = mondayOf(anchor);
  const { rows, err } = useRange(who, id, from, addDays(from, 41), tick);
  const sessions = useMemo(() => (rows ?? []) as unknown as MiniSess[], [rows]);
  return (
    <div>
      <Nav title={fmtMonth(anchor)} nowLabel="Bulan ini" onPrev={() => setAnchor((a) => addMonths(a, -1))} onNext={() => setAnchor((a) => addMonths(a, 1))} onNow={() => setAnchor(monthStart(today))} />
      {err ? <p className="glass rounded-[22px] p-6 text-center text-sm text-red-600">{err}</p> : !rows ? <Skeleton /> : (
        <MonthGrid key={anchor} anchor={anchor} from={from} today={today} sessions={sessions} todos={[]} agenda={[]} showSessions showTodos={false} showAgenda={false}
          canWrite={canWrite} qs="" onPrev={() => setAnchor((a) => addMonths(a, -1))} onNext={() => setAnchor((a) => addMonths(a, 1))} newSess={newSess} returnTo={`/${who}/${id}`} />
      )}
    </div>
  );
}

function HistoryView({ who, id, name }: { who: Who; id: string; name: string }) {
  const [att, setAtt] = useState<string>("");
  const [notes, setNotes] = useState(false);
  const [rows, setRows] = useState<DaySess[] | null>(null);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const now = useNow(60_000);
  const load = useCallback(async (before?: string) => {
    setBusy(true); setErr(null);
    try {
      const r = await personHistory(who, id, { before, att: att || undefined, notes });
      if ("error" in r) setErr(r.error);
      else { setRows((p) => (before ? [...(p ?? []), ...r.data.rows] : r.data.rows)); setMore(r.data.more); }
    } catch { setErr("Gagal memuat riwayat"); }
    setBusy(false);
  }, [who, id, att, notes]);
  useEffect(() => { setRows(null); load(); }, [load]);
  // group by month
  const groups = useMemo(() => {
    const m = new Map<string, DaySess[]>();
    for (const s of rows ?? []) { const k = jktYmd(s.starts_at).slice(0, 7); m.set(k, [...(m.get(k) ?? []), s]); }
    return [...m.entries()];
  }, [rows]);
  return (
    <div className="glass rounded-[24px] p-[var(--sp-card)]">
      <div className="mb-[var(--sp-head)] flex flex-wrap items-center gap-2">
        {ATT_FILTERS.map((k) => (
          <button key={k || "all"} type="button" onClick={() => setAtt(k)} className={clsx("chip cursor-pointer", att === k ? "!bg-[var(--color-navy)] !text-white" : "border-[var(--line)]")}>{k ? ATT[k].label : "Semua"}</button>
        ))}
        <label className="ml-auto inline-flex min-h-10 cursor-pointer items-center gap-2.5 text-[13px]">
          Hanya yang ada catatan guru <Switch size="sm" checked={notes} onChange={setNotes} />
        </label>
      </div>
      {err && <p className="py-6 text-center text-sm text-red-600">{err}</p>}
      {!rows && !err && <Skeleton bare />}
      {rows && !rows.length && (att || notes
        ? <EmptyLine text="Tidak ada riwayat yang cocok dengan filter ini." second={{ label: "Hapus filter", icon: "X", onClick: () => { setAtt(""); setNotes(false); } }} />
        : <EmptyLine text={`Riwayat ${who === "siswa" ? `belajar ${name}` : "mengajar"} muncul di sini setelah sesi pertamanya berlangsung.`} />)}
      <div className="space-y-[var(--sp-part)]">
        {groups.map(([m, list]) => (
          <section key={m}>
            <h3 className="mb-[var(--sp-item)] text-[13px] font-bold text-[var(--ink-2)]">{fmtMonth(`${m}-01`)} · {list.length} sesi</h3>
            <div className="space-y-[var(--sp-item)]">{list.map((s) => <SessRow key={s.id} s={s} who={who} now={now} history />)}</div>
          </section>
        ))}
      </div>
      {more && rows && (
        <button type="button" className="btn btn-sm mt-[var(--sp-head)] w-full" disabled={busy} onClick={() => load(rows[rows.length - 1].starts_at)}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : null} Muat lebih lama
        </button>
      )}
    </div>
  );
}

function Skeleton({ bare }: { bare?: boolean }) {
  return <div className={clsx("space-y-2", !bare && "glass rounded-[24px] p-[var(--sp-card)]")}>{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-[var(--ink)]/5" />)}</div>;
}
