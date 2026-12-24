"use client";
import { askConfirm } from "@/components/glass/Confirm";
/** Full document editor (/dokumen/[id]/editor): grouped toolbar, image upload (button, paste, drop), find & replace, word count, zoom. */
import { useEditor, type Editor } from "@tiptap/react";
import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  Bold, Italic, Underline, Strikethrough, Subscript as SubIcon, Superscript as SupIcon, List, ListOrdered, ListChecks, Quote,
  AlignLeft, AlignCenter, AlignRight, AlignJustify, Table as TableIcon, Image as ImageIcon, Link2, Undo2, Redo2, Highlighter, Minus,
  Printer, FileDown, Upload, Trash2, Stamp, Plus, RemoveFormatting, IndentIncrease, IndentDecrease, SeparatorHorizontal, Search,
  Merge, Split, PaintBucket, Baseline, Loader2,
} from "lucide-react";
import { docxToHtml, download } from "@/lib/office/xlsx";
import { useToast } from "@/components/glass/Toast";
import { docExtensions, htmlForDocx, FONTS, SIZES, TEXT_COLORS, MARK_COLORS, CELL_COLORS } from "@/lib/office/extensions";
import { Btn, Sep, Pop, MenuItem, Swatches, useEdTick, DocSurface, FindBar, useFindKeys, StatusBar, useZoom } from "./parts";

export const KOP = `<p style="text-align:center"><strong>CGI HOMESCHOOL</strong></p><p style="text-align:center">Yayasan Cendekia Global Intrapersona · Jakarta · Melayani seluruh Indonesia</p><hr>`;
const sel = "h-8 shrink-0 rounded-lg bg-transparent px-1 text-xs outline-none hover:bg-white/60 dark:hover:bg-white/10";

export async function exportDocx(id: string, title: string, html: string, toast: ReturnType<typeof useToast>) {
  const r = await fetch("/api/export/docx", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, html: htmlForDocx(html) }) });
  if (!r.ok) return toast("Ekspor gagal. Coba lagi sebentar.", "err");
  download(await r.blob(), `${title || "dokumen"}.docx`);
}

export function TableGrid({ onPick }: { onPick: (r: number, c: number) => void }) {
  const [h, setH] = useState({ r: 0, c: 0 });
  return (
    <div>
      <div className="grid grid-cols-8 gap-[3px]" onMouseLeave={() => setH({ r: 0, c: 0 })}>
        {Array.from({ length: 48 }, (_, i) => {
          const r = Math.floor(i / 8) + 1, c = (i % 8) + 1;
          return <button key={i} type="button" aria-label={`${r} × ${c}`} onMouseEnter={() => setH({ r, c })} onFocus={() => setH({ r, c })}
            onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(r, c)}
            className={clsx("h-5 rounded-[4px] border", r <= h.r && c <= h.c ? "border-[var(--color-gold)] bg-[var(--color-gold)]/40" : "border-[#6d91ac]/40 bg-white/80 dark:bg-white/10")} />;
        })}
      </div>
      <p className="mt-1.5 text-center text-xs text-[var(--ink-2)]">{h.r ? `${h.r} baris × ${h.c} kolom` : "Pilih ukuran tabel"}</p>
    </div>
  );
}

export function LinkForm({ ed, close }: { ed: Editor; close: () => void }) {
  const [u, setU] = useState((ed.getAttributes("link").href as string | undefined) ?? "https://");
  const apply = () => {
    const v = u.trim();
    if (!v || v === "https://") ed.chain().focus().extendMarkRange("link").unsetLink().run();
    else ed.chain().focus().extendMarkRange("link").setLink({ href: /^(https?:|mailto:|tel:|\/)/i.test(v) ? v : `https://${v}` }).run();
    close();
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); apply(); }} className="space-y-2">
      <input autoFocus value={u} onChange={(e) => setU(e.target.value)} className="field !h-9 w-full !text-sm" aria-label="Alamat tautan" inputMode="url" />
      <div className="flex gap-2">
        <button type="submit" className="btn btn-sm btn-primary flex-1">Terapkan</button>
        {ed.isActive("link") && <button type="button" className="btn btn-sm" onClick={() => { ed.chain().focus().extendMarkRange("link").unsetLink().run(); close(); }}>Hapus</button>}
      </div>
    </form>
  );
}

