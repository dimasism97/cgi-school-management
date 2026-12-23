"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/data";
import { SUMMARY_WRITERS } from "@/lib/summary-server";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const clip = (v: unknown) => (typeof v === "string" ? v.slice(0, 4000) : null);

export async function saveSummaryNotes(input: { from: string; to: string; unit: string; highlights?: string; issues?: string; actions?: string }) {
  const { supabase, profile } = await getMe();
  if (!SUMMARY_WRITERS.includes(profile.role)) return { error: "Hanya pimpinan, manager dan kepala bidang yang bisa menulis catatan." };
  if (!ISO.test(input.from) || !ISO.test(input.to) || input.to < input.from) return { error: "Periode tidak valid." };
  const unit = ["minggu", "bulan"].includes(input.unit) ? input.unit : "custom";
  const { error } = await supabase.from("summary_notes").upsert(
    { period_from: input.from, period_to: input.to, unit, highlights: clip(input.highlights), issues: clip(input.issues), actions: clip(input.actions), deleted_at: null },
    { onConflict: "period_from,period_to" },
  );
  if (error) return { error: "Catatan gagal disimpan." };
  revalidatePath("/ringkasan");
  return { ok: true, at: new Date().toISOString() };
}
