import type { Metadata } from "next";
import { Ribbons } from "@/components/brand/Ribbons";
import { Lockup } from "@/components/brand/Lockup";
import { DaftarForm } from "./DaftarForm";

export const metadata: Metadata = {
  title: "Daftar · CGI Homeschool",
  description: "Formulir pendaftaran calon siswa CGI Homeschool — isi sekali, tim kami menghubungi Anda lewat WhatsApp.",
  openGraph: {
    title: "Pendaftaran Calon Siswa · CGI Homeschool",
    description: "Isi formulir singkat ini, tim kami akan menghubungi Anda lewat WhatsApp untuk konsultasi gratis.",
    images: ["/brand/logo_lockup.png"],
  },
  robots: { index: true, follow: false },
};

/** Public registration link (no sign-in): submissions land in PPDB as new leads. Same ribbons + sheet as /login. */
export default function DaftarPage() {
  return (
    <div className="login-page login-wide">
      <Ribbons id="dr" />
      <Lockup className="login-lock lock-pos" />
      <main className="login-main">
        <div className="login-head">
          <p className="login-eyebrow">Pendaftaran siswa baru</p>
          <h1 className="login-title">Daftar calon siswa</h1>
          <p className="login-sub">Isi sekitar 2 menit. Setelah terkirim, tim kami menghubungi Anda lewat WhatsApp untuk konsultasi gratis.</p>
        </div>
        <div className="login-sheet">
          <svg className="login-wave" viewBox="0 0 390 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40V26C80 30 160 22 240 12S350 0 390 4V40Z" /></svg>
          <DaftarForm />
        </div>
      </main>
    </div>
  );
}
