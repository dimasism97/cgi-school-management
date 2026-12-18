"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/glass/Toast";
import { setFile } from "@/app/(console)/file-actions";
import { FILE_KIND, type FileKind } from "@/lib/files";
import { haptic } from "@/lib/prefs";

/** Upload → point the record at it → refresh. `preview` is a local object URL shown while the upload runs. */
export function useUpload(kind: FileKind, id: string | null) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const label = FILE_KIND[kind].label;

  const put = useCallback(async (file: File | null | undefined) => {
    if (!file || busy) return;
    setBusy(true);
    if (file.type.startsWith("image/")) setPreview(URL.createObjectURL(file));
    try {
      const { uploadFile } = await import("@/lib/upload"); // supabase-js only loads when someone uploads
      const path = await uploadFile(kind, id ?? "", file);
      const r = await setFile(kind, id, path);
      if (r.error) throw new Error(r.error);
      haptic(10);
      toast(`${label} diperbarui`);
      router.refresh();
    } catch (e) {
      setPreview(null);
      toast(e instanceof Error ? e.message : "Unggah gagal", "err");
    } finally { setBusy(false); }
  }, [busy, kind, id, label, router, toast]);

  const clear = useCallback(async () => {
    setBusy(true);
    const r = await setFile(kind, id, null);
    setBusy(false);
    if (r.error) { toast(r.error, "err"); return; }
    setPreview(null);
    toast(`${label} dihapus`);
    router.refresh();
  }, [kind, id, label, router, toast]);

  // once the server sends the new path, drop the local preview
  const settle = useCallback(() => setPreview(null), []);
  return { busy, preview, put, clear, settle };
}
