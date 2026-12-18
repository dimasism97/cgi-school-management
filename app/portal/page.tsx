import { redirect } from "next/navigation";
import { getMe } from "@/lib/data";

export const metadata = { title: "Portal · CGI Homeschool" };
const PORTAL: Record<string, { label: string; body: string }> = {
  pendidik: { label: "Portal Pendidik", body: "Di sini nanti Anda bisa melihat jadwal mengajar, mengisi absensi, dan catatan sesi." },
  orang_tua: { label: "Portal Orang Tua", body: "Di sini nanti Anda bisa melihat jadwal, kehadiran, tagihan, dan laporan perkembangan anak." },
};

/** Teachers and parents sign in here; their portal is not built yet, so they get a clear holding page instead of an empty console. */
export default async function Portal() {
  const { profile } = await getMe();
  const p = PORTAL[profile.role];
  if (!p) redirect("/dashboard");
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="glass max-w-md rounded-[28px] p-8 text-center">
        <img src="/brand/icon_color.png" alt="" className="mx-auto h-12 w-auto dark:hidden" />
        <img src="/brand/icon_white.png" alt="" className="mx-auto hidden h-12 w-auto dark:block" />
        <p className="mt-4 text-xs font-bold tracking-[0.14em] text-[var(--color-gold-dk)] uppercase dark:text-[var(--color-gold)]">{p.label}</p>
        <h1 className="mt-1 text-xl font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>Halo, {profile.full_name}</h1>
        <p className="mt-2 text-sm text-[var(--ink-2)]">Portal Anda sedang disiapkan. {p.body}</p>
        <p className="mt-2 text-sm text-[var(--ink-2)]">Sementara itu, hubungi admin CGI Homeschool bila ada yang perlu dibantu.</p>
        <a href="/api/logout" className="btn mt-6">Keluar</a>
      </div>
    </main>
  );
}
