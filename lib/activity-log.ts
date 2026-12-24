import "server-only";
import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";

export type ActivityAction = "login" | "logout" | "password" | "export" | "import" | "print" | "open_document" | "edit_document";

/** "Chrome · Windows", "Aplikasi CGI · Android". Only the kind of device: no IP address and no version numbers. */
export function deviceLabel(ua: string | null | undefined) {
  if (!ua) return null;
  const os = /iPad/.test(ua) ? "iPad" : /iPhone|iPod/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows"
    : /CrOS/.test(ua) ? "ChromeOS" : /Mac OS X|Macintosh/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : null;
  const app = /CGIApp\//.test(ua) ? "Aplikasi CGI" : /Edg(e|A|iOS)?\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung Internet"
    : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : null;
  return [app, os].filter(Boolean).join(" · ") || null;
}

/**
 * Adds a line to the activity log for something that is not a change of a record (those are written by database triggers).
 * Never throws and never waits longer than 1.5 s: signing in or exporting must work even when the log doesn't.
 */
export async function logActivity(supabase: SupabaseClient, action: ActivityAction, detail: Record<string, string | number | boolean | null | undefined> = {}) {
  try {
    if (action === "login" || action === "logout") detail = { ...detail, device: deviceLabel((await headers()).get("user-agent")) };
    const p_detail = Object.fromEntries(Object.entries(detail).filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => [k, typeof v === "string" ? v.slice(0, 200) : v]));
    const write = supabase.rpc("log_activity", { p_action: action, p_detail }).then(({ error }) => { if (error) console.warn("log_activity:", error.message); }, () => {});
    await Promise.race([write, new Promise((r) => setTimeout(r, 1500))]);
  } catch { /* the log is never a reason to fail */ }
}
