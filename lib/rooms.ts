/** `room_bookings(status, deleted_at, room:rooms(name))` embedded in a session → the name of the room it uses */
export type RoomEmbed = { status: string; deleted_at: string | null; room: { name: string } | null };
export const ROOM_EMBED = "room_bookings(status, deleted_at, room:rooms(name))";
export function roomName(b: RoomEmbed | RoomEmbed[] | null | undefined): string | null {
  const list = Array.isArray(b) ? b : b ? [b] : [];
  return list.find((x) => !x.deleted_at && x.status !== "batal")?.room?.name ?? null;
}
