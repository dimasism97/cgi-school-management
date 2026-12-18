"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion, useMotionValue, useTransform, animate } from "motion/react";
import { RotateCw } from "lucide-react";
import { useToast } from "@/components/glass/Toast";
import { haptic } from "@/lib/prefs";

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
    <motion.div aria-hidden className="pointer-events-none fixed top-0 left-1/2 z-[70] -ml-5 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--th-bg)] text-[var(--color-navy)] shadow-lg dark:text-white"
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
    const onNative = () => { nativeSeen.v = true; };
    const down = (e: TouchEvent) => {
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
    const up = (e: TouchEvent) => { clearTimeout(timer); if (fired) { e.preventDefault(); fired = false; } };
    // swallow the click that follows a long press
    const click = (e: MouseEvent) => { if (fired) { e.preventDefault(); e.stopPropagation(); fired = false; } };
    document.addEventListener("contextmenu", onNative, true);
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up);
    window.addEventListener("click", click, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("contextmenu", onNative, true);
      window.removeEventListener("touchstart", down); window.removeEventListener("touchmove", move); window.removeEventListener("touchend", up); window.removeEventListener("click", click, true);
    };
  }, []);
}

export function ShellEffects() {
  useFlash();
  useLongPressMenu();
  return <PullToRefresh />;
}
