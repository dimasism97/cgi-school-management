"use client";
import { useEffect, useState, useSyncExternalStore } from "react";

/** Install support: keeps Chrome/Edge's `beforeinstallprompt` so a button can show the install dialog later. */
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let deferred: PromptEvent | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e as PromptEvent; emit(); });
  window.addEventListener("appinstalled", () => { deferred = null; emit(); });
}

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

export function useInstall() {
  const prompt = useSyncExternalStore(subscribe, () => deferred, () => null);
  const [env, setEnv] = useState({ standalone: false, ios: false });
  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true || /CGIApp\//.test(navigator.userAgent);
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setEnv({ standalone, ios });
  }, []);
  return {
    ...env,
    canPrompt: !!prompt,
    install: async () => {
      if (!deferred) return false;
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null; emit();
      return outcome === "accepted";
    },
  };
}

/** Registers /sw.js in production builds and reports when a new version has taken over. */
export function registerServiceWorker(onUpdate: () => void) {
  if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return () => {};
  const hadController = !!navigator.serviceWorker.controller;
  let reg: ServiceWorkerRegistration | undefined;
  let last = Date.now();
  const changed = () => { if (hadController) onUpdate(); };
  // Look for a new deploy when the app comes back to the foreground (at most every 30 minutes)
  const visible = () => {
    if (document.visibilityState === "visible" && Date.now() - last > 30 * 60_000) { last = Date.now(); reg?.update().catch(() => {}); }
  };
  navigator.serviceWorker.addEventListener("controllerchange", changed);
  document.addEventListener("visibilitychange", visible);
  navigator.serviceWorker.register("/sw.js", { scope: "/" }).then((r) => { reg = r; }).catch(() => { /* unsupported or blocked */ });
  return () => {
    navigator.serviceWorker.removeEventListener("controllerchange", changed);
    document.removeEventListener("visibilitychange", visible);
  };
}
