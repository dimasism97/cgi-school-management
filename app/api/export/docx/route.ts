import HTMLtoDOCX from "html-to-docx";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const HEADER = `<p style="font-family:Montserrat,Arial;font-size:10pt;color:#153B59"><b>CGI HOMESCHOOL</b> · Yayasan Cendekia Global Intrapersona</p>`;
const FOOTER = `<p style="font-family:Arial;font-size:8pt;color:#6D91AC">CGI Homeschool — Jakarta · Melayani seluruh Indonesia</p>`;

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const user = claims?.claims?.sub ? { id: claims.claims.sub } : null;
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { id } = (await req.json()) as { id: string };
  const { data: doc, error } = await supabase.from("documents").select("title, html, kind").eq("id", id).single();
  if (error || !doc || doc.kind !== "doc") return new Response("Dokumen tidak ditemukan", { status: 404 });
  const body = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body style="font-family:Inter,Arial">${doc.html ?? ""}</body></html>`;
  const buf = await HTMLtoDOCX(body, HEADER, {
    title: doc.title, creator: "CGI School Management System", font: "Arial", fontSize: 22,
    header: true, footer: true, pageNumber: true, table: { row: { cantSplit: true } },
    margins: { top: 1440, right: 1260, bottom: 1440, left: 1260 },
  }, FOOTER);
  const safe = doc.title.replace(/[^\w\s.-]/g, "").trim() || "dokumen";
  return new Response(buf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${safe}.docx"`,
    },
  });
}
