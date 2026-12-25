"use client";
import { askConfirm } from "@/components/glass/Confirm";
/**
 * Phone screen for a document (<768px), modelled on Finansia's document viewer: full page (app header and bottom nav hidden),
 * its own top bar (‹ · name + mode line · ⋯), reading first. The floating "Edit" pill morphs into a Batal · status · Simpan bar,
 * and a row of tool chips slides down under the top bar. Same screen for /dokumen/[id] and /dokumen/[id]/editor (starts editing).
 */
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import type { Editor } from "@tiptap/react";
import {
  ChevronLeft, MoreHorizontal, Pencil, ListTree, Search, History, FileDown, Printer, Upload, Trash2, Undo2, Redo2,
  AlignLeft, AlignCenter, AlignRight, AlignJustify, List, ListOrdered, ListChecks, IndentDecrease, IndentIncrease, Table as TableIcon,
  Image as ImageIcon, Plus, Link2, SeparatorHorizontal, Minus, Quote, Stamp, Merge, Split, Loader2, Lock, RotateCcw, Check, Baseline, Highlighter, RemoveFormatting,
} from "lucide-react";
import { deleteDocument, getVersion, restoreVersion } from "@/app/(console)/doc-actions";
import { useToast } from "@/components/glass/Toast";
import { ConfirmMorph } from "@/components/glass/ConfirmMorph";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { tgl } from "@/lib/format";
import { FONTS, SIZES, TEXT_COLORS, MARK_COLORS, CELL_COLORS } from "@/lib/office/extensions";
import type { FSheet } from "@/lib/office/xlsx";
import { Chip, Pop, MenuItem, Swatches, useEdTick, DocSurface, FindBar, StatusBar, useOutline, Outline, VersionsPanel, type Ver } from "./parts";
import { KOP } from "@/lib/office/starters";
import { useDocEditor, exportDocx, TableGrid, LinkForm } from "./DocEditor";
import { useDocSession } from "./session";

const SheetEditor = dynamic(() => import("./SheetEditor").then((m) => m.SheetEditor), {
  ssr: false, loading: () => <div className="flex h-[60vh] items-center justify-center text-sm text-[var(--ink-2)]"><Loader2 className="mr-2 animate-spin" size={16} /> Memuat spreadsheet…</div>,
});

type Doc = { id: string; title: string; kind: "doc" | "sheet"; folder: string | null; html: string | null; content: FSheet[] | null; updated_at: string };
type Preview = { id: number; at: string; html: string | null; content: FSheet[] | null };
const sel = "h-9 w-full rounded-[10px] border border-[#9FAEBB]/70 bg-white px-2 text-[13px] dark:border-white/15 dark:bg-white/5";
const label = "px-1 pt-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)]";

