import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { NativeApp } from "@/components/native/NativeApp";

// Self-hosted fonts: no request to Google Fonts before first paint
const inter = localFont({ src: "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2", variable: "--font-inter", display: "swap", weight: "100 900" });
const montserrat = localFont({ src: "../node_modules/@fontsource-variable/montserrat/files/montserrat-latin-wght-normal.woff2", variable: "--font-montserrat", display: "swap", weight: "100 900" });
const dmSerif = localFont({ src: "../node_modules/@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2", variable: "--font-dmserif", display: "swap", weight: "400" });

export const metadata: Metadata = {
  title: { default: "CGI School Management System", template: "%s · CGI SMS" },
  description: "CGI School Management System — Cendekia Global Intrapersona",
  icons: { icon: "/icon.png", apple: "/pwa/apple-touch-icon.png" },
  applicationName: "CGI SMS",
  appleWebApp: { capable: true, title: "CGI SMS", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#153b59", width: "device-width", initialScale: 1, viewportFit: "cover" };

const themeScript = `try{var t=localStorage.getItem('cgi-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark');if(/Chrome\\//.test(navigator.userAgent)&&!/Edg\\/|OPR\\//.test('x'))document.documentElement.classList.add('refract');if(/CGIApp\\//.test(navigator.userAgent))document.documentElement.classList.add('native-app')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning className={`${inter.variable} ${montserrat.variable} ${dmSerif.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <div className="ambient" aria-hidden="true"><i /><i /><i /></div>
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
          <filter id="lg-refraction" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="7" result="noise" />
            <feGaussianBlur in="noise" stdDeviation="2" result="soft" />
            <feDisplacementMap in="SourceGraphic" in2="soft" scale="28" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id="goo">
            <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </svg>
        <div className="relative z-10 min-h-full">{children}</div>
        <NativeApp />
      </body>
    </html>
  );
}
