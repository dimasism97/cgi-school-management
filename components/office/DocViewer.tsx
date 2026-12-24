"use client";
/** Read-only view of a document or spreadsheet (/dokumen/[id]): outline, find, zoom, word count, export, print, versions. Editing is /dokumen/[id]/editor. */
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useEditor } from "@tiptap/react";
import { Pencil, Lock, History, FileDown, Printer, Search, ListTree, Loader2, FolderOpen, Undo2, RotateCcw, MoreHorizontal } from "lucide-react";
import { getVersion, restoreVersion } from "@/app/(console)/doc-actions";
import { useToast } from "@/components/glass/Toast";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { ConfirmMorph } from "@/components/glass/ConfirmMorph";
import { tgl } from "@/lib/format";
import { track } from "@/lib/track";
import { docExtensions } from "@/lib/office/extensions";
import type { FSheet } from "@/lib/office/xlsx";
import { DocSurface, FindBar, useFindKeys, StatusBar, useZoom, useOutline, Outline, VersionsPanel, Pop, MenuItem, type Ver } from "./parts";
import { exportDocx } from "./DocEditor";
import { MobileDoc } from "./MobileDoc";
import { useIsPhone, DocSkeleton } from "./parts";

const SheetEditor = dynamic(() => import("./SheetEditor").then((m) => m.SheetEditor), {
  ssr: false, loading: () => <div className="glass flex h-[70vh] items-center justify-center rounded-[24px] text-sm text-[var(--ink-2)]"><Loader2 className="mr-2 animate-spin" size={16} /> Memuat spreadsheet…</div>,
});

type Doc = { id: string; title: string; kind: "doc" | "sheet"; folder: string | null; html: string | null; content: FSheet[] | null; updated_at: string };
type Preview = { id: number; at: string; html: string | null; content: FSheet[] | null };

type Props = { doc: Doc; versions: Ver[]; canWrite: boolean; lockedBy: string | null; updatedBy: string | null };

/** Phones get the full-page Finansia-style screen; tablets and desktops the page below. */
export function DocViewer(props: Props) {
  const phone = useIsPhone();
  const id = props.doc.id;
  useEffect(() => track("open_document", { res: "dokumen", id }), [id]);
  if (phone === null) return <DocSkeleton />;
  return phone ? <MobileDoc {...props} /> : <DesktopViewer {...props} />;
}

