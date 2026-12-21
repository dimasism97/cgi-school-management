import { notFound, redirect } from "next/navigation";
import { getMe } from "@/lib/data";
import { NoAccess } from "@/components/data/NoAccess";
import { Crumb } from "@/components/shell/Crumbs";
import { OfficeShell } from "@/components/office/OfficeShell";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await getMe();
  const { data } = await supabase.from("documents").select("title").eq("id", (await params).id).maybeSingle();
  return { title: data ? `Edit · ${data.title}` : "Edit dokumen" };
}

/** Full editor: takes the edit lock (released when leaving), autosaves, keeps versions. */
export default async function DocEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, perms } = await getMe();
  if (!perms.dokumen?.read) return <NoAccess title="Dokumen" />;
  if (!perms.dokumen.write) redirect(`/dokumen/${id}`);
  const [{ data: doc }, { data: versions }] = await Promise.all([
    supabase.from("documents").select("id, title, kind, folder, html, content, updated_at").eq("id", id).is("deleted_at", null).maybeSingle(),
    supabase.from("document_versions").select("id, created_at, created_by").eq("document_id", id).order("created_at", { ascending: false }).limit(30),
  ]);
  if (!doc) notFound();
  const ids = [...new Set((versions ?? []).map((v) => v.created_by).filter(Boolean) as string[])];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const names = Object.fromEntries((people ?? []).map((p) => [p.id, p.full_name as string]));
  return (
    <>
      <Crumb path={`/dokumen/${id}`} label={doc.title} />
      <Crumb path={`/dokumen/${id}/editor`} label="Edit" />
      <OfficeShell doc={doc as never} canWrite
        versions={(versions ?? []).map((v) => ({ id: v.id as number, at: v.created_at as string, by: names[v.created_by as string] ?? "" }))} />
    </>
  );
}
