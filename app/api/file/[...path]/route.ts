import { createClient } from "@/lib/supabase/server";
import { validPath } from "@/lib/files";

/**
 * Streams a file from the private "files" bucket with the signed-in user's session, so storage RLS
 * (module read permission, migration 013) decides access. Paths are unique per upload → cache for a week.
 */
export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const name = path.map(decodeURIComponent).join("/");
  if (!validPath(name)) return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("files").download(name);
  if (error || !data) return new Response("Not found", { status: 404, headers: { "Cache-Control": "private, no-store" } });
  const type = data.type || "application/octet-stream";
  const pdf = type === "application/pdf";
  const dl = new URL(req.url).searchParams.has("dl");
  const file = name.split("/").pop()!;
  return new Response(data, {
    headers: {
      "Content-Type": type,
      "Content-Length": String(data.size),
      "Cache-Control": "private, max-age=604800, immutable",
      "X-Content-Type-Options": "nosniff",
      // images can never run script; the browser PDF viewer breaks under `sandbox`, so PDFs only get default-src
      "Content-Security-Policy": pdf ? "default-src 'none'; object-src 'self'" : "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      ...(dl ? { "Content-Disposition": `attachment; filename="${file}"` } : {}),
    },
  });
}
