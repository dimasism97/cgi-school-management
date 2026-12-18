"use client";
import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";

/** Shown inside the shell when a page fails to load, so the nav stays usable. */
export default function ConsoleError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="glass max-w-md rounded-[28px] p-8 text-center">
        <TriangleAlert size={36} className="mx-auto text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" />
        <h1 className="mt-3 text-lg font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>
          {offline ? "Tidak ada koneksi internet" : "Halaman ini gagal dimuat"}
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-2)]">
          {offline ? "Periksa koneksi Anda, lalu coba lagi." : "Coba lagi sebentar. Bila terus terjadi, kirim kode di bawah ke admin."}
        </p>
        {error.digest && <p className="mt-2 font-mono text-[11px] text-[var(--ink-2)]">Kode: {error.digest}</p>}
        <div className="mt-5 flex justify-center gap-2">
          <button className="btn btn-primary" onClick={reset}><RotateCcw size={15} /> Coba lagi</button>
          <Link href="/dashboard" className="btn">Ke Beranda</Link>
        </div>
      </div>
    </div>
  );
}
