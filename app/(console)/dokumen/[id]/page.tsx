import { notFound } from "next/navigation";
import { getMe } from "@/lib/data";
import { NoAccess } from "@/components/data/NoAccess";
import { Crumb } from "@/components/shell/Crumbs";
import { DocViewer } from "@/components/office/DocViewer";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { supabase } = await getMe();
  const { data } = await supabase.from("documents").select("title").eq("id", (await params).id).maybeSingle();
  return { title: data?.title ?? "Dokumen" };
}

/** Reading view. Editing (lock, autosave) is /dokumen/[id]/editor. */
export default async function DocPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, perms, user } = await getMe();
  if (!perms.dokumen?.read) return <NoAccess title="Dokumen" />;
  const [{ data: doc }, { data: versions }] = await Promise.all([
    supabase.from("documents").select("id, title, kind, folder, html, content, locked_by, locked_at, updated_at, updated_by").eq("id", id).is("deleted_at", null).maybeSingle(),
    supabase.from("document_versions").select("id, created_at, created_by").eq("document_id", id).order("created_at", { ascending: false }).limit(30),
  ]);
  if (!doc) notFound();
  const ids = [...new Set([doc.locked_by, doc.updated_by, ...(versions ?? []).map((v) => v.created_by)].filter(Boolean) as string[])];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const names = Object.fromEntries((people ?? []).map((p) => [p.id, p.full_name as string]));
  const lockFresh = doc.locked_by && doc.locked_by !== user.id && doc.locked_at && Date.now() - new Date(doc.locked_at).getTime() < 10 * 60e3;
  return (
    <>
      <Crumb path={`/dokumen/${id}`} label={doc.title} />
      <DocViewer doc={doc as never} canWrite={!!perms.dokumen.write}
        lockedBy={lockFresh ? names[doc.locked_by as string] ?? "pengguna lain" : null}
        updatedBy={doc.updated_by ? names[doc.updated_by as string] ?? null : null}
        versions={(versions ?? []).map((v) => ({ id: v.id as number, at: v.created_at as string, by: names[v.created_by as string] ?? "" }))} />
    </>
  );
}
