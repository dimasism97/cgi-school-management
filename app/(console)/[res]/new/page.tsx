import { notFound } from "next/navigation";
import { getRes } from "@/lib/resources";
import { getMe, refOptions } from "@/lib/data";
import { PageHeader } from "@/components/data/PageHeader";
import { RecordForm } from "@/components/data/RecordForm";
import { NoAccess } from "@/components/data/NoAccess";

export default async function NewPage({ params, searchParams }: { params: Promise<{ res: string }>; searchParams: Promise<Record<string, string>> }) {
  const { res: key } = await params;
  const sp = await searchParams;
  const res = getRes(key);
  if (!res) notFound();
  const { perms } = await getMe();
  if (!perms[res.module]?.write) return <NoAccess title={`Tambah ${res.singular}`} />;
  const options = await refOptions(res);
  const { _return, ...prefill } = sp;
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={`Tambah ${res.singular.toLowerCase()}`} subtitle={res.title} icon={res.icon} />
      <RecordForm resKey={key} id={null} row={null} options={options} prefill={prefill} returnTo={_return} />
    </div>
  );
}
