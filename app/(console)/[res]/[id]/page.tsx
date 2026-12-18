import { notFound } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getRes, RES } from "@/lib/resources";
import { getMe, getRow, labelOf, listRows, resolveRefs } from "@/lib/data";
import { display, rupiah } from "@/lib/format";
import { PageHeader } from "@/components/data/PageHeader";
import { ListView } from "@/components/data/ListView";
import { RecordActions, AttendanceBar } from "@/components/data/RecordActions";
import { NoAccess } from "@/components/data/NoAccess";
import { Crumb } from "@/components/shell/Crumbs";
import { Chip } from "@/components/glass/Chip";

export async function generateMetadata({ params }: { params: Promise<{ res: string; id: string }> }) {
  const { res: key, id } = await params;
  const res = getRes(key);
  if (!res) return {};
  const row = await getRow(res, id);
  return { title: row ? labelOf(res, row) : res.singular };
}

export default async function DetailPage({ params }: { params: Promise<{ res: string; id: string }> }) {
  const { res: key, id } = await params;
  const res = getRes(key);
  if (!res) notFound();
  const { perms, profile } = await getMe();
  if (!perms[res.module]?.read) return <NoAccess title={res.title} />;
  const row = await getRow(res, id);
  if (!row || row.deleted_at) notFound();
  const refs = await resolveRefs(res, [row]);
  const label = labelOf(res, row);
  const sections = [...new Set(res.fields.map((f) => f.section ?? "Data"))];
  const children = await Promise.all((res.children ?? []).filter((c) => perms[RES[c.res].module]?.read).map(async (c) => {
    const cr = RES[c.res];
    const { rows, count } = await listRows(cr, { fk: [c.fk, id] });
    const crefs = await resolveRefs(cr, rows);
    return { c, cr, rows, count, crefs, canWrite: !!perms[cr.module]?.write };
  }));
  const statusVal = (row.status ?? row.stage) as string | undefined;
  return (
    <div className="mx-auto max-w-6xl">
      <Crumb path={`/${key}/${id}`} label={label} />
      <PageHeader title={label} subtitle={`${res.singular}${res.subtitle ? " · " + res.subtitle(row) : ""}`} icon={res.icon}>
        <RecordActions resKey={key} id={id} flags={{ canWrite: !!perms[res.module]?.write, isPimpinan: profile.role === "pimpinan", row }} />
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {statusVal && <Chip value={statusVal} />}
        {row.is_demo === true && <span className="chip chip-violet">DATA CONTOH</span>}
        {key === "tagihan" && <span className="chip chip-blue">Sisa {rupiah(Number(row.total) - Number(row.paid))}</span>}
      </div>
      {key === "jadwal" && <div className="mb-4"><AttendanceBar id={id} value={(row.attendance as string) ?? null} canWrite={!!perms.jadwal?.write} /></div>}
      <div className="grid gap-4 lg:grid-cols-2">
        {sections.map((sec) => {
          const fs = res.fields.filter((f) => (f.section ?? "Data") === sec);
          const long = fs.filter((f) => f.type === "textarea");
          return (
            <section key={sec} className={`glass rounded-[24px] p-5 ${long.length >= 3 ? "lg:col-span-2" : ""}`}>
              <h2 className="mb-3 text-sm font-bold tracking-wide text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{sec}</h2>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                {fs.map((f) => {
                  const v = row[f.name];
                  const txt = display(f, v, refs[f.name]);
                  const target = f.type === "ref" && v ? `/${f.ref}/${v}` : null;
                  return (
                    <div key={f.name} className={f.type === "textarea" || f.wide ? "sm:col-span-2" : ""}>
                      <dt className="text-[11px] font-semibold tracking-wider text-[var(--ink-2)] uppercase" style={{ fontFamily: "var(--font-display)" }}>{f.label}</dt>
                      <dd className="mt-0.5 text-[14px] whitespace-pre-wrap">
                        {target ? <Link className="font-medium text-[var(--color-navy-2)] underline decoration-[var(--color-gold)]/50 underline-offset-4 dark:text-[var(--color-academic)]" href={target}>{txt || "—"}</Link>
                          : f.type === "url" && v ? <a href={String(v)} target="_blank" rel="noreferrer" className="text-[var(--color-navy-2)] underline">{String(v)}</a>
                          : txt || <span className="text-[var(--ink-2)]/60">—</span>}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          );
        })}
      </div>
      {children.map(({ c, cr, rows, count, crefs, canWrite }) => (
        <section key={c.res} className="mt-6">
          <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
            <h2 className="text-base font-bold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{c.title} <span className="ml-1 text-sm font-medium text-[var(--ink-2)]">{count}</span></h2>
            {canWrite && <Link href={`/${c.res}/new?${c.fk}=${id}&_return=/${key}/${id}`} className="btn btn-sm"><Plus size={14} /> Tambah</Link>}
          </div>
          <ListView resKey={cr.key} rows={rows} refs={crefs} count={count} page={1} pageSize={50} compact hideCols={[c.fk]} />
        </section>
      ))}
      <p className="mt-6 px-1 text-xs text-[var(--ink-2)]">Dibuat {display({ name: "x", label: "", type: "datetime" }, row.created_at)} · diperbarui {display({ name: "x", label: "", type: "datetime" }, row.updated_at)}</p>
    </div>
  );
}
