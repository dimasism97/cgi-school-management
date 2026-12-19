"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { motion } from "motion/react";
import {
  CalendarDays, ChevronLeft, ChevronRight, ClipboardCheck, Download, FileText, GraduationCap, KeyRound, LogOut, MapPin,
  Receipt, RefreshCw, Sparkles, UserRound, Video, Clock, Users,
} from "lucide-react";
import { addDays, asDate, mondayOf } from "@/lib/calendar";
import { hmDot, jktYmd } from "@/lib/agenda";
import { ATT_LABEL, pdfHref, type SchedFeed, type SchedRow, type SchedScope } from "@/lib/schedule";
import { rupiah } from "@/lib/format";
import { haptic } from "@/lib/prefs";
import { Avatar } from "@/components/files/Avatar";
import { StifinBadge } from "@/components/stifin/StifinBadge";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { JoinButton } from "@/components/calendar/Join";
import { ScheduleDays } from "@/components/schedule/ScheduleDays";
import { PasswordFirst } from "@/components/portal/PasswordFirst";
import { portalFeed } from "@/app/portal/actions";

/* ───────────── types (portal_home) ───────────── */
type Student = { id: string; full_name: string; nickname: string | null; phase: string | null; year_level: string | null; learning_mode: string | null; stifin_type: string | null; stifin_drive: string | null; status?: string | null; homeroom?: string | null; location?: string | null; interests?: string | null; special_needs?: string | null };
type Recent = { id: string; starts_at: string; ends_at: string; subject: string | null; attendance: string | null; topic: string | null; status: string; teacher_name: string | null };
type Invoice = { id: string; number: string | null; period_month: string | null; description: string | null; total: number; paid: number; due_date: string | null; status: string };
type Report = { id: string; period: string; status: string; created_at: string; term: string | null };
type Child = { student: Student; attendance: { hadir: number; izin: number; sakit: number; alpa: number; total: number }; recent: Recent[]; invoices: Invoice[]; reports: Report[] };
export type PortalHome =
  | { role: "pendidik"; name: string; must_change_password: boolean; teacher: { id: string; full_name: string; code: string | null; subjects: string | null; stifin_type: string | null; stifin_drive: string | null } | null; stats: { month_count: number; month_hours: number; upcoming: number }; students: Student[] }
  | { role: "orang_tua"; name: string; must_change_password: boolean; children: Child[] };

const MODE: Record<string, string> = { online: "Online", onsite: "Tatap muka", hybrid: "Hybrid" };
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", ...o }).format(asDate(d));
const fmtIso = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", ...o }).format(new Date(iso));
const weekLabel = (m: string) => `${fmt(m, { day: "numeric", month: "short" })} – ${fmt(addDays(m, 6), { day: "numeric", month: "short", year: "numeric" })}`;
const EASE = [0.32, 0.72, 0, 1] as const;

export function PortalApp({ home, today, child, tab }: { home: PortalHome | null; today: string; child?: string; tab?: string }) {
  const [pw, setPw] = useState(false);
  if (!home) {
    return (
      <Frame eyebrow="Portal" name="" onPassword={() => setPw(true)}>
        <Empty icon={UserRound} title="Akun belum ditautkan" body="Akun Anda belum ditautkan ke data pendidik / siswa. Hubungi admin CGI Homeschool." />
      </Frame>
    );
  }
  if (pw) return <PasswordFirst name={home.name} onDone={() => setPw(false)} />;
  return home.role === "pendidik"
    ? <TeacherView home={home} today={today} tab={tab} onPassword={() => setPw(true)} />
    : <ParentView home={home} today={today} child={child} tab={tab} onPassword={() => setPw(true)} />;
}

