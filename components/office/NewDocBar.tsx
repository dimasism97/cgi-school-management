"use client";
import { useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { FilePlus2, Sheet, Upload, Search, Loader2 } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { useToast } from "@/components/glass/Toast";
import { createDocument } from "@/app/(console)/doc-actions";
import { docxToHtml, xlsxToSheets } from "@/lib/office/xlsx";

export function NewDocBar({ folders }: { folders: string[] }) {
  const sp = useSearchParams();
  const [title, setTitle] = useState("");
  const [folder, setFolder] = useState(sp.get("folder") ?? "Umum");
  const [busy, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const toast = useToast();

  const make = (kind: "doc" | "sheet", initial?: { html?: string; content?: unknown }, name?: string) =>
    start(async () => {
      const r = await createDocument(kind, name ?? title, folder, initial);
      if (r?.error) toast(r.error, "err");
    });

  const onFile = async (f: File) => {
    const buf = await f.arrayBuffer();
    const base = f.name.replace(/\.[^.]+$/, "");
    try {
      if (/\.docx$/i.test(f.name)) make("doc", { html: await docxToHtml(buf) }, base);
      else if (/\.xlsx$/i.test(f.name)) make("sheet", { content: await xlsxToSheets(buf) }, base);
      else toast("Format yang didukung: .docx dan .xlsx", "err");
    } catch (e) { toast(`Gagal membaca file: ${(e as Error).message}`, "err"); }
  };

  return (
    <div className="glass grid grid-cols-2 gap-[var(--sp-item)] rounded-[24px] sm:flex sm:flex-wrap sm:items-center p-[var(--sp-card)]">
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Judul dokumen baru" className="field col-span-2 min-w-48 flex-1" aria-label="Judul" />
      <input value={folder} onChange={(e) => setFolder(e.target.value)} list="folders" placeholder="Folder" className="field col-span-2 sm:!w-40" aria-label="Folder" />
      <datalist id="folders">{[...new Set(["Umum", "Surat", "Akademik", "Keuangan", "Mutu", "Notulen", ...folders])].map((f) => <option key={f} value={f} />)}</datalist>
      <GlassButton variant="primary" disabled={busy} onClick={() => make("doc")}>{busy ? <Loader2 size={16} className="animate-spin" /> : <FilePlus2 size={16} />} Dokumen</GlassButton>
      <GlassButton variant="gold" disabled={busy} onClick={() => make("sheet")}><Sheet size={16} /> Spreadsheet</GlassButton>
      <GlassButton className="col-span-2" disabled={busy} onClick={() => file.current?.click()}><Upload size={16} /> Impor .docx/.xlsx</GlassButton>
      <input ref={file} type="file" accept=".docx,.xlsx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
    </div>
  );
}

/** search by title; stands beside the heading of the document list */
export function DocSearch() {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const [q, setQ] = useState(sp.get("q") ?? "");
  return (
    <form role="search" className="relative w-full sm:w-60" onSubmit={(e) => { e.preventDefault(); const p = new URLSearchParams(sp.toString()); if (q) p.set("q", q); else p.delete("q"); router.replace(`${path}?${p}`); }}>
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--ink-2)]" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari judul…" enterKeyHint="search" className="field h-10 rounded-full pl-10" aria-label="Cari judul dokumen" />
    </form>
  );
}
