import Link from "next/link";
import { ChevronLeft, ChevronRight, DoorOpen, List, Plus } from "lucide-react";
import { getMe } from "@/lib/data";
import { PageHeader } from "@/components/data/PageHeader";
import { NoAccess } from "@/components/data/NoAccess";
import { GlassLink } from "@/components/glass/GlassButton";
import { RoomBoard, type BoardRoom, type BoardUse, type NoRoom } from "@/components/rooms/RoomBoard";
import { addDays, fmtLong, isYmd, jktToday } from "@/lib/calendar";

export const metadata = { title: "Papan Ruang" };

type S = { id: string; subject: string | null; starts_at: string; ends_at: string; location_id: string | null; venue_note: string | null; student: { full_name: string; nickname: string | null } | null; teacher: { full_name: string } | null; location: { name: string } | null };
type B = { id: string; room_id: string; purpose: string; booked_for: string | null; participants: number | null; starts_at: string; ends_at: string; session_id: string | null; session: Omit<S, "location" | "location_id" | "venue_note"> | null };

export default async function PapanRuang({ searchParams }: { searchParams: Promise<{ d?: string; l?: string }> }) {
  const sp = await searchParams;
  const { supabase, perms } = await getMe();
  if (!perms.lokasi?.read) return <NoAccess title="Papan Ruang" />;
  const today = jktToday(), day = isYmd(sp.d) ? sp.d : today;
  const from = `${day}T00:00:00+07:00`, to = `${addDays(day, 1)}T00:00:00+07:00`;
  const canSess = !!perms.jadwal?.read;
  const [r, b, s] = await Promise.all([
    supabase.from("rooms").select("id, name, capacity, facilities, location_id, location:locations(name)").is("deleted_at", null).eq("is_active", true).order("name").limit(200),
    supabase.from("room_bookings").select(`id, room_id, purpose, booked_for, participants, starts_at, ends_at, session_id${canSess ? ", session:sessions(id, subject, starts_at, ends_at, student:students(full_name, nickname), teacher:teachers(full_name))" : ""}`)
      .is("deleted_at", null).neq("status", "batal").lt("starts_at", to).gt("ends_at", from).order("starts_at").limit(500),
    canSess ? supabase.from("sessions").select("id, subject, starts_at, ends_at, location_id, venue_note, student:students(full_name, nickname), teacher:teachers(full_name), location:locations(name)")
      .is("deleted_at", null).eq("mode", "onsite").neq("status", "batal").gte("starts_at", from).lt("starts_at", to).order("starts_at").limit(500) : Promise.resolve({ data: [] }),
  ]);
  const rooms = ((r.data ?? []) as unknown as (Omit<BoardRoom, "location"> & { location: { name: string } | null })[]).map((x) => ({ ...x, location: x.location?.name ?? "Tanpa lokasi" }))
    .sort((a, z) => a.location.localeCompare(z.location, "id") || a.name.localeCompare(z.name, "id", { numeric: true }));
  const locs = [...new Map(rooms.map((x) => [x.location_id, x.location])).entries()];
  const loc = locs.some(([id]) => id === sp.l) ? sp.l : undefined;
  const who = (x: { student: S["student"] } | null) => x?.student?.nickname || x?.student?.full_name || null;
  const uses: BoardUse[] = ((b.data ?? []) as unknown as B[]).map((x) => ({
    id: x.id, room_id: x.room_id, starts_at: x.starts_at, ends_at: x.ends_at, session_id: x.session_id,
    title: x.session?.subject ?? x.purpose, sub: x.session ? [who(x.session), x.session.teacher?.full_name].filter(Boolean).join(" · ") : [x.booked_for, x.participants ? `${x.participants} orang` : null].filter(Boolean).join(" · "),
  }));
  const booked = new Set(uses.map((x) => x.session_id));
  const withRooms = new Set(rooms.map((x) => x.location_id));
  // sessions that could use a room: at a location with rooms, or with no place filled in at all
  const noRoom: NoRoom[] = ((s.data ?? []) as unknown as S[]).filter((x) => !booked.has(x.id) && (x.location_id ? withRooms.has(x.location_id) && (!loc || x.location_id === loc) : !x.venue_note))
    .map((x) => ({ id: x.id, starts_at: x.starts_at, ends_at: x.ends_at, location_id: x.location_id, title: x.subject ?? "Sesi", sub: [who(x), x.teacher?.full_name, x.location?.name].filter(Boolean).join(" · ") }));
  const shown = rooms.filter((x) => !loc || x.location_id === loc);
  const nUse = uses.filter((x) => shown.some((y) => y.id === x.room_id)).length;
  const href = (d: string, l = loc) => `/papan-ruang?d=${d}${l ? `&l=${l}` : ""}`;
  const canRooms = !!perms.lokasi.write;
  return (
    <div>
      <PageHeader title="Papan Ruang" subtitle={`${fmtLong(day)} · ${shown.length} ruang · ${nUse} pemakaian`} context={fmtLong(day)} icon="DoorOpen">
        <GlassLink href={href(addDays(day, -1))} icon title="Hari sebelumnya"><ChevronLeft size={17} /></GlassLink>
        <GlassLink href={href(today)}>Hari ini</GlassLink>
        <GlassLink href={href(addDays(day, 1))} icon title="Hari berikutnya"><ChevronRight size={17} /></GlassLink>
        <GlassLink href="/ruang" title="Daftar ruang" className="max-sm:w-10 max-sm:px-0"><List size={16} /> <span className="max-sm:sr-only">Kelola</span></GlassLink>
        {canRooms && <GlassLink href="/ruang/new?_return=/papan-ruang" variant={rooms.length ? undefined : "primary"}><Plus size={16} /> Ruang</GlassLink>}
      </PageHeader>
      {locs.length > 1 && (
        <nav aria-label="Lokasi" className="mb-[var(--sp-bar)] flex flex-wrap gap-2">
          {[["", "Semua lokasi"] as [string, string], ...locs].map(([id, name]) => (
            <Link key={id} href={href(day, id || "")} scroll={false} aria-current={(loc ?? "") === id ? "true" : undefined}
              className={`inline-flex min-h-9 items-center rounded-full px-3.5 text-[13px] font-semibold ${(loc ?? "") === id ? "bg-[var(--color-navy)] text-white dark:bg-white dark:text-[var(--color-navy)]" : "pane text-[var(--ink-2)]"}`}>{name}</Link>
          ))}
        </nav>
      )}
      {r.error || b.error ? <p className="glass rounded-[24px] p-[var(--sp-card)] text-sm text-red-600">Papan ruang gagal dimuat. Muat ulang halaman ini.</p>
        : rooms.length ? <RoomBoard day={day} today={today} rooms={shown} uses={uses} noRoom={noRoom} canBook={canRooms} canSession={!!perms.jadwal?.write} back={href(day)} />
        : (
          <div className="glass flex flex-col items-center gap-3 rounded-[28px] p-10 text-center">
            <DoorOpen size={28} className="text-[var(--color-gold-dk)]" />
            <h2 className="text-lg font-bold" style={{ fontFamily: "var(--font-display)" }}>Belum ada ruang</h2>
            <p className="max-w-md text-sm text-[var(--ink-2)]">Daftarkan ruang tiap Learning Center. Setelah itu sesi tatap muka bisa memesan ruang, dan dua kegiatan tidak bisa memakai ruang yang sama pada jam yang sama.</p>
            {canRooms ? <GlassLink href="/ruang/new?_return=/papan-ruang" variant="primary"><Plus size={16} /> Tambah ruang</GlassLink> : <p className="text-sm text-[var(--ink-2)]">Yang bisa menambah: Pimpinan, Kepala Operasional, atau Manager Sekolah.</p>}
          </div>
        )}
    </div>
  );
}