function DesktopViewer({ doc, versions, canWrite, lockedBy, updatedBy }: Props) {
  const toast = useToast();
  const router = useRouter();
  const [zoom, setZoom] = useZoom();
  const [find, setFind] = useState(false);
  const [toc, setToc] = useState(false);
  const [showVer, setShowVer] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const isDoc = doc.kind === "doc";

  const editor = useEditor({ immediatelyRender: false, editable: false, extensions: docExtensions(), content: doc.html ?? "<p></p>" }, [doc.id]);
  const outline = useOutline(editor);
  const openFind = useCallback(() => { if (isDoc) setFind(true); }, [isDoc]);
  useFindKeys(openFind, false);

  // "E" opens the editor (same key as record pages), unless typing or a dialog is open
  useEffect(() => {
    if (!canWrite) return;
    const k = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "e" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest("input,textarea,select,[contenteditable=true]") || document.querySelector("[role=dialog]")) return;
      e.preventDefault(); router.push(`/dokumen/${doc.id}/editor`);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [canWrite, doc.id, router]);

  const show = (p: Preview | null) => {
    setPreview(p);
    if (isDoc && editor) editor.commands.setContent((p ? p.html : doc.html) ?? "<p></p>", { emitUpdate: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const view = async (v: Ver) => {
    const r = await getVersion(doc.id, v.id);
    if ("error" in r) return toast(r.error!, "err");
    show({ id: v.id, at: r.at, html: r.html, content: (r.content as FSheet[] | null) ?? null });
    setShowVer(false);
  };
  const restore = async (id: number) => {
    const r = await restoreVersion(doc.id, id);
    if (r.error) toast(r.error, "err"); else { toast(r.ok!); location.reload(); }
  };

  const onExport = () => editor && exportDocx(doc.id, doc.title, editor.getHTML(), toast);
  const sheetData = (preview ? preview.content : doc.content) ?? [{ name: "Sheet1", celldata: [] }];

  return (
    <div>
      <div className="sticky top-[calc(var(--hdr)+8px)] z-20 mb-[var(--sp-head)] transition-[top] duration-300">
      <div className="glass flex items-center gap-2 rounded-[22px] p-2.5">
        <div className="min-w-0 flex-1 px-1.5">
          <h1 className="truncate text-lg font-bold leading-tight" style={{ fontFamily: "var(--font-display)" }}>{doc.title}</h1>
          <p className="flex min-w-0 items-center gap-1.5 truncate text-xs text-[var(--ink-2)]">
            <Link href={`/dokumen?folder=${encodeURIComponent(doc.folder || "Umum")}`} className="inline-flex shrink-0 items-center gap-1 hover:underline"><FolderOpen size={12} />{doc.folder || "Umum"}</Link>
            <span aria-hidden>·</span>
            {lockedBy
              ? <span className="inline-flex items-center gap-1 truncate text-amber-700 dark:text-amber-400"><Lock size={12} /> Sedang diedit {lockedBy}</span>
              : <span className="truncate">Diperbarui {tgl(doc.updated_at, true)}{updatedBy ? ` · ${updatedBy}` : ""}</span>}
          </p>
        </div>
        {isDoc && <button className="btn btn-sm btn-icon hidden sm:inline-flex xl:hidden" title="Daftar isi" aria-label="Daftar isi" onClick={() => setToc(true)}><ListTree size={15} /></button>}
        {isDoc && <button className="btn btn-sm btn-icon" title="Cari (Ctrl+F)" aria-label="Cari di dokumen" onClick={openFind}><Search size={15} /></button>}
        <button className="btn btn-sm hidden sm:inline-flex" title="Riwayat versi" onClick={() => setShowVer((s) => !s)}><History size={14} /> Versi</button>
        {isDoc && <button className="btn btn-sm hidden sm:inline-flex" title="Ekspor .docx" onClick={onExport}><FileDown size={14} /> .docx</button>}
        {isDoc && <button className="btn btn-sm btn-icon hidden sm:inline-flex" title="Cetak / simpan PDF" aria-label="Cetak atau simpan PDF" onClick={() => window.print()}><Printer size={15} /></button>}
        <span className="sm:hidden">
          <Pop title="Lainnya" width={220} label={<MoreHorizontal size={17} />}>
            {(close) => (
              <div className="space-y-0.5 text-sm">
                {isDoc && <MenuItem on={() => { close(); setToc(true); }}><ListTree size={15} /> Daftar isi</MenuItem>}
                <MenuItem on={() => { close(); setShowVer(true); }}><History size={15} /> Riwayat versi</MenuItem>
                {isDoc && <MenuItem on={() => { close(); void onExport(); }}><FileDown size={15} /> Ekspor .docx</MenuItem>}
                {isDoc && <MenuItem on={() => { close(); window.print(); }}><Printer size={15} /> Cetak / PDF</MenuItem>}
              </div>
            )}
          </Pop>
        </span>
        {canWrite && (
          <Link href={`/dokumen/${doc.id}/editor`} className="btn btn-sm btn-primary" title={lockedBy ? `Sedang diedit ${lockedBy}` : "Edit (E)"}>
            <Pencil size={14} /><span className="hidden sm:inline"> Edit</span>
          </Link>
        )}
      </div>
      {editor && <FindBar ed={editor} open={find} withReplace={false} onClose={() => setFind(false)} className="absolute right-0 top-full mt-2" />}
      </div>

      {preview && (
        <div className="mb-[var(--sp-head)] flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--color-gold)]/40 bg-[var(--color-gold)]/12 px-4 py-2.5 text-sm">
          <History size={15} /> Anda melihat versi <b>{tgl(preview.at, true)}</b> (hanya baca).
          <span className="ml-auto flex gap-2">
            {canWrite && <ConfirmMorph size="sm" variant="primary" confirmText="Pulihkan?" onConfirm={() => restore(preview.id)}><RotateCcw size={13} /> Pulihkan versi ini</ConfirmMorph>}
            <button className="btn btn-sm" onClick={() => show(null)}><Undo2 size={13} /> Versi terbaru</button>
          </span>
        </div>
      )}

      {isDoc ? (
        <div className="xl:grid xl:grid-cols-[13rem_minmax(0,1fr)] xl:gap-[var(--sp-gap)]">
          <aside className="no-print hidden xl:block">
            {editor && <Outline ed={editor} items={outline} className="glass sticky top-[calc(var(--hdr)+90px)] max-h-[calc(100vh-var(--hdr)-120px)] overflow-y-auto rounded-[20px] p-3" />}
          </aside>
          <div className="min-w-0">
            <DocSurface ed={editor} zoom={zoom} />
            {editor && <StatusBar ed={editor} zoom={zoom} setZoom={setZoom}
              extra={<button className="hidden underline-offset-2 hover:underline sm:inline" onClick={onExport}>Ekspor</button>} />}
          </div>
        </div>
      ) : (
        <SheetEditor key={preview?.id ?? "live"} title={doc.title} initial={sheetData} editable={false} onChange={() => {}} />
      )}

      <BottomSheet open={toc} onClose={() => setToc(false)} title="Daftar isi">
        {editor && <Outline ed={editor} items={outline} onPick={() => setToc(false)} className="pb-2" />}
      </BottomSheet>
      <VersionsPanel open={showVer} onClose={() => setShowVer(false)} versions={versions} viewing={preview?.id}
        onView={view} onRestore={canWrite ? (v) => restore(v.id) : undefined} />
    </div>
  );
}
