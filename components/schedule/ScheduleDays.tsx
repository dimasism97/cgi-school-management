"use client";
import clsx from "clsx";
import { MapPin, Video, User, GraduationCap } from "lucide-react";
import { addDays, asDate } from "@/lib/calendar";
import { hmDot, jktYmd } from "@/lib/agenda";
import { ATT_LABEL, kindLabel, placeOf, type SchedFeed, type SchedRow } from "@/lib/schedule";
import { JoinButton } from "@/components/calendar/Join";

/** Web version of the schedule (public link, portals): one card per day, compact rows, quiet gaps for empty days. */

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", ...o });
const dayName = (d: string) => fmt({ weekday: "long" }).format(asDate(d));
const dayDate = (d: string) => fmt({ day: "numeric", month: "long" }).format(asDate(d));
const short = (d: string) => fmt({ day: "numeric", month: "short" }).format(asDate(d));

function Chip({ r, pub }: { r: SchedRow; pub: boolean }) {
  const c = "rounded-full px-2 py-0.5 text-[10.5px] font-bold tracking-wide uppercase";
  if (r.status === "batal") return <span className={clsx(c, "bg-red-500/12 text-red-700 dark:text-red-300")}>Batal</span>;
  if (!pub && r.attendance) return <span className={clsx(c, r.attendance === "hadir" ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/15 text-amber-700 dark:text-amber-300")}>{ATT_LABEL[r.attendance] ?? r.attendance}</span>;
  if (r.status === "selesai") return <span className={clsx(c, "bg-slate-500/12 text-[var(--ink-2)]")}>Selesai</span>;
  if (r.mode === "online") return <span className={clsx(c, "bg-sky-500/12 text-sky-700 dark:text-sky-300")}>Online</span>;
  return null;
}

export function ScheduleDays({ feed, from, to, publicView = false, today, showEmpty, join = true }: {
  feed: Pick<SchedFeed, "kind" | "rows">; from: string; to: string; publicView?: boolean; today?: string; showEmpty?: boolean; join?: boolean;
}) {
  const who = feed.kind === "siswa" ? "teacher" : feed.kind === "pendidik" ? "student" : "both";
  const byDay = new Map<string, SchedRow[]>();
  for (const r of feed.rows) { const d = jktYmd(r.starts_at); (byDay.get(d) ?? byDay.set(d, []).get(d)!).push(r); }
  const span = Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
  const empty = showEmpty ?? span <= 14;
  const blocks: ({ d: string } | { gap: [string, string] })[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (byDay.has(d)) { blocks.push({ d }); continue; }
    if (!empty) continue;
    const last = blocks[blocks.length - 1];
    if (last && "gap" in last && addDays(last.gap[1], 1) === d) last.gap[1] = d; else blocks.push({ gap: [d, d] });
  }
  if (!blocks.length) return <p className="rounded-2xl border border-dashed border-[var(--line)] p-6 text-center text-sm text-[var(--ink-2)]">Belum ada sesi pada rentang ini.</p>;

  return (
    <div className="space-y-[var(--sp-gap)]">
      {blocks.map((b) => {
        if ("gap" in b) {
          const [a, z] = b.gap;
          return (
            <div key={a} className="flex items-center gap-2 rounded-2xl bg-black/[.03] px-[var(--sp-card)] py-3 text-[12.5px] text-[var(--ink-2)] dark:bg-white/[.04]">
              <b className="font-semibold text-[var(--color-navy)] dark:text-white">{a === z ? dayName(a) : `${dayName(a)} – ${dayName(z)}`}</b>
              <span>{a === z ? dayDate(a) : `${short(a)} – ${short(z)}`} · tidak ada sesi</span>
            </div>
          );
        }
        const rows = byDay.get(b.d)!;
        const isToday = b.d === today;
        return (
          <section key={b.d} className={clsx("glass overflow-hidden rounded-[24px]", isToday && "outline outline-2 outline-[var(--color-gold)]/60")}>
            <header className="flex items-baseline justify-between gap-2 border-b border-[var(--line)] px-[var(--sp-card)] py-[var(--sp-tile)]">
              <h3 className="text-[14.5px] font-bold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>
                {dayName(b.d)} <span className="ml-1 text-[13px] font-medium text-[var(--ink-2)]">{dayDate(b.d)}</span>
                {isToday && <span className="ml-2 rounded-full bg-[var(--color-gold)] px-2 py-0.5 align-middle text-[10px] font-bold tracking-wide text-white uppercase">Hari ini</span>}
              </h3>
              <span className="text-[11px] font-bold tracking-wide text-[var(--color-gold-dk)] uppercase dark:text-[var(--color-gold)]">{rows.length} sesi</span>
            </header>
            <ul className="divide-y divide-[var(--line)]">
              {rows.map((r) => {
                const subj = [r.subject ?? "Sesi", kindLabel(r.kind)].filter(Boolean).join(" · ");
                const person = who === "teacher" ? r.teacher_name : who === "student" ? r.student_name : r.student_name;
                const second = who === "both" ? [subj, r.teacher_name].filter(Boolean).join(" · ") : null;
                return (
                  <li key={r.id} className={clsx("flex gap-3 px-[var(--sp-card)] py-[var(--sp-row)]", r.status === "batal" && "opacity-60")}>
                    <div className="w-[52px] shrink-0 pt-0.5 text-[13px] leading-tight font-bold text-[var(--color-navy)] tabular-nums dark:text-white" style={{ fontFamily: "var(--font-display)" }}>
                      {hmDot(r.starts_at)}<div className="text-[11.5px] font-semibold text-[var(--ink-2)]">{hmDot(r.ends_at)}</div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className={clsx("truncate text-[14px] font-semibold", r.status === "batal" && "line-through")}>{who === "both" ? r.student_name ?? "—" : subj}</p>
                        <Chip r={r} pub={publicView} />
                      </div>
                      {second && <p className="truncate text-[12.5px] text-[var(--ink-2)]">{second}</p>}
                      {!publicView && r.topic && who !== "both" && <p className="truncate text-[12.5px] text-[var(--ink-2)]">{r.topic}</p>}
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-[var(--ink-2)]">
                        {who !== "both" && person && <span className="inline-flex items-center gap-1">{who === "teacher" ? <User size={12} className="shrink-0" /> : <GraduationCap size={12} className="shrink-0" />}{person}</span>}
                        <span className="inline-flex items-center gap-1">{r.mode === "online" ? <Video size={12} className="shrink-0" /> : <MapPin size={12} className="shrink-0" />}{placeOf(r)}{!publicView && r.mode !== "online" && r.venue_note && r.location_name ? ` · ${r.venue_note}` : ""}</span>
                      </p>
                    </div>
                    {join && !publicView && r.mode === "online" && r.meeting_link && r.status === "terjadwal" && (
                      <div className="shrink-0 self-center"><JoinButton link={r.meeting_link} starts={r.starts_at} ends={r.ends_at} size="sm" label="Gabung" /></div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
