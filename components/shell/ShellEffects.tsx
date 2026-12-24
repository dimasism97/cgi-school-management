"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useMotionValue, useTransform, animate } from "motion/react";
import { Gamepad2, RotateCw, WifiOff, Plus, Hand, MoveHorizontal, Menu as MenuIcon, ArrowDown, Palette } from "lucide-react";
import { useToast } from "@/components/glass/Toast";
import { haptic, usePrefs, useMediaNow } from "@/lib/prefs";
import { registerServiceWorker } from "@/lib/pwa";
import { useGaze } from "@/lib/gaze";
import { LoadingGuide } from "./LoadingGuide";
import { useMeetingAlerts } from "@/components/calendar/MeetingAlerts";
import { trackPrint } from "@/lib/track";

/** Toast queued before a redirect (e.g. "Siswa tersimpan") shows once the new page is on screen. */
function useFlash() {
  const path = usePathname();
  const toast = useToast();
  useEffect(() => {
    let msg: string | null = null;
    try { msg = sessionStorage.getItem("cgi-flash"); sessionStorage.removeItem("cgi-flash"); } catch { /* private mode */ }
    if (msg) { haptic(10); toast(msg); }
  }, [path, toast]);
}

/** Pull down at the top of a page (touch only) to reload its data. */
function PullToRefresh() {
  const router = useRouter();
  const y = useMotionValue(0);
  const [busy, setBusy] = useState(false);
  const rotate = useTransform(y, [0, 80], [0, 270]);
  const opacity = useTransform(y, [10, 60], [0, 1]);
  const scale = useTransform(y, [0, 80], [0.6, 1]);
  const armed = useRef(false);
  useEffect(() => {
    if (!matchMedia("(pointer: coarse)").matches) return;
    let sy = 0, sx = 0, active = false, buzzed = false;
    const blocked = (t: EventTarget | null) =>
      !!(t as HTMLElement)?.closest?.("[role='dialog'], .ProseMirror, .sheet-host, input, textarea, select, [data-no-ptr]") || document.body.style.overflow === "hidden";
    const down = (e: TouchEvent) => {
      if (window.scrollY > 0 || blocked(e.target)) return;
      sy = e.touches[0].clientY; sx = e.touches[0].clientX; active = true; buzzed = false;
    };
    const move = (e: TouchEvent) => {
      if (!active) return;
      const dy = e.touches[0].clientY - sy, dx = Math.abs(e.touches[0].clientX - sx);
      if (dy <= 0 || dx > dy || window.scrollY > 0) { if (dy < 0) { active = false; y.set(0); } return; }
      const v = Math.min(110, dy * 0.5);
      y.set(v);
      armed.current = v >= 70;
      if (armed.current && !buzzed) { buzzed = true; haptic(12); }
    };
    const up = () => {
      if (!active) return; active = false;
      if (armed.current) {
        armed.current = false; setBusy(true);
        animate(y, 56, { duration: 0.2 });
        router.refresh();
        setTimeout(() => { setBusy(false); animate(y, 0, { duration: 0.3 }); }, 900);
      } else animate(y, 0, { duration: 0.25 });
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up);
    window.addEventListener("touchcancel", up);
    return () => { window.removeEventListener("touchstart", down); window.removeEventListener("touchmove", move); window.removeEventListener("touchend", up); window.removeEventListener("touchcancel", up); };
  }, [router, y]);
  return (
    <motion.div aria-hidden className="pointer-events-none fixed top-[var(--sat)] left-1/2 z-[70] -ml-5 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--th-bg)] text-[var(--color-navy)] shadow-lg dark:text-white"
      style={{ y, opacity, scale }}>
      <motion.span style={{ rotate }} className={busy ? "animate-spin" : ""}><RotateCw size={18} /></motion.span>
    </motion.div>
  );
}

/**
 * Touch long-press on rows, links and phone numbers opens the same context menu as a right-click
 * (iOS Safari never fires `contextmenu`; Android does, so we only synthesise when it hasn't).
 */
