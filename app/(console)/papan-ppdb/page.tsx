import { getMe } from "@/lib/data";
import { PageHeader } from "@/components/data/PageHeader";
import { NoAccess } from "@/components/data/NoAccess";
import { GlassLink } from "@/components/glass/GlassButton";
import { Board, type Lead } from "@/components/ppdb/Board";
import { Plus, List } from "lucide-react";
import { ShareRegistration } from "@/components/ppdb/ShareRegistration";
import { EmptyState } from "@/components/data/EmptyState";
import { emptyInfo } from "@/lib/empty-server";

export const metadata = { title: "Papan PPDB" };

export default async function PapanPPDB() {
  const { supabase, perms } = await getMe();
  if (!perms.ppdb?.read) return <NoAccess title="Papan PPDB" />;
  const { data } = await supabase.from("leads")
    .select("id, child_name, parent_name, phone, child_age, stifin_type, stifin_drive, phase_interest, mode_interest, city, source, stage, pic, next_followup, received_at, student_id")
    .is("deleted_at", null).order("received_at", { ascending: false }).limit(500);
  const empty = data && !data.length ? await emptyInfo("ppdb", "/papan-ppdb") : null;
  return (
    <div>
      <PageHeader title="Papan PPDB" subtitle={empty ? undefined : "Seret kartu untuk memindah tahap. Kartu di tahap Aktif bisa dikonversi menjadi siswa."} icon="KanbanSquare">
        <ShareRegistration />
        {!empty && <GlassLink href="/ppdb"><List size={16} /> Tampilan daftar</GlassLink>}
        {perms.ppdb.write && !empty && <GlassLink href="/ppdb/new?_return=/papan-ppdb" variant="primary"><Plus size={16} /> Calon siswa</GlassLink>}
      </PageHeader>
      {empty ? <EmptyState {...empty} /> : <Board leads={(data ?? []) as Lead[]} canWrite={!!perms.ppdb.write} />}
    </div>
  );
}
