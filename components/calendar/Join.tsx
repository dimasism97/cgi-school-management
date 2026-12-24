"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Video, Copy } from "lucide-react";
import { meetingState, platformOf } from "@/lib/agenda";
import { useToast } from "@/components/glass/Toast";
import { haptic } from "@/lib/prefs";

/** ticks every 30 s so "segera / berlangsung" states stay fresh */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(iv); }, [ms]);
  return now;
}

/** One-click join: opens the meeting in a new tab. Glows green while the meeting is about to start / running. */
export function JoinButton({ link, starts, ends, size = "md", className, label }: { link: string; starts?: string; ends?: string | null; size?: "sm" | "md"; className?: string; label?: string }) {
  const now = useNow();
  const st = starts ? meetingState(starts, ends ?? null, now) : "nanti";
  const live = st === "segera" || st === "berlangsung";
  const p = platformOf(link);
  return (
    <a href={link} target="_blank" rel="noopener noreferrer" onClick={(e) => { e.stopPropagation(); haptic(10); }}
      title={`Gabung lewat ${p.name}`}
      className={clsx("relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full font-semibold text-white transition active:scale-95",
        size === "sm" ? "h-7 px-2.5 text-[11.5px]" : "h-9 px-3.5 text-[13px]",
        live ? "bg-emerald-600 shadow-[0_6px_18px_-6px_rgba(5,150,105,.7)] hover:bg-emerald-700" : "bg-[var(--color-navy)] hover:brightness-110", className)}>
      {live && <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-300" /></span>}
      <Video size={size === "sm" ? 13 : 15} />
      {label ?? (st === "berlangsung" ? `Gabung sekarang · ${p.short}` : `Gabung ${p.short}`)}
    </a>
  );
}

export function CopyLink({ link }: { link: string }) {
  const toast = useToast();
  return (
    <button type="button" className="btn btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(link); toast("Link meeting disalin"); } catch { toast("Gagal menyalin", "err"); } }}>
      <Copy size={14} /> Salin link
    </button>
  );
}
