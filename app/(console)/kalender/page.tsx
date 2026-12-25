import { EmptyLine } from "@/components/data/EmptyState";
import { getMe } from "@/lib/data";
import { PageHeader } from "@/components/data/PageHeader";
import { GlassLink } from "@/components/glass/GlassButton";
import { WeekGrid, type Sess, type CalTodo } from "@/components/calendar/WeekGrid";
import { MonthGrid } from "@/components/calendar/MonthGrid";
import { YearGrid, type DayCount } from "@/components/calendar/YearGrid";
import { CalFilters } from "@/components/calendar/CalFilters";
import { CopyWeek } from "@/components/calendar/CopyWeek";
import { CalControls } from "@/components/calendar/CalControls";
import type { MiniSess } from "@/components/calendar/parts";
import { DaySheet } from "@/components/calendar/DaySheet";
import { ShareSchedule } from "@/components/schedule/ShareSchedule";
import { ROOM_EMBED } from "@/lib/rooms";
import { AGENDA_COLS, type AgendaItem } from "@/lib/agenda";
import { ChevronLeft, ChevronRight, Plus, CalendarPlus } from "lucide-react";
import { addDays, isYmd, jktToday, rangeOf, shift, titleOf, type CalAgenda, type CalSrc, type CalView } from "@/lib/calendar";

export const metadata = { title: "Kalender" };

