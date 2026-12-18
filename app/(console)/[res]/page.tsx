import { notFound } from "next/navigation";
import { Upload } from "lucide-react";
import { getRes } from "@/lib/resources";
import { getMe, listRows, resolveRefs, PAGE_SIZE } from "@/lib/data";
import { PageHeader } from "@/components/data/PageHeader";
import { ListView } from "@/components/data/ListView";
import { GlassLink } from "@/components/glass/GlassButton";
import { NoAccess } from "@/components/data/NoAccess";
import { AddButton } from "@/components/data/AddButton";

const EXTRA: Record<string, { href: string; label: string }[]> = {
  ppdb: [{ href: "/papan-ppdb", label: "Papan PPDB" }],
  jadwal: [{ href: "/kalender", label: "Kalender" }],
  tagihan: [{ href: "/keuangan", label: "Ringkasan & tagihan massal" }],
  honor: [{ href: "/keuangan#honor", label: "Hitung dari absensi" }],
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
  return (
    <div>
      <PageHeader title={res.title} subtitle={`${count} ${res.singular.toLowerCase()}`} icon={res.icon}>
        {EXTRA[key]?.map((x) => <GlassLink key={x.href} href={x.href}>{x.label}</GlassLink>)}
        {perms[res.module]?.write && <GlassLink href={`/${key}/impor`}><Upload size={16} /> Impor</GlassLink>}
        {perms[res.module]?.write && <AddButton resKey={key} singular={res.singular} />}
      </PageHeader>
      {error && <p className="mb-3 rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-700">{error}</p>}
      <ListView resKey={key} rows={rows} refs={refs} count={count} page={page} pageSize={PAGE_SIZE} canWrite={!!perms[res.module]?.write} />
    </div>
  );
}
