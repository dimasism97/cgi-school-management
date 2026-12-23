import { getMe } from "@/lib/data";
import { loadSummary, SUMMARY_WRITERS } from "@/lib/summary-server";
import { periodFromParams } from "@/lib/summary";
import { SummaryView } from "@/components/summary/SummaryView";

export const metadata = { title: "Laporan Ringkasan" };

/** Backlog 8: weekly / monthly / custom summary of every module the role may read, with notes for documentation */
export default async function Ringkasan({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase, profile } = await getMe();
  const period = periodFromParams(await searchParams);
  const d = await loadSummary(supabase, period);
  return <SummaryView period={period} {...d} canEdit={SUMMARY_WRITERS.includes(profile.role)} />;
}