function useLongPressMenu() {
  useEffect(() => {
    if (!matchMedia("(pointer: coarse)").matches) return;
    let timer = 0, sx = 0, sy = 0, fired = false;
    let target: HTMLElement | null = null;
    const nativeSeen = { v: false };
    let multi = false; // several fingers down: a screenshot gesture or a pinch, never a long press
    const onNative = (e: Event) => { if (multi) { e.preventDefault(); e.stopImmediatePropagation(); return; } nativeSeen.v = true; };
    const down = (e: TouchEvent) => {
      if (e.touches.length > 1) { multi = true; clearTimeout(timer); target = null; return; }
      const t = e.target as HTMLElement;
      target = t.closest<HTMLElement>("[data-href], a[href^='/'], [data-ctx-phone]");
      if (!target || t.closest("[data-hold], input, textarea, select, [role='dialog'], .ProseMirror")) { target = null; return; }
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; fired = false; nativeSeen.v = false;
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (!target || nativeSeen.v) return;
        fired = true; haptic(15);
        target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: sx, clientY: sy }));
      }, 520);
    };
    const move = (e: TouchEvent) => { if (Math.hypot(e.touches[0].clientX - sx, e.touches[0].clientY - sy) > 10) clearTimeout(timer); };
    const up = (e: TouchEvent) => { clearTimeout(timer); if (!e.touches.length) multi = false; if (fired) { e.preventDefault(); fired = false; } };
    // swallow the click that follows a long press
    const click = (e: MouseEvent) => { if (fired) { e.preventDefault(); e.stopPropagation(); fired = false; } };
    document.addEventListener("contextmenu", onNative, true);
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up); window.addEventListener("touchcancel", up);
    window.addEventListener("click", click, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("contextmenu", onNative, true);
      window.removeEventListener("touchstart", down); window.removeEventListener("touchmove", move); window.removeEventListener("touchend", up); window.removeEventListener("touchcancel", up); window.removeEventListener("click", click, true);
    };
  }, []);
}

const loadArcade = () => import("@/components/games/Arcade");
const Arcade = dynamic(loadArcade, { ssr: false });

/** Banner while the device is offline, with the minigames one tap away; toast when the connection returns. */
function OfflineBanner() {
  const [off, setOff] = useState(false);
  const [play, setPlay] = useState(false), [arcade, setArcade] = useState(false);
  // fetch the games once while online, so the service worker has them when the connection drops
  useEffect(() => { const t = setTimeout(() => { if (navigator.onLine) loadArcade().catch(() => {}); }, 9000); return () => clearTimeout(t); }, []);
  const openGames = () => { loadArcade().then(() => { setArcade(true); setPlay(true); }, () => location.assign("/offline")); };
  const toast = useToast();
  const router = useRouter();
  useEffect(() => {
    setOff(!navigator.onLine);
    const down = () => setOff(true);
    const up = () => { setOff(false); toast("Kembali online"); router.refresh(); };
    window.addEventListener("offline", down); window.addEventListener("online", up);
    return () => { window.removeEventListener("offline", down); window.removeEventListener("online", up); };
  }, [toast, router]);
  return (
    <>
      <AnimatePresence>
        {off && (
          <motion.div role="status" aria-live="polite" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
            className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+108px)] z-[80] lg:bottom-6 mx-auto flex w-fit max-w-[calc(100vw-24px)] items-center gap-2.5 rounded-full bg-[#f3b13c] py-1.5 pr-1.5 pl-4 text-[13px] leading-snug font-semibold text-[#2b1d00] shadow-lg print:hidden">
            <WifiOff size={16} className="shrink-0" /><span>Offline. Perubahan belum bisa disimpan.</span>
            <button type="button" onClick={openGames} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#2b1d00] px-3.5 text-[13px] font-bold text-white active:scale-95"><Gamepad2 size={16} /> Main game</button>
          </motion.div>
        )}
      </AnimatePresence>
      {arcade && <Arcade open={play} onClose={() => setPlay(false)} online={!off} />}
    </>
  );
}

