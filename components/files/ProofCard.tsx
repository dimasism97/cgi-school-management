"use client";
import { useEffect, useRef, useState } from "react";
import { Camera, Download, Eye, FileText, Loader2, RefreshCw, Trash2, Upload } from "lucide-react";
import clsx from "clsx";
import { Lightbox } from "./Lightbox";
import { useUpload } from "./useUpload";
import { fileUrl, isPdf } from "@/lib/files";
import { useMediaNow } from "@/lib/prefs";

/** Payment proof (transfer receipt photo or PDF) on the payment detail page. */
export function ProofCard({ id, path, canWrite }: { id: string; path: string | null; canWrite: boolean }) {
  const { busy, preview, put, clear, settle } = useUpload("pembayaran", id);
  const [view, setView] = useState(false);
  const [sure, setSure] = useState(false);
  const [over, setOver] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);
  const coarse = useMediaNow("(pointer: coarse)");
  useEffect(() => { settle(); setSure(false); }, [path, settle]);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 4000); return () => clearTimeout(t); }, [sure]);
  const url = fileUrl(path);
  const pdf = isPdf(path);
  const img = preview ?? (!pdf ? url : null);
  const drop = canWrite ? {
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); void put(e.dataTransfer.files[0]); },
  } : {};

  return (
    <section id="sec-bukti" className={clsx("glass mb-4 scroll-mt-36 rounded-[24px] p-5 transition", over && "ring-4 ring-[var(--color-gold)]")} {...drop}>
      <div className="mb-3 flex items-center gap-2">
        <h2 className="flex-1 text-sm font-bold tracking-wide text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>Bukti bayar</h2>
        {busy && <Loader2 size={16} className="animate-spin text-[var(--ink-2)]" />}
      </div>
      {path || preview ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {img ? (
            <button type="button" onClick={() => url && !pdf && setView(true)} className="relative block h-40 w-full overflow-hidden rounded-2xl bg-black/5 sm:h-28 sm:w-40 dark:bg-white/5" aria-label="Lihat bukti bayar">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img} alt="Bukti bayar" className={clsx("h-full w-full object-cover object-top", busy && "opacity-60")} />
            </button>
          ) : (
            <a href={url!} target="_blank" rel="noreferrer" className="flex h-28 w-full items-center justify-center gap-2 rounded-2xl bg-red-500/8 text-sm font-semibold text-red-700 sm:w-40 dark:text-red-300">
              <FileText size={22} /> PDF
            </a>
          )}
          <div className="flex flex-wrap gap-2">
            {url && (pdf
              ? <a href={url} target="_blank" rel="noreferrer" className="btn btn-sm"><Eye size={14} /> Buka</a>
              : <button type="button" className="btn btn-sm" onClick={() => setView(true)}><Eye size={14} /> Lihat</button>)}
            {url && <a href={fileUrl(path, true)!} className="btn btn-sm"><Download size={14} /> Unduh</a>}
            {canWrite && <button type="button" className="btn btn-sm" disabled={busy} onClick={() => pick.current?.click()}><RefreshCw size={14} /> Ganti</button>}
            {canWrite && path && (
              <button type="button" className={clsx("btn btn-sm", sure ? "btn-danger" : "text-red-600")} disabled={busy} onClick={() => { if (!sure) { setSure(true); return; } void clear(); }}>
                <Trash2 size={14} /> {sure ? "Yakin hapus?" : "Hapus"}
              </button>
            )}
          </div>
        </div>
      ) : canWrite ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-[var(--line)] px-4 py-6 text-center">
          <p className="text-sm text-[var(--ink-2)]">Lampirkan foto struk / bukti transfer, atau PDF.<span className="hidden sm:inline"> Bisa juga seret file ke sini.</span></p>
          <div className="flex flex-wrap justify-center gap-2">
            {coarse && <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => cam.current?.click()}><Camera size={14} /> Foto struk</button>}
            <button type="button" className={clsx("btn btn-sm", !coarse && "btn-primary")} disabled={busy} onClick={() => pick.current?.click()}><Upload size={14} /> {coarse ? "Pilih file" : "Pilih foto / PDF…"}</button>
          </div>
        </div>
      ) : <p className="text-sm text-[var(--ink-2)]">Belum ada bukti bayar.</p>}
      <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf" hidden onChange={(e) => { void put(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void put(e.target.files?.[0]); e.target.value = ""; }} />
      <Lightbox src={view && !pdf ? url : null} title="Bukti bayar" download={fileUrl(path, true) ?? undefined} onClose={() => setView(false)} />
    </section>
  );
}
