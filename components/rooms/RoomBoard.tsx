"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { CalendarClock, DoorOpen, GraduationCap, Plus } from "lucide-react";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { RoomSheet, type SessionForRoom } from "@/components/rooms/RoomPicker";
import { useNow } from "@/components/calendar/Join";
import { fmtLong } from "@/lib/calendar";
import { hmDot, jktYmd } from "@/lib/agenda";
import { haptic } from "@/lib/prefs";

export type BoardRoom = { id: string; name: string; capacity: number | null; facilities: string | null; location_id: string; location: string };
export type BoardUse = { id: string; room_id: string; starts_at: string; ends_at: string; session_id: string | null; title: string; sub: string };
export type NoRoom = SessionForRoom & { title: string; sub: string };

const pad = (n: number) => String(n).padStart(2, "0");
const hm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
/** minutes since midnight of `day`, cut to that day */
const minOf = (iso: string, day: string) => Math.max(0, Math.min(1440, Math.round((new Date(iso).getTime() - new Date(`${day}T00:00:00+07:00`).getTime()) / 6e4)));
const hrefOf = (u: BoardUse) => (u.session_id ? `/jadwal/${u.session_id}` : `/pakai-ruang/${u.id}`);

/** Rooms × hours of one day. Tap a free spot (or "Pesan") to book. Phones: the strip shows free and taken at a glance, the bookings are listed under it. */
export function RoomBoard({ day, today, rooms, uses, noRoom, canBook, canSession, back }:
  { day: string; today: string; rooms: BoardRoom[]; uses: BoardUse[]; noRoom: NoRoom[]; canBook: boolean; canSession: boolean; back: string }) {
  const now = useNow();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [slot, setSlot] = useState<{ room: BoardRoom; start: number } | null>(null);
  const [sess, setSess] = useState<NoRoom | null>(null);
  const spans = uses.map((u) => ({ u, a: minOf(u.starts_at, day), z: minOf(u.ends_at, day) }));
  const h0 = Math.min(7, ...spans.map((x) => Math.floor(x.a / 60))), h1 = Math.max(21, ...spans.map((x) => Math.ceil(x.z / 60)));
  const hours = Array.from({ length: h1 - h0 }, (_, i) => h0 + i);
  const pct = (m: number) => ((m / 60 - h0) / (h1 - h0)) * 100;
  const nowMin = mounted && jktYmd(new Date(now).toISOString()) === day ? minOf(new Date(now).toISOString(), day) : null;
  const can = canBook || canSession;
  const groups = [...new Map(rooms.map((r) => [r.location_id, r.location])).entries()];
  /** the first free hour from now on (today) or from opening time */
  const firstFree = (room: BoardRoom) => {
    const mine = spans.filter((x) => x.u.room_id === room.id);
    for (let m = Math.max(h0 * 60, nowMin === null ? 8 * 60 : Math.ceil(nowMin / 30) * 30); m < h1 * 60; m += 30) if (!mine.some((x) => x.a < m + 60 && x.z > m)) return m;
    return 9 * 60;
  };
  const open = (room: BoardRoom, start: number) => { haptic(6); setSlot({ room, start }); };

  return (
    <div className="sp-stack">
      {groups.map(([lid, lname], gi) => (
        <section key={lid} className="sec">
          <div className="sec-head"><h2 className="sec-title">{lname}</h2></div>
          <div className="glass overflow-hidden rounded-[24px]">
            <div className="hidden border-b border-[var(--line)] lg:grid lg:grid-cols-[228px_minmax(0,1fr)]" aria-hidden>
              <span />
              <div className="relative h-8 text-[11px] text-[var(--ink-2)] tabular-nums">{hours.map((h) => <span key={h} className="absolute top-2 -translate-x-1/2 first:translate-x-1" style={{ left: `${pct(h * 60)}%` }}>{pad(h)}</span>)}</div>
            </div>
            {rooms.filter((r) => r.location_id === lid).map((r) => {
              const mine = spans.filter((x) => x.u.room_id === r.id).sort((p, q) => p.a - q.a);
              const cur = nowMin === null ? null : mine.find((x) => x.a <= nowMin && x.z > nowMin);
              const next = nowMin === null ? null : mine.find((x) => x.a > nowMin);
              const state = nowMin === null ? (mine.length ? `${mine.length} pemakaian` : "Kosong seharian") : cur ? `Dipakai sampai ${hm(cur.z).replace(":", ".")}` : next ? `Kosong sampai ${hm(next.a).replace(":", ".")}` : "Kosong";
              return (
                <div key={r.id} className="border-b border-[var(--line)] p-[var(--sp-row)] last:border-0 lg:grid lg:grid-cols-[228px_minmax(0,1fr)] lg:p-0">
                  <div className="flex min-w-0 items-center gap-2 lg:border-r lg:border-[var(--line)] lg:px-4 lg:py-3">
                    <div className="min-w-0 flex-1">
                      <Link href={`/ruang/${r.id}`} className="line-clamp-2 text-[15px] leading-snug font-bold hover:underline">{r.name}</Link>
                      <p className={clsx("truncate text-xs", cur ? "text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" : "text-[var(--ink-2)]")} title={r.facilities ?? undefined}>{state}{r.capacity ? ` · ${r.capacity} orang` : ""}</p>
                    </div>
                    {can && <button type="button" className="btn btn-sm lg:hidden" onClick={() => open(r, firstFree(r))}><Plus size={14} /> Pesan</button>}
                  </div>
                  <div className={clsx("relative mt-3 h-9 overflow-hidden rounded-xl bg-[var(--ink)]/4 lg:mt-0 lg:h-auto lg:min-h-[64px] lg:rounded-none lg:bg-transparent", can && "cursor-cell")}
                    title={can ? "Klik jam kosong untuk memesan" : undefined}
                    onClick={can ? (e) => {
                      if ((e.target as HTMLElement).closest("a")) return;
                      const b = e.currentTarget.getBoundingClientRect();
                      open(r, Math.max(h0 * 60, Math.min(h1 * 60 - 30, Math.floor(((h0 + ((e.clientX - b.left) / b.width) * (h1 - h0)) * 60) / 30) * 30)));
                    } : undefined}>
                    {hours.slice(1).map((h) => <i key={h} className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[var(--line)]" style={{ left: `${pct(h * 60)}%` }} />)}
                    {mine.map(({ u, a, z }) => (
                      <Link key={u.id} href={hrefOf(u)} title={`${hmDot(u.starts_at)}–${hmDot(u.ends_at)} ${u.title}${u.sub ? ` · ${u.sub}` : ""}`} aria-label={`${r.name}, ${hmDot(u.starts_at)} sampai ${hmDot(u.ends_at)}, ${u.title}`}
                        className={clsx("absolute inset-y-1 overflow-hidden rounded-lg border text-[11px] leading-tight transition hover:brightness-95 lg:inset-y-1.5 lg:px-2 lg:py-1.5", u.session_id ? "border-amber-500/40 bg-amber-400/35 dark:bg-amber-400/25" : "border-emerald-500/45 bg-emerald-500/25")}
                        style={{ left: `calc(${pct(a)}% + 1px)`, width: `calc(${pct(z) - pct(a)}% - 2px)` }}>
                        <span className="hidden truncate font-semibold lg:block">{u.title}</span>
                        <span className="hidden truncate text-[var(--ink-2)] lg:block">{u.sub || `${hmDot(u.starts_at)}–${hmDot(u.ends_at)}`}</span>
                      </Link>
                    ))}
                    {nowMin !== null && nowMin >= h0 * 60 && nowMin <= h1 * 60 && <i className="pointer-events-none absolute inset-y-0 w-0.5 bg-red-500" style={{ left: `${pct(nowMin)}%` }} aria-hidden />}
                  </div>
                  <div className="mt-1 flex justify-between text-[11px] text-[var(--ink-2)] tabular-nums lg:hidden" aria-hidden><span>{pad(h0)}.00</span><span>{pad(Math.round((h0 + h1) / 2))}.00</span><span>{pad(h1)}.00</span></div>
                  {mine.length > 0 && (
                    <ul className="mt-2 divide-y divide-[var(--line)] lg:hidden">
                      {mine.map(({ u }) => (
                        <li key={u.id}><Link href={hrefOf(u)} className="flex min-h-11 items-center gap-3 py-2">
                          <i className={clsx("h-8 w-1 shrink-0 rounded-full", u.session_id ? "bg-amber-400" : "bg-emerald-500")} aria-hidden />
                          <span className="w-[92px] shrink-0 text-[13px] font-semibold tabular-nums">{hmDot(u.starts_at)}–{hmDot(u.ends_at)}</span>
                          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{u.title}</span>{u.sub && <span className="block truncate text-xs text-[var(--ink-2)]">{u.sub}</span>}</span>
                        </Link></li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
          {gi === groups.length - 1 && (
            <p className="mt-[var(--sp-head)] flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-2)]">
              <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded bg-amber-400" /> Sesi belajar</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded bg-emerald-500" /> Keperluan lain</span>
            </p>
          )}
        </section>
      ))}
      {noRoom.length > 0 && (
        <section className="sec">
          <div className="sec-head"><h2 className="sec-title">Sesi tatap muka tanpa ruang <span className="text-sm font-medium text-[var(--ink-2)]">{noRoom.length}</span></h2></div>
          <ul className="sec-body glass divide-y divide-[var(--line)] !py-[calc(var(--sp-card)-var(--sp-row))]">
            {noRoom.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-[var(--sp-row)]">
                <Link href={`/jadwal/${s.id}`} className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold"><span className="tabular-nums">{hmDot(s.starts_at)}–{hmDot(s.ends_at)}</span> {s.title}</span>
                  <span className="block truncate text-xs text-[var(--ink-2)]">{s.sub}</span>
                </Link>
                {canSession && <button type="button" className="btn btn-sm shrink-0" onClick={() => setSess(s)}><DoorOpen size={14} /> Pilih ruang</button>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <RoomSheet session={sess} open={!!sess} onClose={() => setSess(null)} />
      <BookSheet slot={slot} day={day} today={today} onClose={() => setSlot(null)} canBook={canBook} canSession={canSession} back={back} />
    </div>
  );
}

/** What is the room for: a lesson or something else? Then the usual form opens, filled in. */
function BookSheet({ slot, day, onClose, canBook, canSession, back }: { slot: { room: BoardRoom; start: number } | null; day: string; today: string; onClose: () => void; canBook: boolean; canSession: boolean; back: string }) {
  const router = useRouter();
  const [from, setFrom] = useState("09:00");
  const [to, setTo] = useState("10:00");
  useEffect(() => { if (slot) { setFrom(hm(slot.start)); setTo(hm(Math.min(1439, slot.start + 60))); } }, [slot]);
  const ok = !!from && !!to && to > from;
  const go = (kind: "sesi" | "lain") => {
    if (!slot || !ok) return;
    const t = `starts_at=${day}T${from}&ends_at=${day}T${to}&_return=${encodeURIComponent(back)}`;
    onClose();
    router.push(kind === "sesi" ? `/jadwal/new?mode=onsite&location_id=${slot.room.location_id}&_room=${slot.room.id}&${t}` : `/pakai-ruang/new?room_id=${slot.room.id}&${t}`);
  };
  const opt = "flex min-h-14 w-full items-center gap-3 rounded-2xl border border-[var(--line)] px-4 py-2.5 text-left transition enabled:hover:border-[var(--color-gold)] disabled:opacity-50";
  return (
    <BottomSheet open={!!slot} onClose={onClose} title={slot ? `Pesan ${slot.room.name}` : "Pesan ruang"}>
      <p className="pb-[var(--sp-head)] text-sm text-[var(--ink-2)]">{fmtLong(day)}{slot ? `, ${slot.room.location}` : ""}</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="block"><span className="label">Mulai</span><input type="time" step={900} className="field" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="block"><span className="label">Selesai</span><input type="time" step={900} className="field" value={to} onChange={(e) => setTo(e.target.value)} aria-invalid={!ok || undefined} /></label>
      </div>
      {!ok && <p className="mt-1 text-xs font-medium text-red-600 dark:text-red-400">Jam selesai harus setelah jam mulai.</p>}
      <div className="mt-[var(--sp-part)] space-y-[var(--sp-item)]">
        {canSession && <button type="button" disabled={!ok} className={opt} onClick={() => go("sesi")}><GraduationCap size={19} className="shrink-0" /><span><span className="block text-[15px] font-semibold">Sesi belajar</span><span className="block text-xs text-[var(--ink-2)]">Masuk ke jadwal siswa dan pendidik</span></span></button>}
        {canBook && <button type="button" disabled={!ok} className={opt} onClick={() => go("lain")}><CalendarClock size={19} className="shrink-0" /><span><span className="block text-[15px] font-semibold">Keperluan lain</span><span className="block text-xs text-[var(--ink-2)]">Rapat, tes, acara, atau penyewa</span></span></button>}
      </div>
    </BottomSheet>
  );
}
