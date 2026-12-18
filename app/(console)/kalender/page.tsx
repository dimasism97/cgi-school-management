import { getMe } from "@/lib/data";
import { PageHeader } from "@/components/data/PageHeader";
import { NoAccess } from "@/components/data/NoAccess";
import { GlassLink } from "@/components/glass/GlassButton";
import { WeekGrid, type Sess, type CalTodo } from "@/components/calendar/WeekGrid";
import { CalFilters } from "@/components/calendar/CalFilters";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";

export const metadata = { title: "Kalender" };

const ymd = (d: Date) => d.toISOString().slice(0, 10);
function mondayOf(s?: string) {
  const todayJkt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const d = new Date(`${/^\d{4}-\d{2}-\d{2}$/.test(s ?? "") ? s : todayJkt}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow);
  return d;
}

export default async function Kalender({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { supabase, perms } = await getMe();
  if (!perms.jadwal?.read) return <NoAccess title="Kalender" />;
  const mon = mondayOf(sp.w);
  const next = new Date(mon); next.setUTCDate(mon.getUTCDate() + 7);
  const prev = new Date(mon); prev.setUTCDate(mon.getUTCDate() - 7);
  const from = `${ymd(mon)}T00:00:00+07:00`, to = `${ymd(next)}T00:00:00+07:00`;

  let q = supabase.from("sessions")
    .select("id, subject, kind, mode, status, attendance, starts_at, ends_at, venue_note, meeting_link, student_id, teacher_id, location_id, student:students(full_name, nickname), teacher:teachers(full_name), location:locations(name)")
    .gte("starts_at", from).lt("starts_at", to).is("deleted_at", null).order("starts_at");
  if (sp.t) q = q.eq("teacher_id", sp.t);
  if (sp.s) q = q.eq("student_id", sp.s);
  if (sp.l) q = q.eq("location_id", sp.l);
  const [{ data: sessions }, { data: conflicts }, { data: teachers }, { data: students }, { data: locations }, { data: todos }] = await Promise.all([
    q,
    supabase.rpc("session_conflicts", { p_from: from, p_to: to }),
    supabase.from("teachers").select("id, full_name").is("deleted_at", null).order("full_name"),
    supabase.from("students").select("id, full_name").is("deleted_at", null).order("full_name"),
    supabase.from("locations").select("id, name").is("deleted_at", null).order("name"),
    // personal, assigned and shared to-dos due this week (RLS decides what is visible)
    supabase.from("todos").select("id, title, due_date, due_time, done_at, important, shared, list_name").is("deleted_at", null)
      .gte("due_date", ymd(mon)).lt("due_date", ymd(next)).order("due_time", { nullsFirst: true }).limit(300),
  ]);
  const clash: Record<string, string[]> = {};
  ((conflicts ?? []) as { a: string; b: string; reason: string }[]).forEach((c) => {
    (clash[c.a] ??= []).push(c.reason); (clash[c.b] ??= []).push(c.reason);
  });
  const keep = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "w" && v) as [string, string][]).toString();
  const href = (d: Date) => `/kalender?w=${ymd(d)}${keep ? `&${keep}` : ""}`;
  const endLabel = new Date(next); endLabel.setUTCDate(endLabel.getUTCDate() - 1);
  const fmt = (d: Date) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" }).format(d);
  const nClash = Object.keys(clash).length;

  return (
    <div>
      <PageHeader title="Kalender" subtitle={`${fmt(mon)} – ${fmt(endLabel)} ${endLabel.getUTCFullYear()} · ${(sessions ?? []).length} sesi${nClash ? ` · ${nClash} sesi bentrok` : ""}`} icon="CalendarDays">
        <GlassLink href={href(prev)} icon title="Minggu sebelumnya"><ChevronLeft size={17} /></GlassLink>
        <GlassLink href={`/kalender${keep ? `?${keep}` : ""}`}>Minggu ini</GlassLink>
        <GlassLink href={href(next)} icon title="Minggu berikutnya"><ChevronRight size={17} /></GlassLink>
        {perms.jadwal.write && <GlassLink href="/jadwal/new?_return=/kalender" variant="primary"><Plus size={16} /> Sesi</GlassLink>}
      </PageHeader>
      <CalFilters teachers={teachers ?? []} students={students ?? []} locations={locations ?? []} />
      <WeekGrid monday={ymd(mon)} sessions={(sessions ?? []) as unknown as Sess[]} clash={clash} canWrite={!!perms.jadwal.write} todos={(todos ?? []) as CalTodo[]} />
    </div>
  );
}
