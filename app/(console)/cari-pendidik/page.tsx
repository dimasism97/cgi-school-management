import Link from "next/link";
import { CalendarDays, Check, HelpCircle, Plus, X } from "lucide-react";
import { getMe } from "@/lib/data";
import { PageHeader } from "@/components/data/PageHeader";
import { NoAccess } from "@/components/data/NoAccess";
import { Avatar } from "@/components/files/Avatar";
import { StifinBadge } from "@/components/stifin/StifinBadge";
import { WaIcon } from "@/components/contact/WaIcon";
import { waLink } from "@/lib/wa";
import { EmptyLine, EmptyState } from "@/components/data/EmptyState";
import { emptyFor } from "@/lib/empty";
import { FindForm, type FindStudent } from "@/components/teachers/FindForm";
import { matchTeachers, weeklyDates, type Match, type MatchSession, type MatchTeacher, type Want } from "@/lib/match";
import { DAY_NAMES, gridText, cleanGrid } from "@/lib/availability";
import { pairingTip } from "@/lib/stifin";
import { addDays, fmtDay, isYmd, jktToday } from "@/lib/calendar";
import { rupiah } from "@/lib/format";

export const metadata = { title: "Cari Pendidik" };

type Student = FindStudent & { nickname: string | null; stifin_type: string | null; location_id: string | null };

