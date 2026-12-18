import Link from "next/link";
import { getMe } from "@/lib/data";
import { tgl } from "@/lib/format";
import { RESOURCES } from "@/lib/resources";
import { PageHeader } from "@/components/data/PageHeader";
import { AuditFilters } from "@/components/settings/AuditFilters";

export const metadata = { title: "Audit Log" };

const TABLE_RES = Object.fromEntries(RESOURCES.map((r) => [r.table, r]));
const ACT: Record<string, { label: string; cls: string }> = {
  insert: { label: "Tambah", cls: "chip-green" }, update: { label: "Ubah", cls: "chip-blue" }, delete: { label: "Hapus permanen", cls: "chip-red" },
};
const HIDE = new Set(["updated_at", "updated_by", "created_at", "created_by", "id", "content", "html", "locked_by", "locked_at", "is_demo"]);
const PAGE = 50;

function short(v: unknown) {
  if (v === null || v === undefined || v === "") return "∅";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return s.length > 60 ? s.slice(0, 57) + "…" : s;
}

export default async function Audit({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { supabase } = await getMe();
  const page = Math.max(1, Number(sp.page ?? 1));
  let q = supabase.from("audit_log").select("*", { count: "exact" }).order("at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  if (sp.t) q = q.eq("table_name", sp.t);
  if (sp.a) q = q.eq("actor", sp.a);
  if (sp.d) q = q.gte("at", `${sp.d}T00:00:00+07:00`).lt("at", `${sp.d}T23:59:59+07:00`);
  const [{ data, count }, { data: people }] = await Promise.all([q, supabase.from("profiles").select("id, full_name").order("full_name")]);
  const rows = (data ?? []) as { id: number; at: string; actor: string | null; actor_name: string | null; table_name: string; record_id: string | null; action: string; changes: Record<string, unknown> | null }[];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const qs = (p: number) => { const u = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]); u.set("page", String(p)); return `/audit?${u}`; };

  return (
    <div>
      <PageHeader title="Audit Log" subtitle={`${count ?? 0} catatan · siapa mengubah apa, kapan`} icon="History" />
      <AuditFilters tables={RESOURCES.map((r) => ({ value: r.table, label: r.title })).filter((v, i, a) => a.findIndex((x) => x.value === v.value) === i)} people={(people ?? []).map((p) => ({ value: p.id, label: p.full_name }))} />
      <ol className="glass divide-y divide-[var(--line)] rounded-[24px]">
        {rows.map((r) => {
          const res = TABLE_RES[r.table_name];
          const ch = r.changes ?? {};
          const isUpdate = r.action === "update";
          const soft = isUpdate && (ch.deleted_at as { ke?: unknown } | undefined)?.ke;
          const entries = Object.entries(ch).filter(([k]) => !HIDE.has(k) && (isUpdate || (ch[k] !== null && ch[k] !== "")));
          const name = !isUpdate ? (ch[res?.titleField ?? "name"] as string | undefined) ?? (ch.full_name as string | undefined) ?? (ch.title as string | undefined) : undefined;
          const act = soft ? { label: "Hapus", cls: "chip-red" } : ACT[r.action] ?? { label: r.action, cls: "chip-gray" };
          return (
            <li key={r.id} className="px-5 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="w-36 shrink-0 text-xs tabular-nums text-[var(--ink-2)]">{tgl(r.at, true)}</span>
                <b>{r.actor_name ?? "Sistem"}</b>
                <span className={`chip ${act.cls}`}>{act.label}</span>
                <span>{res?.singular ?? r.table_name}</span>
                {res && r.record_id && r.action !== "delete" ? <Link className="underline decoration-dotted" href={`/${res.key}/${r.record_id}`}>{name ?? "buka"}</Link> : name && <span>{name}</span>}
              </div>
              {isUpdate && !soft && entries.length > 0 && (
                <ul className="mt-1.5 space-y-0.5 pl-0 text-xs text-[var(--ink-2)] sm:pl-36">
                  {entries.slice(0, 8).map(([k, v]) => {
                    const d = v as { dari?: unknown; ke?: unknown };
                    const f = res?.fields.find((x) => x.name === k);
                    return <li key={k}><span className="font-medium text-[var(--ink)]">{f?.label ?? k}</span>: <s className="opacity-70">{short(d?.dari)}</s> → {short(d?.ke)}</li>;
                  })}
                  {entries.length > 8 && <li>+{entries.length - 8} kolom lain</li>}
                </ul>
              )}
            </li>
          );
        })}
        {!rows.length && <li className="p-10 text-center text-sm text-[var(--ink-2)]">Belum ada catatan.</li>}
      </ol>
      {pages > 1 && (
        <div className="mt-3 flex items-center justify-center gap-2 text-sm">
          {page > 1 && <Link className="btn btn-sm" href={qs(page - 1)}>← Sebelumnya</Link>}
          <span>Hal. {page} / {pages}</span>
          {page < pages && <Link className="btn btn-sm" href={qs(page + 1)}>Berikutnya →</Link>}
        </div>
      )}
    </div>
  );
}
