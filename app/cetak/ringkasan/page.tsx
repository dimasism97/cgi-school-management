import { getMe } from "@/lib/data";
import { loadSummary } from "@/lib/summary-server";
import { periodFromParams } from "@/lib/summary";
import { SummaryPrint } from "@/components/summary/SummaryPrint";

export const metadata = { title: "Laporan Ringkasan" };

export default async function CetakRingkasan({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase, profile } = await getMe();
  const period = periodFromParams(await searchParams);
  const [d, { data: head }] = await Promise.all([
    loadSummary(supabase, period, false),
    supabase.from("profiles").select("full_name").eq("role", "pimpinan").eq("is_active", true).limit(1).maybeSingle(),
  ]);
  return <SummaryPrint period={period} prevPeriod={d.prevPeriod} s={d.s} prev={d.prev} notes={d.notes} author={profile.full_name} head={head?.full_name ?? null} />;
}
