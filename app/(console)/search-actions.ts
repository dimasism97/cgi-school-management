"use server";
import { getMe } from "@/lib/data";
import { RES, optionLabel } from "@/lib/resources";
import { rupiah } from "@/lib/format";

export type SearchHit = { kind: "siswa" | "pendidik" | "ppdb" | "tagihan" | "dokumen"; id: string; title: string; subtitle: string; href: string };
type Row = Record<string, unknown>;

const LIMIT = 5;
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const join = (...parts: unknown[]) => parts.map(s).filter(Boolean).join(" · ");

/** Ctrl+K data search. Runs as the signed-in user, so RLS decides what comes back; modules without read access are skipped. */
export async function globalSearch(raw: string): Promise<SearchHit[]> {
  // same sanitising as listRows: characters that would break a PostgREST or() filter
  const term = s(raw).replace(/[%,()\\*]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  if (term.length < 2) return [];
  const { supabase, perms } = await getMe();
  const like = `%${term}%`;
  const can = (m: string) => !!perms[m]?.read;
  const jobs: Promise<SearchHit[]>[] = [];

  if (can("siswa")) jobs.push((async () => {
    const { data } = await supabase.from("students").select("id, full_name, nickname, nis, phase, year_level, status")
      .is("deleted_at", null).or(`full_name.ilike.${like},nickname.ilike.${like},nis.ilike.${like}`).order("full_name").limit(LIMIT);
    return ((data ?? []) as Row[]).map((r) => ({ kind: "siswa" as const, id: s(r.id), title: s(r.full_name), subtitle: join(r.nis, r.phase, r.year_level, r.status), href: `/siswa/${r.id}` }));
  })());

  if (can("pendidik")) jobs.push((async () => {
    const { data } = await supabase.from("teachers").select("id, full_name, code, subjects, status")
      .is("deleted_at", null).or(`full_name.ilike.${like},code.ilike.${like}`).order("full_name").limit(LIMIT);
    return ((data ?? []) as Row[]).map((r) => ({ kind: "pendidik" as const, id: s(r.id), title: s(r.full_name), subtitle: join(r.code, r.subjects), href: `/pendidik/${r.id}` }));
  })());

  if (can("ppdb")) jobs.push((async () => {
    const { data } = await supabase.from("leads").select("id, child_name, parent_name, phone, stage")
      .is("deleted_at", null).or(`child_name.ilike.${like},parent_name.ilike.${like},phone.ilike.${like}`).order("received_at", { ascending: false }).limit(LIMIT);
    const stage = RES.ppdb.fields.find((f) => f.name === "stage");
    return ((data ?? []) as Row[]).map((r) => ({
      kind: "ppdb" as const, id: s(r.id), title: s(r.child_name),
      subtitle: join(r.parent_name && `Orang tua: ${r.parent_name}`, r.phone, optionLabel(stage, r.stage)), href: `/ppdb/${r.id}`,
    }));
  })());

  if (can("keuangan")) jobs.push((async () => {
    const { data } = await supabase.from("invoices").select("id, number, student_id, total, status")
      .is("deleted_at", null).ilike("number", like).order("period_month", { ascending: false }).limit(LIMIT);
    const rows = (data ?? []) as Row[];
    const ids = [...new Set(rows.map((r) => s(r.student_id)).filter(Boolean))];
    const names = new Map<string, string>();
    if (ids.length) {
      const { data: st } = await supabase.from("students").select("id, full_name").in("id", ids);
      for (const x of (st ?? []) as Row[]) names.set(s(x.id), s(x.full_name));
    }
    return rows.map((r) => ({ kind: "tagihan" as const, id: s(r.id), title: s(r.number), subtitle: join(names.get(s(r.student_id)), rupiah(r.total), r.status), href: `/tagihan/${r.id}` }));
  })());

  if (can("dokumen")) jobs.push((async () => {
    const { data } = await supabase.from("documents").select("id, title, kind, folder")
      .is("deleted_at", null).ilike("title", like).order("updated_at", { ascending: false }).limit(LIMIT);
    return ((data ?? []) as Row[]).map((r) => ({
      kind: "dokumen" as const, id: s(r.id), title: s(r.title) || "Tanpa judul",
      subtitle: join(r.kind === "sheet" ? "Spreadsheet" : "Dokumen", r.folder || "Umum"), href: `/dokumen/${r.id}`,
    }));
  })());

  // one failing table must not hide the others
  const settled = await Promise.allSettled(jobs);
  return settled.flatMap((x) => (x.status === "fulfilled" ? x.value : []));
}
