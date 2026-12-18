"use server";
import { revalidatePath } from "next/cache";
import { getMe, listRows, resolveRefs } from "@/lib/data";
import { RES } from "@/lib/resources";

const friendly = (m: string) => (/row-level security|permission denied/i.test(m) ? "Anda tidak punya akses untuk perubahan ini." : m);

/** Next page of a list (phones: infinite scroll). Only keys declared as filters are applied. */
export async function moreRows(resKey: string, page: number, filters: Record<string, string>, q?: string) {
  const res = RES[resKey];
  if (!res) return { error: "Modul tidak dikenal" };
  const { perms } = await getMe();
  if (!perms[res.module]?.read) return { error: "Tidak ada akses" };
  const allowed = Object.fromEntries(Object.entries(filters).filter(([k]) => res.filters?.includes(k)));
  const { rows, error } = await listRows(res, { page, filters: allowed, q });
  if (error) return { error };
  return { rows, refs: await resolveRefs(res, rows) };
}

/** Bulk change of one select-type field (status, stage, …). */
export async function bulkUpdate(resKey: string, ids: string[], field: string, value: string | boolean | null) {
  const res = RES[resKey];
  if (!res) return { error: "Modul tidak dikenal" };
  const f = res.fields.find((x) => x.name === field);
  if (!f || !(f.type === "select" || f.type === "bool")) return { error: "Kolom tidak bisa diubah massal" };
  if (f.type === "select" && value !== null && !f.options?.some((o) => o.value === value)) return { error: "Nilai tidak valid" };
  const { supabase, perms } = await getMe();
  if (!perms[res.module]?.write) return { error: "Anda hanya punya akses baca di modul ini." };
  const { error, count } = await supabase.from(res.table).update({ [field]: value }, { count: "exact" }).in("id", ids.slice(0, 500));
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: `${count ?? ids.length} ${res.singular.toLowerCase()} diperbarui` };
}

export async function bulkSoftDelete(resKey: string, ids: string[]) {
  const res = RES[resKey];
  if (!res) return { error: "Modul tidak dikenal" };
  const { supabase, perms } = await getMe();
  if (!perms[res.module]?.write) return { error: "Anda hanya punya akses baca di modul ini." };
  const { error, count } = await supabase.from(res.table).update({ deleted_at: new Date().toISOString() }, { count: "exact" }).in("id", ids.slice(0, 500));
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: `${count ?? ids.length} ${res.singular.toLowerCase()} dihapus` };
}

export async function bulkRestore(resKey: string, ids: string[]) {
  const res = RES[resKey];
  if (!res) return { error: "Modul tidak dikenal" };
  const { supabase, perms } = await getMe();
  if (!perms[res.module]?.write) return { error: "Anda hanya punya akses baca di modul ini." };
  const { error } = await supabase.from(res.table).update({ deleted_at: null }).in("id", ids.slice(0, 500));
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: "Dikembalikan" };
}

// ---------- saved views (table saved_views, RLS: own + shared) ----------
export type SavedView = { id: string; name: string; query: string; shared: boolean; mine: boolean };

export async function listViews(resKey: string): Promise<SavedView[]> {
  const { supabase, user } = await getMe();
  const { data } = await supabase.from("saved_views").select("id, name, query, shared, owner").eq("res_key", resKey).order("created_at");
  return (data ?? []).map((v) => ({ id: v.id, name: v.name, query: v.query, shared: v.shared, mine: v.owner === user.id }));
}

export async function saveView(resKey: string, name: string, query: string, shared: boolean) {
  if (!RES[resKey]) return { error: "Modul tidak dikenal" };
  const n = name.trim().slice(0, 40);
  if (!n) return { error: "Nama tampilan wajib diisi" };
  const clean = new URLSearchParams(query);
  for (const k of [...clean.keys()]) if (!(k === "q" || k.startsWith("f_"))) clean.delete(k);
  const { supabase } = await getMe();
  const { data, error } = await supabase.from("saved_views").insert({ res_key: resKey, name: n, query: clean.toString(), shared }).select("id").single();
  if (error) return { error: friendly(error.message) };
  revalidatePath(`/${resKey}`);
  return { ok: `Tampilan "${n}" disimpan`, id: data.id as string };
}

export async function deleteView(id: string) {
  const { supabase } = await getMe();
  const { error } = await supabase.from("saved_views").delete().eq("id", id);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: "Tampilan dihapus" };
}
