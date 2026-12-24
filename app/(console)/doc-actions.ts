"use server";
import { logActivity } from "@/lib/activity-log";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/data";

const LOCK_MINUTES = 10;
const friendly = (m: string) => (/permission denied|row-level/i.test(m) ? "Anda tidak punya hak untuk mengubah dokumen." : m);

export async function createDocument(kind: "doc" | "sheet", title: string, folder: string, initial?: { html?: string; content?: unknown }) {
  const { supabase } = await getMe();
  const { data, error } = await supabase.from("documents").insert({
    kind, title: title.trim() || (kind === "doc" ? "Dokumen tanpa judul" : "Spreadsheet tanpa judul"), folder: folder.trim() || "Umum",
    html: kind === "doc" ? initial?.html ?? "<p></p>" : null,
    content: kind === "sheet" ? initial?.content ?? [{ name: "Sheet1", celldata: [] }] : null,
  }).select("id").single();
  if (error) return { error: friendly(error.message) };
  revalidatePath("/dokumen");
  redirect(`/dokumen/${data.id}/editor`);
}

/** Take or refresh the edit lock. Returns who holds it if someone else does. */
export async function acquireLock(id: string) {
  const { supabase, user } = await getMe();
  const { data: d } = await supabase.from("documents").select("locked_by, locked_at").eq("id", id).single();
  if (!d) return { error: "Dokumen tidak ditemukan" };
  const fresh = d.locked_at && Date.now() - new Date(d.locked_at).getTime() < LOCK_MINUTES * 60e3;
  if (d.locked_by && d.locked_by !== user.id && fresh) {
    const { data: p } = await supabase.from("profiles").select("full_name").eq("id", d.locked_by).single();
    return { lockedBy: p?.full_name ?? "pengguna lain" };
  }
  const { error } = await supabase.from("documents").update({ locked_by: user.id, locked_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: friendly(error.message) };
  return { ok: true };
}

export async function releaseLock(id: string) {
  const { supabase, user } = await getMe();
  await supabase.from("documents").update({ locked_by: null, locked_at: null }).eq("id", id).eq("locked_by", user.id);
}

/** One line per half hour of editing (the database drops repeats); the map spares the call on most autosaves. */
const logged = new Map<string, number>();
async function logEdit(supabase: Awaited<ReturnType<typeof getMe>>["supabase"], user: string, id: string) {
  const k = `${user}:${id}`, now = Date.now();
  if (now - (logged.get(k) ?? 0) < 10 * 60e3) return;
  if (logged.size > 500) logged.clear();
  logged.set(k, now);
  await logActivity(supabase, "edit_document", { res: "dokumen", id });
}

export async function saveDocument(id: string, patch: { title?: string; folder?: string; html?: string; content?: unknown }, snapshot = false) {
  const { supabase, user } = await getMe();
  const { data: d } = await supabase.from("documents").select("locked_by, locked_at, html, content").eq("id", id).single();
  if (!d) return { error: "Dokumen tidak ditemukan" };
  const fresh = d.locked_at && Date.now() - new Date(d.locked_at).getTime() < LOCK_MINUTES * 60e3;
  if (d.locked_by && d.locked_by !== user.id && fresh) return { error: "Dokumen sedang diedit pengguna lain." };
  if (snapshot) await supabase.from("document_versions").insert({ document_id: id, html: d.html, content: d.content });
  const { error } = await supabase.from("documents").update({ ...patch, locked_by: user.id, locked_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: friendly(error.message) };
  await logEdit(supabase, user.id, id);
  revalidatePath("/dokumen");
  return { ok: true, at: new Date().toISOString() };
}

/** One saved version, for the viewer's "Lihat" preview. */
export async function getVersion(docId: string, versionId: number) {
  const { supabase } = await getMe();
  const { data: v } = await supabase.from("document_versions").select("html, content, created_at").eq("id", versionId).eq("document_id", docId).single();
  if (!v) return { error: "Versi tidak ditemukan" };
  return { html: v.html as string | null, content: v.content as unknown, at: v.created_at as string };
}

export async function restoreVersion(docId: string, versionId: number) {
  const { supabase, user } = await getMe();
  const { data: v } = await supabase.from("document_versions").select("html, content").eq("id", versionId).eq("document_id", docId).single();
  if (!v) return { error: "Versi tidak ditemukan" };
  const { data: cur } = await supabase.from("documents").select("html, content, locked_by, locked_at").eq("id", docId).single();
  if (cur?.locked_by && cur.locked_by !== user.id && cur.locked_at && Date.now() - new Date(cur.locked_at).getTime() < LOCK_MINUTES * 60e3)
    return { error: "Dokumen sedang diedit pengguna lain. Coba lagi setelah selesai." };
  if (cur) await supabase.from("document_versions").insert({ document_id: docId, html: cur.html, content: cur.content });
  const { error } = await supabase.from("documents").update({ html: v.html, content: v.content }).eq("id", docId);
  if (error) return { error: friendly(error.message) };
  await logEdit(supabase, user.id, docId);
  revalidatePath(`/dokumen/${docId}`);
  revalidatePath(`/dokumen/${docId}/editor`);
  return { ok: "Versi dipulihkan." };
}

export async function deleteDocument(id: string) {
  const { supabase } = await getMe();
  const { error } = await supabase.from("documents").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/dokumen");
  redirect("/dokumen");
}
