import type { NextConfig } from "next";
const nextConfig: NextConfig = {
  serverExternalPackages: ["html-to-docx"],
  experimental: { serverActions: { bodySizeLimit: "8mb" } },
  eslint: { ignoreDuringBuilds: true },
};
export default nextConfig;
