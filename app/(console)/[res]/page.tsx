import { notFound } from "next/navigation";
import { Upload } from "lucide-react";
import { getRes } from "@/lib/resources";
import { getMe, listRows, resolveRefs, getRow, labelOf, PAGE_SIZE } from "@/lib/data";
import { display } from "@/lib/format";
import { ViewTabs } from "@/components/data/ViewTabs";
import { PeekShell } from "@/components/data/PeekShell";
import { listViews } from "@/app/(console)/list-actions";
import { PageHeader } from "@/components/data/PageHeader";
import { ListView } from "@/components/data/ListView";
import { GlassLink } from "@/components/glass/GlassButton";
import { ShareRegistration } from "@/components/ppdb/ShareRegistration";
import { NoAccess } from "@/components/data/NoAccess";
import { AddButton } from "@/components/data/AddButton";
import { emptyInfo } from "@/lib/empty-server";

const EXTRA: Record<string, { href: string; label: string }[]> = {
  ppdb: [{ href: "/papan-ppdb", label: "Papan PPDB" }],
  jadwal: [{ href: "/kalender", label: "Kalender" }],
  pendidik: [{ href: "/cari-pendidik", label: "Cari pendidik" }],
  ruang: [{ href: "/papan-ruang", label: "Papan ruang" }],
  "pakai-ruang": [{ href: "/papan-ruang", label: "Papan ruang" }],
  tagihan: [{ href: "/keuangan", label: "Ringkasan & tagihan massal" }],
  laporan: [{ href: "/siapkan-laporan", label: "Siapkan banyak sekaligus" }],
  honor: [{ href: "/keuangan#bulanan", label: "Hitung dari absensi" }],
};

export async function generateMetadata({ params }: { params: Promise<{ res: string }> }) {
  return { title: getRes((await params).res)?.title ?? "Data" };
}

export default async function ListPage({ params, searchParams }: { params: Promise<{ res: string }>; searchParams: Promise<Record<string, string>> }) {
  const { res: key } = await params;
  const sp = await searchParams;
  const res = getRes(key);
  if (!res) notFound();
  const { perms } = await getMe();
  if (!perms[res.module]?.read) return <NoAccess title={res.title} />;
  const filters = Object.fromEntries(Object.entries(sp).filter(([k]) => k.startsWith("f_")).map(([k, v]) => [k.slice(2), v]));
  const page = Number(sp.page ?? 1);
  const { rows, count, error } = await listRows(res, { q: sp.q, page, filters });
  const refs = await resolveRefs(res, rows);
  const canWrite = !!perms[res.module]?.write;
  const [views, peekRow] = await Promise.all([listViews(key), sp.peek ? getRow(res, sp.peek) : Promise.resolve(null)]);
  const peek = peekRow && !peekRow.deleted_at ? peekRow : null;
  const peekRefs = peek ? await resolveRefs(res, [peek]) : {};
  // nothing here yet (as opposed to: nothing matches): the page itself says how to start, so the header doesn't repeat it
  const first = !count && !error && !sp.q && !Object.keys(filters).length;
  const empty = first ? await emptyInfo(key) : null;
  const list = <ListView resKey={key} rows={rows} refs={refs} count={count} page={page} pageSize={PAGE_SIZE} canWrite={canWrite} empty={empty} />;
  return (
    <div>
      <PageHeader title={res.title} subtitle={first ? undefined : `${count} ${res.singular.toLowerCase()}`} icon={res.icon}>
        {key === "ppdb" && <ShareRegistration />}
        {!first && EXTRA[key]?.map((x) => <GlassLink key={x.href} href={x.href}>{x.label}</GlassLink>)}
        {canWrite && !first && <GlassLink href={`/${key}/impor`}><Upload size={16} /> Impor</GlassLink>}
        {canWrite && !first && <AddButton resKey={key} singular={res.singular} />}
      </PageHeader>
      {error && <p className="mb-[var(--sp-head)] rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!first && <ViewTabs resKey={key} views={views} canShare={canWrite} />}
      {peek ? (
        <div className="grid items-start gap-[var(--sp-gap)] xl:grid-cols-[minmax(0,1fr)_400px]">
          {list}
          <PeekShell resKey={key} id={String(peek.id)} title={labelOf(res, peek)} subtitle={res.subtitle?.(peek)} canWrite={canWrite}>
            {[...new Set(res.fields.map((f) => f.section ?? "Data"))].map((sec) => {
              const fs = res.fields.filter((f) => (f.section ?? "Data") === sec && peek[f.name] !== null && peek[f.name] !== undefined && peek[f.name] !== "");
              if (!fs.length) return null;
              return (
                <section key={sec} className="mb-[var(--sp-part)] last:mb-0">
                  <h3 className="mb-[var(--sp-item)] text-[11px] font-bold tracking-wider text-[var(--color-academic)] uppercase" style={{ fontFamily: "var(--font-display)" }}>{sec}</h3>
                  <dl className="grid grid-cols-[minmax(0,40%)_1fr] gap-x-3 gap-y-2.5 text-sm">
                    {fs.map((f) => (
                      <div key={f.name} className="contents">
                        <dt className="text-[var(--ink-2)]">{f.label}</dt>
                        <dd className="break-words whitespace-pre-wrap">{display(f, peek[f.name], peekRefs[f.name])}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              );
            })}
          </PeekShell>
        </div>
      ) : list}
    </div>
  );
}
