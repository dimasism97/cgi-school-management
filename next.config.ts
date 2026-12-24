import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  serverExternalPackages: ["html-to-docx", "@react-pdf/renderer"],
  // the schedule PDF reads its fonts and logo from disk
  outputFileTracingIncludes: {
    "/api/jadwal/**": ["./lib/pdf/fonts/**", "./public/brand/lockup_white.png"],
    "/j/**": ["./lib/pdf/fonts/**", "./public/brand/lockup_white.png"],
  },
  experimental: { serverActions: { bodySizeLimit: "8mb" } },
  eslint: { ignoreDuringBuilds: true },
  // old address of the activity log
  redirects: async () => [{ source: "/audit", destination: "/aktivitas", permanent: false }],
};
export default nextConfig;
