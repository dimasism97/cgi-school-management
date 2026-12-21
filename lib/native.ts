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

/** PDF routes: WebViews can neither show nor download these, so the app shares them as files instead. */
export const PDF_LINK = /^\/(api\/jadwal\/pdf|j\/[^/]+\/pdf)(\?|$)/;

const toBase64 = (blob: Blob) => new Promise<string>((ok, fail) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(",")[1] ?? "");
  r.onerror = () => fail(r.error);
  r.readAsDataURL(blob);
});

/** Fetch a PDF with the signed-in session, save it to the app cache and open the system share sheet
 *  (open in a PDF viewer, save to Files, WhatsApp…). Returns false outside the app. */
export async function nativeSharePdf(url: string, title = "Jadwal"): Promise<boolean> {
  const fs = plugin("Filesystem"), share = plugin("Share");
  if (!fs || !share) return false;
  const res = await fetch(url, { credentials: "same-origin" });
  if (!res.ok) throw new Error((await res.text()).slice(0, 160) || "Gagal membuat PDF");
  const name = (/filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "Jadwal.pdf").replace(/[\\/:*?"<>|]/g, "");
  const data = await toBase64(await res.blob());
  const { uri } = await fs.writeFile({ path: name, data, directory: "CACHE" });
  try { await share.share({ title, files: [uri] }); }
  catch (e) { if (!/cancel/i.test((e as Error)?.message ?? "")) throw e; }
  return true;
}

/** Status bar icons follow the theme (the bar overlays our header); the sign-in screen is navy on top. */
export function syncStatusBar() {
  const sb = plugin("StatusBar");
  if (!sb) return;
  const dark = document.documentElement.classList.contains("dark") || !!document.querySelector(".login-page");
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