export default async function Kalender({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { supabase, perms } = await getMe();
  const canSessions = !!perms.jadwal?.read;
  const view: CalView = sp.v === "bulan" || sp.v === "tahun" ? sp.v : "minggu";
  // Umum = sessions (if allowed) + meetings/agenda + school events; To Do = tasks only
  const src: CalSrc = sp.src === "umum" || sp.src === "todo" ? sp.src : "semua";
  const showAgenda = src !== "todo", showSessions = canSessions && showAgenda, showTodos = src !== "umum";
  const today = jktToday();
  const anchor = isYmd(sp.d) ? sp.d : isYmd(sp.w) ? sp.w : today;
  const last12 = view === "tahun" && sp.r === "12";
  const { from, to } = rangeOf(view, anchor, last12);
  const fromTs = `${from}T00:00:00+07:00`, toTs = `${addDays(to, 1)}T00:00:00+07:00`;

  // query string kept across navigation (filters, view, source), minus the date
  const keep = new URLSearchParams(Object.entries(sp).filter(([k, v]) => !["d", "w", "salin", "all", "hari", "agenda", "jam"].includes(k) && v) as [string, string][]).toString();
  const href = (d: string) => `/kalender?${keep}${keep ? "&" : ""}d=${d}`;
  const prevHref = href(shift(view, anchor, -1)), nextHref = href(shift(view, anchor, 1));
  const nowLabel = view === "minggu" ? "Minggu ini" : view === "bulan" ? "Bulan ini" : "Tahun ini";

  const header = (subtitle: string, filterBar: React.ReactNode, copy?: React.ReactNode) => (
    <>
      <PageHeader title="Kalender" subtitle={subtitle} context={subtitle} icon="CalendarDays">
        <GlassLink href={prevHref} icon title="Sebelumnya"><ChevronLeft size={17} /></GlassLink>
        <GlassLink href={`/kalender${keep ? `?${keep}` : ""}`}>{nowLabel}</GlassLink>
        <GlassLink href={nextHref} icon title="Berikutnya"><ChevronRight size={17} /></GlassLink>
        {showAgenda && <GlassLink href={`${href(anchor)}&hari=${from <= today && today <= to ? today : anchor}&agenda=new`} variant={showSessions && perms.jadwal?.write ? undefined : "primary"} className={view === "tahun" ? undefined : "max-sm:hidden"}><CalendarPlus size={16} /> Agenda</GlassLink>}
        {canSessions && <ShareSchedule pickScope anchor={anchor} range={view === "bulan" ? "bulan" : "minggu"}
          scope={sp.s ? { kind: "siswa", id: sp.s } : sp.t ? { kind: "pendidik", id: sp.t } : undefined} />}
        {copy}
        {showSessions && perms.jadwal?.write && <GlassLink href="/jadwal/new?_return=/kalender" variant="primary" className={view === "minggu" ? "max-sm:hidden" : undefined /* the day card has its own */}><Plus size={16} /> Sesi</GlassLink>}
      </PageHeader>
      <div className="mb-[var(--sp-gap)]">
        <CalControls view={view} src={src} canSessions last12={last12} />
        {filterBar}
      </div>
    </>
  );
  const filters = async () => {
    if (!showSessions) return null;
    const [{ data: teachers }, { data: students }, { data: locations }] = await Promise.all([
      supabase.from("teachers").select("id, full_name").is("deleted_at", null).order("full_name"),
      supabase.from("students").select("id, full_name").is("deleted_at", null).order("full_name"),
      supabase.from("locations").select("id, name").is("deleted_at", null).order("name"),
    ]);
    return <CalFilters teachers={teachers ?? []} students={students ?? []} locations={locations ?? []} />;
  };

  // ── year: one aggregated RPC ──
  if (view === "tahun") {
    const [{ data: counts, error }, filterBar] = await Promise.all([
      supabase.rpc("calendar_day_counts", { p_from: from, p_to: to, p_teacher: sp.t || null, p_student: sp.s || null, p_location: sp.l || null, p_sessions: showAgenda, p_todos: showTodos }),
      filters(),
    ]);
    const rows = (counts ?? []) as DayCount[];
    const n = rows.reduce((a, c) => a + (showSessions ? c.sessions : showAgenda ? c.agenda : c.todos), 0);
    return (
      <div>
        {header(`${titleOf(view, anchor, last12)} · ${n} ${showSessions ? "sesi" : showAgenda ? "agenda" : "tugas"}${error ? " · gagal memuat ringkasan" : ""}`, filterBar)}
        <YearGrid from={from} today={today} counts={rows} showSessions={showAgenda} showTodos={showTodos} qs={keep} prevHref={prevHref} nextHref={nextHref} />
        <DaySheet />
      </div>
    );
  }

  // ── week / month: items in range ──
  const agendaQ = async (): Promise<CalAgenda[]> => {
    if (!showAgenda) return [];
    const [lc, ex] = await Promise.all([
      perms.lokasi?.read ? supabase.from("lc_events").select("id, title, theme, event_date").is("deleted_at", null).gte("event_date", from).lte("event_date", to).limit(200) : Promise.resolve({ data: [] }),
      perms.ujian?.read ? supabase.from("exams").select("id, name, entry_deadline, exam_start").is("deleted_at", null)
        .or(`and(entry_deadline.gte.${from},entry_deadline.lte.${to}),and(exam_start.gte.${from},exam_start.lte.${to})`).limit(200) : Promise.resolve({ data: [] }),
    ]);
    const out: CalAgenda[] = [];
    for (const e of (lc.data ?? []) as { id: string; title: string | null; theme: string | null; event_date: string }[])
      out.push({ id: `lc-${e.id}`, date: e.event_date, title: e.title || e.theme || "Learning Center Day", kind: "lc", href: `/lc-day/${e.id}` });
    for (const e of (ex.data ?? []) as { id: string; name: string; entry_deadline: string | null; exam_start: string | null }[]) {
      if (e.entry_deadline && e.entry_deadline >= from && e.entry_deadline <= to) out.push({ id: `dl-${e.id}`, date: e.entry_deadline, title: e.name, kind: "deadline", href: `/ujian/${e.id}` });
      if (e.exam_start && e.exam_start >= from && e.exam_start <= to) out.push({ id: `ex-${e.id}`, date: e.exam_start, title: e.name, kind: "ujian", href: `/ujian/${e.id}` });
    }
    return out;
  };
  // meetings & agenda items (RLS: own, shared with all staff, or where I'm an attendee)
  const meetQ = showAgenda
    ? supabase.from("agenda_items").select(AGENDA_COLS).is("deleted_at", null).gte("starts_at", fromTs).lt("starts_at", toTs).order("starts_at").limit(500)
    : Promise.resolve({ data: [] });
  const todosQ = showTodos
    // personal, assigned and shared to-dos (RLS decides what is visible)
    ? supabase.from("todos").select("id, title, due_date, due_time, done_at, important, shared, list_name").is("deleted_at", null)
      .gte("due_date", from).lte("due_date", to).order("due_time", { nullsFirst: true }).limit(view === "bulan" ? 800 : 300)
    : Promise.resolve({ data: [] });

  if (view === "bulan") {
    let mq = supabase.from("sessions").select("id, subject, mode, status, starts_at, student:students(full_name, nickname)")
      .gte("starts_at", fromTs).lt("starts_at", toTs).is("deleted_at", null).order("starts_at").limit(2000);
    if (sp.t) mq = mq.eq("teacher_id", sp.t);
    if (sp.s) mq = mq.eq("student_id", sp.s);
    if (sp.l) mq = mq.eq("location_id", sp.l);
    const sessQ = showSessions ? mq : Promise.resolve({ data: [] });
    const [{ data: sessions }, { data: todos }, agenda, { data: meetings }, filterBar] = await Promise.all([sessQ, todosQ, agendaQ(), meetQ, filters()]);
    const ns = (sessions ?? []).length, nt = (todos ?? []).filter((t) => !(t as CalTodo).done_at).length, nm = (meetings ?? []).length;
    return (
      <div>
        {header([titleOf(view, anchor), showSessions && `${ns} sesi`, showAgenda && nm && `${nm} agenda`, showTodos && `${nt} tugas terbuka`].filter(Boolean).join(" · "), filterBar)}
        <MonthGrid anchor={anchor} from={from} today={today} sessions={(sessions ?? []) as unknown as MiniSess[]} todos={(todos ?? []) as CalTodo[]} agenda={agenda}
          meetings={(meetings ?? []) as AgendaItem[]} showAgenda={showAgenda}
          showSessions={showSessions} showTodos={showTodos} canWrite={!!perms.jadwal?.write} qs={keep} prevHref={prevHref} nextHref={nextHref} />
        <DaySheet />
      </div>
    );
  }

  let wq = supabase.from("sessions")
    .select(`id, subject, kind, mode, status, attendance, starts_at, ends_at, venue_note, meeting_link, student_id, teacher_id, location_id, student:students(full_name, nickname), teacher:teachers(full_name), location:locations(name)${perms.lokasi?.read ? `, ${ROOM_EMBED}` : ""}`)
    .gte("starts_at", fromTs).lt("starts_at", toTs).is("deleted_at", null).order("starts_at");
  if (sp.t) wq = wq.eq("teacher_id", sp.t);
  if (sp.s) wq = wq.eq("student_id", sp.s);
  if (sp.l) wq = wq.eq("location_id", sp.l);
  const sessQ = showSessions ? wq : Promise.resolve({ data: [] });
  const [{ data: sessions }, { data: conflicts }, { data: todos }, agenda, { data: meetings }, filterBar] = await Promise.all([
    sessQ,
    showSessions ? supabase.rpc("session_conflicts", { p_from: fromTs, p_to: toTs }) : Promise.resolve({ data: [] }),
    todosQ, agendaQ(), meetQ, filters(),
  ]);
  const clash: Record<string, string[]> = {};
  ((conflicts ?? []) as { a: string; b: string; reason: string }[]).forEach((c) => {
    (clash[c.a] ??= []).push(c.reason); (clash[c.b] ??= []).push(c.reason);
  });
  const one = ((sessions ?? []) as unknown as Sess[])[0];
  const filterText = [sp.s && (one?.student?.full_name ?? "satu siswa"), sp.t && (one?.teacher?.full_name ?? "satu pendidik"), sp.l && (one?.location?.name ?? "satu lokasi")].filter(Boolean).join(", ") || null;
  const nClash = Object.keys(clash).length;
  // an empty week: last week is the quickest way to fill it
  const bare = showSessions && !!perms.jadwal?.write && !!sessions && !sessions.length;
  let last = 0;
  if (bare) {
    let q = supabase.from("sessions").select("id", { count: "exact", head: true }).gte("starts_at", `${addDays(from, -7)}T00:00:00+07:00`).lt("starts_at", fromTs).neq("status", "batal").is("deleted_at", null);
    if (sp.t) q = q.eq("teacher_id", sp.t);
    if (sp.s) q = q.eq("student_id", sp.s);
    if (sp.l) q = q.eq("location_id", sp.l);
    last = (await q).count ?? 0;
  }
  const add = { label: "Tambah sesi", icon: "Plus", href: `/jadwal/new?starts_at=${from}T09:00&ends_at=${from}T10:00${sp.s ? `&student_id=${sp.s}` : ""}${sp.t ? `&teacher_id=${sp.t}` : ""}&_return=${encodeURIComponent(href(from))}` };
  const nt = (todos ?? []).filter((t) => !(t as CalTodo).done_at).length;
  return (
    <div>
      {header([titleOf(view, anchor), showSessions && `${(sessions ?? []).length} sesi`, showAgenda && (meetings ?? []).length && `${(meetings ?? []).length} agenda`, nClash && `${nClash} sesi bentrok`, showTodos && `${nt} tugas terbuka`].filter(Boolean).join(" · "), filterBar,
        showSessions && perms.jadwal?.write ? <CopyWeek monday={from} filters={{ t: sp.t, s: sp.s, l: sp.l }} filterText={filterText} /> : null)}
      {bare && (
        <div className="glass mb-[var(--sp-gap)] rounded-[24px] p-[var(--sp-card)]">
          <EmptyLine className="lg:!flex-row lg:items-center lg:justify-between lg:[&>div]:flex-nowrap lg:[&>div]:shrink-0" text={<><b className="text-[var(--ink)]">Belum ada sesi di minggu ini.</b> {last ? `Minggu lalu ada ${last} sesi${filterText ? " dengan filter yang sama" : ""}, bisa disalin ke sini.` : "Tambah satu sesi, atau impor jadwalnya dari Excel."}</>}
            action={last ? { label: "Salin dari minggu lalu", icon: "CopyPlus", href: `${href(addDays(from, -7))}&salin=1` } : add} second={last ? add : { label: "Impor dari Excel", icon: "Upload", href: "/jadwal/impor" }} />
        </div>
      )}
      <WeekGrid monday={from} sessions={(sessions ?? []) as unknown as Sess[]} clash={clash} canWrite={!!perms.jadwal?.write}
        todos={(todos ?? []) as CalTodo[]} agenda={agenda} meetings={(meetings ?? []) as AgendaItem[]} showAgenda={showAgenda} showSessions={showSessions} showTodos={showTodos} />
      <DaySheet />
    </div>
  );
}
