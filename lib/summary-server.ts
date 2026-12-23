import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { previousPeriod, type Notes, type Period, type Summary, type TrendRow } from "@/lib/summary";

export const SUMMARY_WRITERS = ["pimpinan", "manager", "akademik", "operasional"];

/** everything a summary page needs: this period, the one before (for the deltas), a trend and the saved notes */
export async function loadSummary(supabase: SupabaseClient, p: Period, withTrend = true) {
  const prev = previousPeriod(p);
  const trendUnit: "minggu" | "bulan" = p.unit === "bulan" ? "bulan" : "minggu";
  const [cur, before, trend, notes] = await Promise.all([
    supabase.rpc("period_summary", { p_from: p.from, p_to: p.to }),
    supabase.rpc("period_summary", { p_from: prev.from, p_to: prev.to }),
    withTrend ? supabase.rpc("summary_trend", { p_unit: trendUnit, p_n: trendUnit === "bulan" ? 6 : 8, p_end: p.to }) : Promise.resolve({ data: [] }),
    supabase.from("summary_notes").select("highlights, issues, actions, updated_at, updated_by").eq("period_from", p.from).eq("period_to", p.to).is("deleted_at", null).maybeSingle(),
  ]);
  let notesBy: string | null = null;
  if (notes.data?.updated_by) {
    const { data } = await supabase.from("profiles").select("full_name").eq("id", notes.data.updated_by).maybeSingle();
    notesBy = data?.full_name ?? null;
  }
  return {
    s: (cur.data ?? { from: p.from, to: p.to }) as Summary,
    prev: (before.data ?? { from: prev.from, to: prev.to }) as Summary,
    prevPeriod: prev,
    trend: ((trend.data ?? []) as TrendRow[]),
    trendUnit,
    notes: (notes.data ?? null) as Notes | null,
    notesBy,
    error: cur.error?.message ?? null,
  };
}