export default async function CariPendidik({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { supabase, perms } = await getMe();
  if (!perms.pendidik?.read) return <NoAccess title="Cari Pendidik" />;
  const today = jktToday(), from = addDays(today, 1);
  const day = /^[1-7]$/.test(sp.hari ?? "") ? Number(sp.hari) : undefined;
  const hm = /^([01]\d|2[0-3]):[0-5]\d$/.test(sp.jam ?? "") ? sp.jam! : "09:00";
  const start = Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3));
  const len = Math.min(240, Math.max(30, Number(sp.lama) || 60)), weeks = Math.min(26, Math.max(1, Number(sp.minggu) || 4));
  const dates = day ? weeklyDates(isYmd(sp.mulai) ? sp.mulai : from, day, weeks) : [];
  const w0 = dates[0] ?? from, w1 = [addDays(w0, 28), dates.length ? addDays(dates[dates.length - 1], 1) : ""].sort().pop()!;
  const canSess = !!perms.jadwal?.read, uuid = /^[0-9a-f-]{36}$/i.test(sp.siswa ?? "") ? sp.siswa! : null;
  const [t, st, ss, kn] = await Promise.all([
    supabase.from("teachers").select("id, full_name, photo_path, status, phone, subjects, levels, teaching_modes, city, rate_per_hour, stifin_type, stifin_drive, availability, availability_grid")
      .is("deleted_at", null).in("status", ["aktif", "calon"]).order("full_name").limit(500),
    perms.siswa?.read ? supabase.from("students").select("id, full_name, nickname, phase, learning_mode, city, stifin_type, location_id").is("deleted_at", null).in("status", ["aktif", "calon"]).order("full_name").limit(1000) : Promise.resolve({ data: [] }),
    canSess ? supabase.from("sessions").select("teacher_id, student_id, starts_at, ends_at").is("deleted_at", null).neq("status", "batal").not("teacher_id", "is", null)
      .gte("starts_at", `${w0}T00:00:00+07:00`).lt("starts_at", `${w1}T00:00:00+07:00`).limit(5000) : Promise.resolve({ data: [] }),
    canSess && uuid ? supabase.from("sessions").select("teacher_id").eq("student_id", uuid).is("deleted_at", null).not("teacher_id", "is", null).order("starts_at", { ascending: false }).limit(200) : Promise.resolve({ data: [] }),
  ]);
  const students = (st.data ?? []) as Student[];
  const s = students.find((x) => x.id === uuid) ?? null;
  const want: Want = { subject: sp.mapel || undefined, phase: sp.fase || undefined, mode: sp.mode === "online" || sp.mode === "onsite" ? sp.mode : undefined, city: sp.kota || undefined, day, start: day ? start : undefined, len, dates };
  const sessions = (ss.data ?? []) as MatchSession[];
  const month = sessions.filter((x) => x.starts_at < new Date(Date.parse(`${addDays(w0, 28)}T00:00:00+07:00`)).toISOString());
  const known = new Set(((kn.data ?? []) as { teacher_id: string }[]).map((x) => x.teacher_id));
  const hours = new Map(matchTeachers((t.data ?? []) as MatchTeacher[], month, want, known).map((m) => [m.t.id, m.hours]));
  const all = matchTeachers((t.data ?? []) as MatchTeacher[], sessions, want, known).map((m) => ({ ...m, hours: hours.get(m.t.id) ?? 0 }));
  const asked = !!(want.subject || want.phase || want.mode || want.day);
  const yes = asked ? all.filter((m) => m.fits) : all, no = asked ? all.filter((m) => !m.fits) : [];
  const end = `${String(Math.floor((start + len) / 60)).padStart(2, "0")}:${String((start + len) % 60).padStart(2, "0")}`;
  const back = `/cari-pendidik?${new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][])}`;
  const sessHref = (m: Match) => {
    const p = new URLSearchParams({ teacher_id: m.t.id });
    if (s) p.set("student_id", s.id);
    if (want.subject) p.set("subject", want.subject);
    if (want.mode) p.set("mode", want.mode);
    if (want.mode === "onsite" && s?.location_id) p.set("location_id", s.location_id);
    if (day) { p.set("starts_at", `${dates[0]}T${hm}`); p.set("ends_at", `${dates[0]}T${end}`); if (weeks > 1) p.set("_repeat", String(weeks)); }
    p.set("_return", back);
    return `/jadwal/new?${p}`;
  };
  const ask = (m: Match) => `Halo ${m.t.full_name}, apakah berkenan mengajar${want.subject ? ` ${want.subject}` : ""}${want.phase ? ` untuk siswa ${want.phase}` : ""}${want.mode ? ` (${want.mode === "online" ? "online" : "tatap muka"})` : ""}${day ? ` setiap ${DAY_NAMES[day - 1]} pukul ${hm.replace(":", ".")}–${end.replace(":", ".")} mulai ${fmtDay(dates[0])}` : ""}? Terima kasih. CGI Homeschool`;
  const card = (m: Match) => {
    const tip = pairingTip(m.t.stifin_type, s?.stifin_type);
    const free = gridText(cleanGrid(m.t.availability_grid));
    return (
      <li key={m.t.id} className="glass flex min-w-0 flex-col rounded-[24px] p-[var(--sp-card)]">
        <div className="flex items-center gap-3">
          <Avatar path={m.t.photo_path} name={m.t.full_name} size={44} />
          <div className="min-w-0 flex-1">
            <Link href={`/pendidik/${m.t.id}`} className="line-clamp-2 text-[15px] leading-snug font-bold hover:underline">{m.t.full_name}</Link>
            <p className="truncate text-xs text-[var(--ink-2)]">{[m.t.status === "calon" ? "Calon pendidik" : null, m.knows ? `Pernah mengajar ${s?.nickname || "siswa ini"}` : null, m.t.subjects].filter(Boolean).join(" · ")}</p>
          </div>
          {m.t.stifin_type && <StifinBadge type={m.t.stifin_type} drive={m.t.stifin_drive} who={m.t.full_name} compact />}
        </div>
        {m.checks.length > 0 && (
          <ul className="mt-[var(--sp-head)] grid gap-x-4 gap-y-1.5 text-[13px] sm:grid-cols-2">
            {m.checks.map((c) => (
              <li key={c.key} className="flex gap-2">
                {c.ok ? <Check size={15} className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-label="Cocok" /> : c.ok === null ? <HelpCircle size={15} className="mt-0.5 shrink-0 text-[var(--ink-2)]" aria-label="Belum diketahui" /> : <X size={15} className="mt-0.5 shrink-0 text-red-600 dark:text-red-400" aria-label="Tidak cocok" />}
                <span className={c.ok === null ? "text-[var(--ink-2)]" : undefined}>{c.text}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-[var(--sp-head)] text-xs text-[var(--ink-2)]">
          {[canSess ? (m.hours ? `Rata-rata ${m.hours.toLocaleString("id-ID")} jam mengajar per minggu` : "Belum ada jadwal 4 minggu ini") : null, m.t.rate_per_hour ? `${rupiah(m.t.rate_per_hour)} per jam` : null, !day && free ? `Tersedia ${free}` : null, !free && m.t.availability ? m.t.availability : null].filter(Boolean).join(" · ")}
        </p>
        {tip && <p className="mt-2 text-xs text-[var(--ink-2)]"><b className="text-[var(--ink)]">Saran STIFIn.</b> {tip}</p>}
        <div className="mt-auto flex items-center gap-2 pt-[var(--sp-head)]">
          {perms.jadwal?.write && <Link href={sessHref(m)} className={`btn btn-sm ${m.fits ? "btn-primary" : ""}`}><Plus size={14} /> Buat sesi</Link>}
          <Link href={`/kalender?v=minggu&src=umum&t=${m.t.id}${dates[0] ? `&d=${dates[0]}` : ""}`} className="btn btn-sm"><CalendarDays size={14} /> Jadwal</Link>
          {m.t.phone && <a href={waLink(m.t.phone, ask(m))} target="_blank" rel="noreferrer" className="btn btn-sm btn-icon btn-wa ml-auto" aria-label={`Tanya ${m.t.full_name} lewat WhatsApp`} title="Tanya kesediaan lewat WhatsApp"><WaIcon size={17} /></a>}
        </div>
      </li>
    );
  };
  return (
    <div>
      <PageHeader title="Cari Pendidik" subtitle="Pilih kebutuhan sesi. Setiap hasil menampilkan alasan cocok atau tidaknya." context={asked ? `${yes.length} cocok` : undefined} icon="UserSearch" />
      <div className="sp-stack">
        <FindForm students={students.map(({ id, full_name, phase, learning_mode, city }) => ({ id, full_name, phase, learning_mode, city }))} from={from} />
          <section>
            <div className="sec-head"><h2 className="sec-title">{asked ? "Cocok" : "Semua pendidik"} <span className="text-sm font-medium text-[var(--ink-2)]">{yes.length}</span></h2></div>
            {yes.length ? <ul className="sp-cards lg:grid-cols-2">{yes.map(card)}</ul>
              : !all.length ? <EmptyState {...emptyFor("pendidik", perms)} title="Belum ada pendidik aktif" />
              : <div className="glass rounded-[24px] p-[var(--sp-card)]"><EmptyLine text="Tidak ada yang memenuhi semua kebutuhan ini. Di bawah ada yang mendekati, lengkap dengan alasannya."
                  action={sp.hari || sp.jam ? { label: "Cari tanpa hari dan jam", icon: "CalendarDays", href: `/cari-pendidik?${new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && !["hari", "jam", "lama", "mulai", "minggu"].includes(k)) as [string, string][])}` } : null} /></div>}
          </section>
          {no.length > 0 && (
            <section>
              <div className="sec-head"><h2 className="sec-title">Kurang cocok <span className="text-sm font-medium text-[var(--ink-2)]">{no.length}</span></h2></div>
              <ul className="sp-cards lg:grid-cols-2">{no.map(card)}</ul>
            </section>
          )}
      </div>
    </div>
  );
}
