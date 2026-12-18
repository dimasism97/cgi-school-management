import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const user = claims?.claims?.sub ? { id: claims.claims.sub } : null;
  if (!user) return new Response(null, { status: 204 });
  try {
    const { id } = JSON.parse(await req.text()) as { id: string };
    await supabase.from("documents").update({ locked_by: null, locked_at: null }).eq("id", id).eq("locked_by", user.id);
  } catch { /* ignore */ }
  return new Response(null, { status: 204 });
}
