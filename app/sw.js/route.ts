// Minimal service worker, served at /sw.js. Generated at build time so its bytes (VERSION) change on every
// deploy: the browser then installs the new worker, which refreshes the offline page and drops old caches.
//  - Page navigations: network first; when the network fails, the cached /offline page.
//    Signed-in pages are never cached (shared devices, stale data).
//  - Hashed build assets (/_next/static), icons and brand images: cache first.
//  - Everything else (API, server actions, Supabase, uploads) goes straight to the network.
export const dynamic = "force-static";

const VERSION = (process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now())).slice(0, 12);

const source = `
const VERSION = ${JSON.stringify(VERSION)};
const SHELL = "cgi-shell-" + VERSION;
const ASSETS = "cgi-assets-" + VERSION;
const OFFLINE = "/offline";
const MAX_ASSETS = 200;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    const res = await fetch(OFFLINE, { cache: "reload", credentials: "same-origin" });
    if (!res.ok) throw new Error("offline page " + res.status);
    await cache.put(OFFLINE, res.clone());
    // Cache the scripts, styles and fonts the offline page needs to render without a connection
    const html = await res.text();
    const urls = new Set(["/pwa/icon-192.png", "/manifest.webmanifest", "/brand/mark_white.webp", "/brand/mark_parts.webp"]);
    for (const m of html.matchAll(/(?:src|href)="(\\/_next\\/static\\/[^"]+)"/g)) urls.add(m[1]);
    const assets = await caches.open(ASSETS);
    await Promise.all([...urls].map((u) => assets.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("cgi-") && key !== SHELL && key !== ASSETS) await caches.delete(key);
    }
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_ASSETS; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const preload = await event.preloadResponse;
        return preload || await fetch(req);
      } catch {
        return (await caches.match(OFFLINE, { cacheName: SHELL })) || Response.error();
      }
    })());
    return;
  }

  const p = url.pathname;
  if (p.startsWith("/_next/static/") || p.startsWith("/pwa/") || p.startsWith("/brand/") || p === "/icon.png") {
    event.respondWith((async () => {
      const cache = await caches.open(ASSETS);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && res.type === "basic") { cache.put(req, res.clone()); trim(cache); }
      return res;
    })());
  }
});

self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") self.skipWaiting();
});
`;

export function GET() {
  return new Response(source, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Service-Worker-Allowed": "/",
    },
  });
}
