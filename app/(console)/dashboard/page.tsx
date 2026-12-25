import Link from "next/link";
import { getMe } from "@/lib/data";
import { jam, rupiahShort, tgl } from "@/lib/format";
import { PageHeader } from "@/components/data/PageHeader";
import { Kpi, Bars, Split, NextUp } from "@/components/dash/Widgets";
import { Chip } from "@/components/glass/Chip";
import { Icon } from "@/components/glass/Icon";
import { EmptyLine } from "@/components/data/EmptyState";
import { FirstSteps } from "@/components/dash/FirstSteps";

export const metadata = { title: "Dashboard" };

type Stats = Record<string, unknown> & {
  students_active?: number; students_by_mode?: Record<string, number>; students_by_phase?: Record<string, number>;
  leads_open?: number; followups_due?: number; leads_by_stage?: Record<string, number>;
  sessions_week?: number; attendance_rate_30d?: number | null; conflicts_week?: number;
  receivable?: number; overdue?: number; cash_balance?: number; income_month?: number; expense_month?: number;
  cashflow_6m?: { m: string; masuk: number | null; keluar: number | null }[];
  exams_upcoming?: { id: string; name: string; entry_deadline: string | null; exam_start: string | null }[];
  complaints_open?: number;
};

export default async function Dashboard() {
  const { supabase, profile, perms } = await getMe();
  const { data } = await supabase.rpc("dashboard_stats");
  const s = (data ?? {}) as Stats;
  const now = new Date();
  const dayStart = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Jakarta" })); dayStart.setHours(0, 0, 0, 0);
  const startUtc = new Date(dayStart.getTime() - 7 * 36e5 + (now.getTimezoneOffset() + 420) * 6e4 * 0);
  const todayIso = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(now);
  const [{ data: today }, { data: follow }] = await Promise.all([
    perms.jadwal?.read ? supabase.from("sessions").select("id, subject, starts_at, ends_at, mode, status, student:students(full_name), teacher:teachers(full_name)")
      .gte("starts_at", `${todayIso}T00:00:00+07:00`).lt("starts_at", `${todayIso}T23:59:59+07:00`).is("deleted_at", null).order("starts_at").limit(12) : Promise.resolve({ data: [] }),
    perms.ppdb?.read ? supabase.from("leads").select("id, child_name, parent_name, next_followup, stage").lte("next_followup", todayIso).not("stage", "in", "(aktif,batal)").is("deleted_at", null).order("next_followup").limit(6) : Promise.resolve({ data: [] }),
  ]);
  void startUtc;
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }).format(now));
  const greet = hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam";
  const first = profile.full_name.split(" ")[0].replace(",", "");
  // KPI order follows the role: finance people see money first, academics see sessions first
  type K = { key: string; props: Parameters<typeof Kpi>[0] };
  const kpis: K[] = [];
  if (s.students_active !== undefined) kpis.push({ key: "siswa", props: { label: "Siswa aktif", value: s.students_active, icon: "GraduationCap", href: "/siswa?f_status=aktif" } });
  if (s.leads_open !== undefined) kpis.push({ key: "ppdb", props: { label: "Calon siswa", value: s.leads_open, icon: "UserPlus", href: "/papan-ppdb", hint: `${s.followups_due ?? 0} perlu follow-up`, tone: "gold" } });
  if (s.sessions_week !== undefined) kpis.push({ key: "sesi", props: { label: "Sesi minggu ini", value: s.sessions_week, icon: "CalendarClock", href: "/kalender", hint: s.conflicts_week ? `${s.conflicts_week} bentrok jadwal!` : "Tidak ada bentrok", tone: s.conflicts_week ? "red" : "navy" } });
  if (s.attendance_rate_30d !== undefined) kpis.push({ key: "hadir", props: { label: "Kehadiran 30 hari", value: s.attendance_rate_30d === null ? null : Number(s.attendance_rate_30d), unit: "%", icon: "CheckCheck", href: "/jadwal?f_attendance=alpa", hint: s.attendance_rate_30d === null ? "Belum ada absensi" : "Lihat yang alpa", tone: "green" } });
  if (s.receivable !== undefined) kpis.push({ key: "piutang", props: { label: "Piutang", value: Number(s.receivable), money: true, icon: "ReceiptText", href: "/tagihan?f_status=belum", hint: Number(s.overdue) > 0 ? `${rupiahShort(s.overdue)} lewat tempo` : "Tidak ada yang lewat tempo", tone: Number(s.overdue) > 0 ? "red" : "navy" } });
  if (s.cash_balance !== undefined) kpis.push({ key: "kas", props: { label: "Saldo kas & bank", value: Number(s.cash_balance), money: true, icon: "Landmark", href: "/kas", tone: "gold" } });
  if (s.complaints_open !== undefined && s.receivable === undefined) kpis.push({ key: "keluhan", props: { label: "Keluhan terbuka", value: s.complaints_open, icon: "MessageSquareWarning", href: "/keluhan", tone: s.complaints_open ? "red" : "green" } });
  const ROLE_ORDER: Record<string, string[]> = {
    admin_keuangan: ["piutang", "kas", "siswa", "ppdb", "sesi", "hadir"],
    manager: ["piutang", "kas", "siswa", "ppdb", "sesi", "hadir"],
    akademik: ["sesi", "hadir", "siswa", "keluhan", "ppdb"],
    admin_akademik: ["sesi", "hadir", "siswa", "ppdb", "keluhan"],
    operasional: ["ppdb", "sesi", "siswa", "keluhan", "hadir"],
  };
  const ro = ROLE_ORDER[profile.role] ?? [];
  const order = (k: string) => (ro.includes(k) ? ro.indexOf(k) : 50);
  const modeLabel = { online: "Full Online", hybrid: "Hybrid", onsite: "Full Onsite", "-": "Belum diisi" };
  return (
    <div>
      <PageHeader dock="Dashboard" title={`${greet}, ${first}`} subtitle={`${new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", weekday: "long" }).format(now)}, ${tgl(todayIso)}`} icon="LayoutDashboard" />
      {/* Hari ini: what needs attention right now */}
      <div className="no-scrollbar sp-bleed -mt-1 flex snap-x scroll-px-[var(--sp-page)] gap-2 overflow-x-auto pt-1 pb-[var(--sp-gap)] [mask-image:linear-gradient(to_right,transparent,#000_12px,#000_calc(100%-28px),transparent)]">
        {perms.jadwal?.read && <div className="glass flex max-w-[85%] shrink-0 snap-start items-center rounded-full px-4 py-2.5 sm:max-w-none sm:flex-1"><NextUp sessions={(today ?? []) as never} /></div>}
        {!!s.followups_due && <Link href="/papan-ppdb" className="lift glass shrink-0 snap-start rounded-full px-4 py-2.5 text-sm"><b>{s.followups_due}</b> follow-up PPDB jatuh tempo</Link>}
        {Number(s.overdue) > 0 && <Link href="/tagihan?f_status=belum" className="lift glass shrink-0 snap-start rounded-full px-4 py-2.5 text-sm text-red-600"><b>{rupiahShort(s.overdue)}</b> tagihan lewat jatuh tempo</Link>}
        {!!s.conflicts_week && <Link href="/kalender" className="lift glass shrink-0 snap-start rounded-full px-4 py-2.5 text-sm text-red-600"><b>{s.conflicts_week}</b> jadwal bentrok minggu ini</Link>}
        <Link href="/ringkasan" className="lift glass flex shrink-0 snap-start items-center gap-1.5 rounded-full px-4 py-2.5 text-sm"><Icon name="ClipboardList" size={15} /> Laporan ringkasan minggu ini →</Link>
      </div>
      {(s.students_active ?? 99) < 3 && <FirstSteps />}
      <div className="sp-cards grid-cols-2 md:grid-cols-3">
        {kpis.sort((a, b) => order(a.key) - order(b.key)).map((k, i) => <Kpi key={k.key} i={i} {...k.props} />)}
      </div>
      <div className="sp-stack mt-[var(--sp-sec)]">
        {/* today */}
        <section className="sec">
          <div className="sec-head"><h2 className="sec-title">Hari ini</h2></div>
        <div className="sp-cols lg:grid-cols-3">
          <section className="card glass lg:col-span-2">
            <div className="card-head"><h3 className="card-title">Jadwal</h3><Link href="/kalender" className="shrink-0 text-sm text-[var(--color-navy-2)] dark:text-[var(--color-academic)]">Kalender →</Link></div>
            <ul className="-my-[var(--sp-row)] divide-y divide-[var(--line)]">
              {(today ?? []).length === 0 && <li className="py-[var(--sp-row)]"><EmptyLine text="Tidak ada sesi hari ini."
                action={perms.jadwal?.write ? { label: "Tambah sesi", icon: "Plus", href: `/jadwal/new?starts_at=${todayIso}T09:00&ends_at=${todayIso}T10:00&_return=/dashboard` } : null}
                second={{ label: "Lihat minggu ini", icon: "CalendarDays", href: "/kalender" }} /></li>}
              {(today as unknown as { id: string; subject: string; starts_at: string; ends_at: string; mode: string; status: string; student: { full_name: string } | null; teacher: { full_name: string } | null }[] ?? []).map((x) => (
                <li key={x.id}><Link href={`/jadwal/${x.id}`} className="flex items-center gap-3 py-[var(--sp-row)] transition hover:translate-x-1">
                  <span className="shrink-0 text-[13px] leading-snug font-semibold tabular-nums sm:w-24 sm:text-sm">
                    {jam(x.starts_at)}<span className="max-sm:hidden">–{jam(x.ends_at)}</span>
                    <span className="block font-normal text-[var(--ink-2)] sm:hidden">{jam(x.ends_at)}</span>
                  </span>
                  {/* phones: two lines, so subject and student aren't cut off by the teacher's name */}
                  <span className="min-w-0 flex-1 text-sm sm:truncate">
                    <span className="block truncate sm:inline"><b>{x.subject ?? "Sesi"}</b> · {x.student?.full_name ?? "-"} </span>
                    <span className="block truncate text-xs text-[var(--ink-2)] sm:inline sm:text-sm">bersama {x.teacher?.full_name ?? "-"}</span>
                  </span>
                  <Chip value={x.mode === "online" ? "terjadwal" : "lead"} label={x.mode === "online" ? "Online" : "Tatap muka"} />
                </Link></li>
              ))}
            </ul>
          </section>
          <section className="card glass">
            <div className="card-head"><h3 className="card-title">Perlu tindakan</h3></div>
            <ul className="-my-[var(--sp-row)] divide-y divide-[var(--line)] text-sm">
              {(follow ?? []).map((l: { id: string; child_name: string | null; parent_name: string; next_followup: string; stage: string }) => (
                <li key={l.id}><Link href={`/ppdb/${l.id}`} className="flex items-center justify-between gap-2 py-[var(--sp-row)] transition hover:translate-x-1">
                  <span className="truncate">Follow-up {l.child_name ?? l.parent_name}</span><span className="shrink-0 text-xs text-[var(--ink-2)]">{tgl(l.next_followup)}</span></Link></li>
              ))}
              {(s.exams_upcoming ?? []).map((e) => (
                <li key={e.id}><Link href={`/ujian/${e.id}`} className="flex items-center justify-between gap-2 py-[var(--sp-row)] transition hover:translate-x-1">
                  <span className="truncate">Ujian: {e.name}</span><span className="shrink-0 text-xs text-[var(--ink-2)]">tenggat {tgl(e.entry_deadline)}</span></Link></li>
              ))}
              {!!s.complaints_open && <li><Link href="/keluhan" className="block py-[var(--sp-row)] text-red-600 transition hover:translate-x-1">{s.complaints_open} keluhan belum selesai</Link></li>}
              {!(follow ?? []).length && !(s.exams_upcoming ?? []).length && !s.complaints_open && <li className="py-[var(--sp-row)]"><EmptyLine text="Tidak ada yang menunggu. Mau catat tugas untuk hari ini?" action={{ label: "Tambah tugas", icon: "Plus", href: "/todo?l=hari-ini&tambah=1" }} /></li>}
            </ul>
          </section>
        </div>
        </section>
        {/* the figures behind it */}
        <section className="sec">
          <div className="sec-head"><h2 className="sec-title">{s.cashflow_6m ? "Keuangan & siswa" : "Siswa"}</h2></div>
        <div className="sp-cols lg:grid-cols-3 lg:[&>:only-child]:col-span-3">
          {s.cashflow_6m && (
            <section className="card glass lg:col-span-2">
              <div className="card-head"><h3 className="card-title">Arus kas 6 bulan</h3>
                <span className="flex gap-3 text-xs text-[var(--ink-2)]"><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[var(--color-navy)] dark:bg-[var(--color-academic)]" />Masuk</span><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[var(--color-gold)]" />Keluar</span></span></div>
              <Bars data={s.cashflow_6m} canAdd={!!perms.keuangan?.write} />
            </section>
          )}
          <section className="card glass">
            <div className="card-head"><h3 className="card-title">Siswa per mode belajar</h3></div>
            <Split data={s.students_by_mode ?? {}} labels={modeLabel} empty="Muncul setelah ada siswa aktif." />
            <h3 className="card-title mt-[var(--sp-part)] mb-[var(--sp-head)]">Siswa per fase</h3>
            <Split data={s.students_by_phase ?? {}} empty="Muncul setelah ada siswa aktif." />
          </section>
        </div>
        </section>
      </div>
    </div>
  );
}
