import type { Metadata } from "next";
import { Ribbons } from "@/components/brand/Ribbons";
import { Lockup } from "@/components/brand/Lockup";
import { RetryButton } from "./RetryButton";

export const metadata: Metadata = { title: "Offline" };
// Fully static: the service worker caches this page (and its assets) to show when there is no connection.
export const dynamic = "force-static";

export default function OfflinePage() {
  return (
    <div className="login-page">
      <Ribbons id="or" />
      <Lockup className="login-lock lock-pos" />
      <main className="login-main">
        <div className="login-head">
          <h1 className="login-title">Anda sedang offline</h1>
          <p className="login-sub">Periksa koneksi internet Anda</p>
        </div>
        <div className="login-sheet">
          <svg className="login-wave" viewBox="0 0 390 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40V26C80 30 160 22 240 12S350 0 390 4V40Z" /></svg>
          <p className="pt-4 text-[15px] leading-relaxed text-[var(--ink-2)]">
            Halaman ini belum tersimpan di perangkat. Periksa koneksi internet, lalu coba lagi — halaman akan terbuka otomatis saat koneksi kembali.
          </p>
          <RetryButton />
          <p className="login-tag text-center text-xs text-[var(--ink-2)]">Discover Yourself. Develop Your World.</p>
        </div>
      </main>
    </div>
  );
}
