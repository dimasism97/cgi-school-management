/** Files in the private "files" bucket (see migration 013). Served through /api/file/<path> with the user's RLS. */
export type FileKind = "siswa" | "pendidik" | "pembayaran" | "avatar";

export const FILE_KIND: Record<FileKind, { table: string; column: string; folder: string; maxSide: number; pdf: boolean; label: string }> = {
  siswa: { table: "students", column: "photo_path", folder: "students", maxSide: 720, pdf: false, label: "Foto siswa" },
  pendidik: { table: "teachers", column: "photo_path", folder: "teachers", maxSide: 720, pdf: false, label: "Foto pendidik" },
  pembayaran: { table: "payments", column: "proof_path", folder: "payments", maxSide: 2000, pdf: true, label: "Bukti bayar" },
  avatar: { table: "profiles", column: "avatar_path", folder: "avatars", maxSide: 512, pdf: false, label: "Foto profil" },
};

export const FILE_FOLDERS = ["students", "teachers", "payments", "avatars", "documents"];
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** Paths are `<folder>/<record id>/<timestamp>.<ext>`: new upload = new URL, so responses can be cached forever. */
export function validPath(p: string) {
  return /^(students|teachers|payments|avatars|documents)\/[0-9a-f-]{36}\/[\w.-]{1,80}$/i.test(p) && !p.includes("..");
}

export const fileUrl = (path: string | null | undefined, download = false) =>
  path ? `/api/file/${path}${download ? "?dl=1" : ""}` : null;

export const isPdf = (path: string | null | undefined) => !!path && path.toLowerCase().endsWith(".pdf");
