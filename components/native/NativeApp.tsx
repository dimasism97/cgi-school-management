"use client";
import { useEffect } from "react";
import { handleBackKey, hideSplash, isNativeApp, nativePlatform, nativeSharePdf, PDF_LINK, syncStatusBar } from "@/lib/native";

/** Only active inside the Android / iOS app (folder `mobile/`): PDF links become a share sheet,
 *  printing explains itself, the status bar follows the theme and the splash hides once we're up. */
export function NativeApp() {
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

    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || !PDF_LINK.test(url.pathname + url.search)) return;
      e.preventDefault();
      url.searchParams.delete("dl");
      a.setAttribute("aria-busy", "true");
      nativeSharePdf(url.pathname + url.search, document.title)
        .catch((err) => alert((err as Error)?.message || "Gagal membuka PDF"))
        .finally(() => a.removeAttribute("aria-busy"));
    };
    document.addEventListener("click", onClick, true);

    const offBack = handleBackKey();
    const print = window.print;
    window.print = () => alert("Mencetak belum bisa dari aplikasi. Gunakan tombol PDF / Bagikan, atau buka halaman ini di browser.");
    return () => { offBack(); document.removeEventListener("click", onClick, true); themeWatch.disconnect(); window.clearTimeout(introEnd); window.print = print; };
  }, []);
  return null;
}
