import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = req.nextUrl.searchParams.get("nonaktif") ? "?nonaktif=1" : "";
  return NextResponse.redirect(url);
}
