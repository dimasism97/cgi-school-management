"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/data";

export type RoomOption = { id: string; name: string; capacity: number | null; facilities: string | null; location_id: string; location: string; mine: boolean; busy: { from: string; to: string; purpose: string; for: string | null } | null };

/** Rooms with who is using them between two moments (ISO or "YYYY-MM-DDTHH:MM" in WIB). */
export async function roomOptions(from: string, to: string, location: string | null, session: string | null): Promise<{ rooms?: RoomOption[]; error?: string }> {
  const { supabase } = await getMe();
  const iso = (v: string) => (v.length === 16 ? `${v}:00+07:00` : v);
  if (!from || !to || new Date(iso(to)) <= new Date(iso(from))) return { rooms: [] };
  const { data, error } = await supabase.rpc("room_options", { p_from: iso(from), p_to: iso(to), p_location: location || null, p_session: session || null });
  return error ? { error: error.message } : { rooms: (data ?? []) as RoomOption[] };
}

/** Give a session a room, or take it back (null). */
export async function assignRoom(session: string, room: string | null): Promise<{ error?: string; ok?: string }> {
  const { supabase } = await getMe();
  const { error } = await supabase.rpc("assign_room", { p_session: session, p_room: room });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: room ? "Ruang dipesan untuk sesi ini" : "Ruang dilepas" };
}
