"use server";
import { getMe } from "@/lib/data";
import { logActivity } from "@/lib/activity-log";
import { loadFeed, type Feed } from "@/lib/activity-server";
import { changeText, filterHref, KINDS, MODULE_LABEL, parseFilter, sentence, spanLabel, TABLES, type Filter } from "@/lib/activity";

/** the filter comes from the browser: read it again the way the page does */
async function clean(f: Filter) {
  const { profile } = await getMe();
  return parseFilter(Object.fromEntries(new URL(filterHref(f), "http://x").searchParams), profile.id);
}

export async function moreActivity(f: Filter, before: number): Promise<Feed> {
  return loadFeed(await clean(f), Math.floor(Number(before)) || null);
}

const MAX = 5000;
/** The filtered log as rows for Excel (newest first, at most 5.000). */
export async function exportActivity(raw: Filter) {
  const { supabase } = await getMe();
  const f = await clean(raw);
  const rows: string[][] = [];
  let before: number | null = null, more = false;
  do {
    const page: Feed = await loadFeed(f, before, 1000);
    if (page.error) return { error: "Log aktivitas gagal dimuat. Coba lagi." };
    for (const e of page.entries) {
      rows.push([e.at, e.who, KINDS.find(([k]) => k === e.kind)?.[1] ?? e.kind, MODULE_LABEL[TABLES[e.table]?.module ?? ""] ?? "", sentence(e), e.changes.map(changeText).join("; ")]);
    }
    before = page.next; more = !!page.next;
  } while (before && rows.length < MAX);
  await logActivity(supabase, "export", { res: "aktivitas", format: "xlsx", n: rows.length, name: `Log Aktivitas ${spanLabel(f)}` });
  return { rows, more };
}