/* ───────────── frame: brand header + account menu ───────────── */
function Frame({ eyebrow, name, sub, onPassword, children, right }: { eyebrow: string; name: string; sub?: string; onPassword: () => void; children: React.ReactNode; right?: React.ReactNode }) {
  const [menu, setMenu] = useState(false);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "numeric", hour12: false }).format(new Date()));
  const greet = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";
  return (
    <>
      <header className="relative overflow-hidden rounded-[26px] bg-[var(--color-navy)] px-5 pt-4 pb-5 text-white shadow-[0_20px_50px_-24px_rgba(21,59,89,.8)] sm:px-7 sm:pt-6">
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--color-gold)]" />
        <div className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-[var(--color-academic)]/25 blur-2xl" aria-hidden />
        <div className="relative flex items-center justify-between gap-3">
          <img src="/brand/lockup_white.png" alt="CGI Homeschool" className="h-10 w-auto sm:h-12" />
          <button type="button" onClick={() => setMenu(true)} className="flex items-center gap-2 rounded-full bg-white/10 py-1 pr-3 pl-1 text-[13px] font-semibold ring-1 ring-white/20 transition hover:bg-white/20" aria-label="Akun">
            <Avatar name={name || "?"} size={28} tint={false} className="!bg-[var(--color-gold)] !text-[#3a2a0c]" />
            <span className="hidden max-w-[140px] truncate sm:inline">{name}</span>
          </button>
        </div>
        <p className="relative mt-5 text-[11px] font-bold tracking-[0.18em] text-[var(--color-gold)] uppercase">{eyebrow}</p>
        <h1 className="relative mt-0.5 text-[25px] leading-tight sm:text-[30px]" style={{ fontFamily: "var(--font-serif)" }}>{greet}{name ? `, ${name.split(" ")[0]}` : ""}</h1>
        {sub && <p className="relative mt-1 text-[13.5px] text-[var(--color-silver)]">{sub}</p>}
        {right && <div className="relative mt-4">{right}</div>}
      </header>
      <div className="mt-4">{children}</div>
      <footer className="mt-10 text-center text-[11.5px] text-[var(--ink-2)]">
        Portal ini hanya untuk melihat informasi. Perubahan jadwal, absensi, dan pembayaran diurus oleh admin CGI Homeschool.
        <div className="mt-1"><b className="font-semibold text-[var(--color-navy)] dark:text-white">CGI Homeschool</b> · Yayasan Cendekia Global Intrapersona</div>
      </footer>
      <BottomSheet open={menu} onClose={() => setMenu(false)} title={name || "Akun"}>
        <div className="space-y-2 pb-2">
          <button type="button" className="btn w-full justify-start" onClick={() => { setMenu(false); onPassword(); }}><KeyRound size={16} /> Ganti password</button>
          <button type="button" className="btn w-full justify-start" onClick={() => location.reload()}><RefreshCw size={16} /> Muat ulang data</button>
          <a href="/api/logout" className="btn w-full justify-start text-red-600"><LogOut size={16} /> Keluar</a>
        </div>
      </BottomSheet>
    </>
  );
}

/* ───────────── tabs ───────────── */
function useTab<T extends string>(keys: readonly T[], initial?: string) {
  const [tab, setTab] = useState<T>((keys as readonly string[]).includes(initial ?? "") ? (initial as T) : keys[0]);
  const pick = (t: T) => {
    setTab(t); haptic(6);
    const u = new URL(location.href); u.searchParams.set("tab", t); history.replaceState(history.state, "", u);
  };
  return [tab, pick] as const;
}
function Tabs<T extends string>({ items, value, onChange, id }: { items: { key: T; label: string; icon: React.ComponentType<{ size?: number; className?: string }>; badge?: number }[]; value: T; onChange: (t: T) => void; id: string }) {
  return (
    <nav className={clsx("glass sticky top-[max(8px,env(safe-area-inset-top))] z-20 mb-4 flex gap-1 p-1", items.length > 2 ? "rounded-[24px] sm:rounded-full" : "rounded-full")} aria-label="Bagian portal" role="tablist">
      {items.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)}
          className={clsx("relative flex min-w-0 flex-1 items-center justify-center rounded-full px-1.5 font-semibold",
            items.length > 2 ? "h-12 flex-col gap-0.5 text-[11px] sm:h-10 sm:flex-row sm:gap-1.5 sm:text-[13.5px]" : "h-10 gap-1.5 text-[12.5px] sm:text-[13.5px]",
            value === t.key ? "text-white" : "text-[var(--ink-2)] hover:text-[var(--ink)]")}>
          {value === t.key && <motion.span layoutId={`ptab-${id}`} className={clsx("absolute inset-0 bg-[var(--color-navy)]", items.length > 2 ? "rounded-[20px] sm:rounded-full" : "rounded-full")} transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
          <span className="relative">
            <t.icon size={15} className="shrink-0" />
            {!!t.badge && items.length > 2 && <span className="absolute -top-1.5 -right-2.5 min-w-4 rounded-full bg-[var(--color-gold)] px-1 text-center text-[9.5px] leading-4 font-bold text-white sm:hidden">{t.badge}</span>}
          </span>
          <span className="relative max-w-full truncate">{t.label}</span>
          {!!t.badge && <span className={clsx("relative rounded-full bg-[var(--color-gold)] px-1.5 text-[10px] font-bold text-white", items.length > 2 && "hidden sm:inline")}>{t.badge}</span>}
        </button>
      ))}
    </nav>
  );
}

