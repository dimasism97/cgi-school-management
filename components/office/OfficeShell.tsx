"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Check, Loader2, History, Trash2, CloudOff, BookOpen } from "lucide-react";
import { acquireLock, releaseLock, saveDocument, restoreVersion, deleteDocument } from "@/app/(console)/doc-actions";
import { ConfirmMorph } from "@/components/glass/ConfirmMorph";
import { GlassButton } from "@/components/glass/GlassButton";
import { useToast } from "@/components/glass/Toast";
import { tgl } from "@/lib/format";
import { DocEditor } from "./DocEditor";
import { VersionsPanel, type Ver } from "./parts";
import type { FSheet } from "@/lib/office/xlsx";

const SheetEditor = dynamic(() => import("./SheetEditor").then((m) => m.SheetEditor), {
  ssr: false, loading: () => <div className="glass flex h-[70vh] items-center justify-center rounded-[24px] text-sm text-[var(--ink-2)]"><Loader2 className="mr-2 animate-spin" size={16} /> Memuat spreadsheet…</div>,
});

type Doc = { id: string; title: string; kind: "doc" | "sheet"; folder: string | null; html: string | null; content: FSheet[] | null; updated_at: string };
type Status = "idle" | "dirty" | "saving" | "saved" | "error";

/** The editing screen (/dokumen/[id]/editor): takes the edit lock, autosaves, snapshots versions. Reading lives at /dokumen/[id]. */
export function OfficeShell({ doc, versions, canWrite }: { doc: Doc; versions: Ver[]; canWrite: boolean }) {
  const toast = useToast();
  const router = useRouter();
  const [lockedBy, setLockedBy] = useState<string | null>(null);
  const [ready, setReady] = useState(!canWrite);
  const [title, setTitle] = useState(doc.title);
  const [folder, setFolder] = useState(doc.folder ?? "Umum");
  const [status, setStatus] = useState<Status>("idle");
  const [savedAt, setSavedAt] = useState(doc.updated_at);
  const [showVer, setShowVer] = useState(false);
  const pending = useRef<{ html?: string; content?: unknown; title?: string; folder?: string }>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSnap = useRef(0);
  const editable = canWrite && ready && !lockedBy;

  // acquire lock & heartbeat
  useEffect(() => {
    if (!canWrite) return;
    let alive = true;
    const beat = async () => {
      const r = await acquireLock(doc.id);
      if (!alive) return;
      if ("lockedBy" in r && r.lockedBy) setLockedBy(r.lockedBy); else setLockedBy(null);
      setReady(true);
    };
    beat();
    const iv = setInterval(beat, 4 * 60e3);
    const bye = () => { navigator.sendBeacon?.("/api/unlock", JSON.stringify({ id: doc.id })); };
    window.addEventListener("beforeunload", bye);
    return () => { alive = false; clearInterval(iv); window.removeEventListener("beforeunload", bye); releaseLock(doc.id); };
  }, [doc.id, canWrite]);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    const patch = pending.current; pending.current = {};
    if (!Object.keys(patch).length) return;
    setStatus("saving");
    const snap = Date.now() - lastSnap.current > 10 * 60e3;
    if (snap) lastSnap.current = Date.now();
    const r = await saveDocument(doc.id, patch, snap && ("html" in patch || "content" in patch));
    if (r.error) { setStatus("error"); toast(r.error, "err"); pending.current = { ...patch, ...pending.current }; return; }
    setStatus("saved"); setSavedAt(r.at!);
  }, [doc.id, toast]);

  const queue = useCallback((p: typeof pending.current) => {
    if (!editable) return;
    pending.current = { ...pending.current, ...p };
    setStatus("dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, 1500);
  }, [editable, flush]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); flush(); } };
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); };
  }, [flush]);
  useEffect(() => () => { if (Object.keys(pending.current).length) void flush(); }, [flush]);

  const badge = {
    idle: <span className="inline-flex items-center gap-1"><Check size={13} /> Tersimpan {tgl(savedAt, true)}</span>,
    dirty: <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">● Belum tersimpan</span>,
    saving: <span className="inline-flex items-center gap-1"><Loader2 size={13} className="animate-spin" /> Menyimpan…</span>,
    saved: <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400"><Check size={13} /> Tersimpan {tgl(savedAt, true)}</span>,
    error: <span className="inline-flex items-center gap-1 text-red-600"><CloudOff size={13} /> Gagal menyimpan</span>,
  }[status];

  return (
    <div>
      <div className="glass sticky top-[calc(var(--hdr)+8px)] z-20 mb-3 transition-[top] duration-300 flex flex-nowrap items-center gap-2 rounded-[22px] p-2.5 sm:flex-wrap">
        <input value={title} readOnly={!editable} onChange={(e) => { setTitle(e.target.value); queue({ title: e.target.value }); }}
          className="min-w-0 flex-1 bg-transparent px-2 text-lg font-bold outline-none" style={{ fontFamily: "var(--font-display)" }} aria-label="Judul" />
        <input value={folder} readOnly={!editable} onChange={(e) => { setFolder(e.target.value); queue({ folder: e.target.value }); }} className="field hidden !h-9 !w-32 !text-xs sm:block" aria-label="Folder" />
        <span className="max-w-[6.5rem] truncate text-xs text-[var(--ink-2)] sm:max-w-none">{lockedBy ? <span className="inline-flex items-center gap-1 text-amber-700"><Lock size={13} /> Sedang diedit {lockedBy} — mode baca</span> : !canWrite ? "Mode baca" : badge}</span>
        <GlassButton size="sm" variant="primary" onClick={async () => { await flush(); router.push(`/dokumen/${doc.id}`); }} title="Selesai mengedit, kembali ke tampilan baca">
          <BookOpen size={14} /><span className="hidden sm:inline"> Selesai</span>
        </GlassButton>
        <GlassButton size="sm" onClick={() => setShowVer((s) => !s)}><History size={14} /><span className="hidden sm:inline"> Versi ({versions.length})</span></GlassButton>
        {editable && (
          <ConfirmMorph size="sm" confirmText="Hapus dokumen?" onConfirm={async () => { const r = await deleteDocument(doc.id); if (r?.error) toast(r.error, "err"); }}>
            <Trash2 size={14} />
          </ConfirmMorph>
        )}
      </div>

      {lockedBy && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-300">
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
