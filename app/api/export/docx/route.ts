import HTMLtoDOCX from "html-to-docx";
import { createClient } from "@/lib/supabase/server";
import { validPath } from "@/lib/files";
import { logActivity } from "@/lib/activity-log";

export const runtime = "nodejs";

const HEADER = `<p style="font-family:Montserrat,Arial;font-size:10pt;color:#153B59"><b>CGI HOMESCHOOL</b> · Yayasan Cendekia Global Intrapersona</p>`;
const FOOTER = `<p style="font-family:Arial;font-size:8pt;color:#6D91AC">CGI Homeschool — Jakarta · Melayani seluruh Indonesia</p>`;
const MAX_HTML = 2_000_000;

type Supa = Awaited<ReturnType<typeof createClient>>;

/** Images uploaded into documents are private (/api/file/…): fetch them with the user's session and inline them for Word. */
async function inlineImages(supabase: Supa, html: string) {
  const paths = [...new Set([...html.matchAll(/src="\/api\/file\/([^"?]+)(?:\?[^"]*)?"/g)].map((m) => m[1]))].filter(validPath).slice(0, 40);
  const data = new Map<string, string>();
  await Promise.all(paths.map(async (p) => {
    const { data: blob } = await supabase.storage.from("files").download(p);
    if (!blob || !blob.type.startsWith("image/")) return;
    data.set(p, `data:${blob.type};base64,${Buffer.from(await blob.arrayBuffer()).toString("base64")}`);
  }));
  return html.replace(/src="\/api\/file\/([^"?]+)(?:\?[^"]*)?"/g, (m, p: string) => (data.has(p) ? `src="${data.get(p)}"` : m));
}

/** Body `{ id, html? }`: html is the page as the browser prepared it (task lists/page breaks converted, or an older version);
 *  without it the saved document is exported. Either way the user must be able to read the document. */
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return new Response("Unauthorized", { status: 401 });
  const { id, html } = (await req.json()) as { id: string; html?: string };
  const { data: doc, error } = await supabase.from("documents").select("title, html, kind").eq("id", id).single();
  if (error || !doc || doc.kind !== "doc") return new Response("Dokumen tidak ditemukan", { status: 404 });
  const src = typeof html === "string" && html.length < MAX_HTML ? html : doc.html ?? "";
  const body = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Inter,Arial">${await inlineImages(supabase, src)}</body></html>`;
  const buf = await HTMLtoDOCX(body, HEADER, {
    title: doc.title, creator: "CGI School Management System", font: "Arial", fontSize: 22,
    header: true, footer: true, pageNumber: true, table: { row: { cantSplit: true } },
    margins: { top: 1440, right: 1260, bottom: 1440, left: 1260 },
  }, FOOTER);
  await logActivity(supabase, "export", { res: "dokumen", id, format: "docx" });
  const safe = doc.title.replace(/[^\w\s.-]/g, "").trim() || "dokumen";
  return new Response(buf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${safe}.docx"`,
    },
  });
}
