"use server";
import { revalidatePath } from "next/cache";
import { getMe, resolveRefs } from "@/lib/data";
import { RES, type Field } from "@/lib/resources";
import { KEYS } from "@/lib/import-keys";
import { logActivity } from "@/lib/activity-log";


type In = Record<string, string | null>;
export type ImportResult = { ok?: string; error?: string; inserted?: number; updated?: number; failed?: { row: number; message: string }[] };

const friendly = (m: string) =>
  /row-level|permission denied/i.test(m) ? "tidak punya hak menulis" : /check constraint/i.test(m) ? "ada nilai di luar pilihan yang diizinkan" : /duplicate key/i.test(m) ? "data sudah ada (duplikat)" : /foreign key/i.test(m) ? "relasi tidak ditemukan" : m;

function coerce(f: Field, v: string | null): unknown {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const s = String(v).trim();
  switch (f.type) {
    case "number": case "money": case "rating": {
      const n = Number(s.replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
      if (isNaN(n)) throw new Error(`${f.label}: "${s}" bukan angka`);
      return n;
    }
    case "bool": return /^(ya|y|yes|true|1|v|✓|aktif)$/i.test(s);
    case "datetime": return /[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s.replace(" ", "T").slice(0, 16)}:00+07:00`;
    default: return s;
  }
}

export async function importRecords(resKey: string, rows: In[], mode: "insert" | "upsert"): Promise<ImportResult> {
  const res = RES[resKey];
  if (!res) return { error: "Modul tidak dikenal" };
  const { supabase, perms } = await getMe();
  if (!perms[res.module]?.write) return { error: "Anda hanya punya akses baca di modul ini." };
  if (rows.length > 5000) return { error: "Maksimal 5.000 baris per impor. Pecah filenya." };
  const fields = res.fields.filter((f) => !f.hideInForm && f.type !== "readonly");
  const key = KEYS[resKey];
  const failed: ImportResult["failed"] = [];
  const toInsert: { i: number; row: Record<string, unknown> }[] = [];
  const toUpdate: { i: number; id?: string; nk?: string; row: Record<string, unknown> }[] = [];

  rows.forEach((r, i) => {
    try {
      const row: Record<string, unknown> = {};
      for (const f of fields) if (f.name in r) row[f.name] = coerce(f, r[f.name]);
      const id = r.id && /^[0-9a-f-]{36}$/i.test(String(r.id)) ? String(r.id) : undefined;
      const nk = key && r[key] ? String(r[key]).trim() : undefined;
      if (mode === "upsert" && (id || nk)) toUpdate.push({ i, id, nk, row });
      else {
        for (const f of fields) if (f.required && (row[f.name] === null || row[f.name] === undefined)) throw new Error(`${f.label} wajib diisi`);
        toInsert.push({ i, row });
      }
    } catch (e) { failed.push({ row: i + 2, message: (e as Error).message }); }
  });

  let updated = 0;
  if (toUpdate.length) {
    // find which keys exist; unknown keys become inserts
    const ids = toUpdate.filter((u) => u.id).map((u) => u.id!);
    const nks = toUpdate.filter((u) => !u.id && u.nk).map((u) => u.nk!);
    const found = new Map<string, string>();
    if (ids.length) (await supabase.from(res.table).select("id").in("id", ids).is("deleted_at", null)).data?.forEach((d) => found.set(d.id, d.id));
    if (nks.length && key) {
      const { data } = await supabase.from(res.table).select(`id, ${key}`).in(key, nks).is("deleted_at", null);
      ((data ?? []) as unknown as Record<string, string>[]).forEach((d) => found.set(String(d[key]), d.id));
    }
    for (const u of toUpdate) {
      const target = u.id ? found.get(u.id) : u.nk ? found.get(u.nk) : undefined;
      if (!target) {
        const miss = fields.find((f) => f.required && (u.row[f.name] === null || u.row[f.name] === undefined));
        if (miss) { failed.push({ row: u.i + 2, message: `tidak ditemukan untuk diperbarui, dan ${miss.label} kosong` }); continue; }
        toInsert.push({ i: u.i, row: u.row });
        continue;
      }
      const { error } = await supabase.from(res.table).update(u.row).eq("id", target);
      if (error) failed.push({ row: u.i + 2, message: friendly(error.message) }); else updated++;
    }
  }

  let inserted = 0;
  for (let k = 0; k < toInsert.length; k += 200) {
    const chunk = toInsert.slice(k, k + 200);
    const { error } = await supabase.from(res.table).insert(chunk.map((c) => c.row));
    if (!error) { inserted += chunk.length; continue; }
    // fall back to row-by-row so one bad row doesn't sink the batch
    for (const c of chunk) {
      const { error: e2 } = await supabase.from(res.table).insert(c.row);
      if (e2) failed.push({ row: c.i + 2, message: friendly(e2.message) }); else inserted++;
    }
  }
  revalidatePath("/", "layout");
  failed.sort((a, b) => a.row - b.row);
  await logActivity(supabase, "import", { res: resKey, inserted, updated, failed: failed.length });
  return { ok: `${inserted} baris ditambahkan, ${updated} diperbarui${failed.length ? `, ${failed.length} gagal` : ""}.`, inserted, updated, failed: failed.slice(0, 200) };
}

/** All rows of a module (filters as on the list page), with foreign keys resolved to labels, for .xlsx export. */
export async function exportRows(resKey: string, filters: Record<string, string>, q?: string) {
  const res = RES[resKey];
  const { supabase, perms } = await getMe();
  if (!res || !perms[res.module]?.read) return { error: "Tidak ada akses" };
  let query = supabase.from(res.table).select("*").is("deleted_at", null).limit(5000);
  if (q && res.search?.length) {
    const term = q.replace(/[%,()]/g, " ").trim();
    if (term) query = query.or(res.search.map((c) => `${c}.ilike.%${term}%`).join(","));
  }
  for (const [k, v] of Object.entries(filters)) if (v) query = query.eq(k, v);
  const ord = res.order ?? { column: "created_at", ascending: false };
  const { data, error } = await query.order(ord.column, { ascending: ord.ascending });
  if (error) return { error: error.message };
  const rows = (data ?? []) as Record<string, unknown>[];
  const [refs] = await Promise.all([resolveRefs(res, rows), logActivity(supabase, "export", { res: resKey, format: "xlsx", n: rows.length })]);
  return { rows, refs };
}

/** Live count for the mobile filter sheet ("Terapkan (n data)"). Only the module's declared filters are applied. */
export async function countRows(resKey: string, filters: Record<string, string>, q?: string) {
  const res = RES[resKey];
  const { supabase, perms } = await getMe();
  if (!res || !perms[res.module]?.read) return { count: 0 };
  let query = supabase.from(res.table).select("id", { count: "exact", head: true }).is("deleted_at", null);
  if (q && res.search?.length) {
    const term = q.replace(/[%,()]/g, " ").trim();
    if (term) query = query.or(res.search.map((c) => `${c}.ilike.%${term}%`).join(","));
  }
  for (const [k, v] of Object.entries(filters)) if (v && res.filters?.includes(k)) query = query.eq(k, v);
  const { count } = await query;
  return { count: count ?? 0 };
}
