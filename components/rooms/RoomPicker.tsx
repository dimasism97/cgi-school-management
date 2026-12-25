"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, DoorOpen, Loader2 } from "lucide-react";
import { assignRoom, roomOptions, type RoomOption } from "@/app/(console)/room-actions";
import { EmptyLine } from "@/components/data/EmptyState";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { askConfirm } from "@/components/glass/Confirm";
import { useToast } from "@/components/glass/Toast";
import { hmDot } from "@/lib/agenda";
import { haptic } from "@/lib/prefs";

const busyText = (b: NonNullable<RoomOption["busy"]>) => `terpakai ${hmDot(b.from)}–${hmDot(b.to)}${b.purpose ? ` (${b.purpose})` : ""}`;
const roomLabel = (r: RoomOption, many: boolean) => `${r.name}${many ? ` · ${r.location}` : ""}${r.capacity ? ` · ${r.capacity} orang` : ""}`;

/** Room choice inside the session form: follows the mode, times and location typed in the same form. */
export function RoomField({ session, initial }: { session: string | null; initial?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState("onsite");
  const [rooms, setRooms] = useState<RoomOption[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [value, setValue] = useState(initial ?? "");
  const [was, setWas] = useState<string | null>(null);
  const [timed, setTimed] = useState(false);
  useEffect(() => {
    const form = box.current?.closest("form");
    if (!form) return;
    let last = "", timer: ReturnType<typeof setTimeout>, live = true, first = true;
    const val = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | null)?.value ?? "";
    const load = () => {
      const m = val("mode"), from = val("starts_at"), to = val("ends_at"), loc = val("location_id");
      const key = [m, from, to, loc].join("|");
      if (key === last) return;
      last = key; setMode(m);
      const ok = !!from && !!to && to > from;
      setTimed(ok);
      if (m !== "onsite" || !ok) { setRooms(null); return; }
      roomOptions(from, to, loc || null, session).then((r) => {
        if (!live || last !== key) return;
        setErr(r.error ?? null);
        const list = r.rooms ?? [];
        setRooms(list);
        if (first) {
          first = false;
          const mine = list.find((x) => x.mine)?.id ?? "";
          setWas(mine);
          if (mine) { setValue(mine); return; }
        }
        setValue((v) => (list.some((x) => x.id === v) ? v : "")); // a room of another location is not an option any more
      }).catch(() => live && setErr("Daftar ruang gagal dimuat"));
    };
    const later = () => { clearTimeout(timer); timer = setTimeout(load, 350); };
    load();
    form.addEventListener("input", later); form.addEventListener("change", later);
    return () => { live = false; clearTimeout(timer); form.removeEventListener("input", later); form.removeEventListener("change", later); };
  }, [session]);
  const many = new Set((rooms ?? []).map((r) => r.location_id)).size > 1;
  const picked = rooms?.find((r) => r.id === value);
  return (
    <div ref={box} hidden={mode !== "onsite"}>
      <label className="label" htmlFor="_room">Ruang</label>
      {/* only sent once the list is known, so a slow connection never clears the room */}
      <select id="_room" name={rooms && was !== null ? "_room" : undefined} className="field" value={value} disabled={!rooms?.length} onChange={(e) => setValue(e.target.value)}>
        <option value="">{!timed ? "Isi jam mulai dan selesai dulu" : rooms && !rooms.length ? "Belum ada ruang di lokasi ini" : rooms ? "Tanpa ruang" : err ? "Gagal dimuat" : "Memuat ruang…"}</option>
        {rooms?.map((r) => <option key={r.id} value={r.id} disabled={!!r.busy && r.id !== value}>{roomLabel(r, many)}{r.busy ? ` · ${busyText(r.busy)}` : ""}</option>)}
      </select>
      {was !== null && rooms && <input type="hidden" name="_room_was" value={was} />}
      <p className={clsx("mt-1 text-xs", picked?.busy ? "font-medium text-red-600 dark:text-red-400" : "text-[var(--ink-2)]")}>
        {err ?? (picked?.busy ? `${picked.name} ${busyText(picked.busy)}. Pilih ruang atau jam lain.` : picked?.facilities ? picked.facilities : "Opsional. Ruang yang sudah terpakai tidak bisa dipilih.")}
      </p>
    </div>
  );
}

export type SessionForRoom = { id: string; starts_at: string; ends_at: string; location_id: string | null; title?: string };

/** Sheet: free rooms for one session, one tap to book */
export function RoomSheet({ session, open, onClose }: { session: SessionForRoom | null; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [rooms, setRooms] = useState<RoomOption[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const loc = all ? null : session?.location_id ?? null;
  useEffect(() => { if (open) setAll(false); }, [open, session?.id]);
  useEffect(() => {
    if (!open || !session) return;
    let live = true; setRooms(null); setErr(null);
    roomOptions(session.starts_at, session.ends_at, loc, session.id).then((r) => { if (live) { setRooms(r.rooms ?? []); setErr(r.error ?? null); } }).catch(() => live && setErr("Daftar ruang gagal dimuat"));
    return () => { live = false; };
  }, [open, session, loc]);
  const pick = async (r: RoomOption) => {
    if (!session || r.busy || r.mine) return;
    setBusy(r.id); haptic(8);
    const res = await assignRoom(session.id, r.id);
    setBusy(null);
    if (res.error) { toast(res.error, "err"); return; }
    toast(`${r.name} dipesan untuk sesi ini`); onClose(); router.refresh();
  };
  const many = new Set((rooms ?? []).map((r) => r.location_id)).size > 1;
  return (
    <BottomSheet open={open} onClose={onClose} title="Pilih ruang">
      {session && <p className="pb-[var(--sp-head)] text-sm text-[var(--ink-2)]">{session.title ? `${session.title}, ` : ""}{hmDot(session.starts_at)}–{hmDot(session.ends_at)}</p>}
      {err && <p className="py-4 text-sm text-red-600 dark:text-red-400">{err}</p>}
      {!rooms && !err && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-[var(--ink)]/5" />)}</div>}
      {rooms && !rooms.length && !err && <EmptyLine className="py-[var(--sp-head)]" text={loc ? "Lokasi sesi ini belum punya ruang terdaftar." : "Belum ada ruang terdaftar."} second={{ label: "Buka Papan Ruang", icon: "DoorOpen", href: "/papan-ruang" }} />}
      <ul className="space-y-[var(--sp-item)]">
        {rooms?.map((r) => (
          <li key={r.id}>
            <button type="button" disabled={!!r.busy || !!busy} onClick={() => pick(r)}
              className={clsx("flex min-h-14 w-full items-center gap-3 rounded-2xl border border-[var(--line)] px-4 py-2.5 text-left transition", r.busy ? "opacity-60" : "hover:border-[var(--color-gold)]", r.mine && "border-emerald-500/60 bg-emerald-500/8")}>
              <DoorOpen size={18} className="shrink-0 text-[var(--ink-2)]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{roomLabel(r, false)}</span>
                <span className="block truncate text-xs text-[var(--ink-2)]">{r.mine ? "Dipakai sesi ini" : r.busy ? `${busyText(r.busy)}${r.busy.for ? `, ${r.busy.for}` : ""}` : [many ? r.location : null, r.facilities].filter(Boolean).join(" · ") || "Kosong pada jam ini"}</span>
              </span>
              {busy === r.id ? <Loader2 size={17} className="animate-spin" /> : r.mine ? <Check size={17} className="text-emerald-600" /> : !r.busy && <span className="chip chip-green">Kosong</span>}
            </button>
          </li>
        ))}
      </ul>
      {session?.location_id && !all && <button type="button" className="btn btn-sm mt-[var(--sp-head)]" onClick={() => setAll(true)}>Tampilkan ruang di lokasi lain</button>}
    </BottomSheet>
  );
}

/** Session page: which room it uses, choose or release */
export function RoomCard({ session, room, canWrite }: { session: SessionForRoom; room: { id: string; name: string; location: string } | null; canWrite: boolean }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const toast = useToast();
  const release = async () => {
    if (!room || !(await askConfirm({ title: `Lepas ${room.name}?`, message: "Ruang ini bisa dipakai kegiatan lain pada jam yang sama.", action: "Lepas" }))) return;
    const r = await assignRoom(session.id, null);
    if (r.error) toast(r.error, "err");
    else {
      toast("Ruang dilepas", "ok", { action: { label: "Urungkan", onClick: async () => { const b = await assignRoom(session.id, room.id); toast(b.error ?? `${room.name} dipesan lagi`, b.error ? "err" : "ok"); router.refresh(); } } });
      router.refresh();
    }
  };
  return (
    <div className="glass mb-[var(--sp-gap)] flex flex-wrap items-center gap-2 rounded-[24px] p-[var(--sp-card)]">
      <DoorOpen size={18} className="shrink-0 text-[var(--ink-2)]" />
      <span className="mr-auto min-w-0 text-sm">{room ? <><b>{room.name}</b> <span className="text-[var(--ink-2)]">{room.location}</span></> : <span className="text-[var(--ink-2)]">Sesi ini belum punya ruang</span>}</span>
      {canWrite && room && <button type="button" className="btn btn-sm" onClick={release}>Lepas</button>}
      {canWrite && <button type="button" className={clsx("btn btn-sm", !room && "btn-primary")} onClick={() => setOpen(true)}>{room ? "Ganti ruang" : "Pilih ruang"}</button>}
      <RoomSheet session={session} open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
