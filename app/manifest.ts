import type { MetadataRoute } from "next";

/** Web app manifest (served at /manifest.webmanifest, outside the auth middleware). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "CGI School Management System",
    short_name: "CGI SMS",
    description: "Sistem manajemen sekolah CGI Homeschool — Cendekia Global Intrapersona",
    lang: "id",
    dir: "ltr",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#F5F6F4",
    theme_color: "#153B59",
    categories: ["education", "productivity", "business"],
    icons: [
      { src: "/pwa/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Beranda", url: "/dashboard", icons: [{ src: "/pwa/icon-192.png", sizes: "192x192" }] },
      { name: "Siswa", url: "/siswa", icons: [{ src: "/pwa/icon-192.png", sizes: "192x192" }] },
      { name: "Kalender", url: "/kalender", icons: [{ src: "/pwa/icon-192.png", sizes: "192x192" }] },
      { name: "Tagihan", url: "/tagihan", icons: [{ src: "/pwa/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
