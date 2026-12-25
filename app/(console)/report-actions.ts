"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/data";
import { countParts, isPeriod, reportTexts, toFill, type ReportSource, type ReportTexts } from "@/lib/report";

const UUID = /^[0-9a-f-]{36}$/i;

/** Create the missing reports and fill the drafts of many students at once. Finished reports are left alone. */
export async function prepareReports(term: string, period: string, students: string[], overwrite: boolean): Promise<{ error?: string; ok?: string }> {
  const ids = [...new Set(students)].filter((x) => UUID.test(x)).slice(0, 500);
  if (!UUID.test(term) || !isPeriod(period) || !ids.length) return { error: "Pilih semester, periode, dan minimal satu siswa." };
  const { supabase, perms } = await getMe();
  if (!perms.akademik?.write) return { error: "Anda hanya punya akses baca di modul ini." };
  const [src, now] = await Promise.all([
    supabase.rpc("report_sources", { p_term: term, p_period: period, p_students: ids }),
    supabase.from("reports").select("student_id, academic_summary, growth_summary, portfolio_summary, attendance_summary").eq("term_id", term).eq("period", period).is("deleted_at", null).limit(1000),
  ]);
  if (src.error || now.error) return { error: "Data siswa gagal dibaca. Coba lagi." };
  const have = new Map(((now.data ?? []) as (ReportTexts & { student_id: string })[]).map((r) => [r.student_id, r]));
  const sources = (src.data ?? {}) as Record<string, ReportSource>;
  const rows = ids.map((id) => ({ student_id: id, ...toFill(have.get(id) ?? null, reportTexts(sources[id]), overwrite) })).filter((r) => !have.has(r.student_id) || countParts(r) > 0);
  if (!rows.length) return { ok: "Semua bagian yang datanya ada sudah terisi." };
  const { data, error } = await supabase.rpc("save_report_drafts", { p_term: term, p_period: period, p_rows: rows });
  if (error) return { error: /row-level security|permission denied/i.test(error.message) ? "Anda tidak punya hak untuk mengubah data ini." : error.message };
  const r = data as { created: number; updated: number };
  revalidatePath("/", "layout");
  const parts = [r.created ? `${r.created} laporan dibuat` : null, r.updated ? `${r.updated} draf dilengkapi` : null].filter(Boolean).join(", ");
  return { ok: parts || "Tidak ada yang berubah. Laporan yang sudah final tidak disentuh." };
}
