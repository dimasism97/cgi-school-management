"use client";
import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/glass/Toast";
import { haptic } from "@/lib/prefs";
import { hmDot, jktYmd, platformOf, type AgendaItem } from "@/lib/agenda";
import { upcomingAgenda } from "@/app/(console)/kalender/actions";

const KEY = "cgi-agenda-fired";
const fired = (): Set<string> => { try { return new Set(JSON.parse(sessionStorage.getItem(KEY) ?? "[]")); } catch { return new Set(); } };
const markFired = (k: string) => { try { const s = fired(); s.add(k); sessionStorage.setItem(KEY, JSON.stringify([...s].slice(-200))); } catch { /* private mode */ } };

/**
 * Live meeting alerts while the app is open: a toast (and a system notification when allowed)
 * `remind_min` before a meeting starts and again when it starts, with a one-click "Gabung".
 */
export function useMeetingAlerts() {
  const toast = useToast();
  const router = useRouter();
  const timers = useRef<number[]>([]);

  const fire = useCallback((a: AgendaItem, phase: "remind" | "start") => {
    const k = `${a.id}:${phase}:${a.starts_at}`;
    if (fired().has(k)) return;
    markFired(k);
    haptic(20);
    const mins = Math.max(0, Math.round((new Date(a.starts_at).getTime() - Date.now()) / 6e4));
    const body = phase === "start" || mins === 0 ? `Dimulai sekarang (${hmDot(a.starts_at)})` : `Mulai ${hmDot(a.starts_at)} · ${mins} menit lagi`;
    const detail = `/kalender?d=${jktYmd(a.starts_at)}&hari=${jktYmd(a.starts_at)}&agenda=${a.id}`;
    const join = () => { if (a.meeting_link) window.open(a.meeting_link, "_blank", "noopener,noreferrer"); };
    toast(`${a.title} — ${body}`, "ok", {
      duration: 20000,
      action: a.meeting_link ? { label: `Gabung ${platformOf(a.meeting_link).short}`, onClick: join } : { label: "Lihat", onClick: () => router.push(detail) },
    });
    try {
      if ("Notification" in window && Notification.permission === "granted" && document.visibilityState !== "visible") {
        const n = new Notification(a.title, { body: `${body}${a.meeting_link ? " · klik untuk bergabung" : ""}`, icon: "/pwa/icon-192.png", tag: k });
        n.onclick = () => { window.focus(); if (a.meeting_link) join(); else router.push(detail); n.close(); };
      }
    } catch { /* unsupported */ }
  }, [toast, router]);

  const plan = useCallback(async () => {
    let list: AgendaItem[] = [];
    try { list = await upcomingAgenda(); } catch { return; /* offline */ }
    timers.current.forEach(clearTimeout); timers.current = [];
    const now = Date.now();
    for (const a of list) {
      if (a.remind_min === null || a.all_day) continue;
      const start = new Date(a.starts_at).getTime();
      const at: [number, "remind" | "start"][] = a.remind_min > 0 ? [[start - a.remind_min * 6e4, "remind"], [start, "start"]] : [[start, "start"]];
      for (const [t, phase] of at) {
        // missed by < 5 min (tab was asleep / just opened) still counts
        if (t <= now && now - t < 5 * 6e4 && now < start + 10 * 6e4) fire(a, phase);
        else if (t > now) timers.current.push(window.setTimeout(() => fire(a, phase), t - now));
      }
    }
  }, [fire]);

  useEffect(() => {
    plan();
    const iv = window.setInterval(plan, 5 * 60e3);
    const vis = () => { if (document.visibilityState === "visible") plan(); };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("cgi:agenda", plan);
    return () => { clearInterval(iv); timers.current.forEach(clearTimeout); document.removeEventListener("visibilitychange", vis); window.removeEventListener("cgi:agenda", plan); };
  }, [plan]);
}
