"use client";
import { animate, motion, useInView, useMotionValue, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { EmptyLine } from "@/components/data/EmptyState";
import Link from "next/link";
import { Icon } from "@/components/glass/Icon";
import { rupiahShort } from "@/lib/format";

export function CountUp({ value, money, short }: { value: number; money?: boolean; /** Rp8,7 jt instead of Rp8.700.000 */ short?: boolean }) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => (short ? rupiahShort(v) : (money ? "Rp" : "") + Math.round(v).toLocaleString("id-ID")));
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  useEffect(() => { if (inView) animate(mv, value, { duration: 1.1, ease: [0.32, 0.72, 0, 1] }); }, [inView, value, mv]);
  return <motion.span ref={ref}>{text}</motion.span>;
}

/** One number on a card. Money shows short (Rp8,7 jt) while the card is narrow, in full once it has the room. */
export function Kpi({ label, value, money, unit, icon, href, hint, tone, i = 0 }:
  { label: string; value: number | null; money?: boolean; unit?: string; icon: string; href?: string; hint?: string; tone?: "gold" | "navy" | "red" | "green"; i?: number }) {
  const color = tone === "red" ? "text-red-600" : tone === "green" ? "text-emerald-600" : tone === "gold" ? "text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" : "text-[var(--color-navy-2)] dark:text-[var(--color-academic)]";
  const inner = (
    <motion.div initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.04 * i, duration: 0.55, ease: [0.32, 0.72, 0, 1] }}
      className={`${href ? "lift " : ""}glass @container h-full rounded-[20px] p-[var(--sp-card)] sm:rounded-[24px]`}>
      {/* phones: label gets the full width (one line), number and icon share the next row, so numbers line up across cards */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 sm:items-start sm:gap-x-3">
      <p className="col-span-2 text-[12.5px] leading-snug font-semibold tracking-[-0.01em] text-[var(--ink-2)] sm:col-span-1 sm:pt-0.5 sm:text-[13px]" style={{ fontFamily: "var(--font-display)" }}>{label}</p>
      <span className={`col-start-2 row-start-2 rounded-lg bg-white/50 p-1.5 @max-[125px]:hidden sm:row-start-1 sm:rounded-xl sm:p-2 dark:bg-white/10 ${color}`}><Icon name={icon} size={16} /></span>
      <p className="col-start-1 row-start-2 mt-0.5 text-[21px] leading-tight font-extrabold tracking-tight whitespace-nowrap tabular-nums sm:col-span-2 sm:mt-2.5 sm:text-[26px]" style={{ fontFamily: "var(--font-display)" }}
        title={money && value !== null ? `Rp${Math.round(value).toLocaleString("id-ID")}` : undefined}>
        {value === null ? "–" : money ? (
          <>
            <span className="@[210px]:hidden"><CountUp value={value} short /></span>
            <span className="hidden @[210px]:inline"><CountUp value={value} money /></span>
          </>
        ) : <><CountUp value={value} />{unit}</>}
      </p>
      </div>
      {hint && <p className="mt-1 text-xs leading-snug text-[var(--ink-2)] sm:mt-1.5">{hint}</p>}
    </motion.div>
  );
  return href ? <Link href={href} className="block h-full">{inner}</Link> : inner;
}

