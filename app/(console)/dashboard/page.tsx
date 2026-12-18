import Link from "next/link";
import { getMe } from "@/lib/data";
import { jam, tgl } from "@/lib/format";
import { PageHeader } from "@/components/data/PageHeader";
import { Kpi, Bars, Split } from "@/components/dash/Widgets";
import { Chip } from "@/components/glass/Chip";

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
  const modeLabel = { online: "Full Online", hybrid: "Hybrid", onsite: "Full Onsite", "-": "Belum diisi" };
  return (
    <div>
      <PageHeader title={`${greet}, ${first}`} subtitle={`${tgl(todayIso)} · CGI School Management System`} icon="LayoutDashboard" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {s.students_active !== undefined && <Kpi i={0} label="Siswa aktif" value={s.students_active} icon="GraduationCap" href="/siswa" />}
        {s.leads_open !== undefined && <Kpi i={1} label="Calon siswa" value={s.leads_open} icon="UserPlus" href="/papan-ppdb" hint={`${s.followups_due ?? 0} perlu follow-up`} tone="gold" />}
        {s.sessions_week !== undefined && <Kpi i={2} label="Sesi minggu ini" value={s.sessions_week} icon="CalendarClock" href="/kalender" hint={s.conflicts_week ? `${s.conflicts_week} bentrok jadwal!` : "Tidak ada bentrok"} tone={s.conflicts_week ? "red" : "navy"} />}
        {s.attendance_rate_30d !== undefined && <Kpi i={3} label="Kehadiran 30 hari" value={Number(s.attendance_rate_30d ?? 0)} icon="CheckCheck" hint="% sesi hadir" tone="green" />}
        {s.receivable !== undefined && <Kpi i={4} label="Piutang" value={Number(s.receivable)} money icon="ReceiptText" href="/tagihan?f_status=belum" hint={`Jatuh tempo: Rp${Number(s.overdue ?? 0).toLocaleString("id-ID")}`} tone={Number(s.overdue) > 0 ? "red" : "navy"} />}
        {s.cash_balance !== undefined && <Kpi i={5} label="Saldo kas & bank" value={Number(s.cash_balance)} money icon="Landmark" href="/kas" tone="gold" />}
        {s.complaints_open !== undefined && s.receivable === undefined && <Kpi i={5} label="Keluhan terbuka" value={s.complaints_open} icon="MessageSquareWarning" href="/keluhan" tone={s.complaints_open ? "red" : "green"} />}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="glass rounded-[24px] p-5 lg:col-span-2">
          <div className="flex items-center justify-between"><h2 className="font-bold" style={{ fontFamily: "var(--font-display)" }}>Jadwal hari ini</h2><Link href="/kalender" className="text-sm text-[var(--color-navy-2)] dark:text-[var(--color-academic)]">Kalender →</Link></div>
          <ul className="mt-3 divide-y divide-[var(--line)]">
            {(today ?? []).length === 0 && <li className="py-8 text-center text-sm text-[var(--ink-2)]">Tidak ada sesi hari ini.</li>}
            {(today as unknown as { id: string; subject: string; starts_at: string; ends_at: string; mode: string; status: string; student: { full_name: string } | null; teacher: { full_name: string } | null }[] ?? []).map((x) => (
              <li key={x.id}><Link href={`/jadwal/${x.id}`} className="flex items-center gap-3 py-2.5 transition hover:translate-x-1">
                <span className="w-24 shrink-0 text-sm font-semibold tabular-nums">{jam(x.starts_at)}–{jam(x.ends_at)}</span>
                <span className="min-w-0 flex-1 truncate text-sm"><b>{x.subject ?? "Sesi"}</b> · {x.student?.full_name ?? "-"} <span className="text-[var(--ink-2)]">bersama {x.teacher?.full_name ?? "-"}</span></span>
                <Chip value={x.mode === "online" ? "terjadwal" : "lead"} label={x.mode === "online" ? "Online" : "Tatap muka"} />
              </Link></li>
            ))}
          </ul>
        </section>
        <section className="glass rounded-[24px] p-5">
          <h2 className="font-bold" style={{ fontFamily: "var(--font-display)" }}>Siswa per mode belajar</h2>
          <div className="mt-4"><Split data={s.students_by_mode ?? {}} labels={modeLabel} /></div>
          <h3 className="mt-6 font-bold" style={{ fontFamily: "var(--font-display)" }}>Per fase</h3>
          <div className="mt-3"><Split data={s.students_by_phase ?? {}} /></div>
        </section>
        {s.cashflow_6m && (
          <section className="glass rounded-[24px] p-5 lg:col-span-2">
            <div className="flex items-center justify-between"><h2 className="font-bold" style={{ fontFamily: "var(--font-display)" }}>Arus kas 6 bulan</h2>
              <span className="flex gap-3 text-xs text-[var(--ink-2)]"><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[var(--color-navy)]" />Masuk</span><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[var(--color-gold)]" />Keluar</span></span></div>
            <Bars data={s.cashflow_6m} />
          </section>
        )}
        <section className="glass rounded-[24px] p-5">
          <h2 className="font-bold" style={{ fontFamily: "var(--font-display)" }}>Perlu tindakan</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {(follow ?? []).map((l: { id: string; child_name: string | null; parent_name: string; next_followup: string; stage: string }) => (
              <li key={l.id}><Link href={`/ppdb/${l.id}`} className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-white/40 dark:hover:bg-white/5">
                <span className="truncate">Follow-up {l.child_name ?? l.parent_name}</span><span className="shrink-0 text-xs text-[var(--ink-2)]">{tgl(l.next_followup)}</span></Link></li>
            ))}
            {(s.exams_upcoming ?? []).map((e) => (
              <li key={e.id}><Link href={`/ujian/${e.id}`} className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-white/40 dark:hover:bg-white/5">
                <span className="truncate">Ujian: {e.name}</span><span className="shrink-0 text-xs text-[var(--ink-2)]">tenggat {tgl(e.entry_deadline)}</span></Link></li>
            ))}
            {!!s.complaints_open && <li><Link href="/keluhan" className="block rounded-xl px-2 py-1.5 text-red-600 hover:bg-white/40">{s.complaints_open} keluhan belum selesai</Link></li>}
            {!(follow ?? []).length && !(s.exams_upcoming ?? []).length && !s.complaints_open && <li className="py-6 text-center text-[var(--ink-2)]">Semua beres ✓</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}
