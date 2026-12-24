import { notFound } from "next/navigation";
import { getRes } from "@/lib/resources";
import { getMe, getRow, labelOf, refOptions } from "@/lib/data";
import { PageHeader } from "@/components/data/PageHeader";
import { RecordForm } from "@/components/data/RecordForm";
import { NoAccess } from "@/components/data/NoAccess";
import { Crumb } from "@/components/shell/Crumbs";

export default async function EditPage({ params }: { params: Promise<{ res: string; id: string }> }) {
  const { res: key, id } = await params;
  const res = getRes(key);
  if (!res) notFound();
  const { perms } = await getMe();
  if (!perms[res.module]?.write) return <NoAccess title={`Edit ${res.singular}`} />;
  const row = await getRow(res, id);
  if (!row) notFound();
  const options = await refOptions(res);
  const label = labelOf(res, row);
  return (
    <div className="mx-auto max-w-5xl">
      <Crumb path={`/${key}/${id}`} label={label} />
      <PageHeader title={`Edit ${res.singular.toLowerCase()}`} subtitle={label} context={label} icon={res.icon} />
      <RecordForm resKey={key} id={id} row={row} options={options} />
    </div>
  );
}
