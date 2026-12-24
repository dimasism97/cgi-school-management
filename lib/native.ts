/**
 * Bridge to the Android / iOS app shell (Capacitor, folder `mobile/`). The app loads this site in a
 * WebView and injects `window.Capacitor`; on the web every helper here is a no-op.
 */
type Plugin = Record<string, (opts?: Record<string, unknown>) => Promise<Record<string, unknown>>>;
type Cap = { isNativePlatform?: () => boolean; getPlatform?: () => string; Plugins?: Record<string, Plugin | undefined> };

const cap = (): Cap | undefined => (typeof window === "undefined" ? undefined : (window as unknown as { Capacitor?: Cap }).Capacitor);
export const isNativeApp = () => !!cap()?.isNativePlatform?.();
export const nativePlatform = () => (isNativeApp() ? cap()?.getPlatform?.() ?? "web" : "web");
const plugin = (name: string) => (isNativeApp() ? cap()?.Plugins?.[name] : undefined);

/** Routes that answer with a file. A WebView can neither show nor download these, so the app shares them instead. */
const FILE_LINK = /^\/(api\/(jadwal\/pdf|export\/|file\/)|j\/[^/]+\/pdf)/;
/** Public pages have no back button of their own; iOS has no back key either, so they open in Safari there. */
const PUBLIC_PAGE = /^\/(daftar|j\/)/;

/** What to do with a link that asks for a new tab or a download inside the app (there are no tabs).
 *  iOS would hand it to Safari, where nobody is signed in. null = let the system handle it. */
export function appLink(url: URL): "file" | "page" | null {
  if (url.origin !== location.origin) return null;
  if (FILE_LINK.test(url.pathname)) return "file";
  return PUBLIC_PAGE.test(url.pathname) ? null : "page";
}

const toBase64 = (blob: Blob) => new Promise<string>((ok, fail) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(",")[1] ?? "");
  r.onerror = () => fail(r.error);
  r.readAsDataURL(blob);
});

/** Save a file to the app cache and open the system share sheet (preview, save to Files, WhatsApp…).
 *  Returns false outside the app. */
export async function nativeShareBlob(blob: Blob, name: string, title = name): Promise<boolean> {
  const fs = plugin("Filesystem"), share = plugin("Share");
  if (!fs || !share) return false;
  const { uri } = await fs.writeFile({ path: name.replace(/[\\/:*?"<>|]/g, ""), data: await toBase64(blob), directory: "CACHE" });
  try { await share.share({ title, files: [uri] }); }
  catch (e) { if (!/cancel/i.test((e as Error)?.message ?? "")) throw e; }
  return true;
}

/** The same for a file route of this site, fetched with the signed-in session. */
export async function nativeShareUrl(url: string, title?: string): Promise<boolean> {
  if (!isNativeApp()) return false;
  const res = await fetch(url, { credentials: "same-origin" });
  if (res.redirected) throw new Error("Sesi berakhir. Silakan masuk lagi.");
  if (!res.ok) throw new Error((await res.text()).slice(0, 160) || "Gagal mengambil berkas");
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1]
    ?? new URL(url, location.href).pathname.split("/").pop() ?? "Berkas";
  return nativeShareBlob(await res.blob(), name, title);
}

/** The iPhone app's own plugin (mobile/ios/App/App/PhonePlugin.swift); undefined on Android and the web. */
export const nativePrint = () => plugin("Phone")?.printPage({ title: document.title });
export const nativeHaptic = (ms: number) => { plugin("Phone")?.haptic({ strong: ms >= 15 }).catch(() => {}); };

/** Status bar icons follow the theme (the bar overlays our header); the sign-in screen is navy on top,
 *  unless a game (.stage) covers it. */
export function syncStatusBar() {
  const sb = plugin("StatusBar");
  if (!sb) return;
  const dark = document.documentElement.classList.contains("dark") || (!!document.querySelector(".login-page") && !document.querySelector(".stage"));
  sb.setStyle({ style: dark ? "DARK" : "LIGHT" }).catch(() => {});
}

export function hideSplash() {
  plugin("SplashScreen")?.hide({ fadeOutDuration: 200 }).catch(() => {});
}

/** Android back key: closes an open sheet / drawer / dialog first (they all close on Escape), then goes
 *  back in history, then home; on the home page it sends the app to the background instead of closing it. */
export function handleBackKey(): () => void {
  const app = plugin("App") as unknown as {
    addListener?: (ev: string, cb: (e: { canGoBack?: boolean }) => void) => Promise<{ remove: () => void }>;
    minimizeApp?: () => Promise<void>;
  } | undefined;
  if (!app?.addListener || nativePlatform() !== "android") return () => {};
  const html = document.documentElement;
  const h = app.addListener("backButton", (e) => {
    if (html.classList.contains("intro")) { html.classList.remove("intro", "intro-go"); return; }
    if (html.hasAttribute("data-drawer") || document.querySelector('[role="dialog"], [aria-modal="true"]')) {
      (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
      return;
    }
    // phone document editor: back leaves edit mode (saves) instead of leaving the page
    if (html.hasAttribute("data-doc-editing")) { window.dispatchEvent(new Event("cgi:doc-back")); return; }
    if (e?.canGoBack) { history.back(); return; }
    if (!/^\/(dashboard|portal|login)?\/?$/.test(location.pathname)) { location.assign(location.pathname.startsWith("/portal") ? "/portal" : "/dashboard"); return; }
    app.minimizeApp?.().catch(() => {});
  });
  return () => { h.then((x) => x.remove()).catch(() => {}); };
}
