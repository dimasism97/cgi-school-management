import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { TIPS_DESK, TIPS_PHONE } from "@/lib/tips";
import { NativeApp } from "@/components/native/NativeApp";
import { Ribbons } from "@/components/brand/Ribbons";
import { Lockup } from "@/components/brand/Lockup";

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

const themeScript = `try{var t=localStorage.getItem('cgi-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark');if(/Chrome\\//.test(navigator.userAgent)&&!/Edg\\/|OPR\\//.test('x'))document.documentElement.classList.add('refract');var h=document.documentElement,app=/CGIApp\\//.test(navigator.userAgent);if(app)h.classList.add('native-app');var p=location.pathname;if(navigator.onLine!==false&&!/^\\/(daftar|j\\/|cetak|offline|api)/.test(p)){h.classList.add('intro','intro-ran');if(!/^\\/login/.test(p))h.classList.add('intro-app')}}catch(e){}`;

// Opening animation (app / installed PWA, once per launch). Waits for the mark sprite and the name's font
// (max 1.2 s), measures the lockup, hides the native splash, then plays ~3 s (see "opening" in globals.css).
const introScript = `(function(){var h=document.documentElement;if(!h.classList.contains('intro'))return;var done=0,rm=matchMedia('(prefers-reduced-motion: reduce)').matches;function end(){h.classList.remove('intro','intro-go','intro-app')}var tp=document.getElementById('intro-tip'),ts=matchMedia('(max-width: 1023px)').matches?${JSON.stringify(TIPS_PHONE)}:${JSON.stringify(TIPS_DESK)};if(tp)tp.textContent=ts[Math.floor(Math.random()*ts.length)];var el=document.getElementById('intro');if(el)el.addEventListener('click',end);addEventListener('keydown',end,{once:true});function go(){if(done++)return;var l=document.querySelector('#intro .cgi-lock');if(l)h.style.setProperty('--lw',l.offsetWidth+'px');var c=window.Capacitor,sp=c&&c.Plugins&&c.Plugins.SplashScreen,d=0;if(sp&&sp.hide){try{sp.hide({fadeOutDuration:250})}catch(e){}d=200}setTimeout(function(){h.classList.add('intro-go');setTimeout(end,rm?1400:h.classList.contains('intro-app')?2700:3300)},d)}var n=2,f=function(){if(!--n)requestAnimationFrame(go)},im=new Image();im.onload=im.onerror=f;im.src='/brand/mark_parts.webp';(document.fonts&&document.fonts.ready?document.fonts.ready:Promise.resolve()).then(f,f);setTimeout(go,1200);setTimeout(end,6000)})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning className={`${inter.variable} ${montserrat.variable} ${dmSerif.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <div id="intro" aria-hidden="true">
          <div className="intro-glow" />
          <Ribbons id="ir" />
          <Lockup parts className="intro-lock lock-pos" />
          <div className="intro-load"><span className="intro-bar"><i /></span><p id="intro-tip" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }} /></div>
        </div>
        <script dangerouslySetInnerHTML={{ __html: introScript }} />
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
