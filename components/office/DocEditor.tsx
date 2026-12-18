"use client";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { TableKit } from "@tiptap/extension-table";
import { TextStyleKit } from "@tiptap/extension-text-style";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import {
  Bold, Italic, Underline, Strikethrough, Heading1, Heading2, Heading3, List, ListOrdered, Quote, AlignLeft, AlignCenter, AlignRight, AlignJustify,
  Table as TableIcon, Image as ImageIcon, Link2, Undo2, Redo2, Highlighter, Minus, Printer, FileDown, Upload, Rows3, Columns3, Trash2, Stamp,
} from "lucide-react";
import { docxToHtml, download } from "@/lib/office/xlsx";
import { useToast } from "@/components/glass/Toast";

const KOP = `<p style="text-align:center"><strong>CGI HOMESCHOOL</strong></p><p style="text-align:center">Yayasan Cendekia Global Intrapersona · Jakarta · Melayani seluruh Indonesia</p><hr>`;

function Btn({ on, active, title, children, disabled }: { on: () => void; active?: boolean; title: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button type="button" title={title} aria-label={title} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={on}
      className={clsx("flex h-8 min-w-8 items-center justify-center rounded-lg px-1.5 transition active:scale-90 disabled:opacity-30",
        active ? "bg-[var(--color-navy)] text-white dark:bg-[var(--color-gold)] dark:text-[var(--color-navy)]" : "hover:bg-white/60 dark:hover:bg-white/10")}>
      {children}
    </button>
  );
}
const Sep = () => <span className="mx-0.5 h-5 w-px bg-[var(--line)]" />;

