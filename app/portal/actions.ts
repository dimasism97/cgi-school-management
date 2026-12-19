"use server";
import { createClient } from "@/lib/supabase/server";
import { isYmd } from "@/lib/calendar";
import { daySpan, isoBounds, parseScope, scopeJson, scopeParams, type SchedFeed, type SchedScope } from "@/lib/schedule";

/** Portal: read-only schedule for a week. schedule_feed forces teachers to their own schedule and parents to their own children. */
export async function portalFeed(scope: SchedScope, from: string, to: string): Promise<{ data?: SchedFeed; error?: string }> {
  const s = parseScope((k) => scopeParams(scope)[k] ?? null);
  if (!s || !isYmd(from) || !isYmd(to) || from > to || daySpan(from, to) > 42) return { error: "Permintaan tidak valid" };
  const supabase = await createClient();
  const b = isoBounds(from, to);
  const { data, error } = await supabase.rpc("schedule_feed", { p_scope: scopeJson(s), p_from: b.from, p_to: b.to });
  if (error || !data) return { error: "Gagal memuat jadwal. Coba lagi." };
  return { data: data as SchedFeed };
}
