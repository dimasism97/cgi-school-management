import { tgl } from "@/lib/format";

/** the open app reports itself every 4 minutes. `now` comes from the server render, so both renders agree */
export const isOnline = (seen: string | null | undefined, now: number) => !!seen && now - Date.parse(seen) < 6 * 60e3;

export function seenText(seen: string | null | undefined, now: number) {
  if (seen === undefined) return "";
  if (!seen) return "belum tercatat aktif";
  if (isOnline(seen, now)) return "sedang membuka aplikasi";
  const min = Math.round((now - Date.parse(seen)) / 60e3);
  if (min < 60) return `terakhir aktif ${min} menit lalu`;
  if (min < 24 * 60) return `terakhir aktif ${Math.round(min / 60)} jam lalu`;
  return `terakhir aktif ${tgl(seen, true)}`;
}
