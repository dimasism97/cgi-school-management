"use client";
/** Edit session for a document: takes and refreshes the edit lock while `active`, queues autosaves (1.5 s), snapshots a version every 10 min. */
import { useCallback, useEffect, useRef, useState } from "react";
import { acquireLock, releaseLock, saveDocument } from "@/app/(console)/doc-actions";
import { useToast } from "@/components/glass/Toast";

export type SaveStatus = "idle" | "dirty" | "saving" | "saved" | "error";
type Patch = { html?: string; content?: unknown; title?: string; folder?: string };

export function useDocSession(id: string, active: boolean, updatedAt: string) {
  const toast = useToast();
  const [lockedBy, setLockedBy] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [savedAt, setSavedAt] = useState(updatedAt);
  const pending = useRef<Patch>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSnap = useRef(0);
  const canSave = active && ready && !lockedBy;
  const canSaveRef = useRef(canSave); canSaveRef.current = canSave;

  const flush = useCallback(async (forceSnapshot = false) => {
    if (timer.current) clearTimeout(timer.current);
    const patch = pending.current; pending.current = {};
    if (!Object.keys(patch).length) return true;
    setStatus("saving");
    const snap = forceSnapshot || Date.now() - lastSnap.current > 10 * 60e3;
    if (snap) lastSnap.current = Date.now();
    const r = await saveDocument(id, patch, snap && ("html" in patch || "content" in patch));
    if (r.error) { setStatus("error"); toast(r.error, "err"); pending.current = { ...patch, ...pending.current }; return false; }
    setStatus("saved"); setSavedAt(r.at!);
    return true;
  }, [id, toast]);

  // lock + heartbeat while editing; leaving edit mode (or the page) saves what is pending and releases the lock
  useEffect(() => {
    if (!active) { setReady(false); return; }
    let alive = true;
    const beat = async () => {
      const r = await acquireLock(id);
      if (!alive) return;
      setLockedBy("lockedBy" in r && r.lockedBy ? r.lockedBy : null);
      setReady(true);
    };
    beat();
    const iv = setInterval(beat, 4 * 60e3);
    const bye = () => { navigator.sendBeacon?.("/api/unlock", JSON.stringify({ id })); };
    window.addEventListener("beforeunload", bye);
    return () => {
      alive = false; clearInterval(iv); window.removeEventListener("beforeunload", bye);
      void (async () => { if (Object.keys(pending.current).length) await flush(); await releaseLock(id); })();
    };
  }, [id, active, flush]);

  const queue = useCallback((p: Patch) => {
    if (!canSaveRef.current) return;
    pending.current = { ...pending.current, ...p };
    setStatus("dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 1500);
  }, [flush]);

  useEffect(() => {
    if (!active) return;
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); void flush(); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [active, flush]);

  return { lockedBy, ready, canSave, status, savedAt, queue, flush };
}
