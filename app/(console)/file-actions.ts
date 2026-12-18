"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/data";
import { FILE_KIND, validPath, type FileKind } from "@/lib/files";

/**
 * Point a record at a newly uploaded file (or clear it with path = null) and remove the old file.
 * Runs with the user's own client: table RLS + storage RLS decide, nothing is elevated.
 */
export async function setFile(kind: FileKind, id: string | null, path: string | null): Promise<{ error?: string }> {
  const spec = FILE_KIND[kind];
  if (!spec) return { error: "Jenis file tidak dikenal." };
  const { supabase, user } = await getMe();
  const recId = kind === "avatar" ? user.id : id;
  if (!recId) return { error: "Data tidak ditemukan." };
  if (path !== null && (!validPath(path) || !path.startsWith(`${spec.folder}/${recId}/`))) return { error: "Lokasi file tidak valid." };
  const { data: before, error: e1 } = await supabase.from(spec.table).select(spec.column).eq("id", recId).maybeSingle();
  if (e1 || !before) return { error: "Data tidak ditemukan atau tidak bisa diakses." };
  const old = (before as unknown as Record<string, string | null>)[spec.column];
  const { data: upd, error } = await supabase.from(spec.table).update({ [spec.column]: path }).eq("id", recId).select("id");
  if (error || !upd?.length) {
    if (path) await supabase.storage.from("files").remove([path]);
    const msg = error ? String(error.message) : "";
    return { error: !msg || msg.includes("row-level") ? "Anda tidak punya akses untuk mengubah data ini." : `Gagal menyimpan: ${msg}` };
  }
  if (old && old !== path) await supabase.storage.from("files").remove([old]);
  revalidatePath("/", "layout");
  return {};
}