function Toolbar({ ed, onImport, onExport }: { ed: Editor; onImport: () => void; onExport: () => void }) {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((x) => x + 1); ed.on("transaction", f); return () => { ed.off("transaction", f); }; }, [ed]);
  const c = () => ed.chain().focus();
  const inTable = ed.isActive("table");
  return (
    <div className="glass no-scrollbar sticky top-[calc(var(--hdr)+72px)] z-10 mb-3 flex flex-nowrap items-center gap-0.5 overflow-x-auto rounded-2xl p-1.5 text-[var(--ink)] transition-[top] duration-300 md:flex-wrap [&>*]:shrink-0">
      <Btn title="Urungkan" on={() => c().undo().run()} disabled={!ed.can().undo()}><Undo2 size={15} /></Btn>
      <Btn title="Ulangi" on={() => c().redo().run()} disabled={!ed.can().redo()}><Redo2 size={15} /></Btn>
      <Sep />
      <select aria-label="Gaya teks" className="h-8 rounded-lg bg-transparent px-1 text-xs outline-none hover:bg-white/60 dark:hover:bg-white/10"
        value={ed.isActive("heading", { level: 1 }) ? "1" : ed.isActive("heading", { level: 2 }) ? "2" : ed.isActive("heading", { level: 3 }) ? "3" : "p"}
        onChange={(e) => { const v = e.target.value; if (v === "p") c().setParagraph().run(); else c().toggleHeading({ level: Number(v) as 1 | 2 | 3 }).run(); }}>
        <option value="p">Paragraf</option><option value="1">Judul 1</option><option value="2">Judul 2</option><option value="3">Judul 3</option>
      </select>
      <select aria-label="Ukuran huruf" className="h-8 rounded-lg bg-transparent px-1 text-xs outline-none hover:bg-white/60 dark:hover:bg-white/10" defaultValue=""
        onChange={(e) => { const v = e.target.value; if (v) c().setFontSize(v).run(); else c().unsetFontSize().run(); }}>
        <option value="">Ukuran</option>{["10pt", "11pt", "12pt", "14pt", "16pt", "20pt", "24pt"].map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      <Sep />
      <Btn title="Tebal" active={ed.isActive("bold")} on={() => c().toggleBold().run()}><Bold size={15} /></Btn>
      <Btn title="Miring" active={ed.isActive("italic")} on={() => c().toggleItalic().run()}><Italic size={15} /></Btn>
      <Btn title="Garis bawah" active={ed.isActive("underline")} on={() => c().toggleUnderline().run()}><Underline size={15} /></Btn>
      <Btn title="Coret" active={ed.isActive("strike")} on={() => c().toggleStrike().run()}><Strikethrough size={15} /></Btn>
      <Btn title="Stabilo" active={ed.isActive("highlight")} on={() => c().toggleHighlight({ color: "#F3E2BD" }).run()}><Highlighter size={15} /></Btn>
      <label title="Warna teks" className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg hover:bg-white/60 dark:hover:bg-white/10">
        <span className="text-sm font-bold" style={{ color: (ed.getAttributes("textStyle").color as string) || "#153B59" }}>A</span>
        <input type="color" className="absolute inset-0 opacity-0" onChange={(e) => c().setColor(e.target.value).run()} />
      </label>
      <Sep />
      <Btn title="Rata kiri" active={ed.isActive({ textAlign: "left" })} on={() => c().setTextAlign("left").run()}><AlignLeft size={15} /></Btn>
      <Btn title="Rata tengah" active={ed.isActive({ textAlign: "center" })} on={() => c().setTextAlign("center").run()}><AlignCenter size={15} /></Btn>
      <Btn title="Rata kanan" active={ed.isActive({ textAlign: "right" })} on={() => c().setTextAlign("right").run()}><AlignRight size={15} /></Btn>
      <Btn title="Rata kiri-kanan" active={ed.isActive({ textAlign: "justify" })} on={() => c().setTextAlign("justify").run()}><AlignJustify size={15} /></Btn>
      <Sep />
      <Btn title="Daftar butir" active={ed.isActive("bulletList")} on={() => c().toggleBulletList().run()}><List size={15} /></Btn>
      <Btn title="Daftar bernomor" active={ed.isActive("orderedList")} on={() => c().toggleOrderedList().run()}><ListOrdered size={15} /></Btn>
      <Btn title="Kutipan" active={ed.isActive("blockquote")} on={() => c().toggleBlockquote().run()}><Quote size={15} /></Btn>
      <Btn title="Garis pemisah" on={() => c().setHorizontalRule().run()}><Minus size={15} /></Btn>
      <Sep />
      <Btn title="Sisipkan tabel" on={() => c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><TableIcon size={15} /></Btn>
      {inTable && <>
        <Btn title="Tambah baris" on={() => c().addRowAfter().run()}><Rows3 size={15} /></Btn>
        <Btn title="Tambah kolom" on={() => c().addColumnAfter().run()}><Columns3 size={15} /></Btn>
        <Btn title="Hapus baris" on={() => c().deleteRow().run()}><span className="text-[10px] font-bold">−B</span></Btn>
        <Btn title="Hapus kolom" on={() => c().deleteColumn().run()}><span className="text-[10px] font-bold">−K</span></Btn>
        <Btn title="Hapus tabel" on={() => c().deleteTable().run()}><Trash2 size={15} /></Btn>
      </>}
      <Btn title="Sisipkan gambar (URL)" on={() => { const u = prompt("URL gambar"); if (u) c().setImage({ src: u }).run(); }}><ImageIcon size={15} /></Btn>
      <Btn title="Tautan" active={ed.isActive("link")} on={() => { const prev = ed.getAttributes("link").href as string | undefined; const u = prompt("URL tautan", prev ?? "https://"); if (u === null) return; if (!u) c().unsetLink().run(); else c().setLink({ href: u }).run(); }}><Link2 size={15} /></Btn>
      <Btn title="Sisipkan kop CGI" on={() => c().insertContentAt(0, KOP).run()}><Stamp size={15} /></Btn>
      <span className="ml-auto flex items-center gap-0.5">
        <Btn title="Impor .docx (ganti isi)" on={onImport}><Upload size={15} /></Btn>
        <Btn title="Ekspor .docx" on={onExport}><FileDown size={15} /></Btn>
        <Btn title="Cetak / simpan PDF" on={() => window.print()}><Printer size={15} /></Btn>
      </span>
    </div>
  );
}

export function DocEditor({ id, title, initial, editable, onChange }: { id: string; title: string; initial: string; editable: boolean; onChange: (html: string) => void }) {
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const cb = useRef(onChange); cb.current = onChange;
  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true } }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Highlight.configure({ multicolor: true }),
      Image, TableKit.configure({ table: { resizable: true } }), TextStyleKit,
      Placeholder.configure({ placeholder: "Mulai menulis… (Ctrl/⌘+S untuk menyimpan)" }),
    ],
    content: initial,
    onUpdate: ({ editor }) => cb.current(editor.getHTML()),
  });
  useEffect(() => { editor?.setEditable(editable); }, [editor, editable]);

  const exportDocx = async () => {
    const r = await fetch("/api/export/docx", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    if (!r.ok) return toast("Ekspor gagal. Simpan dulu lalu coba lagi.", "err");
    download(await r.blob(), `${title || "dokumen"}.docx`);
  };
  const importDocx = async (f: File) => {
    try { const html = await docxToHtml(await f.arrayBuffer()); editor?.commands.setContent(html, { emitUpdate: true }); toast("Isi diganti dari file .docx"); }
    catch (e) { toast(`Gagal membaca file: ${(e as Error).message}`, "err"); }
  };

  return (
    <div>
      {editor && editable && <Toolbar ed={editor} onImport={() => file.current?.click()} onExport={exportDocx} />}
      {editor && !editable && (
        <div className="mb-3 flex justify-end gap-2">
          <button className="btn btn-sm" onClick={exportDocx}><FileDown size={14} /> .docx</button>
          <button className="btn btn-sm" onClick={() => window.print()}><Printer size={14} /> PDF</button>
        </div>
      )}
      <input ref={file} type="file" accept=".docx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importDocx(f); e.target.value = ""; }} />
      <div className="doc-page mx-auto">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
