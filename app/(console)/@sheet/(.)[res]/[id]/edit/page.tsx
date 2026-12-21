import { notFound, redirect } from "next/navigation";
import { getRes } from "@/lib/resources";
import { getMe, getRow, labelOf, refOptions } from "@/lib/data";
import { RecordForm } from "@/components/data/RecordForm";
import { SideSheet } from "@/components/shell/SideSheet";
import { NoAccess } from "@/components/data/NoAccess";

export default async function EditSheet({ params }: { params: Promise<{ res: string; id: string }> }) {
  const { res: key, id } = await params;
  const res = getRes(key);
  // not a data module: documents open their own editor page, anything else shows no sheet
  if (!res) { if (key === "dokumen") redirect(`/dokumen/${id}/editor`); return null; }
  const { perms } = await getMe();
  if (!perms[res.module]?.write) return <SideSheet title={`Edit ${res.singular.toLowerCase()}`}><NoAccess title={res.title} /></SideSheet>;
  const row = await getRow(res, id);
  if (!row) notFound();
  const options = await refOptions(res);
  return (
    <SideSheet title={`Edit ${res.singular.toLowerCase()}`} subtitle={labelOf(res, row)} icon={res.icon}>
      <RecordForm resKey={key} id={id} row={row} options={options} variant="sheet" />
    </SideSheet>
  );
}
