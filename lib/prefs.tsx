"use client";
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { MotionConfig } from "motion/react";
import { nativeHaptic } from "@/lib/native";

/** Per-device display preferences (Pengaturan → Tampilan). Stored in localStorage, never on the server. */
export type Prefs = {
  collapseBars: boolean;              // shrink the header & hide the bottom nav while scrolling down
  navSize: "normal" | "compact";
  motion: "system" | "reduce";
  textSize: 100 | 112 | 125;
  glass: "auto" | "on" | "off";       // auto = off on low battery / reduced motion
  hubGroup: string;                   // bottom-nav group tab ("" = by role)
  quickFavs: string[];                // resource keys on the "+" hold menu
  favorites: string[];                // pinned sidebar hrefs
  sidebarWidth: number;
  splitView: boolean;                 // list + detail side by side on wide screens
  tourDone: boolean;
};

export const DEFAULT_PREFS: Prefs = {
  collapseBars: true, navSize: "normal", motion: "system", textSize: 100, glass: "auto",
  hubGroup: "", quickFavs: [], favorites: [], sidebarWidth: 264, splitView: true, tourDone: false,
};
const KEY = "cgi-prefs";

type Ctx = { prefs: Prefs; set: <K extends keyof Prefs>(k: K, v: Prefs[K]) => void; ready: boolean };
const C = createContext<Ctx>({ prefs: DEFAULT_PREFS, set: () => {}, ready: false });
export const usePrefs = () => useContext(C);

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [ready, setReady] = useState(false);
  const [lowPower, setLowPower] = useState(false);

  useEffect(() => {
    try { setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }); } catch { /* keep defaults */ }
    setReady(true);
    // battery saver: Chromium only; other browsers simply keep the glass
    const nav = navigator as Navigator & { getBattery?: () => Promise<{ level: number; charging: boolean; addEventListener: (t: string, f: () => void) => void }> };
    nav.getBattery?.().then((b) => {
      const upd = () => setLowPower(!b.charging && b.level <= 0.2);
      upd(); b.addEventListener("levelchange", upd); b.addEventListener("chargingchange", upd);
    }).catch(() => {});
  }, []);

  const set = useCallback(<K extends keyof Prefs>(k: K, v: Prefs[K]) => {
    setPrefs((p) => {
      const n = { ...p, [k]: v };
      try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* private mode */ }
      return n;
    });
  }, []);

  // apply to <html>
  useEffect(() => {
    const el = document.documentElement;
    const sysReduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const reduce = prefs.motion === "reduce" || sysReduce;
    el.style.fontSize = prefs.textSize === 100 ? "" : `${prefs.textSize}%`;
    el.classList.toggle("reduce-motion", reduce);
    el.classList.toggle("glass-full", prefs.glass === "on");
    el.classList.toggle("no-glass", prefs.glass === "off" || (prefs.glass === "auto" && (lowPower || reduce)));
    el.classList.toggle("nav-compact", prefs.navSize === "compact");
  }, [prefs, lowPower]);

  return (
    <C.Provider value={{ prefs, set, ready }}>
      <MotionConfig reducedMotion={prefs.motion === "reduce" ? "always" : "user"}>{children}</MotionConfig>
    </C.Provider>
  );
}

/** Small vibration on Android (iOS Safari ignores it). */
/** iPhones have no navigator.vibrate; the app answers with its own tap feedback. */
export const haptic = (ms = 10) => { try { if (navigator.vibrate) navigator.vibrate(ms); else nativeHaptic(ms); } catch { /* unsupported */ } };

export function useMedia(query: string, initial = false) {
  const [m, setM] = useState(initial);
  useEffect(() => {
    const q = matchMedia(query);
    const on = () => setM(q.matches);
    on(); q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, [query]);
  return m;
}

/** Media query that is correct on the very first client render (server render assumes `false`, without a hydration mismatch). */
export function useMediaNow(query: string) {
  return useSyncExternalStore(
    (cb) => { const q = matchMedia(query); q.addEventListener("change", cb); return () => q.removeEventListener("change", cb); },
    () => matchMedia(query).matches,
    () => false,
  );
}
