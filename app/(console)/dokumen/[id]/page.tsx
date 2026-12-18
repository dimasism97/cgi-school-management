import { notFound } from "next/navigation";
import { getMe } from "@/lib/data";
import { NoAccess } from "@/components/data/NoAccess";
import { Crumb } from "@/components/shell/Crumbs";
import { OfficeShell } from "@/components/office/OfficeShell";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await getMe();
  const { data } = await supabase.from("documents").select("title").eq("id", (await params).id).maybeSingle();
  return { title: data?.title ?? "Dokumen" };
}

export default async function DocPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, perms, user } = await getMe();
  if (!perms.dokumen?.read) return <NoAccess title="Dokumen" />;
  const [{ data: doc }, { data: versions }] = await Promise.all([
    supabase.from("documents").select("id, title, kind, folder, html, content, locked_by, locked_at, updated_at").eq("id", id).is("deleted_at", null).maybeSingle(),
    supabase.from("document_versions").select("id, created_at, created_by").eq("document_id", id).order("created_at", { ascending: false }).limit(30),
  ]);
  if (!doc) notFound();
  const { data: people } = await supabase.from("profiles").select("id, full_name");
  const names = Object.fromEntries((people ?? []).map((p) => [p.id, p.full_name]));
  return (
    <>
      <Crumb path={`/dokumen/${id}`} label={doc.title} />
      <OfficeShell doc={doc as never} versions={(versions ?? []).map((v) => ({ id: v.id as number, at: v.created_at as string, by: names[v.created_by as string] ?? "" }))}
        canWrite={!!perms.dokumen.write} me={user.id} />
    </>
  );
}
