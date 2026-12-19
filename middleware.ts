import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/lib/supabase/config";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() { return request.cookies.getAll(); },
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // getClaims verifies the JWT locally (no Auth server round trip) and refreshes the session cookie when needed
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims?.sub ? { id: data.claims.sub } : null;
  const path = request.nextUrl.pathname;
  const isPublic = path.startsWith("/login");
  // open to everyone, signed in or not (public registration form, shared schedule links)
  const isOpen = path === "/daftar" || path.startsWith("/daftar/") || path.startsWith("/j/");
  if (!user && !isPublic && !isOpen) {
    const url = request.nextUrl.clone(); url.pathname = "/login"; url.search = "";
    return NextResponse.redirect(url);
  }
  if (user && isPublic) {
    const url = request.nextUrl.clone(); url.pathname = "/dashboard"; url.search = "";
    return NextResponse.redirect(url);
  }
  response.headers.set("x-pathname", path);
  // expose path to server components
  request.headers.set("x-pathname", path);
  const next = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.getAll().forEach((c) => next.cookies.set(c));
  return next;
}

export const config = {
  // PWA files must load signed out (the browser fetches the manifest without cookies)
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|brand/|pwa/|manifest.webmanifest|sw.js|offline|api/health).*)"],
};
