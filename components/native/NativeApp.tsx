"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { appLink, handleBackKey, hideSplash, isNativeApp, nativePlatform, nativePrint, nativeShareUrl, syncStatusBar } from "@/lib/native";

/** Only active inside the Android / iOS app (folder `mobile/`): file links become a share sheet, links
 *  that ask for a new tab stay in the app, printing opens the iPhone's print sheet (Android explains
 *  itself), the status bar follows the theme and the splash hides once we're up. */
export function NativeApp() {
  const router = useRouter();
  useEffect(() => {
    if (!isNativeApp()) return;
    const html = document.documentElement;
    html.classList.add("native-app", `native-${nativePlatform()}`);
    // the opening (#intro in app/layout.tsx) hides the splash itself and sits on navy: light icons until it ends
    const intro = html.classList.contains("intro");
    if (!intro) { hideSplash(); syncStatusBar(); }
    const introEnd = intro ? window.setTimeout(syncStatusBar, 3400) : 0;
    const themeWatch = new MutationObserver(() => { if (!html.classList.contains("intro")) syncStatusBar(); });
    themeWatch.observe(html, { attributes: true, attributeFilter: ["class"] });

    const share = (url: URL) => {
      url.searchParams.delete("dl");
      return nativeShareUrl(url.pathname + url.search).catch((err) => alert((err as Error)?.message || "Gagal membuka berkas"));
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented) return;
      const url = new URL(a.href, location.href);
      const kind = appLink(url);
      if (kind === "file") {
        e.preventDefault();
        a.setAttribute("aria-busy", "true");
        share(url).finally(() => a.removeAttribute("aria-busy"));
      } else if (kind === "page" && a.target === "_blank") {
        e.preventDefault();
        router.push(url.pathname + url.search + url.hash);
      }
    };
    document.addEventListener("click", onClick, true);

    const offBack = handleBackKey();
    const { print, open } = window;
    window.print = () => {
      const job = nativePrint();
      window.dispatchEvent(new Event("beforeprint")); // the iPhone print sheet is not the browser's: tell the activity log
      if (job) job.catch((err) => alert((err as Error)?.message || "Gagal mencetak"));
      else alert("Mencetak belum bisa dari aplikasi. Gunakan tombol PDF / Bagikan, atau buka halaman ini di browser.");
    };
    window.open = (href, target, features) => {
      const url = href ? new URL(String(href), location.href) : null;
      const kind = url && appLink(url);
      if (!url || !kind) return open.call(window, href, target, features);
      if (kind === "file") void share(url); else router.push(url.pathname + url.search + url.hash);
      return null;
    };
    return () => { offBack(); document.removeEventListener("click", onClick, true); themeWatch.disconnect(); window.clearTimeout(introEnd); window.print = print; window.open = open; };
  }, [router]);
  return null;
}
