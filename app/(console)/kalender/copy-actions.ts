"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/data";
import { isYmd } from "@/lib/calendar";

export type CopyInput = { from: string; weeks: number[]; t?: string; s?: string; l?: string; allKinds: boolean; rooms: boolean };
export type CopySkip = { week: number; why: "siswa_nonaktif" | "pendidik_nonaktif" | "sudah_ada" | "bentrok_pendidik" | "bentrok_siswa"; at: string; subject: string | null; student: string | null; teacher: string | null };
export type CopyResult = { batch: string | null; copied: number; rooms: number; rooms_busy: number; weeks: Record<string, { copy: number; skip: number }>; skipped: CopySkip[]; terms: { name: string; from: string; to: string }[] };

async function run(i: CopyInput, dry: boolean): Promise<{ data?: CopyResult; error?: string }> {
  if (!isYmd(i.from)) return { error: "Tanggal tidak valid" };
  const { supabase } = await getMe();
  const { data, error } = await supabase.rpc("copy_sessions", {
    p_from: i.from, p_weeks: i.weeks.map(Number), p_teacher: i.t || null, p_student: i.s || null, p_location: i.l || null, p_all_kinds: !!i.allKinds, p_rooms: !!i.rooms, p_dry: dry,
  });
  return error ? { error: error.message } : { data: data as CopyResult };
}

/** What copying would do; writes nothing. */
export async function previewCopy(i: CopyInput) { return run(i, true); }

export async function copyWeek(i: CopyInput) {
  const r = await run(i, false);
  if (r.data) revalidatePath("/", "layout");
  return r;
}

/** Takes the copies of one batch away again. Copies that already have attendance stay. */
export async function undoCopy(batch: string): Promise<{ n?: number; error?: string }> {
  if (!/^[0-9a-f-]{36}$/i.test(batch)) return { error: "Tidak bisa diurungkan" };
  const { supabase, perms } = await getMe();
  if (!perms.jadwal?.write) return { error: "Anda tidak punya hak untuk aksi ini" };
  const { data, error } = await supabase.from("sessions").update({ deleted_at: new Date().toISOString() })
    .eq("series_id", batch).eq("status", "terjadwal").is("attendance", null).is("deleted_at", null).select("id");
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { n: data?.length ?? 0 };
}
