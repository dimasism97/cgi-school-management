"use client";
import Link from "next/link";
import { motion } from "motion/react";
import clsx from "clsx";
import { AlertTriangle, Video, MapPin, CheckCheck, CircleSlash } from "lucide-react";
import { useRouter } from "next/navigation";
import { useContextMenu } from "@/components/shell/ContextMenu";
import { quickUpdate } from "@/app/(console)/actions";
import { useToast } from "@/components/glass/Toast";

export type Sess = {
  id: string; subject: string | null; kind: string; mode: string; status: string; attendance: string | null;
  starts_at: string; ends_at: string; venue_note: string | null; meeting_link: string | null;
  student: { full_name: string; nickname: string | null } | null; teacher: { full_name: string } | null; location: { name: string } | null;
};

const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const HOUR_PX = 56;

/** minutes since local (Jakarta) midnight + day index from monday */
function pos(iso: string, monday: string) {
  const ms = new Date(iso).getTime() + 7 * 36e5; // shift to Jakarta wall clock
  const base = new Date(`${monday}T00:00:00Z`).getTime();
  const mins = Math.round((ms - base) / 6e4);
  return { day: Math.floor(mins / 1440), min: mins % 1440 };
}
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;

export function WeekGrid({ monday, sessions, clash }: { monday: string; sessions: Sess[]; clash: Record<string, string[]> }) {
  const ctx = useContextMenu();
  const router = useRouter();
  const toast = useToast();
  const mark = async (id: string, patch: Record<string, unknown>) => {
    const r = await quickUpdate("jadwal", id, patch);
    if (r?.error) toast(r.error, "err"); else { toast("Absensi disimpan"); router.refresh(); }
  };
  const todayJkt = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const items = sessions.map((s) => {
    const a = pos(s.starts_at, monday), b = pos(s.ends_at, monday);
    const end = b.day === a.day ? b.min : 1440;
    return { s, day: a.day, start: a.min, end: Math.max(end, a.min + 20), lane: 0, lanes: 1 };
  }).filter((x) => x.day >= 0 && x.day < 7);
  // lane layout per day
  for (let d = 0; d < 7; d++) {
    const day = items.filter((x) => x.day === d).sort((p, q) => p.start - q.start);
    let group: typeof day = []; let groupEnd = -1;
    const flush = () => { const n = Math.max(1, ...group.map((g) => g.lane + 1)); group.forEach((g) => (g.lanes = n)); group = []; };
    for (const it of day) {
      if (it.start >= groupEnd) { flush(); groupEnd = -1; }
      const used = new Set(group.filter((g) => g.end > it.start).map((g) => g.lane));
      let l = 0; while (used.has(l)) l++;
      it.lane = l; group.push(it); groupEnd = Math.max(groupEnd, it.end);
    }
    flush();
  }
  const minH = Math.min(7, ...items.map((x) => Math.floor(x.start / 60)));
  const maxH = Math.max(21, ...items.map((x) => Math.ceil(x.end / 60)));
  const hours = Array.from({ length: maxH - minH }, (_, i) => minH + i);
  const dates = DAYS.map((_, i) => { const d = new Date(`${monday}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });

  const card = (it: (typeof items)[number], i: number, absolute: boolean) => {
    const s = it.s; const bad = clash[s.id];
    const tone = s.status === "batal" ? "bg-slate-400/25 line-through opacity-70" : s.mode === "online" ? "bg-sky-500/20" : "bg-amber-400/25";
    return (
      <motion.div key={s.id} onContextMenu={(e) => ctx.open(e, [
          { label: "Tandai absensi", icon: CheckCheck, children: [["hadir", "Hadir"], ["izin", "Izin"], ["sakit", "Sakit"], ["alpa", "Alpa"], ["batal_pendidik", "Batal (pendidik)"]].map(([v, l]) => ({ label: l, onSelect: () => mark(s.id, { attendance: v, status: v === "batal_pendidik" ? "batal" : "selesai" }) })) },
          { label: "Batalkan sesi", icon: CircleSlash, danger: true, confirm: "Klik lagi untuk membatalkan", onSelect: () => mark(s.id, { status: "batal" }) },
        ], `${s.subject ?? "Sesi"} · ${s.student?.nickname || s.student?.full_name || ""}`)} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1], delay: Math.min(i * 0.015, 0.4) }}
        style={absolute ? { top: (it.start / 60 - minH) * HOUR_PX, height: Math.max(26, ((it.end - it.start) / 60) * HOUR_PX - 3), left: `calc(${(it.lane / it.lanes) * 100}% + 2px)`, width: `calc(${100 / it.lanes}% - 4px)` } : undefined}
        className={clsx(absolute && "absolute", "group overflow-hidden rounded-xl border border-white/40 backdrop-blur-md dark:border-white/10", tone, bad && "ring-2 ring-red-500")}>
        <Link href={`/jadwal/${s.id}`} className="block h-full px-2 py-1 text-[11px] leading-tight transition group-hover:bg-white/30 dark:group-hover:bg-white/5" title={bad?.join("; ")}>
          <div className="flex items-center gap-1 font-semibold">
            {bad && <AlertTriangle size={11} className="shrink-0 text-red-600" />}
            <span className="truncate">{hhmm(it.start)} {s.subject ?? "Sesi"}</span>
          </div>
          <div className="truncate">{s.student?.nickname || s.student?.full_name || "-"}</div>
          <div className="truncate text-[var(--ink-2)]">{s.teacher?.full_name ?? ""}</div>
          <div className="mt-0.5 flex items-center gap-1 truncate text-[var(--ink-2)]">
            {s.mode === "online" ? <Video size={10} /> : <MapPin size={10} />}
            <span className="truncate">{s.mode === "online" ? "Online" : s.location?.name ?? s.venue_note ?? "Tatap muka"}</span>
          </div>
        </Link>
      </motion.div>
    );
  };

  return (
    <>
      {/* desktop week grid */}
      <div className="glass hidden overflow-hidden rounded-[24px] md:block">
        <div className="grid grid-cols-[56px_repeat(7,1fr)] border-b border-[var(--line)]">
          <div />
          {DAYS.map((d, i) => (
            <div key={d} className={clsx("px-2 py-2.5 text-center text-xs", dates[i] === todayJkt && "font-bold text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]")}>
              {d}<div className="text-lg font-bold tabular-nums">{Number(dates[i].slice(8))}</div>
            </div>
          ))}
        </div>
        <div className="max-h-[68vh] overflow-y-auto">
          <div className="relative grid grid-cols-[56px_repeat(7,1fr)]" style={{ height: hours.length * HOUR_PX }}>
            <div>{hours.map((h) => <div key={h} style={{ height: HOUR_PX }} className="pr-2 text-right text-[10px] text-[var(--ink-2)] tabular-nums">{String(h).padStart(2, "0")}.00</div>)}</div>
            {DAYS.map((d, di) => (
              <div key={d} className={clsx("relative border-l border-[var(--line)]", dates[di] === todayJkt && "bg-[var(--color-gold)]/5")}>
                {hours.map((h) => <div key={h} style={{ height: HOUR_PX }} className="border-b border-dashed border-[var(--line)]/70" />)}
                {items.filter((x) => x.day === di).map((it, i) => card(it, i, true))}
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* mobile agenda */}
      <div className="flex flex-col gap-3 md:hidden">
        {DAYS.map((d, di) => {
          const day = items.filter((x) => x.day === di).sort((a, b) => a.start - b.start);
          return (
            <section key={d} className="glass rounded-[20px] p-3">
              <h3 className={clsx("mb-2 text-sm font-bold", dates[di] === todayJkt && "text-[var(--color-gold-dk)]")}>{d}, {Number(dates[di].slice(8))}</h3>
              {day.length ? <div className="flex flex-col gap-1.5">{day.map((it, i) => card(it, i, false))}</div> : <p className="text-xs text-[var(--ink-2)]">Tidak ada sesi.</p>}
            </section>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-[var(--ink-2)]">
        <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-sky-500/40" /> Online</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-amber-400/50" /> Tatap muka</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded ring-2 ring-red-500" /> Bentrok jadwal</span>
      </div>
    </>
  );
}
