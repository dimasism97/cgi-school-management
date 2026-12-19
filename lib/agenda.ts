/** Agenda items (meetings, events, reminders) + meeting-link helpers shared by calendar, notifications and profiles */
export type AgendaKind = "rapat" | "acara" | "pengingat" | "lainnya";
export type Visibility = "pribadi" | "peserta" | "semua";
export type AgendaItem = {
  id: string; title: string; kind: AgendaKind; starts_at: string; ends_at: string | null; all_day: boolean;
  location: string | null; meeting_link: string | null; notes: string | null;
  visibility: Visibility; attendees: string[]; remind_min: number | null; owner: string;
};
export const AGENDA_COLS = "id, title, kind, starts_at, ends_at, all_day, location, meeting_link, notes, visibility, attendees, remind_min, owner";

export const KIND_LABEL: Record<AgendaKind, string> = { rapat: "Rapat", acara: "Acara", pengingat: "Pengingat", lainnya: "Lainnya" };
export const VIS_LABEL: Record<Visibility, string> = { semua: "Semua staf", peserta: "Peserta tertentu", pribadi: "Hanya saya" };
export const REMIND_OPTS = [0, 5, 10, 15, 30, 60];

/** Which meeting service a link points to (label for the Join button) */
export function platformOf(url: string | null | undefined): { name: string; short: string } {
  const u = (url ?? "").toLowerCase();
  if (u.includes("meet.google.")) return { name: "Google Meet", short: "Meet" };
  if (u.includes("zoom.us") || u.includes("zoom.com")) return { name: "Zoom", short: "Zoom" };
  if (u.includes("teams.microsoft") || u.includes("teams.live")) return { name: "Microsoft Teams", short: "Teams" };
  if (u.includes("webex")) return { name: "Webex", short: "Webex" };
  return { name: "Link rapat", short: "Link" };
}

/** Accept "meet.google.com/abc" or a full https URL; null when empty, throws on anything that is not a web link */
export function cleanLink(v: unknown): string | null {
  let s = String(v ?? "").trim();
  if (!s) return null;
  if (!/^[a-z]+:\/\//i.test(s)) s = `https://${s}`;
  s = s.replace(/^http:\/\//i, "https://");
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" || !u.hostname.includes(".")) throw new Error();
    return u.toString().slice(0, 500);
  } catch { throw new Error("Link meeting tidak valid (contoh: https://meet.google.com/abc-defg-hij)"); }
}

/** live = from 10 min before start until the end (or 1 h after start when there is no end) */
export function meetingState(starts: string, ends: string | null, now = Date.now()): "nanti" | "segera" | "berlangsung" | "selesai" {
  const s = new Date(starts).getTime(), e = ends ? new Date(ends).getTime() : s + 60 * 6e4;
  if (now >= e) return "selesai";
  if (now >= s) return "berlangsung";
  if (s - now <= 10 * 6e4) return "segera";
  return "nanti";
}

export const jktYmd = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(iso));
export const jktHm = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
export const hmDot = (iso: string) => jktHm(iso).replace(":", ".");
