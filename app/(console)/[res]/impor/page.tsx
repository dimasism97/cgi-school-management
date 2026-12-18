import { notFound } from "next/navigation";
import { getRes } from "@/lib/resources";
import { getMe, refOptions } from "@/lib/data";
import { PageHeader } from "@/components/data/PageHeader";
import { ImportWizard } from "@/components/data/ImportWizard";
import { NoAccess } from "@/components/data/NoAccess";

export default async function ImportPage({ params }: { params: Promise<{ res: string }> }) {
  const { res: key } = await params;
  const res = getRes(key);
  if (!res) notFound();
  const { perms } = await getMe();
  if (!perms[res.module]?.write) return <NoAccess title={`Impor ${res.title}`} />;
  const options = await refOptions(res);
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={`Impor ${res.title}`} subtitle="Dari Excel (.xlsx) atau CSV" icon={res.icon} />
      <div className="glass rounded-[24px] px-5 pt-5"><ImportWizard resKey={key} options={options} /></div>
    </div>
  );
}
