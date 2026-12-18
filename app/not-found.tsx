import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="glass max-w-md rounded-[28px] p-10 text-center">
        <p className="text-5xl font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>404</p>
        <h1 className="mt-2 text-lg font-bold">Halaman tidak ditemukan</h1>
        <p className="mt-1 text-sm text-[var(--ink-2)]">Data mungkin sudah dihapus atau alamatnya salah.</p>
        <Link href="/dashboard" className="btn btn-primary mt-5">Kembali ke Dashboard</Link>
      </div>
    </main>
  );
}
