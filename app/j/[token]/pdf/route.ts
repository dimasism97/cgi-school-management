import { createClient } from "@/lib/supabase/server";
import { jktYmd } from "@/lib/agenda";
import type { SchedFeed } from "@/lib/schedule";
import { pdfName, schedulePdf } from "@/lib/pdf/SchedulePdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Public schedule link → PDF (no sign-in; the token decides what is shown, private details are left out). */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(token)) return new Response("Tautan tidak valid", { status: 404 });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shared_schedule", { p_token: token });
  const feed = data as (SchedFeed & { error?: string }) | null;
  if (error || !feed || feed.error) return new Response(feed?.error ?? "Tautan jadwal tidak berlaku lagi", { status: 404 });
  const from = jktYmd(feed.from), to = jktYmd(new Date(Date.parse(feed.to) - 1).toISOString());
  const pdf = await schedulePdf(feed, { from, to, publicView: true });
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${new URL(req.url).searchParams.get("dl") ? "attachment" : "inline"}; filename="${pdfName(feed, from, to)}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    },
  });
}
