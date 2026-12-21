import { redirect } from "next/navigation";

/** The editor lives at /dokumen/[id]/editor (/edit is taken by the side-sheet intercept for data modules). */
export default async function DocEditAlias({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/dokumen/${(await params).id}/editor`);
}