/* ---------- tool chips under the top bar ---------- */
function PhoneTools({ ed, onImage, onFind, uploading }: { ed: Editor; onImage: () => void; onFind: () => void; uploading: boolean }) {
  useEdTick(ed);
  const c = () => ed.chain().focus();
  const ts = ed.getAttributes("textStyle") as { fontFamily?: string; fontSize?: string; color?: string };
  const style = [1, 2, 3].find((l) => ed.isActive("heading", { level: l }));
  const item = ed.isActive("taskItem") ? "taskItem" : "listItem";
  const inList = ed.isActive("bulletList") || ed.isActive("orderedList") || ed.isActive("taskList");
  const inTable = ed.isActive("table");
  const align = (["left", "center", "right", "justify"] as const).find((a) => ed.isActive({ textAlign: a })) ?? "left";
  const AlignIcon = { left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify }[align];
  return (
    <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto px-3 py-2">
      <Chip title="Urungkan" on={() => c().undo().run()} disabled={!ed.can().undo()}><Undo2 size={16} /></Chip>
      <Chip title="Ulangi" on={() => c().redo().run()} disabled={!ed.can().redo()}><Redo2 size={16} /></Chip>
      <Chip title="Tebal" active={ed.isActive("bold")} on={() => c().toggleBold().run()} className="w-9 !px-0 text-[15px]">B</Chip>
      <Chip title="Miring" active={ed.isActive("italic")} on={() => c().toggleItalic().run()} className="w-9 !px-0 text-[15px] italic">I</Chip>
      <Chip title="Garis bawah" active={ed.isActive("underline")} on={() => c().toggleUnderline().run()} className="w-9 !px-0 text-[15px] underline">U</Chip>
      <Pop chip title="Gaya & huruf" width={260} active={!!style} label={<span>{style ? `Judul ${style}` : "Aa"}</span>}>
        {(close) => (
          <div className="space-y-1.5">
            <p className={label}>Gaya</p>
            <div className="grid grid-cols-2 gap-1">
              {[["p", "Paragraf"], ["1", "Judul 1"], ["2", "Judul 2"], ["3", "Judul 3"]].map(([v, l]) => (
                <MenuItem key={v} active={v === "p" ? !style : style === Number(v)} on={() => { if (v === "p") c().setParagraph().run(); else c().setHeading({ level: Number(v) as 1 | 2 | 3 }).run(); close(); }}>{l}</MenuItem>
              ))}
            </div>
            <p className={label}>Huruf</p>
            <select aria-label="Jenis huruf" className={sel} value={FONTS.some((f) => f.value === (ts.fontFamily ?? "")) ? ts.fontFamily ?? "" : ""}
              onChange={(e) => { const v = e.target.value; if (v) c().setFontFamily(v).run(); else c().unsetFontFamily().run(); }}>
              {FONTS.map((f) => <option key={f.label} value={f.value}>{f.label}</option>)}
            </select>
            <select aria-label="Ukuran huruf" className={sel} value={ts.fontSize ?? ""}
              onChange={(e) => { const v = e.target.value; if (v) c().setFontSize(v).run(); else c().unsetFontSize().run(); }}>
              <option value="">Ukuran bawaan</option>{SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <div className="grid grid-cols-4 gap-1 pt-1">
              <Chip title="Coret" active={ed.isActive("strike")} on={() => c().toggleStrike().run()} className="line-through">S</Chip>
              <Chip title="Subskrip" active={ed.isActive("subscript")} on={() => c().unsetSuperscript().toggleSubscript().run()}>x₂</Chip>
              <Chip title="Superskrip" active={ed.isActive("superscript")} on={() => c().unsetSubscript().toggleSuperscript().run()}>x²</Chip>
              <Chip title="Hapus format" on={() => { c().unsetAllMarks().run(); close(); }}><RemoveFormatting size={16} /></Chip>
            </div>
          </div>
        )}
      </Pop>
      <Pop chip title="Warna" width={248} label={<span className="flex flex-col items-center leading-none"><Baseline size={15} /><span className="mt-0.5 h-[3px] w-4 rounded-full" style={{ background: ts.color || "#1b2733" }} /></span>}>
        {(close) => (
          <div className="space-y-1.5">
            <p className={clsx(label, "flex items-center gap-1")}><Baseline size={12} /> Warna teks</p>
            <Swatches colors={TEXT_COLORS} custom noneLabel="Otomatis" onNone={() => { c().unsetColor().run(); close(); }} onPick={(v) => { c().setColor(v).run(); close(); }} />
            <p className={clsx(label, "flex items-center gap-1 pt-2")}><Highlighter size={12} /> Stabilo</p>
            <Swatches colors={MARK_COLORS} onNone={() => { c().unsetHighlight().run(); close(); }} onPick={(v) => { c().setHighlight({ color: v }).run(); close(); }} />
          </div>
        )}
      </Pop>
      <Pop chip title="Rata teks" width={196} label={<AlignIcon size={16} />}>
        {(close) => (
          <div className="grid grid-cols-4 gap-1">
            {([["left", AlignLeft, "Rata kiri"], ["center", AlignCenter, "Rata tengah"], ["right", AlignRight, "Rata kanan"], ["justify", AlignJustify, "Rata kiri-kanan"]] as const).map(([a, I, t]) => (
              <Chip key={a} title={t} active={align === a} on={() => { c().setTextAlign(a).run(); close(); }}><I size={16} /></Chip>
            ))}
          </div>
        )}
      </Pop>
      <Pop chip title="Daftar" width={236} active={inList} label={<span className="flex items-center gap-1"><List size={16} /> Daftar</span>}>
        {(close) => (
          <div className="space-y-0.5">
            <MenuItem active={ed.isActive("bulletList")} on={() => { c().toggleBulletList().run(); close(); }}><List size={15} /> Butir</MenuItem>
            <MenuItem active={ed.isActive("orderedList")} on={() => { c().toggleOrderedList().run(); close(); }}><ListOrdered size={15} /> Bernomor</MenuItem>
            <MenuItem active={ed.isActive("taskList")} on={() => { c().toggleTaskList().run(); close(); }}><ListChecks size={15} /> Daftar tugas (centang)</MenuItem>
            <div className="grid grid-cols-2 gap-1 pt-1">
              <Chip title="Kurangi inden" disabled={!inList || !ed.can().liftListItem(item)} on={() => c().liftListItem(item).run()}><IndentDecrease size={16} /> Inden</Chip>
              <Chip title="Tambah inden" disabled={!inList || !ed.can().sinkListItem(item)} on={() => c().sinkListItem(item).run()}><IndentIncrease size={16} /> Inden</Chip>
            </div>
          </div>
        )}
      </Pop>
      <Pop chip title="Tabel" width={252} active={inTable} label={<span className="flex items-center gap-1"><TableIcon size={16} /> Tabel</span>}>
        {(close) => inTable ? (
          <div className="space-y-0.5">
            <div className="grid grid-cols-2 gap-1">
              <Chip title="Baris di atas" on={() => c().addRowBefore().run()}>+ Baris ↑</Chip>
              <Chip title="Baris di bawah" on={() => c().addRowAfter().run()}>+ Baris ↓</Chip>
              <Chip title="Kolom di kiri" on={() => c().addColumnBefore().run()}>+ Kolom ←</Chip>
              <Chip title="Kolom di kanan" on={() => c().addColumnAfter().run()}>+ Kolom →</Chip>
              <Chip title="Gabung sel" disabled={!ed.can().mergeCells()} on={() => c().mergeCells().run()}><Merge size={15} /> Gabung</Chip>
              <Chip title="Pisah sel" disabled={!ed.can().splitCell()} on={() => c().splitCell().run()}><Split size={15} /> Pisah</Chip>
            </div>
            <MenuItem on={() => { c().toggleHeaderRow().run(); close(); }}>Baris judul (on/off)</MenuItem>
            <MenuItem on={() => { c().toggleHeaderColumn().run(); close(); }}>Kolom judul (on/off)</MenuItem>
            <p className={label}>Warna sel</p>
            <Swatches colors={CELL_COLORS} onNone={() => { c().setCellAttribute("backgroundColor", null).run(); close(); }} onPick={(v) => { c().setCellAttribute("backgroundColor", v).run(); close(); }} />
            <div className="my-1 border-t border-[var(--line)]" />
            <MenuItem danger on={async () => { close(); if (await askConfirm({ title: "Hapus baris ini?", message: "Isi selnya ikut terhapus. Masih bisa dibatalkan dengan tombol ↶." })) c().deleteRow().run(); }}>Hapus baris</MenuItem>
            <MenuItem danger on={async () => { close(); if (await askConfirm({ title: "Hapus kolom ini?", message: "Isi selnya ikut terhapus. Masih bisa dibatalkan dengan tombol ↶." })) c().deleteColumn().run(); }}>Hapus kolom</MenuItem>
            <MenuItem danger on={async () => { close(); if (await askConfirm({ title: "Hapus tabel ini?", message: "Seluruh isi tabel ikut terhapus. Masih bisa dibatalkan dengan tombol ↶." })) c().deleteTable().run(); }}><Trash2 size={15} /> Hapus tabel</MenuItem>
          </div>
        ) : (
          <div><p className={clsx(label, "mb-1.5")}>Sisipkan tabel</p><TableGrid onPick={(r, cl) => { c().insertTable({ rows: r, cols: Math.min(cl, 5), withHeaderRow: true }).run(); close(); }} /></div>
        )}
      </Pop>
      <Chip title="Sisipkan gambar" on={onImage}>{uploading ? <Loader2 size={16} className="animate-spin" /> : <ImageIcon size={16} />} Gambar</Chip>
      <Pop chip title="Sisipkan lainnya" width={252} label={<Plus size={16} />}>
        {(close) => (
          <div className="space-y-0.5">
            <p className={clsx(label, "flex items-center gap-1")}><Link2 size={12} /> Tautan</p>
            <div className="px-1 pb-1"><LinkForm ed={ed} close={close} /></div>
            <MenuItem on={() => { c().setPageBreak().run(); close(); }}><SeparatorHorizontal size={15} /> Halaman baru</MenuItem>
            <MenuItem on={() => { c().setHorizontalRule().run(); close(); }}><Minus size={15} /> Garis pemisah</MenuItem>
            <MenuItem active={ed.isActive("blockquote")} on={() => { c().toggleBlockquote().run(); close(); }}><Quote size={15} /> Kutipan</MenuItem>
            <MenuItem on={() => { c().insertContentAt(0, KOP).run(); close(); }}><Stamp size={15} /> Kop CGI di awal dokumen</MenuItem>
          </div>
        )}
      </Pop>
      <Chip title="Cari & ganti" on={onFind}><Search size={16} /></Chip>
    </div>
  );
}

/* ---------- the screen ---------- */
export function MobileDoc({ doc, versions, canWrite, lockedBy: lockedAtLoad = null, updatedBy = null, startEditing = false }: {
  doc: Doc; versions: Ver[]; canWrite: boolean; lockedBy?: string | null; updatedBy?: string | null; startEditing?: boolean;
}) {
  const toast = useToast();
  const router = useRouter();
  const isDoc = doc.kind === "doc";
  const [editing, setEditing] = useState(startEditing && canWrite);
  const [title, setTitle] = useState(doc.title);
  const [folder, setFolder] = useState(doc.folder ?? "Umum");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [find, setFind] = useState(false);
  const [toc, setToc] = useState(false);
  const [showVer, setShowVer] = useState(false);
  const [changed, setChanged] = useState(false);
  const [kb, setKb] = useState(false);
  const [vw, setVw] = useState(360);
  const s = useDocSession(doc.id, editing, doc.updated_at);
  const live = editing && s.canSave;
  const img = useRef<HTMLInputElement>(null);
  const docx = useRef<HTMLInputElement>(null);
  const start = useRef<{ html?: string; content?: FSheet[] }>({});
  const sheet = useRef<FSheet[]>(doc.content ?? [{ name: "Sheet1", celldata: [] }]);
  const [sheetKey, setSheetKey] = useState(0);

  const { editor, addImages, importDocx, uploading } = useDocEditor({
    id: doc.id, initial: doc.html ?? "<p></p>", editable: live && isDoc, placeholder: "Mulai menulis…",
    onChange: (html) => { if (!editing) return; s.queue({ html }); setChanged(true); },
  });
  const outline = useOutline(editor);

  // full page: hide the app header and bottom nav while this screen is open
  useEffect(() => {
    const h = document.documentElement;
    h.setAttribute("data-fullpage", "");
    const size = () => setVw(window.innerWidth);
    size(); window.addEventListener("resize", size);
    return () => { h.removeAttribute("data-fullpage"); window.removeEventListener("resize", size); };
  }, []);
  // on-screen keyboard open → tuck the bottom bar away so the text has room
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const f = () => setKb(window.innerHeight - vv.height > 140);
    vv.addEventListener("resize", f);
    return () => vv.removeEventListener("resize", f);
  }, []);

  const begin = useCallback(() => {
    if (!canWrite || preview) return;
    setChanged(false); setEditing(true);
    if (!isDoc) setSheetKey((k) => k + 1);
  }, [canWrite, preview, editor, isDoc]);
  // once the lock is ours the page becomes editable: put the caret at the end
  // …and remember how it looked, so Batal can put it back (also when the editor route opens straight into editing)
  useEffect(() => {
    if (!live) { start.current = {}; return; }
    start.current = { html: editor?.getHTML(), content: sheet.current };
    if (isDoc) editor?.commands.focus("end");
  }, [live, isDoc, editor]);
  const stop = useCallback(async (msg?: string) => {
    if (changed) await s.flush(true); else await s.flush();
    setEditing(false); setFind(false);
    if (!isDoc) setSheetKey((k) => k + 1);
    if (msg) toast(msg);
  }, [changed, s, isDoc, toast]);
  const discard = async () => {
    if (isDoc && editor && start.current.html != null) { editor.commands.setContent(start.current.html, { emitUpdate: true }); }
    if (!isDoc && start.current.content) { sheet.current = start.current.content; s.queue({ content: start.current.content }); }
    await s.flush();
    setEditing(false); setChanged(false); setFind(false);
    if (!isDoc) setSheetKey((k) => k + 1);
    toast("Perubahan dibatalkan");
  };

  // someone else holds the lock → back to reading
  useEffect(() => {
    if (editing && s.lockedBy) { toast(`Sedang diedit ${s.lockedBy}. Coba lagi nanti.`, "err"); setEditing(false); }
  }, [editing, s.lockedBy, toast]);
  // Android back key / app back: while editing it finishes editing instead of leaving
  useEffect(() => {
    const h = document.documentElement;
    if (editing) h.setAttribute("data-doc-editing", ""); else h.removeAttribute("data-doc-editing");
    const f = () => { void stop("Tersimpan"); };
    window.addEventListener("cgi:doc-back", f);
    return () => { window.removeEventListener("cgi:doc-back", f); h.removeAttribute("data-doc-editing"); };
  }, [editing, stop]);

  const show = (p: Preview | null) => {
    setPreview(p);
    if (isDoc) editor?.commands.setContent((p ? p.html : doc.html) ?? "<p></p>", { emitUpdate: false });
    else { sheet.current = (p ? p.content : doc.content) ?? [{ name: "Sheet1", celldata: [] }]; setSheetKey((k) => k + 1); }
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
  const back = () => { if (window.history.length > 1) router.back(); else router.push("/dokumen"); };
  const onExport = () => editor && exportDocx(doc.id, title, editor.getHTML(), toast);

  const statusText = { idle: `Tersimpan ${tgl(s.savedAt, true)}`, dirty: "Belum tersimpan", saving: "Menyimpan…", saved: `Tersimpan ${tgl(s.savedAt, true)}`, error: "Gagal menyimpan" }[s.status];
  const modeLine = editing
    ? <span className="text-[#2c5577] dark:text-[#a8c7e0]">Mode edit · {s.ready ? statusText : "membuka…"}</span>
    : lockedAtLoad ? <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400"><Lock size={11} /> Sedang diedit {lockedAtLoad}</span>
    : preview ? <span className="text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]">Versi {tgl(preview.at, true)} · hanya baca</span>
    : <span className="text-[var(--ink-2)]">{canWrite ? "Mode baca · ketuk Edit untuk mengubah" : `Mode baca · ${folder}${updatedBy ? ` · ${updatedBy}` : ""}`}</span>;

  const barW = Math.max(240, vw - 32);
  const showFab = canWrite && !preview && !toc && !showVer;

  return (
    <div className="mdoc min-h-[100dvh] bg-[#E9EEF2] dark:bg-[#0b1621]">
      <header className="sticky top-0 z-30 border-b border-[#E4EAEE] bg-white pt-[var(--sat)] dark:border-white/10 dark:bg-[#10202e]">
        <div className="relative flex items-center gap-2.5 px-3.5 py-3">
          <button onClick={back} aria-label="Kembali" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#9FAEBB]/70 bg-[#DFE6EC] text-[#153B59] active:scale-95 dark:border-white/15 dark:bg-white/10 dark:text-white"><ChevronLeft size={22} /></button>
          <div className="flex min-w-0 flex-1 flex-col">
            {editing
              ? <input value={title} onChange={(e) => { setTitle(e.target.value); s.queue({ title: e.target.value }); }} aria-label="Judul dokumen"
                  className="-mx-1 min-w-0 rounded-md bg-transparent px-1 text-[15px] font-bold leading-tight outline-none focus:bg-[#E9EEF2] dark:focus:bg-white/10" style={{ fontSize: 16 }} />
              : <b className="truncate text-[15px] leading-tight">{title}</b>}
            <small className="truncate text-[11.5px] font-bold">{modeLine}</small>
          </div>
          <Pop title="Lainnya" width={232} label={<MoreHorizontal size={20} />}
            btnClass="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#153B59] active:scale-95 aria-expanded:bg-[#DFE6EC] dark:text-white dark:aria-expanded:bg-white/10">
            {(close) => (
              <div className="space-y-0.5 text-[14px]">
                {isDoc && <MenuItem on={() => { close(); setToc(true); }}><ListTree size={16} /> Daftar isi</MenuItem>}
                {isDoc && <MenuItem on={() => { close(); setFind(true); }}><Search size={16} /> {editing ? "Cari & ganti" : "Cari di dokumen"}</MenuItem>}
                <MenuItem on={() => { close(); setShowVer(true); }}><History size={16} /> Riwayat versi</MenuItem>
                {isDoc && <MenuItem on={() => { close(); void onExport(); }}><FileDown size={16} /> Ekspor .docx</MenuItem>}
                {isDoc && <MenuItem on={() => { close(); window.print(); }}><Printer size={16} /> Cetak / PDF</MenuItem>}
                {editing && (
                  <>
                    <div className="my-1 border-t border-[var(--line)]" />
                    <p className={label}>Folder</p>
                    <input value={folder} onChange={(e) => { setFolder(e.target.value); s.queue({ folder: e.target.value }); }} className={clsx(sel, "mb-1")} aria-label="Folder" />
                    {isDoc && <MenuItem on={() => { close(); docx.current?.click(); }}><Upload size={16} /> Impor .docx (ganti isi)</MenuItem>}
                    <MenuItem danger on={async () => { close(); if (!(await askConfirm({ title: `Hapus dokumen “${doc.title}”?`, message: "Dokumen beserta riwayat versinya hilang dari daftar untuk semua staf." }))) return; const r = await deleteDocument(doc.id); if (r?.error) toast(r.error, "err"); }}><Trash2 size={16} /> Hapus dokumen</MenuItem>
                  </>
                )}
              </div>
            )}
          </Pop>
          {isDoc && editor && <FindBar ed={editor} open={find} withReplace={editing} onClose={() => setFind(false)} className="absolute inset-x-3 top-full mt-2 !w-auto" />}
        </div>
        <AnimatePresence initial={false}>
          {editing && isDoc && editor && s.ready && (
            <motion.div key="tools" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.38, ease: [0.2, 0.8, 0.2, 1] }} className="overflow-hidden border-t border-[#E4EAEE] dark:border-white/10">
              <PhoneTools ed={editor} uploading={uploading} onImage={() => img.current?.click()} onFind={() => setFind(true)} />
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {preview && (
        <div className="mx-3 mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--color-gold)]/40 bg-[var(--color-gold)]/12 px-3.5 py-2.5 text-[13px]">
          <History size={15} /> Versi {tgl(preview.at, true)}
          <span className="ml-auto flex gap-2">
            {canWrite && <ConfirmMorph size="sm" variant="primary" confirmText="Pulihkan?" onConfirm={() => restore(preview.id)}><RotateCcw size={13} /> Pulihkan</ConfirmMorph>}
            <button className="btn btn-sm" onClick={() => show(null)}><Undo2 size={13} /> Terbaru</button>
          </span>
        </div>
      )}

      <div className="px-3 pt-4 pb-[calc(7rem+env(safe-area-inset-bottom))]">
        {isDoc ? (
          <>
            <DocSurface ed={editor} zoom={1} />
            {editor && <StatusBar ed={editor} zoom={1} setZoom={() => {}} className="!ml-1" />}
          </>
        ) : (
          <SheetEditor key={`${sheetKey}-${live ? "e" : "r"}`} title={title} initial={sheet.current} editable={live}
            onChange={(c) => { sheet.current = c; if (editing) { s.queue({ content: c }); setChanged(true); } }} />
        )}
      </div>

      <input ref={img} type="file" accept="image/*" multiple hidden onChange={(e) => { const fs = [...(e.target.files ?? [])]; if (fs.length) void addImages(fs); e.target.value = ""; }} />
      <input ref={docx} type="file" accept=".docx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importDocx(f); e.target.value = ""; }} />

      {/* Edit pill ⇄ Batal · status · Simpan bar */}
      {showFab && (
        <motion.div
          initial={false}
          animate={{ width: editing ? barW : 112, height: editing ? 60 : 52, borderRadius: editing ? 20 : 26, backgroundColor: editing ? "#ffffff" : "#153B59", y: editing && kb ? 120 : 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 30, mass: 0.9 }}
          className="fixed right-4 bottom-[calc(20px+env(safe-area-inset-bottom))] z-30 overflow-hidden shadow-[0_10px_28px_rgba(14,42,74,.25)] dark:shadow-[0_10px_28px_rgba(0,0,0,.5)] print:hidden">
          <button onClick={begin} aria-hidden={editing} tabIndex={editing ? -1 : 0}
            className={clsx("absolute inset-0 flex items-center justify-center gap-2 text-[14px] font-bold text-white transition-opacity duration-200", editing ? "pointer-events-none opacity-0" : "opacity-100")}>
            <Pencil size={17} /> Edit
          </button>
          <div className={clsx("absolute inset-0 flex items-center gap-1.5 px-2 transition-opacity", editing ? "opacity-100 delay-150 duration-300" : "pointer-events-none opacity-0 duration-150")} aria-hidden={!editing}>
            {changed
              ? <button onClick={async () => { if (await askConfirm({ title: "Buang perubahan ini?", message: "Isi dokumen kembali seperti sebelum Anda mulai mengedit.", action: "Buang" })) discard(); }} className="h-11 shrink-0 rounded-[14px] border border-[#9FAEBB]/70 bg-[#DFE6EC] px-3.5 text-[13px] font-bold text-[#153B59]">Batal</button>
              : <button onClick={() => void stop()} className="h-11 shrink-0 rounded-[14px] border border-[#9FAEBB]/70 bg-[#DFE6EC] px-3.5 text-[13px] font-bold text-[#153B59]">Batal</button>}
            <span className="flex min-w-0 flex-1 items-center justify-center gap-1 truncate text-[12px] text-[#5A6A77]">
              {s.status === "saving" ? <Loader2 size={12} className="animate-spin" /> : s.status === "dirty" ? null : <Check size={12} />}
              {s.status === "dirty" ? "Belum tersimpan" : s.status === "saving" ? "Menyimpan…" : s.status === "error" ? "Gagal menyimpan" : "Tersimpan otomatis"}
            </span>
            <button onClick={() => void stop("Tersimpan")} className="h-11 shrink-0 rounded-[14px] bg-[#1d7a4e] px-[18px] text-[13px] font-bold text-white active:scale-95">Simpan</button>
          </div>
        </motion.div>
      )}

      <BottomSheet open={toc} onClose={() => setToc(false)} title="Daftar isi">
        {editor && <Outline ed={editor} items={outline} onPick={() => setToc(false)} className="pb-2 [&>p:first-child]:hidden" />}
      </BottomSheet>
      <VersionsPanel open={showVer} onClose={() => setShowVer(false)} versions={versions} viewing={preview?.id}
        onView={editing ? undefined : view} onRestore={canWrite && !editing ? (v) => restore(v.id) : undefined} />
    </div>
  );
}
