import Link from "next/link";
import { getMe } from "@/lib/data";
import { tgl } from "@/lib/format";
import { PageHeader } from "@/components/data/PageHeader";
import { NoAccess } from "@/components/data/NoAccess";
import { DocSearch, NewDocBar } from "@/components/office/NewDocBar";
import { DocStarters } from "@/components/office/DocStarters";
import { EmptyState } from "@/components/data/EmptyState";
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
      {!docs.length && !sp.q ? <div className={perms.dokumen.write ? "mt-[var(--sp-gap)]" : undefined}>{perms.dokumen.write ? <DocStarters />
        : <EmptyState icon="FileText" title="Belum ada dokumen" text="Dokumen dan spreadsheet yang dibuat rekan akan tampil di sini. Peran Anda hanya bisa membacanya." />}</div> : (
      <section className={perms.dokumen.write ? "mt-[var(--sp-sec)]" : undefined}>
      <div className="sec-head flex-wrap">
        <h2 className="sec-title">{sp.q ? "Hasil pencarian" : sp.folder ?? "Semua dokumen"} <span className="text-sm font-medium text-[var(--ink-2)]">{shown.length}</span></h2>
        <DocSearch />
      </div>
      <div className="grid gap-[var(--sp-head)] lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-[var(--sp-gap)]">
        {/* phones: folders as one row of chips; wide screens: a list beside the documents */}
        <nav aria-label="Folder" className="no-scrollbar sp-bleed flex min-w-0 gap-2 overflow-x-auto py-0.5 lg:hidden">
          {[null, ...folders].map((f) => (
            <Link key={f ?? "semua"} href={f ? `/dokumen?folder=${encodeURIComponent(f)}` : "/dokumen"} aria-current={(sp.folder ?? null) === f ? "page" : undefined}
              className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold ${(sp.folder ?? null) === f ? "bg-[var(--color-navy)] text-white" : "pane"}`}>
              {f ?? "Semua"} <span className="text-[11px] tabular-nums opacity-70">{f ? docs.filter((d) => (d.folder || "Umum") === f).length : docs.length}</span>
            </Link>
          ))}
        </nav>
        <nav aria-label="Folder" className="glass hidden h-fit rounded-[24px] p-3 text-sm lg:block">
          <Link href="/dokumen" className={`flex items-center gap-2 rounded-xl px-3 min-h-[var(--sp-nav)] ${!sp.folder ? "bg-white/60 font-semibold dark:bg-white/10" : ""}`}><FolderOpen size={15} /> Semua <span className="ml-auto text-xs text-[var(--ink-2)]">{docs.length}</span></Link>
          {folders.map((f) => (
            <Link key={f} href={`/dokumen?folder=${encodeURIComponent(f)}`} className={`flex items-center gap-2 rounded-xl px-3 min-h-[var(--sp-nav)] ${sp.folder === f ? "bg-white/60 font-semibold dark:bg-white/10" : ""}`}>
              <FolderOpen size={15} /> <span className="truncate">{f}</span> <span className="ml-auto text-xs text-[var(--ink-2)]">{docs.filter((d) => (d.folder || "Umum") === f).length}</span>
            </Link>
          ))}
        </nav>
        <div className="sp-cards content-start sm:grid-cols-2 2xl:grid-cols-3">
          {shown.map((d) => (
            <Link key={d.id} href={`/dokumen/${d.id}`} className="lift glass group flex gap-4 rounded-[24px] p-[var(--sp-card)]">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${d.kind === "doc" ? "bg-sky-500/15 text-sky-700 dark:text-sky-300" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"}`}>
                {d.kind === "doc" ? <FileText size={20} /> : <Sheet size={20} />}
              </span>
              <span className="min-w-0">
                <span className="line-clamp-2 font-semibold group-hover:underline">{d.title}</span>
                <span className="block text-xs text-[var(--ink-2)]">{d.folder || "Umum"} · {tgl(d.updated_at, true)}</span>
                {isLocked(d) && <span className="mt-1 inline-flex items-center gap-1 text-xs text-amber-700 dark:text-amber-400"><Lock size={11} /> Diedit {names.get(d.locked_by!) ?? "pengguna lain"}</span>}
                {d.is_demo && <span className="chip chip-gray mt-1">contoh</span>}
              </span>
            </Link>
          ))}
          {!shown.length && <EmptyState className="col-span-full" icon="Search" title="Tidak ada yang cocok" text={sp.q ? `Tidak ada dokumen dengan judul “${sp.q}”.` : `Folder ${sp.folder} kosong.`} primary={{ label: "Tampilkan semua dokumen", href: "/dokumen" }} />}
        </div>
      </div>
      </section>)}
    </div>
  );
}
