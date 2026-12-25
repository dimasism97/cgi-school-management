import { createClient } from "@/lib/supabase/server";
import { logActivity, type ActivityAction } from "@/lib/activity-log";
import { RES } from "@/lib/resources";

/** what the browser may report itself; the rest is written on the server or by the database */
const CLIENT = new Set<ActivityAction>(["export", "print", "open_document"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLACES = new Set(["dokumen", "ringkasan", "kalender", "keuangan", "dashboard", "todo", "papan-ppdb", "papan-ruang", "cari-pendidik", "siapkan-laporan", "aktivitas"]);

/** Empty body: "still here" (last active). `{ a, res, id?, name?, format?, n? }`: an export, print or opened document. */
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return new Response(null, { status: 401 });
  let b: Record<string, unknown> = {};
  try { const t = await req.text(); if (t && t.length < 2000) b = JSON.parse(t) as Record<string, unknown>; } catch { return new Response(null, { status: 400 }); }
  const str = (k: string, max = 120) => (typeof b[k] === "string" ? (b[k] as string).slice(0, max) : undefined);
  const a = str("a") as ActivityAction | undefined;
  if (!a) { await supabase.rpc("touch_seen"); return new Response(null, { status: 204 }); }
  const res = str("res", 40), id = str("id", 40);
  if (!CLIENT.has(a) || !res || !(res in RES || PLACES.has(res)) || (id && !UUID.test(id))) return new Response(null, { status: 400 });
  await logActivity(supabase, a, { res, id, name: str("name"), format: str("format", 12), n: typeof b.n === "number" && b.n >= 0 ? Math.floor(b.n) : undefined });
  return new Response(null, { status: 204 });
}
