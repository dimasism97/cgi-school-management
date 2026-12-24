"use client";
import { askConfirm } from "@/components/glass/Confirm";
import { useEffect, useRef, useState } from "react";
import { Camera, ImagePlus, Eye, Trash2, Loader2 } from "lucide-react";
import clsx from "clsx";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { Avatar } from "./Avatar";
import { Lightbox } from "./Lightbox";
import { useUpload } from "./useUpload";
import { fileUrl, type FileKind } from "@/lib/files";
import { useMediaNow } from "@/lib/prefs";

/**
 * Photo with edit affordance (student / teacher / own profile). Tap → sheet: take photo, choose, view, remove.
 * Desktop: drop an image onto it. Read-only users just get the viewer.
 */
export function PhotoEdit({ kind, id, path, name, canWrite, size = 56, className }:
  { kind: FileKind; id: string | null; path: string | null; name: string; canWrite: boolean; size?: number; className?: string }) {
  const { busy, preview, put, clear, settle } = useUpload(kind, id);
  const [sheet, setSheet] = useState(false);
  const [view, setView] = useState(false);
  const [over, setOver] = useState(false);
  const pick = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);
  const coarse = useMediaNow("(pointer: coarse)");
  useEffect(() => { settle(); }, [path, settle]);
  const url = fileUrl(path);
  const what = kind === "avatar" ? "foto profil" : "foto";

  const onTap = () => { if (canWrite) setSheet(true); else if (url) setView(true); };
  const choose = (input: HTMLInputElement | null) => { setSheet(false); input?.click(); };

  return (
    <>
      <button type="button" onClick={onTap} disabled={!canWrite && !url}
        aria-label={canWrite ? `Ubah ${what} ${name}` : `Lihat ${what} ${name}`}
        onDragOver={canWrite ? (e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } } : undefined}
        onDragLeave={() => setOver(false)}
        onDrop={canWrite ? (e) => { e.preventDefault(); setOver(false); void put(e.dataTransfer.files[0]); } : undefined}
        className={clsx("group/ph relative shrink-0 rounded-full outline-offset-4 disabled:cursor-default", over && "ring-4 ring-[var(--color-gold)]", className)}
        title={canWrite ? "Ketuk untuk ganti foto · atau seret foto ke sini" : undefined}>
        <Avatar path={path} src={preview} name={name} size={size} className="shadow-[0_6px_20px_-8px_rgba(21,59,89,.45)] ring-2 ring-white/80 dark:ring-white/15" />
        {busy && <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/35 text-white"><Loader2 size={size > 48 ? 20 : 14} className="animate-spin" /></span>}
        {canWrite && !busy && (
          <span className="absolute -right-0.5 -bottom-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[var(--th-bg)] bg-[var(--color-gold)] text-[#3a2a0c] shadow transition group-hover/ph:scale-110">
            <Camera size={12} strokeWidth={2.4} />
          </span>
        )}
      </button>
      <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" hidden onChange={(e) => { void put(e.target.files?.[0]); e.target.value = ""; }} />
      <input ref={cam} type="file" accept="image/*" capture={kind === "avatar" ? "user" : "environment"} hidden onChange={(e) => { void put(e.target.files?.[0]); e.target.value = ""; }} />

      <BottomSheet open={sheet} onClose={() => setSheet(false)} title={kind === "avatar" ? "Foto profil" : `Foto ${name}`}>
        <div className="flex flex-col items-center gap-2 pt-1 pb-4">
          <Avatar path={path} src={preview} name={name} size={96} className="ring-4 ring-white/70 dark:ring-white/10" />
          <p className="text-xs text-[var(--ink-2)]">{path ? "Foto akan dikecilkan otomatis sebelum diunggah." : "Belum ada foto."}</p>
        </div>
        <ul className="space-y-1 pb-2">
          {coarse && <Row icon={Camera} label="Ambil foto" onClick={() => choose(cam.current)} />}
          <Row icon={ImagePlus} label={coarse ? "Pilih dari galeri" : "Pilih file foto…"} onClick={() => choose(pick.current)} />
          {url && <Row icon={Eye} label="Lihat foto" onClick={() => { setSheet(false); setView(true); }} />}
          {path && <Row icon={Trash2} danger label="Hapus foto" onClick={async () => { if (!(await askConfirm({ title: `Hapus ${what} ${name}?`, message: "Berkas fotonya ikut dihapus dan tidak bisa dikembalikan." }))) return; setSheet(false); void clear(); }} />}
        </ul>
      </BottomSheet>
      <Lightbox src={view ? url : null} title={name} download={fileUrl(path, true) ?? undefined} onClose={() => setView(false)} />
    </>
  );
}

function Row({ icon: I, label, onClick, danger }: { icon: React.ComponentType<{ size?: number }>; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <li>
      <button type="button" onClick={onClick} className={clsx("flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] font-medium hover:bg-black/5 active:bg-black/10 dark:hover:bg-white/10", danger && "text-red-600")}>
        <span className={clsx("flex h-9 w-9 items-center justify-center rounded-xl", danger ? "bg-red-500/10" : "bg-[var(--color-navy)]/8 dark:bg-white/10")}><I size={17} /></span>
        {label}
      </button>
    </li>
  );
}