/* ───────────── weekly schedule (live from the app) ───────────── */
function useWeek(scope: SchedScope | null, today: string) {
  const [monday, setMonday] = useState(() => mondayOf(today));
  const [feed, setFeed] = useState<SchedFeed | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const key = scope ? JSON.stringify(scope) : "";
  const load = useCallback(async () => {
    if (!scope) return;
    setErr(null);
    try { const r = await portalFeed(scope, monday, addDays(monday, 6)); if (r.error) setErr(r.error); else setFeed(r.data!); }
    catch { setErr("Gagal memuat. Periksa koneksi internet."); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, monday]);
  useEffect(() => { setFeed(null); load(); }, [load]);
  // keep in sync with the main app: refresh when the tab comes back into view
  useEffect(() => {
    const f = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [load]);
  return { monday, setMonday, feed, err, reload: load };
}

function WeekSchedule({ scope, today, title }: { scope: SchedScope; today: string; title: string }) {
  const w = useWeek(scope, today);
  const to = addDays(w.monday, 6);
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-[15px] font-bold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{title}</h2>
        <a href={pdfHref(scope, w.monday, to, true)} className="btn btn-sm"><Download size={14} /> PDF</a>
      </div>
      <div className="glass mb-3 flex items-center gap-1 rounded-full p-1">
        <button type="button" className="btn btn-icon btn-sm" aria-label="Minggu sebelumnya" onClick={() => w.setMonday(addDays(w.monday, -7))}><ChevronLeft size={16} /></button>
        <button type="button" className="min-w-0 flex-1 truncate text-center text-[13.5px] font-semibold" onClick={() => w.setMonday(mondayOf(today))} title="Kembali ke minggu ini">
          {w.monday === mondayOf(today) ? "Minggu ini · " : ""}{weekLabel(w.monday)}
        </button>
        <button type="button" className="btn btn-icon btn-sm" aria-label="Minggu berikutnya" onClick={() => w.setMonday(addDays(w.monday, 7))}><ChevronRight size={16} /></button>
      </div>
      {w.err ? <ErrorBox msg={w.err} retry={w.reload} />
        : !w.feed ? <Skeleton />
          : <ScheduleDays feed={w.feed} from={w.monday} to={to} today={today} />}
    </section>
  );
}

/** next upcoming session across the visible week, with a big Join button */
function NextUp({ scope, today, who }: { scope: SchedScope; today: string; who: "teacher" | "parent" }) {
  const [rows, setRows] = useState<SchedRow[] | null>(null);
  const key = JSON.stringify(scope);
  useEffect(() => {
    let on = true;
    portalFeed(scope, today, addDays(today, 13)).then((r) => on && setRows(r.data?.rows ?? [])).catch(() => on && setRows([]));
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, today]);
  const now = Date.now();
  const next = rows?.find((r) => r.status === "terjadwal" && Date.parse(r.ends_at) > now);
  const todayRows = rows?.filter((r) => jktYmd(r.starts_at) === today && r.status !== "batal") ?? [];
  if (!rows) return <div className="h-[92px] animate-pulse rounded-2xl bg-black/[.05] dark:bg-white/[.06]" />;
  if (!next) return (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed border-[var(--line)] p-4 text-sm text-[var(--ink-2)]">
      <CalendarDays size={18} /> Belum ada sesi terjadwal dalam 2 minggu ke depan.
    </div>
  );
  const isToday = jktYmd(next.starts_at) === today;
  const live = Date.parse(next.starts_at) - now < 15 * 60_000;
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }}
      className={clsx("rounded-2xl border p-4", live ? "border-emerald-500/40 bg-emerald-500/[.07]" : "border-[var(--line)] bg-[var(--field)]")}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-bold tracking-[0.12em] text-[var(--color-gold-dk)] uppercase dark:text-[var(--color-gold)]">
          {live ? "Sedang / segera berlangsung" : isToday ? "Sesi berikutnya · hari ini" : "Sesi berikutnya"}
        </p>
        {isToday && todayRows.length > 1 && <span className="text-[11.5px] text-[var(--ink-2)]">{todayRows.length} sesi hari ini</span>}
      </div>
      <div className="mt-2 flex items-center gap-3">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[var(--color-navy)] text-center leading-tight text-white">
          <div><b className="block text-[17px]" style={{ fontFamily: "var(--font-display)" }}>{hmDot(next.starts_at)}</b><span className="text-[10px] text-[var(--color-silver)]">{isToday ? "hari ini" : fmtIso(next.starts_at, { weekday: "short", day: "numeric" })}</span></div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15.5px] font-bold">{next.subject ?? "Sesi"}</p>
          <p className="truncate text-[12.5px] text-[var(--ink-2)]">
            {who === "teacher" ? next.student_name : next.teacher_name} · {hmDot(next.starts_at)}–{hmDot(next.ends_at)}
          </p>
          <p className="mt-0.5 flex items-center gap-1 truncate text-[12.5px] text-[var(--ink-2)]">{next.mode === "online" ? <Video size={12} /> : <MapPin size={12} />}{next.mode === "online" ? "Online" : next.location_name ?? next.venue_note ?? "Tatap muka"}</p>
        </div>
        {next.mode === "online" && next.meeting_link && <JoinButton link={next.meeting_link} starts={next.starts_at} ends={next.ends_at} />}
      </div>
    </motion.div>
  );
}

