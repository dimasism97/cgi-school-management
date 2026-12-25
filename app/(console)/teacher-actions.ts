"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/data";
import { cleanGrid, type Grid } from "@/lib/availability";

export async function saveAvailability(id: string, grid: Grid): Promise<{ error?: string }> {
  const { supabase, perms } = await getMe();
  if (!perms.pendidik?.write) return { error: "Anda hanya punya akses baca di modul ini." };
  const { data, error } = await supabase.from("teachers").update({ availability_grid: cleanGrid(grid) }).eq("id", id).select("id");
  if (error || !data?.length) return { error: error?.message ?? "Data pendidik tidak ditemukan" };
  revalidatePath("/", "layout");
  return {};
}
