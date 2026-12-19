"use server";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/data";

type R = { error?: string; ok?: string; password?: string } | null;

const friendly = (m: string) => (/permission denied|row-level/i.test(m) ? "Anda tidak punya hak untuk tindakan ini." : m);

function randomPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  const base = Array.from(bytes, (b) => chars[b % chars.length]).join("");
  return `${base.slice(0, 6)}-${base.slice(6)}${(bytes[0] % 9) + 1}`;
}

export async function createUser(_: R, fd: FormData): Promise<R> {
  const { supabase, profile } = await getMe();
  if (profile.role !== "pimpinan") return { error: "Hanya Pimpinan yang dapat membuat akun." };
  const username = String(fd.get("username") ?? "").trim().toLowerCase();
  const full = String(fd.get("full_name") ?? "").trim();
  const role = String(fd.get("role") ?? "");
  const title = String(fd.get("title") ?? "").trim();
  if (!username || !full || !role) return { error: "Username, nama lengkap, dan peran wajib diisi." };
  const password = randomPassword();
  const { error } = await supabase.rpc("admin_create_user", { p_username: username, p_full_name: full, p_role: role, p_title: title, p_password: password });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/pengaturan");
  return { ok: `Akun ${username} dibuat. Berikan password sementara ini; wajib diganti saat login pertama.`, password };
}

export async function updateUser(id: string, patch: { full_name: string; role: string; title: string; active: boolean; resetPassword?: boolean }) {
  const { supabase, profile } = await getMe();
  if (profile.role !== "pimpinan") return { error: "Hanya Pimpinan yang dapat mengubah akun." };
  const password = patch.resetPassword ? randomPassword() : null;
  const { error } = await supabase.rpc("admin_update_user", {
    p_id: id, p_full_name: patch.full_name, p_role: patch.role, p_title: patch.title, p_active: patch.active, p_new_password: password,
  });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/pengaturan");
  return { ok: password ? "Password direset." : "Akun diperbarui.", password: password ?? undefined };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Link a portal account to its teacher record (pendidik) or children (orang tua). */
export async function linkPortal(id: string, teacherId: string | null, studentIds: string[]) {
  const { supabase, profile } = await getMe();
  if (profile.role !== "pimpinan") return { error: "Hanya Pimpinan yang dapat menautkan akun portal." };
  if (!UUID.test(id) || (teacherId && !UUID.test(teacherId)) || studentIds.some((x) => !UUID.test(x))) return { error: "Data tidak valid." };
  const { error } = await supabase.rpc("admin_link_portal", { p_id: id, p_teacher: teacherId, p_students: studentIds.slice(0, 20) });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/pengaturan");
  return { ok: "Tautan portal disimpan." };
}

export async function setPermission(role: string, module: string, read: boolean, write: boolean) {
  const { supabase, profile } = await getMe();
  if (profile.role !== "pimpinan") return { error: "Hanya Pimpinan yang dapat mengubah hak akses." };
  if (role === "pimpinan") return { error: "Hak akses Pimpinan dikunci." };
  const patch = { can_read: read || write, can_write: write };
  const { error } = await supabase.from("permissions").update(patch).eq("role", role).eq("module", module);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: "Hak akses diperbarui." };
}

export async function saveProfile(_: R, fd: FormData): Promise<R> {
  const { supabase, user } = await getMe();
  const full = String(fd.get("full_name") ?? "").trim();
  const title = String(fd.get("title") ?? "").trim();
  if (!full) return { error: "Nama lengkap wajib diisi." };
  const { error } = await supabase.from("profiles").update({ full_name: full, title: title || null }).eq("id", user.id);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: "Profil disimpan." };
}
