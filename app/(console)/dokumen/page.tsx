import Link from "next/link";
import { getMe } from "@/lib/data";
import { tgl } from "@/lib/format";
import { PageHeader } from "@/components/data/PageHeader";
import { NoAccess } from "@/components/data/NoAccess";
import { NewDocBar } from "@/components/office/NewDocBar";
import { FileText, Sheet, Lock, FolderOpen } from "lucide-react";

export const metadata = { title: "Dokumen & Spreadsheet" };

type D = { id: string; title: string; kind: string; folder: string | null; updated_at: string; locked_by: string | null; locked_at: string | null; is_demo: boolean };

export default async function Dokumen({ searchParams }: { searchParams: Promise<{ q?: string; folder?: string }> }) {
  const sp = await searchParams;
  const { supabase, perms, user } = await getMe();
  if (!perms.dokumen?.read) return <NoAccess title="Dokumen" />;
  let q = supabase.from("documents").select("id, title, kind, folder, updated_at, locked_by, locked_at, is_demo").is("deleted_at", null).order("updated_at", { ascending: false }).limit(500);
  if (sp.q) q = q.ilike("title", `%${sp.q.replace(/[%,()]/g, " ")}%`);
  const [{ data }, { data: people }] = await Promise.all([q, supabase.from("profiles").select("id, full_name")]);
  const docs = (data ?? []) as D[];
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  const folders = [...new Set(docs.map((d) => d.folder || "Umum"))].sort();
  const shown = sp.folder ? docs.filter((d) => (d.folder || "Umum") === sp.folder) : docs;
  const isLocked = (d: D) => d.locked_by && d.locked_by !== user.id && d.locked_at && Date.now() - new Date(d.locked_at).getTime() < 10 * 60e3;

  return (
    <div>
      <PageHeader title="Dokumen & Spreadsheet" subtitle="Editor dokumen berkop CGI dan spreadsheet; impor/ekspor .docx, .xlsx, dan PDF" icon="FileText" />
      {perms.dokumen.write && <NewDocBar folders={folders} />}
      <div className="mt-4 grid gap-4 lg:grid-cols-[220px_1fr]">
        <nav className="glass h-fit rounded-[22px] p-2 text-sm">
          <Link href="/dokumen" className={`flex items-center gap-2 rounded-xl px-3 py-2 ${!sp.folder ? "bg-white/60 font-semibold dark:bg-white/10" : ""}`}><FolderOpen size={15} /> Semua <span className="ml-auto text-xs text-[var(--ink-2)]">{docs.length}</span></Link>
          {folders.map((f) => (
            <Link key={f} href={`/dokumen?folder=${encodeURIComponent(f)}`} className={`flex items-center gap-2 rounded-xl px-3 py-2 ${sp.folder === f ? "bg-white/60 font-semibold dark:bg-white/10" : ""}`}>
              <FolderOpen size={15} /> <span className="truncate">{f}</span> <span className="ml-auto text-xs text-[var(--ink-2)]">{docs.filter((d) => (d.folder || "Umum") === f).length}</span>
            </Link>
          ))}
        </nav>
        <div className="grid content-start gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((d) => (
            <Link key={d.id} href={`/dokumen/${d.id}`} className="glass group flex gap-3 rounded-[22px] p-4 transition hover:-translate-y-0.5">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${d.kind === "doc" ? "bg-sky-500/15 text-sky-700 dark:text-sky-300" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"}`}>
                {d.kind === "doc" ? <FileText size={20} /> : <Sheet size={20} />}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold group-hover:underline">{d.title}</span>
                <span className="block text-xs text-[var(--ink-2)]">{d.folder || "Umum"} · {tgl(d.updated_at, true)}</span>
                {isLocked(d) && <span className="mt-1 inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400"><Lock size={11} /> Diedit {names.get(d.locked_by!) ?? "pengguna lain"}</span>}
                {d.is_demo && <span className="chip chip-gray mt-1">contoh</span>}
              </span>
            </Link>
          ))}
          {!shown.length && <p className="glass col-span-full rounded-[22px] p-10 text-center text-sm text-[var(--ink-2)]">Belum ada dokumen. Buat baru atau impor file .docx / .xlsx.</p>}
        </div>
      </div>
    </div>
  );
}
