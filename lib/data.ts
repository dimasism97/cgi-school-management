import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { RES, type Resource } from "@/lib/resources";
import { tgl } from "@/lib/format";

export type Profile = { id: string; username: string; full_name: string; role: string; title: string | null; must_change_password: boolean; avatar_path?: string | null };
export type Perms = Record<string, { read: boolean; write: boolean }>;

export const getMe = cache(async () => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const sub = auth?.claims?.sub;
  if (!sub) redirect("/login");
  // one round trip: profile + permission matrix row for this user's role
  const { data } = await supabase.rpc("me");
  const me = data as { profile: Profile & { is_active: boolean }; perms: Perms } | null;
  if (!me?.profile || me.profile.is_active === false) redirect("/api/logout?nonaktif=1");
  return { supabase, user: { id: sub }, profile: me.profile as Profile, perms: me.perms ?? {} };
});

export const ROLE_LABEL: Record<string, string> = {
  pimpinan: "Pimpinan", akademik: "Kepala Akademik", operasional: "Kepala Operasional",
  manager: "Manager Sekolah", admin_akademik: "Admin Akademik", admin_keuangan: "Admin Keuangan & TU",
};
export const MODULES: [string, string][] = [
  ["dashboard", "Dashboard"], ["ppdb", "Pendaftaran (PPDB)"], ["siswa", "Siswa"], ["pendidik", "Pendidik"], ["jadwal", "Jadwal & Absensi"],
  ["lokasi", "Lokasi Learning Center"], ["akademik", "Akademik"], ["ujian", "Ujian"], ["keuangan", "Keuangan"], ["honor", "Honor pendidik"],
  ["layanan", "Layanan orang tua"], ["tu", "Tata Usaha"], ["dokumen", "Dokumen"], ["mutu", "Mutu (ISO)"], ["pengaturan", "Pengaturan & pengguna"],
];

type Row = Record<string, unknown>;

/** Replace foreign-key ids with labels: returns a map field -> {id: label} */
export async function resolveRefs(res: Resource, rows: Row[]) {
  const { supabase } = await getMe();
  const out: Record<string, Record<string, string>> = {};
  const refFields = res.fields.filter((f) => f.type === "ref" && f.ref);
  await Promise.all(refFields.map(async (f) => {
    const target = RES[f.ref!];
    const ids = [...new Set(rows.map((r) => r[f.name]).filter(Boolean) as string[])];
    out[f.name] = {};
    if (!ids.length) return;
    const { data } = await supabase.from(target.table).select(target.key === "ruang" ? "id, name, location:locations(name)" : `id, ${target.titleField}${target.key === "siswa" ? ", nis" : ""}${target.key === "jadwal" ? ", starts_at" : ""}`).in("id", ids);
    (data as Row[] | null)?.forEach((d) => (out[f.name][d.id as string] = labelOf(target, d)));
  }));
  return out;
}

export function labelOf(res: Resource, row: Row): string {
  const v = row[res.titleField];
  if (res.key === "jadwal") return `${row.subject ?? "Sesi"} · ${tgl(row.starts_at, true)}`;
  if (res.key === "ruang" && row.location) return `${row.name} · ${(row.location as { name: string }).name}`;
  if (res.key === "laporan") return row.period === "semester" ? "Laporan semester" : "Laporan tengah semester";
  return v === null || v === undefined || v === "" ? "(tanpa nama)" : String(v);
}

export async function refOptions(res: Resource) {
  const { supabase } = await getMe();
  const out: Record<string, { value: string; label: string }[]> = {};
  const refFields = res.fields.filter((f) => f.type === "ref" && f.ref);
  await Promise.all(refFields.map(async (f) => {
    const target = RES[f.ref!];
    const cols = target.key === "jadwal" ? "id, subject, starts_at" : target.key === "ruang" ? "id, name, location:locations(name)" : `id, ${target.titleField}`;
    let q = supabase.from(target.table).select(cols).is("deleted_at", null).order(target.key === "jadwal" ? "starts_at" : target.titleField, { ascending: target.key !== "jadwal" }).limit(1000);
    if (f.refFilter) for (const [k, v] of Object.entries(f.refFilter)) q = q.eq(k, v);
    const { data } = await q;
    out[f.name] = ((data as Row[] | null) ?? []).map((d) => ({ value: d.id as string, label: labelOf(target, d) }));
  }));
  return out;
}

export const PAGE_SIZE = 50;

export async function listRows(res: Resource, params: { q?: string; page?: number; filters?: Record<string, string>; fk?: [string, string] }) {
  const { supabase } = await getMe();
  let q = supabase.from(res.table).select("*", { count: "exact" }).is("deleted_at", null);
  if (params.q && res.search?.length) {
    const term = params.q.replace(/[%,()]/g, " ").trim();
    if (term) q = q.or(res.search.map((c) => `${c}.ilike.%${term}%`).join(","));
  }
  for (const [k, v] of Object.entries(params.filters ?? {})) if (v) q = q.eq(k, v);
  if (params.fk) q = q.eq(params.fk[0], params.fk[1]);
  const ord = res.order ?? { column: "created_at", ascending: false };
  q = q.order(ord.column, { ascending: ord.ascending, nullsFirst: false });
  const page = Math.max(1, params.page ?? 1);
  q = q.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const { data, count, error } = await q;
  return { rows: (data ?? []) as Row[], count: count ?? 0, error: error?.message };
}

export const getRow = cache(async (res: Resource, id: string) => {
  const { supabase } = await getMe();
  const { data } = await supabase.from(res.table).select("*").eq("id", id).maybeSingle();
  return data as Row | null;
});
