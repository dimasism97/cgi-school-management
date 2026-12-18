import { notFound } from "next/navigation";
import { getRes } from "@/lib/resources";
import { getMe, refOptions } from "@/lib/data";
import { ImportWizard } from "@/components/data/ImportWizard";
import { SideSheet } from "@/components/shell/SideSheet";
import { NoAccess } from "@/components/data/NoAccess";

export default async function ImportSheet({ params }: { params: Promise<{ res: string }> }) {
  const { res: key } = await params;
  const res = getRes(key);
  if (!res) notFound();
  const { perms } = await getMe();
  if (!perms[res.module]?.write) return <SideSheet title={`Impor ${res.title}`}><NoAccess title={res.title} /></SideSheet>;
  const options = await refOptions(res);
  return (
    <SideSheet title={`Impor ${res.title}`} subtitle="Dari Excel (.xlsx) atau CSV — kolom dikenali otomatis" icon={res.icon}>
      <ImportWizard resKey={key} options={options} />
    </SideSheet>
  );
}