function Toolbar({ ed, onPickImage, onImport, onExport, onFind, uploading }: { ed: Editor; onPickImage: () => void; onImport: () => void; onExport: () => void; onFind: () => void; uploading: boolean }) {
  useEdTick(ed);
  const c = () => ed.chain().focus();
  const ts = ed.getAttributes("textStyle") as { fontFamily?: string; fontSize?: string; color?: string };
  const style = [1, 2, 3, 4].find((l) => ed.isActive("heading", { level: l }));
  const inTable = ed.isActive("table");
  const item = ed.isActive("taskItem") ? "taskItem" : "listItem";
  const inList = ed.isActive("bulletList") || ed.isActive("orderedList") || ed.isActive("taskList");
  const knownFont = FONTS.some((f) => f.value === (ts.fontFamily ?? ""));
  const [imgUrl, setImgUrl] = useState("");
  return (
    <div className="glass no-scrollbar flex flex-nowrap items-center gap-0.5 overflow-x-auto rounded-2xl p-1.5 text-[var(--ink)] lg:flex-wrap">
      <Btn title="Urungkan (Ctrl+Z)" on={() => c().undo().run()} disabled={!ed.can().undo()}><Undo2 size={15} /></Btn>
      <Btn title="Ulangi (Ctrl+Y)" on={() => c().redo().run()} disabled={!ed.can().redo()}><Redo2 size={15} /></Btn>
      <Sep />
      <select aria-label="Gaya paragraf" className={sel} value={style ? String(style) : "p"}
        onChange={(e) => { const v = e.target.value; if (v === "p") c().setParagraph().run(); else c().setHeading({ level: Number(v) as 1 | 2 | 3 | 4 }).run(); }}>
        <option value="p">Paragraf</option><option value="1">Judul 1</option><option value="2">Judul 2</option><option value="3">Judul 3</option><option value="4">Judul 4</option>
      </select>
      <select aria-label="Jenis huruf" className={clsx(sel, "max-w-[8.5rem]")} value={knownFont ? ts.fontFamily ?? "" : "__"}
        onChange={(e) => { const v = e.target.value; if (!v) c().unsetFontFamily().run(); else if (v !== "__") c().setFontFamily(v).run(); }}>
        {FONTS.map((f) => <option key={f.label} value={f.value} style={{ fontFamily: f.value || undefined }}>{f.label}</option>)}
        {!knownFont && <option value="__">{ts.fontFamily?.split(",")[0].replace(/"/g, "") ?? "Lainnya"}</option>}
      </select>
      <select aria-label="Ukuran huruf" className={clsx(sel, "w-[4.6rem]")} value={ts.fontSize ?? ""}
        onChange={(e) => { const v = e.target.value; if (v) c().setFontSize(v).run(); else c().unsetFontSize().run(); }}>
        <option value="">Ukuran</option>
        {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
        {ts.fontSize && !SIZES.includes(ts.fontSize) && <option value={ts.fontSize}>{ts.fontSize}</option>}
      </select>
      <Sep />
      <Btn title="Tebal (Ctrl+B)" active={ed.isActive("bold")} on={() => c().toggleBold().run()}><Bold size={15} /></Btn>
      <Btn title="Miring (Ctrl+I)" active={ed.isActive("italic")} on={() => c().toggleItalic().run()}><Italic size={15} /></Btn>
      <Btn title="Garis bawah (Ctrl+U)" active={ed.isActive("underline")} on={() => c().toggleUnderline().run()}><Underline size={15} /></Btn>
      <Btn title="Coret" active={ed.isActive("strike")} on={() => c().toggleStrike().run()}><Strikethrough size={15} /></Btn>
      <Btn title="Subskrip (Ctrl+,)" active={ed.isActive("subscript")} on={() => c().unsetSuperscript().toggleSubscript().run()}><SubIcon size={15} /></Btn>
      <Btn title="Superskrip (Ctrl+.)" active={ed.isActive("superscript")} on={() => c().unsetSubscript().toggleSuperscript().run()}><SupIcon size={15} /></Btn>
      <Pop title="Warna teks" width={232} label={<span className="flex flex-col items-center leading-none"><Baseline size={15} /><span className="mt-0.5 h-[3px] w-4 rounded-full" style={{ background: ts.color || "#1b2733" }} /></span>}>
        {(close) => <Swatches colors={TEXT_COLORS} custom noneLabel="Otomatis" onNone={() => { c().unsetColor().run(); close(); }} onPick={(v) => { c().setColor(v).run(); close(); }} />}
      </Pop>
      <Pop title="Warna stabilo" width={232} active={ed.isActive("highlight")} label={<Highlighter size={15} />}>
        {(close) => <Swatches colors={MARK_COLORS} custom onNone={() => { c().unsetHighlight().run(); close(); }} onPick={(v) => { c().setHighlight({ color: v }).run(); close(); }} />}
      </Pop>
      <Btn title="Hapus format" on={() => c().unsetAllMarks().run()}><RemoveFormatting size={15} /></Btn>
      <Sep />
      <Btn title="Rata kiri" active={ed.isActive({ textAlign: "left" })} on={() => c().setTextAlign("left").run()}><AlignLeft size={15} /></Btn>
      <Btn title="Rata tengah" active={ed.isActive({ textAlign: "center" })} on={() => c().setTextAlign("center").run()}><AlignCenter size={15} /></Btn>
      <Btn title="Rata kanan" active={ed.isActive({ textAlign: "right" })} on={() => c().setTextAlign("right").run()}><AlignRight size={15} /></Btn>
      <Btn title="Rata kiri-kanan" active={ed.isActive({ textAlign: "justify" })} on={() => c().setTextAlign("justify").run()}><AlignJustify size={15} /></Btn>
      <Sep />
      <Btn title="Daftar butir" active={ed.isActive("bulletList")} on={() => c().toggleBulletList().run()}><List size={15} /></Btn>
      <Btn title="Daftar bernomor" active={ed.isActive("orderedList")} on={() => c().toggleOrderedList().run()}><ListOrdered size={15} /></Btn>
      <Btn title="Daftar tugas (centang)" active={ed.isActive("taskList")} on={() => c().toggleTaskList().run()}><ListChecks size={15} /></Btn>
      <Btn title="Kurangi inden (Shift+Tab)" disabled={!inList || !ed.can().liftListItem(item)} on={() => c().liftListItem(item).run()}><IndentDecrease size={15} /></Btn>
      <Btn title="Tambah inden (Tab)" disabled={!inList || !ed.can().sinkListItem(item)} on={() => c().sinkListItem(item).run()}><IndentIncrease size={15} /></Btn>
      <Sep />
      <Pop title="Sisipkan" width={248} label={<span className="flex items-center gap-1"><Plus size={15} /><span className="hidden text-xs font-semibold sm:inline">Sisipkan</span></span>}>
        {(close) => (
          <div className="space-y-1">
            <p className="px-2 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)]">Tabel</p>
            <div className="px-1 pb-1"><TableGrid onPick={(r, cl) => { c().insertTable({ rows: r, cols: cl, withHeaderRow: true }).run(); close(); }} /></div>
            <div className="border-t border-[var(--line)] pt-1" />
            <MenuItem on={() => { close(); onPickImage(); }}><ImageIcon size={15} /> Gambar dari perangkat…</MenuItem>
            <form className="flex gap-1 px-1 pb-1" onSubmit={(e) => { e.preventDefault(); if (/^https?:\/\//i.test(imgUrl)) { c().setImage({ src: imgUrl }).run(); setImgUrl(""); close(); } }}>
              <input value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} placeholder="atau tempel URL gambar" className="field !h-8 min-w-0 flex-1 !text-xs" inputMode="url" aria-label="URL gambar" />
              <button className="btn btn-sm" type="submit" disabled={!/^https?:\/\//i.test(imgUrl)}>OK</button>
            </form>
            <MenuItem on={() => { c().setPageBreak().run(); close(); }}><SeparatorHorizontal size={15} /> Halaman baru <span className="ml-auto text-[11px] text-[var(--ink-2)]">Ctrl+Enter</span></MenuItem>
            <MenuItem on={() => { c().setHorizontalRule().run(); close(); }}><Minus size={15} /> Garis pemisah</MenuItem>
            <MenuItem active={ed.isActive("blockquote")} on={() => { c().toggleBlockquote().run(); close(); }}><Quote size={15} /> Kutipan</MenuItem>
            <MenuItem on={() => { c().insertContentAt(0, KOP).run(); close(); }}><Stamp size={15} /> Kop CGI di awal dokumen</MenuItem>
          </div>
        )}
      </Pop>
      <Pop title="Tautan" width={280} active={ed.isActive("link")} label={<Link2 size={15} />}>
        {(close) => <LinkForm ed={ed} close={close} />}
      </Pop>
      {inTable && (
        <Pop title="Atur tabel" width={250} active label={<span className="flex items-center gap-1"><TableIcon size={15} /><span className="text-xs font-semibold">Tabel</span></span>}>
          {(close) => {
            const run = (f: () => boolean) => () => { f(); close(); };
            return (
              <div className="space-y-0.5">
                <MenuItem on={run(() => c().addRowBefore().run())}>Sisipkan baris di atas</MenuItem>
                <MenuItem on={run(() => c().addRowAfter().run())}>Sisipkan baris di bawah</MenuItem>
                <MenuItem on={run(() => c().addColumnBefore().run())}>Sisipkan kolom di kiri</MenuItem>
                <MenuItem on={run(() => c().addColumnAfter().run())}>Sisipkan kolom di kanan</MenuItem>
                <div className="my-1 border-t border-[var(--line)]" />
                <MenuItem disabled={!ed.can().mergeCells()} on={run(() => c().mergeCells().run())}><Merge size={15} /> Gabung sel</MenuItem>
                <MenuItem disabled={!ed.can().splitCell()} on={run(() => c().splitCell().run())}><Split size={15} /> Pisah sel</MenuItem>
                <MenuItem on={run(() => c().toggleHeaderRow().run())}>Baris judul (on/off)</MenuItem>
                <MenuItem on={run(() => c().toggleHeaderColumn().run())}>Kolom judul (on/off)</MenuItem>
                <div className="my-1 border-t border-[var(--line)]" />
                <p className="flex items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-2)]"><PaintBucket size={12} /> Warna sel</p>
                <div className="px-1 py-1"><Swatches colors={CELL_COLORS} custom onNone={() => { c().setCellAttribute("backgroundColor", null).run(); close(); }} onPick={(v) => { c().setCellAttribute("backgroundColor", v).run(); close(); }} /></div>
                <div className="my-1 border-t border-[var(--line)]" />
                <MenuItem danger on={async () => { close(); if (await askConfirm({ title: "Hapus baris ini?", message: "Isi selnya ikut terhapus. Masih bisa dibatalkan dengan tombol ↶." })) c().deleteRow().run(); }}>Hapus baris</MenuItem>
                <MenuItem danger on={async () => { close(); if (await askConfirm({ title: "Hapus kolom ini?", message: "Isi selnya ikut terhapus. Masih bisa dibatalkan dengan tombol ↶." })) c().deleteColumn().run(); }}>Hapus kolom</MenuItem>
                <MenuItem danger on={async () => { close(); if (await askConfirm({ title: "Hapus tabel ini?", message: "Seluruh isi tabel ikut terhapus. Masih bisa dibatalkan dengan tombol ↶." })) c().deleteTable().run(); }}><Trash2 size={15} /> Hapus tabel</MenuItem>
              </div>
            );
          }}
        </Pop>
      )}
      {uploading && <span className="flex shrink-0 items-center gap-1 px-1 text-xs text-[var(--ink-2)]"><Loader2 size={13} className="animate-spin" /> Mengunggah…</span>}
      <span className="ml-auto flex shrink-0 items-center gap-0.5">
        <Btn title="Cari & ganti (Ctrl+F / Ctrl+H)" on={onFind}><Search size={15} /></Btn>
        <Btn title="Impor .docx (ganti isi)" on={onImport}><Upload size={15} /></Btn>
        <Btn title="Ekspor .docx" on={onExport}><FileDown size={15} /></Btn>
        <Btn title="Cetak / simpan PDF" on={() => window.print()}><Printer size={15} /></Btn>
      </span>
    </div>
  );
}

/** The TipTap instance plus image upload (button, paste, drop) and .docx import — shared by the desktop editor and the phone screen. */
export function useDocEditor({ id, initial, editable, onChange, placeholder }: { id: string; initial: string; editable: boolean; onChange?: (html: string) => void; placeholder?: string }) {
  const toast = useToast();
  const cb = useRef(onChange); cb.current = onChange;
  const [uploading, setUploading] = useState(0);
  const edRef = useRef<Editor | null>(null);

  /** Upload picked/pasted/dropped pictures to documents/<id>/ and insert them (at `pos` when dropped). */
  const addImages = useCallback(async (files: File[], pos?: number) => {
    const pics = files.filter((f) => f.type.startsWith("image/"));
    if (!pics.length) return false;
    setUploading((n) => n + pics.length);
    const { uploadDocImage } = await import("@/lib/upload");
    for (const f of pics) {
      try {
        const src = await uploadDocImage(id, f);
        const ed = edRef.current;
        if (!ed) break;
        if (pos != null) ed.chain().insertContentAt(pos, { type: "image", attrs: { src, alt: f.name.replace(/\.[^.]+$/, "") } }).run();
        else ed.chain().focus().setImage({ src, alt: f.name.replace(/\.[^.]+$/, "") }).run();
      } catch (e) { toast((e as Error).message, "err"); }
      finally { setUploading((n) => n - 1); }
    }
    return true;
  }, [id, toast]);

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: docExtensions({ placeholder }),
    content: initial,
    onUpdate: ({ editor, transaction }) => { if (transaction.getMeta("preventUpdate")) return; cb.current?.(editor.getHTML()); },
    editorProps: {
      handlePaste: (_v, e) => {
        const files = [...(e.clipboardData?.files ?? [])];
        if (!files.some((f) => f.type.startsWith("image/"))) return false;
        void addImages(files); return true;
      },
      handleDrop: (view, e, _s, moved) => {
        const files = [...(e.dataTransfer?.files ?? [])];
        if (moved || !files.some((f) => f.type.startsWith("image/"))) return false;
        const at = view.posAtCoords({ left: e.clientX, top: e.clientY });
        void addImages(files, at?.pos); e.preventDefault(); return true;
      },
    },
  }, [id]);
  edRef.current = editor;
  useEffect(() => { editor?.setEditable(editable, false); }, [editor, editable]);

  const importDocx = useCallback(async (f: File) => {
    try { const html = await docxToHtml(await f.arrayBuffer()); edRef.current?.commands.setContent(html, { emitUpdate: true }); toast("Isi diganti dari file .docx"); }
    catch (e) { toast(`Gagal membaca file: ${(e as Error).message}`, "err"); }
  }, [toast]);
  return { editor, addImages, importDocx, uploading: uploading > 0 };
}

export function DocEditor({ id, title, initial, editable, onChange }: { id: string; title: string; initial: string; editable: boolean; onChange: (html: string) => void }) {
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const img = useRef<HTMLInputElement>(null);
  const [find, setFind] = useState<{ open: boolean; replace: boolean }>({ open: false, replace: false });
  const [zoom, setZoom] = useZoom();
  const { editor, addImages, importDocx, uploading } = useDocEditor({ id, initial, editable, onChange, placeholder: "Mulai menulis… (Ctrl/⌘+S menyimpan, Ctrl+Enter halaman baru)" });
  const openFind = useCallback((replace: boolean) => setFind({ open: true, replace }), []);
  useFindKeys(openFind, editable);
  const onExport = () => editor && exportDocx(id, title, editor.getHTML(), toast);

  return (
    <div>
      <div className="sticky top-[calc(var(--hdr)+72px)] z-10 mb-3 transition-[top] duration-300">
        {editor && editable && <Toolbar ed={editor} uploading={uploading} onPickImage={() => img.current?.click()} onImport={() => file.current?.click()} onExport={onExport} onFind={() => openFind(false)} />}
        {editor && <FindBar ed={editor} open={find.open} withReplace={find.replace} onClose={() => { setFind({ open: false, replace: false }); editor.commands.focus(); }}
          className="absolute right-0 top-full mt-2" />}
      </div>
      {editor && !editable && (
        <div className="mb-3 flex justify-end gap-2">
          <button className="btn btn-sm" onClick={() => openFind(false)}><Search size={14} /> Cari</button>
          <button className="btn btn-sm" onClick={onExport}><FileDown size={14} /> .docx</button>
          <button className="btn btn-sm" onClick={() => window.print()}><Printer size={14} /> PDF</button>
        </div>
      )}
      <input ref={file} type="file" accept=".docx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importDocx(f); e.target.value = ""; }} />
      <input ref={img} type="file" accept="image/*" multiple hidden onChange={(e) => { const fs = [...(e.target.files ?? [])]; if (fs.length) void addImages(fs); e.target.value = ""; }} />
      <DocSurface ed={editor} zoom={zoom} />
      {editor && <StatusBar ed={editor} zoom={zoom} setZoom={setZoom} />}
    </div>
  );
}
