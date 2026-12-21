"use client";
import { createClient } from "@/lib/supabase/client";
import { FILE_KIND, MAX_FILE_BYTES, type FileKind } from "@/lib/files";

/** Downscale a photo in the browser (keeps aspect, EXIF orientation applied) → webp, or jpeg where webp encoding is missing (older Safari). */
async function shrink(file: File, maxSide: number): Promise<Blob> {
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
  catch { throw new Error("Format foto tidak didukung. Pakai JPG, PNG, atau WEBP."); }
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); // transparent PNGs → white, not black, in jpeg
  ctx.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const enc = (type: string) => new Promise<Blob | null>((ok) => c.toBlob(ok, type, 0.85));
  const webp = await enc("image/webp");
  if (webp && webp.type === "image/webp") return webp;
  const jpg = await enc("image/jpeg");
  if (!jpg) throw new Error("Foto gagal diproses.");
  return jpg;
}

/** Upload to `<folder>/<id>/<timestamp>.<ext>`; returns the storage path. */
export async function uploadFile(kind: FileKind, id: string, file: File): Promise<string> {
  const spec = FILE_KIND[kind];
  const pdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (pdf && !spec.pdf) throw new Error("Pilih file foto (JPG, PNG, atau WEBP).");
  if (!pdf && file.type && !file.type.startsWith("image/")) throw new Error(spec.pdf ? "Pilih foto atau PDF." : "Pilih file foto.");
  const body: Blob = pdf ? file : await shrink(file, spec.maxSide);
  if (body.size > MAX_FILE_BYTES) throw new Error("File terlalu besar (maks. 5 MB).");
  const ext = pdf ? "pdf" : body.type === "image/webp" ? "webp" : "jpg";
  const path = `${spec.folder}/${id}/${Date.now()}.${ext}`;
  const { error } = await createClient().storage.from("files").upload(path, body, { contentType: pdf ? "application/pdf" : body.type, cacheControl: "604800", upsert: false });
  if (error) {
    const m = error.message ?? "";
    throw new Error(/row-level|permission|403|Unauthorized/i.test(m) ? "Anda tidak punya akses untuk mengunggah file ini."
      : /fetch|network/i.test(m) ? "Unggah gagal: periksa koneksi internet lalu coba lagi."
      : /size|too large|413/i.test(m) ? "File terlalu besar (maks. 5 MB)." : `Unggah gagal: ${m}`);
  }
  return path;
}

/** Picture inside an office document → `documents/<doc id>/<timestamp>.webp` (rights follow the dokumen module). Returns its /api/file URL. */
export async function uploadDocImage(docId: string, file: File): Promise<string> {
  if (file.type && !file.type.startsWith("image/")) throw new Error("Pilih file gambar (JPG, PNG, atau WEBP).");
  const body = await shrink(file, 1600);
  if (body.size > MAX_FILE_BYTES) throw new Error("Gambar terlalu besar (maks. 5 MB).");
  const path = `documents/${docId}/${Date.now()}.${body.type === "image/webp" ? "webp" : "jpg"}`;
  const { error } = await createClient().storage.from("files").upload(path, body, { contentType: body.type, cacheControl: "604800", upsert: false });
  if (error) throw new Error(/row-level|permission|403|Unauthorized/i.test(error.message ?? "") ? "Anda tidak punya akses mengunggah gambar ke dokumen ini." : `Unggah gagal: ${error.message}`);
  return `/api/file/${path}`;
}