export function Bars({ data, canAdd }: { canAdd?: boolean; data: { m: string; masuk: number | null; keluar: number | null }[] }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.masuk ?? 0, d.keluar ?? 0]));
  const M = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  if (!data.some((d) => d.masuk || d.keluar)) return <EmptyLine text="Belum ada uang masuk atau keluar dalam 6 bulan ini." action={canAdd ? { label: "Tambah transaksi", icon: "Plus", href: "/kas/new?_return=/dashboard" } : null} />;
  return (
    <div className="flex h-48 items-end gap-3 pt-4">
      {data.map((d, i) => (
        <div key={d.m} className="flex flex-1 flex-col items-center gap-2">
          <div className="flex h-40 w-full items-end justify-center gap-1">
            <motion.div title={`Masuk Rp${(d.masuk ?? 0).toLocaleString("id-ID")}`} initial={{ height: 0 }} animate={{ height: `${((d.masuk ?? 0) / max) * 100}%` }} transition={{ delay: 0.1 + i * 0.06, type: "spring", stiffness: 120, damping: 18 }}
              className="w-1/3 max-w-5 rounded-t-lg bg-gradient-to-t from-[var(--color-navy)] to-[var(--color-academic)]" />
            <motion.div title={`Keluar Rp${(d.keluar ?? 0).toLocaleString("id-ID")}`} initial={{ height: 0 }} animate={{ height: `${((d.keluar ?? 0) / max) * 100}%` }} transition={{ delay: 0.15 + i * 0.06, type: "spring", stiffness: 120, damping: 18 }}
              className="w-1/3 max-w-5 rounded-t-lg bg-gradient-to-t from-[var(--color-gold-dk)] to-[var(--color-gold)]" />
          </div>
          <span className="text-[11px] text-[var(--ink-2)]">{M[Number(d.m.slice(5)) - 1]}</span>
        </div>
      ))}
    </div>
  );
}

export function Split({ data, labels, empty = "Belum ada data." }: { empty?: string; data: Record<string, number>; labels?: Record<string, string> }) {
  const total = Object.values(data).reduce((a, b) => a + b, 0) || 1;
  const colors = [1, 2, 3, 4, 5, 6].map((n) => `var(--ch-${n})`);
  const entries = Object.entries(data);
  if (!entries.length) return <p className="text-sm text-[var(--ink-2)]">{empty}</p>;
  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--line)]">
        {entries.map(([k, v], i) => (
          <motion.div key={k} initial={{ width: 0 }} animate={{ width: `${(v / total) * 100}%` }} transition={{ delay: 0.2 + i * 0.08, duration: 0.8, ease: [0.32, 0.72, 0, 1] }} style={{ background: colors[i % colors.length] }} />
        ))}
      </div>
      <ul className="mt-[var(--sp-head)] space-y-[var(--sp-item)] text-sm">
        {entries.map(([k, v], i) => (
          <li key={k} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: colors[i % colors.length] }} />{labels?.[k] ?? k}</span>
            <span className="font-semibold tabular-nums">{v}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Sess = { id: string; subject: string | null; starts_at: string; ends_at: string; student: { full_name: string } | null };
const mins = (ms: number) => Math.round(ms / 6e4);
const human = (m: number) => (m < 60 ? `${m} menit` : `${Math.floor(m / 60)} jam${m % 60 ? ` ${m % 60} menit` : ""}`);

/** "Berlangsung: …" / "Berikutnya 14:00 · 35 menit lagi", refreshed every 30 s. */
export function NextUp({ sessions }: { sessions: Sess[] }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  if (now === null) return <span className="text-sm text-[var(--ink-2)]">Memuat jadwal…</span>;
  const live = sessions.find((s) => +new Date(s.starts_at) <= now && +new Date(s.ends_at) > now);
  const next = sessions.find((s) => +new Date(s.starts_at) > now);
  const hhmm = (iso: string) => new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  if (live) return (
    <Link href={`/jadwal/${live.id}`} className="flex min-w-0 items-center gap-2 text-sm">
      <span className="relative flex h-2.5 w-2.5 shrink-0"><span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/60" /><span className="relative h-2.5 w-2.5 rounded-full bg-emerald-500" /></span>
      <span className="truncate"><b>Berlangsung</b> · {live.subject ?? "Sesi"} · {live.student?.full_name ?? ""} <span className="text-[var(--ink-2)]">sampai {hhmm(live.ends_at)}</span></span>
    </Link>
  );
  if (next) return (
    <Link href={`/jadwal/${next.id}`} className="flex min-w-0 items-center gap-2 text-sm">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--color-gold)]" />
      <span className="truncate"><b>Berikutnya {hhmm(next.starts_at)}</b> · {next.subject ?? "Sesi"} · {next.student?.full_name ?? ""} <span className="text-[var(--ink-2)]">{human(mins(+new Date(next.starts_at) - now))} lagi</span></span>
    </Link>
  );
  return <span className="text-sm text-[var(--ink-2)]">{sessions.length ? "Semua sesi hari ini sudah selesai" : "Tidak ada sesi hari ini"}</span>;
}