const TOUR = [
  { icon: MenuIcon, title: "Menu & tab bawah", body: "☰ di kiri atas membuka semua menu. Tab kedua di bawah berisi menu bagian Anda (mis. Keuangan); To Do dan Akun ada di kanan." },
  { icon: Plus, title: "Tambah cepat", body: "Ketuk + di bawah untuk menambah data. Tahan + untuk favorit Anda." },
  { icon: Hand, title: "Ketuk & tahan", body: "Tahan tombol atau kartu untuk pilihan lain — salin, duplikat, WhatsApp, hapus." },
  { icon: MoveHorizontal, title: "Geser kartu", body: "Geser kartu ke kiri untuk Edit / Hapus. Geser dari tepi kiri untuk kembali." },
  { icon: ArrowDown, title: "Tarik untuk muat ulang", body: "Tarik halaman ke bawah dari paling atas untuk memuat data terbaru. Saat menggulir, judul halaman menempel di atas." },
  { icon: Palette, title: "Atur sesuai Anda", body: "Akun → Tampilan: ukuran teks, efek kaca, tab bagian di navigasi bawah, bilah yang menyembunyi saat menggulir." },
];
/** One-time phone walkthrough (Pengaturan → Tampilan → Ulangi tur). */
function PhoneTour() {
  const { prefs, set, ready } = usePrefs();
  const phone = useMediaNow("(max-width: 1023px) and (pointer: coarse)");
  const [step, setStep] = useState(0);
  const open = ready && phone && !prefs.tourDone;
  useEffect(() => { if (open) setStep(0); }, [open]);
  const done = () => { haptic(8); set("tourDone", true); };
  const s = TOUR[step];
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[96] flex items-end justify-center bg-[#0b1724]/40 p-3 pb-[calc(env(safe-area-inset-bottom)+12px)]" role="dialog" aria-modal="true" aria-label="Tur singkat"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <motion.div className="w-full max-w-sm rounded-[28px] bg-[#f7f8f9] p-5 shadow-2xl dark:bg-[#162637]" initial={{ y: 40 }} animate={{ y: 0 }} exit={{ y: 40 }}>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }}>
                <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--color-gold)]/20 text-[var(--color-gold-dk)]"><s.icon size={22} /></span>
                <h2 className="text-lg font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{s.title}</h2>
                <p className="mt-1 text-sm text-[var(--ink-2)]">{s.body}</p>
              </motion.div>
            </AnimatePresence>
            <div className="mt-5 flex items-center gap-2">
              <div className="flex flex-1 gap-1.5" aria-hidden>{TOUR.map((_, i) => <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? "w-5 bg-[var(--color-navy)] dark:bg-[var(--color-gold)]" : "w-1.5 bg-[var(--line)]"}`} />)}</div>
              <button className="btn btn-sm" onClick={done}>Lewati</button>
              <button className="btn btn-sm btn-primary" autoFocus onClick={() => (step < TOUR.length - 1 ? setStep(step + 1) : done())}>{step < TOUR.length - 1 ? "Lanjut" : "Mulai"}</button>
            </div>
            <p className="sr-only" aria-live="polite">Langkah {step + 1} dari {TOUR.length}</p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Service worker (offline page + asset cache); toast with reload once a new deploy has taken over. */
function useServiceWorker() {
  const toast = useToast();
  useEffect(() => registerServiceWorker(() => {
    toast("Versi baru aplikasi sudah siap", "ok", { duration: 15000, action: { label: "Muat ulang", onClick: () => location.reload() } });
  }), [toast]);
}

/** Activity log: "terakhir aktif" while the app is on screen (every 4 minutes at most), and pages that get printed. */
function useActivity() {
  useEffect(() => {
    let last = 0;
    const seen = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine || Date.now() - last < 230e3) return;
      last = Date.now();
      fetch("/api/seen", { method: "POST" }).catch(() => {});
    };
    const first = setTimeout(seen, 4000), iv = setInterval(seen, 240e3), print = () => trackPrint();
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("beforeprint", print);
    return () => { clearTimeout(first); clearInterval(iv); document.removeEventListener("visibilitychange", seen); window.removeEventListener("beforeprint", print); };
  }, []);
}

export function ShellEffects() {
  useActivity();
  useFlash();
  useLongPressMenu();
  useServiceWorker();
  useMeetingAlerts();
  useGaze();
  return <><PullToRefresh /><LoadingGuide /><OfflineBanner /><PhoneTour /></>;
}
