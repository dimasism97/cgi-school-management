"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Lock, Check, Loader2, History, Trash2, CloudOff, X, RotateCcw, Pencil, BookOpen } from "lucide-react";
import { useMediaNow } from "@/lib/prefs";
import { acquireLock, releaseLock, saveDocument, restoreVersion, deleteDocument } from "@/app/(console)/doc-actions";
import { ConfirmMorph } from "@/components/glass/ConfirmMorph";
import { GlassButton } from "@/components/glass/GlassButton";
import { useToast } from "@/components/glass/Toast";
import { tgl } from "@/lib/format";
import { DocEditor } from "./DocEditor";
import type { FSheet } from "@/lib/office/xlsx";

const SheetEditor = dynamic(() => import("./SheetEditor").then((m) => m.SheetEditor), {
  ssr: false, loading: () => <div className="glass flex h-[70vh] items-center justify-center rounded-[24px] text-sm text-[var(--ink-2)]"><Loader2 className="mr-2 animate-spin" size={16} /> Memuat spreadsheet…</div>,
});

type Doc = { id: string; title: string; kind: "doc" | "sheet"; folder: string | null; html: string | null; content: FSheet[] | null; updated_at: string };
type Ver = { id: number; at: string; by: string };
type Status = "idle" | "dirty" | "saving" | "saved" | "error";

export function OfficeShell({ doc, versions, canWrite }: { doc: Doc; versions: Ver[]; canWrite: boolean; me: string }) {
  const toast = useToast();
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
  // phones open documents read-first; "Edit" takes the lock and shows the toolbar
  const phone = useMediaNow("(max-width: 767px)");
  const [wantEdit, setWantEdit] = useState(false);
  const reading = phone && doc.kind === "doc" && !wantEdit;
  const editable = canWrite && ready && !lockedBy && !reading;

  // acquire lock & heartbeat
  useEffect(() => {
    if (!canWrite || reading) return;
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
  }, [doc.id, canWrite, reading]);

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
        {canWrite && phone && doc.kind === "doc" && (
          <GlassButton size="sm" variant={reading ? "primary" : undefined} onClick={() => { if (!reading) void flush(); setWantEdit((w) => !w); }}>
            {reading ? <><Pencil size={14} /> Edit</> : <><BookOpen size={14} /> Baca</>}
          </GlassButton>
        )}
        <span className="max-w-[6.5rem] truncate text-xs text-[var(--ink-2)] sm:max-w-none">{reading ? "Mode baca" : lockedBy ? <span className="inline-flex items-center gap-1 text-amber-700"><Lock size={13} /> Sedang diedit {lockedBy} — mode baca</span> : !canWrite ? "Mode baca" : badge}</span>
        <GlassButton size="sm" onClick={() => setShowVer((s) => !s)}><History size={14} /><span className="hidden sm:inline"> Versi ({versions.length})</span></GlassButton>
        {editable && (
          <ConfirmMorph size="sm" confirmText="Hapus dokumen?" onConfirm={async () => { const r = await deleteDocument(doc.id); if (r?.error) toast(r.error, "err"); }}>
            <Trash2 size={14} />
          </ConfirmMorph>
        )}
      </div>

      <AnimatePresence>
        {showVer && (
          <motion.aside initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} transition={{ type: "spring", stiffness: 380, damping: 34 }}
            className="glass fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-40 rounded-[24px] p-4 sm:inset-x-auto sm:right-4 sm:bottom-auto sm:top-28 sm:w-80">
            <div className="mb-2 flex items-center justify-between"><h3 className="font-bold">Riwayat versi</h3><button className="btn btn-icon btn-sm" onClick={() => setShowVer(false)} aria-label="Tutup"><X size={14} /></button></div>
            <p className="mb-2 text-xs text-[var(--ink-2)]">Versi otomatis disimpan setiap 10 menit saat ada perubahan.</p>
            <ul className="max-h-[60vh] space-y-1 overflow-y-auto text-sm">
              {versions.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 hover:bg-white/40 dark:hover:bg-white/5">
                  <span>{tgl(v.at, true)}<span className="block text-xs text-[var(--ink-2)]">{v.by}</span></span>
                  {editable && <ConfirmMorph size="sm" variant="primary" confirmText="Pulihkan?" onConfirm={async () => {
                    const r = await restoreVersion(doc.id, v.id); if (r.error) toast(r.error, "err"); else { toast(r.ok!); location.reload(); }
                  }}><RotateCcw size={13} /></ConfirmMorph>}
                </li>
              ))}
              {!versions.length && <li className="py-6 text-center text-xs text-[var(--ink-2)]">Belum ada versi tersimpan.</li>}
            </ul>
          </motion.aside>
        )}
      </AnimatePresence>

      {doc.kind === "doc"
        ? <DocEditor id={doc.id} title={title} initial={doc.html ?? "<p></p>"} editable={editable} onChange={(html) => queue({ html })} />
        : <SheetEditor title={title} initial={doc.content ?? [{ name: "Sheet1", celldata: [] }]} editable={editable} onChange={(content) => queue({ content })} />}
    </div>
  );
}
