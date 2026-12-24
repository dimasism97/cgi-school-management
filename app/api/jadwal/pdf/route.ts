import { createClient } from "@/lib/supabase/server";
import { isYmd } from "@/lib/calendar";
import { daySpan, isoBounds, MAX_DAYS, parseScope, scopeJson, type SchedFeed } from "@/lib/schedule";
import { pdfName, schedulePdf } from "@/lib/pdf/SchedulePdf";
import { logActivity } from "@/lib/activity-log";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Schedule PDF for the signed-in user. Staff: any scope they may read (RLS via schedule_feed); portals: their own schedule only. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const scope = parseScope((k) => sp.get(k));
  const from = sp.get("from"), to = sp.get("to");
  if (!scope || !isYmd(from) || !isYmd(to) || from > to || daySpan(from, to) > MAX_DAYS) return new Response("Permintaan tidak valid", { status: 400 });
  const supabase = await createClient();
  const b = isoBounds(from, to);
  const { data, error } = await supabase.rpc("schedule_feed", { p_scope: scopeJson(scope), p_from: b.from, p_to: b.to });
  if (error || !data) return new Response(error?.message ?? "Gagal memuat jadwal", { status: 403 });
  const feed = data as SchedFeed;
  const pdf = await schedulePdf(feed, { from, to, showEmptyDays: sp.get("kosong") === "0" ? false : undefined });
  if (sp.get("dl")) await logActivity(supabase, "export", { res: "kalender", format: "pdf", name: pdfName(feed, from, to).replace(/\.pdf$/, "") });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${sp.get("dl") ? "attachment" : "inline"}; filename="${pdfName(feed, from, to)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
