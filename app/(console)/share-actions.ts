"use server";
import { getMe } from "@/lib/data";
import { isYmd } from "@/lib/calendar";
import { daySpan, MAX_DAYS, parseScope, scopeJson, scopeParams, type SchedScope } from "@/lib/schedule";

/** Schedule sharing: option lists for the "kelompok" picker, public links (create / list / revoke). RLS on schedule_shares decides. */

export type ShareOptions = {
  locations: { id: string; name: string }[];
  teachers: { id: string; full_name: string }[];
  students: { id: string; full_name: string; phase: string | null; year_level: string | null; learning_mode: string | null; location_id: string | null }[];
};
export async function shareOptions(): Promise<ShareOptions | { error: string }> {
  const { supabase, perms } = await getMe();
  if (!perms.jadwal?.read) return { error: "Tidak punya akses jadwal." };
  const [l, t, s] = await Promise.all([
    supabase.from("locations").select("id, name").is("deleted_at", null).order("name"),
    supabase.from("teachers").select("id, full_name").is("deleted_at", null).order("full_name"),
    supabase.from("students").select("id, full_name, phase, year_level, learning_mode, location_id").is("deleted_at", null).neq("status", "keluar").order("full_name"),
  ]);
  return { locations: l.data ?? [], teachers: t.data ?? [], students: s.data ?? [] };
}

export type ShareLink = { id: string; token: string; label: string; range_kind: string; date_from: string | null; date_to: string | null; expires_at: string | null; open_count: number; last_opened_at: string | null; created_at: string; scope: Record<string, unknown>; mine: boolean };

const sameScope = (a: Record<string, unknown>, b: Record<string, unknown>) => {
  const s1 = parseScope((k) => (scopeParams(a as SchedScope)[k] ?? null)), s2 = parseScope((k) => (scopeParams(b as SchedScope)[k] ?? null));
  return !!s1 && !!s2 && JSON.stringify(scopeParams(s1)) === JSON.stringify(scopeParams(s2));
};

/** active links for this scope (or all of mine when no scope) */
export async function listShares(scope?: SchedScope): Promise<ShareLink[]> {
  const { supabase, user, perms } = await getMe();
  if (!perms.jadwal?.read) return [];
  let q = supabase.from("schedule_shares").select("id, token, label, range_kind, date_from, date_to, expires_at, open_count, last_opened_at, created_at, scope, created_by")
    .is("revoked_at", null).order("created_at", { ascending: false }).limit(100);
  if (scope && scope.kind !== "kelompok") q = q.eq("scope->>kind", scope.kind);
  const { data } = await q;
  const now = Date.now();
  return ((data ?? []) as (ShareLink & { created_by: string })[])
    .filter((r) => !r.expires_at || Date.parse(r.expires_at) > now)
    .filter((r) => (scope ? sameScope(r.scope, scopeJson(scope)) : r.created_by === user.id))
    .map(({ created_by, ...r }) => ({ ...r, mine: created_by === user.id }));
}

export async function createShare(input: { scope: SchedScope; label: string; range_kind: "minggu" | "dua_minggu" | "bulan" | "tetap"; from?: string; to?: string; expires_days?: number | null }): Promise<{ link?: ShareLink; error?: string }> {
  const { supabase, user, perms } = await getMe();
  if (!perms.jadwal?.read) return { error: "Tidak punya akses jadwal." };
  const scope = parseScope((k) => scopeParams(input.scope)[k] ?? null);
  if (!scope) return { error: "Cakupan jadwal tidak valid." };
  if (!["minggu", "dua_minggu", "bulan", "tetap"].includes(input.range_kind)) return { error: "Rentang tidak valid." };
  const fixed = input.range_kind === "tetap";
  if (fixed && (!isYmd(input.from) || !isYmd(input.to) || input.from > input.to || daySpan(input.from, input.to) > MAX_DAYS)) return { error: "Pilih tanggal yang valid (maks. 3 bulan)." };
  let label = (input.label || "").trim();
  if (scope.kind === "siswa" || scope.kind === "pendidik") {
    const { data: who } = await supabase.from(scope.kind === "siswa" ? "students" : "teachers").select("full_name").eq("id", scope.id).maybeSingle();
    if (!who) return { error: "Data tidak ditemukan atau tidak bisa diakses." };
    label = (who as { full_name: string }).full_name;
  }
  const days = input.expires_days && input.expires_days > 0 ? Math.min(input.expires_days, 366) : null;
  const row = {
    scope: scopeJson(scope), label: (label || "Jadwal").slice(0, 120), range_kind: input.range_kind,
    date_from: fixed ? input.from : null, date_to: fixed ? input.to : null,
    expires_at: days ? new Date(Date.now() + days * 86_400_000).toISOString() : null, created_by: user.id,
  };
  const { data, error } = await supabase.from("schedule_shares").insert(row)
    .select("id, token, label, range_kind, date_from, date_to, expires_at, open_count, last_opened_at, created_at, scope").single();
  if (error || !data) return { error: error?.message.includes("row-level") ? "Anda tidak punya akses membuat link jadwal." : `Gagal membuat link: ${error?.message ?? ""}` };
  return { link: { ...(data as Omit<ShareLink, "mine">), mine: true } };
}

export async function revokeShare(id: string): Promise<{ error?: string }> {
  const { supabase } = await getMe();
  const { data, error } = await supabase.from("schedule_shares").update({ revoked_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error || !data?.length) return { error: "Hanya pembuat link atau pimpinan yang bisa mencabut link ini." };
  return {};
}
