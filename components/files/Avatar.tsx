"use client";
import { useState } from "react";
import clsx from "clsx";
import { fileUrl } from "@/lib/files";

const TINTS = ["bg-[var(--color-navy)] text-white", "bg-[var(--color-academic)] text-white", "bg-[var(--color-gold)] text-[#3a2a0c]", "bg-[#5a7389] text-white"];
export const initialsOf = (name: string) => name.trim().split(/\s+/).map((x) => x[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
const tintOf = (name: string) => TINTS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];

/** Round photo from the private bucket, or coloured initials when there is none (or it fails to load). */
export function Avatar({ path, name, size = 40, className, src, tint = true }:
  { path?: string | null; name: string; size?: number; className?: string; src?: string | null; tint?: boolean }) {
  const url = src ?? fileUrl(path);
  const [failed, setFailed] = useState<string | null>(null);
  const showImg = url && failed !== url;
  return (
    <span className={clsx("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold select-none", !showImg && (tint ? tintOf(name) : "bg-[var(--color-navy)] text-white"), className)}
      style={{ width: size, height: size, fontSize: Math.max(8.5, Math.round(size * 0.36)) }} aria-hidden={!showImg || undefined}>
      {showImg
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={url} alt={name} width={size} height={size} loading="lazy" decoding="async" draggable={false} onError={() => setFailed(url)} className="h-full w-full object-cover" />
        : initialsOf(name) || "?"}
    </span>
  );
}
