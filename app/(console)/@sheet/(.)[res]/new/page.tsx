import { notFound } from "next/navigation";
import { getRes } from "@/lib/resources";
import { getMe, refOptions } from "@/lib/data";
import { RecordForm } from "@/components/data/RecordForm";
import { SideSheet } from "@/components/shell/SideSheet";
import { NoAccess } from "@/components/data/NoAccess";

export default async function NewSheet({ params, searchParams }: { params: Promise<{ res: string }>; searchParams: Promise<Record<string, string>> }) {
  const { res: key } = await params;
  const sp = await searchParams;
  const res = getRes(key);
  if (!res) notFound();
  const { perms } = await getMe();
  if (!perms[res.module]?.write) return <SideSheet title={`Tambah ${res.singular.toLowerCase()}`}><NoAccess title={res.title} /></SideSheet>;
  const options = await refOptions(res);
  const { _return, ...prefill } = sp;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  for (const f of res.fields) if (f.type === "date" && f.required && !prefill[f.name] && f.name !== "birth_date") prefill[f.name] = today;
  return (
    <SideSheet title={`Tambah ${res.singular.toLowerCase()}`} subtitle={res.title} icon={res.icon}>
      <RecordForm resKey={key} id={null} row={null} options={options} prefill={prefill} returnTo={_return} variant="sheet" />
    </SideSheet>
  );
}
