import type { Metadata } from "next";
import { RetryButton } from "./RetryButton";

export const metadata: Metadata = { title: "Offline" };
// Fully static: the service worker caches this page (and its assets) to show when there is no connection.
export const dynamic = "force-static";

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="glass max-w-md rounded-[28px] p-8 text-center sm:p-10">
        {/* Plain img: the service worker caches /pwa/ files, not the image optimizer */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pwa/icon-192.png" alt="CGI" width={72} height={72} className="mx-auto rounded-2xl" />
        <h1 className="mt-5 text-xl font-bold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>
          Anda sedang offline
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-2)]">
          Halaman ini belum tersimpan di perangkat. Periksa koneksi internet, lalu coba lagi — halaman akan terbuka otomatis saat koneksi kembali.
        </p>
        <RetryButton />
      </div>
    </main>
  );
}
