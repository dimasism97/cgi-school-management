import type { Metadata } from "next";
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

/** Public registration link (no sign-in): submissions land in PPDB as new leads. */
export default function DaftarPage() {
  return (
    <main className="flex min-h-dvh justify-center px-4 py-8 sm:py-14">
      <DaftarForm />
    </main>
  );
}
