"use client";
import { askConfirm } from "@/components/glass/Confirm";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Check, Loader2, History, Trash2, CloudOff, BookOpen } from "lucide-react";
import { restoreVersion, deleteDocument } from "@/app/(console)/doc-actions";
import { useDocSession } from "./session";
import { GlassButton } from "@/components/glass/GlassButton";
import { useToast } from "@/components/glass/Toast";
import { tgl } from "@/lib/format";
import { DocEditor } from "./DocEditor";
import { VersionsPanel, useIsPhone, DocSkeleton, type Ver } from "./parts";
import { MobileDoc } from "./MobileDoc";
import type { FSheet } from "@/lib/office/xlsx";

const SheetEditor = dynamic(() => import("./SheetEditor").then((m) => m.SheetEditor), {
  ssr: false, loading: () => <div className="glass flex h-[70vh] items-center justify-center rounded-[24px] text-sm text-[var(--ink-2)]"><Loader2 className="mr-2 animate-spin" size={16} /> Memuat spreadsheet…</div>,
});

type Doc = { id: string; title: string; kind: "doc" | "sheet"; folder: string | null; html: string | null; content: FSheet[] | null; updated_at: string };

/** The editing screen (/dokumen/[id]/editor): takes the edit lock, autosaves, snapshots versions. Reading lives at /dokumen/[id]. */
export function OfficeShell(props: { doc: Doc; versions: Ver[]; canWrite: boolean }) {
  const phone = useIsPhone();
  if (phone === null) return <DocSkeleton />;
  return phone ? <MobileDoc {...props} startEditing /> : <DesktopEditor {...props} />;
}

function DesktopEditor({ doc, versions, canWrite }: { doc: Doc; versions: Ver[]; canWrite: boolean }) {
  const toast = useToast();
  const router = useRouter();
  const [title, setTitle] = useState(doc.title);
  const [folder, setFolder] = useState(doc.folder ?? "Umum");
  const [showVer, setShowVer] = useState(false);
  const { lockedBy, canSave: editable, status, savedAt, queue, flush } = useDocSession(doc.id, canWrite, doc.updated_at);

  const badge = {
    idle: <span className="inline-flex items-center gap-1"><Check size={13} /> Tersimpan {tgl(savedAt, true)}</span>,
    dirty: <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">● Belum tersimpan</span>,
    saving: <span className="inline-flex items-center gap-1"><Loader2 size={13} className="animate-spin" /> Menyimpan…</span>,
    saved: <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400"><Check size={13} /> Tersimpan {tgl(savedAt, true)}</span>,
    error: <span className="inline-flex items-center gap-1 text-red-600"><CloudOff size={13} /> Gagal menyimpan</span>,
  }[status];

  return (
    <div>
      <div className="glass sticky top-[calc(var(--hdr)+8px)] z-20 mb-[var(--sp-head)] transition-[top] duration-300 flex flex-nowrap items-center gap-2 rounded-[22px] p-2.5 sm:flex-wrap">
        <input value={title} readOnly={!editable} onChange={(e) => { setTitle(e.target.value); queue({ title: e.target.value }); }}
          className="min-w-0 flex-1 bg-transparent px-2 text-lg font-bold outline-none" style={{ fontFamily: "var(--font-display)" }} aria-label="Judul" />
        <input value={folder} readOnly={!editable} onChange={(e) => { setFolder(e.target.value); queue({ folder: e.target.value }); }} className="field hidden !h-9 !w-32 !text-xs sm:block" aria-label="Folder" />
        <span className="max-w-[6.5rem] truncate text-xs text-[var(--ink-2)] sm:max-w-none">{lockedBy ? <span className="inline-flex items-center gap-1 text-amber-700"><Lock size={13} /> Sedang diedit {lockedBy} — mode baca</span> : !canWrite ? "Mode baca" : badge}</span>
        <GlassButton size="sm" variant="primary" onClick={async () => { await flush(); router.push(`/dokumen/${doc.id}`); }} title="Selesai mengedit, kembali ke tampilan baca">
          <BookOpen size={14} /><span className="hidden sm:inline"> Selesai</span>
        </GlassButton>
        <GlassButton size="sm" onClick={() => setShowVer((s) => !s)}><History size={14} /><span className="hidden sm:inline"> Versi ({versions.length})</span></GlassButton>
        {editable && (
          <GlassButton size="sm" icon aria-label="Hapus dokumen" title="Hapus dokumen" className="text-red-700 dark:text-red-300" onClick={async () => { if (!(await askConfirm({ title: `Hapus dokumen “${title}”?`, message: "Dokumen beserta riwayat versinya hilang dari daftar untuk semua staf." }))) return; const r = await deleteDocument(doc.id); if (r?.error) toast(r.error, "err"); }}>
            <Trash2 size={14} />
          </GlassButton>
        )}
      </div>

      {lockedBy && (
        <div className="mb-[var(--sp-head)] flex flex-wrap items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-300">
          <Lock size={15} /> {lockedBy} sedang mengedit dokumen ini. Perubahan Anda tidak bisa disimpan sampai mereka selesai.
          <Link href={`/dokumen/${doc.id}`} className="ml-auto font-semibold underline">Buka tampilan baca</Link>
        </div>
      )}
      <VersionsPanel open={showVer} onClose={() => setShowVer(false)} versions={versions}
        onRestore={editable ? async (v) => {
          await flush();
          const r = await restoreVersion(doc.id, v.id); if (r.error) toast(r.error, "err"); else { toast(r.ok!); location.reload(); }
        } : undefined} />

      {doc.kind === "doc"
        ? <DocEditor id={doc.id} title={title} initial={doc.html ?? "<p></p>"} editable={editable} onChange={(html) => queue({ html })} />
        : <SheetEditor title={title} initial={doc.content ?? [{ name: "Sheet1", celldata: [] }]} editable={editable} onChange={(content) => queue({ content })} />}
    </div>
  );
}