/* ───────────── teacher ───────────── */
function TeacherView({ home, today, tab: t0, onPassword }: { home: Extract<PortalHome, { role: "pendidik" }>; today: string; tab?: string; onPassword: () => void }) {
  const [tab, setTab] = useTab(["jadwal", "siswa"] as const, t0);
  const t = home.teacher;
  if (!t) return <Frame eyebrow="Portal Pendidik" name={home.name} onPassword={onPassword}><Empty icon={UserRound} title="Akun belum ditautkan" body="Akun Anda belum ditautkan ke data pendidik. Hubungi admin CGI Homeschool." /></Frame>;
  const scope: SchedScope = { kind: "pendidik", id: t.id };
  const s = home.stats ?? { month_count: 0, month_hours: 0, upcoming: 0 };
  return (
    <Frame eyebrow="Portal Pendidik" name={t.full_name} onPassword={onPassword} sub={[t.code, t.subjects].filter(Boolean).join(" · ") || undefined}
      right={<div className="grid grid-cols-3 gap-2">
        <Stat n={s.month_count} l="sesi bulan ini" /><Stat n={Number(s.month_hours).toLocaleString("id-ID")} l="jam selesai" /><Stat n={s.upcoming} l="akan datang" />
      </div>}>
      <NextUp scope={scope} today={today} who="teacher" />
      <div className="mt-4">
        <Tabs id="t" value={tab} onChange={setTab} items={[{ key: "jadwal", label: "Jadwal mengajar", icon: CalendarDays }, { key: "siswa", label: "Siswa saya", icon: Users, badge: home.students.length }]} />
        {tab === "jadwal" ? <WeekSchedule scope={scope} today={today} title="Jadwal mengajar" /> : (
          <section>
            {home.students.length === 0 ? <Empty icon={Users} title="Belum ada siswa" body="Siswa muncul di sini setelah ada sesi bersama Anda (90 hari terakhir / 60 hari ke depan)." /> : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {home.students.map((st) => (
                  <li key={st.id} className="rounded-2xl border border-[var(--line)] bg-[var(--field)] p-4">
                    <div className="flex items-center gap-3">
                      <Avatar name={st.full_name} size={44} />
                      <div className="min-w-0">
                        <p className="truncate text-[14.5px] font-bold">{st.full_name}</p>
                        <p className="truncate text-[12.5px] text-[var(--ink-2)]">{[st.phase, st.year_level, st.learning_mode && MODE[st.learning_mode]].filter(Boolean).join(" · ")}</p>
                      </div>
                    </div>
                    {(st.stifin_type || st.stifin_drive) && <div className="mt-3"><StifinBadge type={st.stifin_type} drive={st.stifin_drive} who={st.nickname ?? st.full_name} compact /></div>}
                    {st.interests && <p className="mt-2 text-[12.5px]"><span className="text-[var(--ink-2)]">Minat: </span>{st.interests}</p>}
                    {st.special_needs && <p className="mt-1 rounded-lg bg-amber-500/10 px-2 py-1 text-[12.5px] text-amber-800 dark:text-amber-200">Perhatian khusus: {st.special_needs}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </Frame>
  );
}

/* ───────────── parent ───────────── */
function ParentView({ home, today, child, tab: t0, onPassword }: { home: Extract<PortalHome, { role: "orang_tua" }>; today: string; child?: string; tab?: string; onPassword: () => void }) {
  const kids = home.children ?? [];
  const [cid, setCid] = useState(kids.find((k) => k.student.id === child)?.student.id ?? kids[0]?.student.id);
  const [tab, setTab] = useTab(["jadwal", "kehadiran", "tagihan", "laporan"] as const, t0);
  const c = kids.find((k) => k.student.id === cid);
  const pickChild = (id: string) => { setCid(id); haptic(6); const u = new URL(location.href); u.searchParams.set("anak", id); history.replaceState(history.state, "", u); };
  const unpaid = useMemo(() => (c?.invoices ?? []).filter((i) => i.status !== "lunas" && Number(i.total) > Number(i.paid)).length, [c]);
  if (!c) return <Frame eyebrow="Portal Orang Tua" name={home.name} onPassword={onPassword}><Empty icon={GraduationCap} title="Belum ada data anak" body="Akun Anda belum ditautkan ke data siswa. Hubungi admin CGI Homeschool." /></Frame>;
  const st = c.student;
  const scope: SchedScope = { kind: "siswa", id: st.id };
  return (
    <Frame eyebrow="Portal Orang Tua" name={home.name} onPassword={onPassword}
      right={
        <div className="space-y-3">
          {kids.length > 1 && (
            <div className="scroll-thin -mx-1 flex gap-1.5 overflow-x-auto px-1" role="tablist" aria-label="Pilih anak">
              {kids.map((k) => (
                <button key={k.student.id} type="button" role="tab" aria-selected={k.student.id === cid} onClick={() => pickChild(k.student.id)}
                  className={clsx("flex h-9 shrink-0 items-center gap-2 rounded-full pr-3.5 pl-1 text-[13px] font-semibold ring-1 transition", k.student.id === cid ? "bg-white text-[var(--color-navy)] ring-white" : "bg-white/10 text-white ring-white/20 hover:bg-white/20")}>
                  <Avatar name={k.student.full_name} size={26} />{k.student.nickname || k.student.full_name.split(" ")[0]}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-center gap-3 rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
            <Avatar name={st.full_name} size={48} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[16px] font-bold">{st.full_name}</p>
              <p className="truncate text-[12.5px] text-[var(--color-silver)]">{[st.phase, st.year_level, st.learning_mode && MODE[st.learning_mode], st.location].filter(Boolean).join(" · ")}</p>
              {st.homeroom && <p className="truncate text-[12px] text-[var(--color-silver)]">Wali kelas: <b className="font-semibold text-white">{st.homeroom}</b></p>}
            </div>
          </div>
        </div>
      }>
      <NextUp key={st.id} scope={scope} today={today} who="parent" />
      <div className="mt-4">
        <Tabs id="p" value={tab} onChange={setTab} items={[
          { key: "jadwal", label: "Jadwal", icon: CalendarDays },
          { key: "kehadiran", label: "Kehadiran", icon: ClipboardCheck },
          { key: "tagihan", label: "Tagihan", icon: Receipt, badge: unpaid },
          { key: "laporan", label: "Laporan", icon: FileText, badge: c.reports.length },
        ]} />
        {tab === "jadwal" && <WeekSchedule key={st.id} scope={scope} today={today} title={`Jadwal ${st.nickname || st.full_name.split(" ")[0]}`} />}
        {tab === "kehadiran" && <Attendance c={c} />}
        {tab === "tagihan" && <Invoices list={c.invoices} />}
        {tab === "laporan" && <Reports list={c.reports} />}
        {(st.stifin_type || st.stifin_drive) && tab === "jadwal" && (
          <div className="mt-5"><StifinBadge type={st.stifin_type} drive={st.stifin_drive} who={st.nickname ?? st.full_name} /></div>
        )}
      </div>
    </Frame>
  );
}

function Attendance({ c }: { c: Child }) {
  const a = c.attendance ?? { hadir: 0, izin: 0, sakit: 0, alpa: 0, total: 0 };
  const pct = a.total ? Math.round((a.hadir / a.total) * 100) : null;
  const parts = [{ k: "hadir", n: a.hadir, c: "bg-emerald-500" }, { k: "izin", n: a.izin, c: "bg-amber-400" }, { k: "sakit", n: a.sakit, c: "bg-sky-400" }, { k: "alpa", n: a.alpa, c: "bg-red-500" }];
  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-[var(--line)] bg-[var(--field)] p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold tracking-[0.1em] text-[var(--ink-2)] uppercase">Kehadiran 90 hari</p>
            <p className="mt-1 text-[30px] leading-none font-bold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{pct === null ? "—" : `${pct}%`}</p>
          </div>
          <p className="text-right text-[12.5px] text-[var(--ink-2)]">{a.hadir} dari {a.total} sesi<br />tercatat hadir</p>
        </div>
        <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-black/[.06] dark:bg-white/[.08]">
          {a.total > 0 && parts.map((p) => p.n > 0 && <div key={p.k} className={p.c} style={{ width: `${(p.n / a.total) * 100}%` }} />)}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]">
          {parts.map((p) => <span key={p.k} className="inline-flex items-center gap-1.5"><i className={clsx("h-2 w-2 rounded-full", p.c)} />{ATT_LABEL[p.k]} <b>{p.n}</b></span>)}
        </div>
      </div>
      <div>
        <h3 className="mb-2 px-1 text-[13px] font-bold text-[var(--ink-2)]">Sesi terakhir (45 hari)</h3>
        {c.recent.length === 0 ? <Empty icon={Clock} title="Belum ada sesi" body="Riwayat sesi muncul setelah sesi berlangsung." /> : (
          <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--field)]">
            {c.recent.map((r) => (
              <li key={r.id} className="flex gap-3 px-4 py-3">
                <div className="w-12 shrink-0 text-center leading-tight">
                  <b className="block text-[16px] text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{fmtIso(r.starts_at, { day: "numeric" })}</b>
                  <span className="text-[11px] text-[var(--ink-2)] uppercase">{fmtIso(r.starts_at, { month: "short" })}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-[14px] font-semibold">{r.subject ?? "Sesi"}</p>
                    <AttChip a={r.attendance} status={r.status} />
                  </div>
                  <p className="truncate text-[12.5px] text-[var(--ink-2)]">{[r.teacher_name, `${hmDot(r.starts_at)}–${hmDot(r.ends_at)}`].filter(Boolean).join(" · ")}</p>
                  {r.topic && <p className="mt-0.5 text-[12.5px]"><span className="text-[var(--ink-2)]">Materi: </span>{r.topic}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
function AttChip({ a, status }: { a: string | null; status: string }) {
  const c = "shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold tracking-wide uppercase";
  if (status === "batal") return <span className={clsx(c, "bg-red-500/12 text-red-700 dark:text-red-300")}>Batal</span>;
  if (!a) return <span className={clsx(c, "bg-slate-500/10 text-[var(--ink-2)]")}>Belum diisi</span>;
  const tone = a === "hadir" ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" : a === "alpa" ? "bg-red-500/12 text-red-700 dark:text-red-300" : "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  return <span className={clsx(c, tone)}>{ATT_LABEL[a] ?? a}</span>;
}

function Invoices({ list }: { list: Invoice[] }) {
  if (!list.length) return <Empty icon={Receipt} title="Belum ada tagihan" body="Tagihan dari CGI Homeschool akan muncul di sini." />;
  const due = list.reduce((s, i) => s + Math.max(0, Number(i.total) - Number(i.paid)), 0);
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--field)] px-4 py-3">
        <span className="text-[13px] text-[var(--ink-2)]">Sisa yang belum dibayar</span>
        <b className={clsx("text-[18px]", due > 0 ? "text-[var(--color-navy)] dark:text-white" : "text-emerald-600")} style={{ fontFamily: "var(--font-display)" }}>{due > 0 ? rupiah(due) : "Lunas semua"}</b>
      </div>
      <ul className="space-y-2">
        {list.map((i) => {
          const pct = Number(i.total) ? Math.min(100, Math.round((Number(i.paid) / Number(i.total)) * 100)) : 0;
          const lunas = i.status === "lunas" || pct >= 100;
          const late = !lunas && i.due_date && i.due_date < new Date().toISOString().slice(0, 10);
          return (
            <li key={i.id} className="rounded-2xl border border-[var(--line)] bg-[var(--field)] p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold">{i.description || (i.period_month ? `Tagihan ${fmt(i.period_month.slice(0, 10), { month: "long", year: "numeric" })}` : "Tagihan")}</p>
                  <p className="text-[12px] text-[var(--ink-2)]">{[i.number, i.due_date && `Jatuh tempo ${fmt(i.due_date, { day: "numeric", month: "short", year: "numeric" })}`].filter(Boolean).join(" · ")}</p>
                </div>
                <span className={clsx("shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase", lunas ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" : late ? "bg-red-500/12 text-red-700 dark:text-red-300" : "bg-amber-500/15 text-amber-700 dark:text-amber-300")}>
                  {lunas ? "Lunas" : late ? "Terlambat" : pct > 0 ? "Sebagian" : "Belum bayar"}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-black/[.06] dark:bg-white/[.08]"><div className={clsx("h-full rounded-full", lunas ? "bg-emerald-500" : "bg-[var(--color-gold)]")} style={{ width: `${pct}%` }} /></div>
                <span className="text-[12.5px] tabular-nums"><b>{rupiah(i.paid)}</b> <span className="text-[var(--ink-2)]">/ {rupiah(i.total)}</span></span>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="px-1 text-[12px] text-[var(--ink-2)]">Untuk pembayaran atau konfirmasi transfer, hubungi admin keuangan CGI Homeschool.</p>
    </section>
  );
}

function Reports({ list }: { list: Report[] }) {
  if (!list.length) return <Empty icon={FileText} title="Belum ada laporan" body="Laporan perkembangan muncul di sini setelah diselesaikan oleh pendidik dan disetujui." />;
  return (
    <ul className="space-y-2">
      {list.map((r) => (
        <li key={r.id}>
          <Link href={`/portal/laporan/${r.id}`} className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--field)] p-4 transition hover:border-[var(--color-academic)]/50">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--color-navy)] text-white"><Sparkles size={17} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">{r.period === "semester" ? "Laporan semester" : "Laporan tengah semester"}{r.term ? ` · ${r.term}` : ""}</p>
              <p className="text-[12px] text-[var(--ink-2)]">Diterbitkan {fmtIso(r.created_at, { day: "numeric", month: "long", year: "numeric" })}</p>
            </div>
            <ChevronRight size={17} className="text-[var(--ink-2)]" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/* ───────────── bits ───────────── */
function Stat({ n, l }: { n: number | string; l: string }) {
  return (
    <div className="rounded-2xl bg-white/10 px-3 py-2 ring-1 ring-white/15">
      <b className="block text-[19px] leading-none font-bold" style={{ fontFamily: "var(--font-display)" }}>{n}</b>
      <span className="text-[11px] text-[var(--color-silver)]">{l}</span>
    </div>
  );
}
function Empty({ icon: I, title, body }: { icon: React.ComponentType<{ size?: number }>; title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--line)] p-8 text-center">
      <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-black/[.04] text-[var(--ink-2)] dark:bg-white/[.06]"><I size={20} /></div>
      <p className="mt-3 font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-[13px] text-[var(--ink-2)]">{body}</p>
    </div>
  );
}
function ErrorBox({ msg, retry }: { msg: string; retry: () => void }) {
  return (
    <div className="rounded-2xl border border-red-500/25 bg-red-500/[.06] p-4 text-sm">
      <p className="text-red-700 dark:text-red-300">{msg}</p>
      <button type="button" className="btn btn-sm mt-2" onClick={retry}><RefreshCw size={14} /> Coba lagi</button>
    </div>
  );
}
function Skeleton() {
  return <div className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-black/[.05] dark:bg-white/[.06]" />)}</div>;
}
