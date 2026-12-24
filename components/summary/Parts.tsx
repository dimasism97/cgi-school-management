/** Building blocks for the summary dashboard (server-safe: no hooks). */
import Link from "next/link";
import clsx from "clsx";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Icon } from "@/components/glass/Icon";
import { delta, num, rp } from "@/lib/summary";
import { rupiahShort } from "@/lib/format";

const display = { fontFamily: "var(--font-display)" } as const;

export function Card({ id, title, icon, href, hrefLabel, children, className }: {
  id?: string; title: string; icon?: string; href?: string; hrefLabel?: string; children: React.ReactNode; className?: string;
}) {
  return (
    <section id={id} className={clsx("sec scroll-mt-[calc(var(--hdr)+16px)]", className)}>
      <div className="sec-head">
        <h2 className="sec-title">
          {icon && <span className="rounded-lg bg-white/60 p-1.5 text-[var(--color-navy-2)] dark:bg-white/10 dark:text-[var(--color-academic)]"><Icon name={icon} size={15} /></span>}
          <span className="truncate">{title}</span>
        </h2>
        {href && <Link href={href} className="shrink-0 text-[13px] text-[var(--color-navy-2)] hover:underline dark:text-[var(--color-academic)]">{hrefLabel ?? "Buka"} →</Link>}
      </div>
      <div className="sec-body glass">{children}</div>
    </section>
  );
}

/** a number, its label, and how it moved since the previous period. good = which direction is good news */
export function Stat({ label, value, now, before, good = "up", hint, href, big }: {
  label: string; value: React.ReactNode; now?: number | null; before?: number | null; good?: "up" | "down" | "none"; hint?: React.ReactNode; href?: string; big?: boolean;
}) {
  const d0 = delta(now, before);
  const fromZero = d0 == null && before === 0 && (now ?? 0) > 0; // nothing last period: say so instead of a % jump
  const d = fromZero ? 1 : d0;
  const tone = d == null || d === 0 || good === "none" ? "text-[var(--ink-2)] bg-black/[.04] dark:bg-white/[.07]"
    : (d > 0) === (good === "up") ? "text-emerald-700 bg-emerald-500/12 dark:text-emerald-300" : "text-red-700 bg-red-500/12 dark:text-red-300";
  const Arrow = d == null || d === 0 ? Minus : d > 0 ? ArrowUpRight : ArrowDownRight;
  const body = (
    <div className={clsx("@container flex h-full flex-col rounded-2xl", big ? "glass p-[var(--sp-kpi)]" : "bg-white/45 p-3 dark:bg-white/[.04]", href && big && "lift")}>
      <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[var(--ink-2)]" style={display}>{label}</p>
      <p className={clsx("mt-1.5 font-extrabold leading-none tracking-tight whitespace-nowrap tabular-nums", big ? "text-[24px] sm:text-[26px]" : "text-[20px]")} style={display}>{value}</p>
      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2 text-[11.5px]">
        {before !== undefined && (
          <span className={clsx("inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-semibold tabular-nums", tone)} title="Dibanding periode sebelumnya">
            <Arrow size={12} />{fromZero ? "dari 0" : d == null ? "–" : `${d > 0 ? "+" : ""}${d}%`}
          </span>
        )}
        {hint && <span className="text-[var(--ink-2)]">{hint}</span>}
      </div>
    </div>
  );
  return href ? <Link href={href} className={clsx("block h-full", !big && "transition hover:-translate-y-0.5")}>{body}</Link> : body;
}

/** horizontal bars: label · bar · value */
export function BarList({ items, format, max: maxIn, color = "var(--ch-1)" }: {
  items: { label: React.ReactNode; value: number; extra?: React.ReactNode; href?: string }[]; format?: (n: number) => string; max?: number; color?: string;
}) {
  if (!items.length) return <Empty />;
  const max = maxIn ?? Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="space-y-2">
      {items.map((it, i) => {
        const row = (
          <>
            <div className="flex items-baseline justify-between gap-2 text-[13px]">
              <span className="min-w-0 truncate">{it.label}</span>
              <span className="shrink-0 tabular-nums"><b>{format ? format(it.value) : num(it.value, 1)}</b>{it.extra && <span className="ml-1.5 text-[var(--ink-2)]">{it.extra}</span>}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--line)]">
              <div className="h-full rounded-full" style={{ width: `${Math.max(2, (it.value / max) * 100)}%`, background: color }} />
            </div>
          </>
        );
        return <li key={i}>{it.href ? <Link href={it.href} className="block rounded-lg hover:opacity-80">{row}</Link> : row}</li>;
      })}
    </ul>
  );
}

/** small column chart over the last periods; the last column (this period) is highlighted */
export function MiniTrend({ title, rows, format, color = "var(--ch-1)", second }: {
  title: string; rows: { label: string; value: number | null; value2?: number | null }[]; format?: (n: number) => string; color?: string; second?: { label: string; color: string };
}) {
  const vals = rows.flatMap((r) => [r.value ?? 0, r.value2 ?? 0]);
  const max = Math.max(1, ...vals);
  const last = rows[rows.length - 1];
  const fmt = (n: number | null | undefined) => (n == null ? "–" : format ? format(n) : num(n, 1));
  return (
    <div className="rounded-2xl bg-white/45 p-3 dark:bg-white/[.04]">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <p className="text-[12px] font-semibold text-[var(--ink-2)]">{title}</p>
        <p className="text-[13px] font-bold tabular-nums">{fmt(last?.value)}{second && last?.value2 != null && <span className="ml-1 font-semibold" style={{ color: second.color }}>/ {fmt(last.value2)}</span>}</p>
      </div>
      <div className="mt-2 flex h-16 items-end gap-1" role="img" aria-label={`${title}: ${rows.map((r) => `${r.label} ${fmt(r.value)}`).join(", ")}`}>
        {rows.map((r, i) => (
          <div key={i} className="flex h-full flex-1 items-end justify-center gap-px" title={`${r.label}: ${fmt(r.value)}${second ? ` / ${fmt(r.value2)}` : ""}`}>
            <div className="w-full max-w-4 rounded-t-[3px]" style={{ height: `${Math.max(3, ((r.value ?? 0) / max) * 100)}%`, background: color, opacity: i === rows.length - 1 ? 1 : 0.38 }} />
            {second && <div className="w-full max-w-4 rounded-t-[3px]" style={{ height: `${Math.max(3, ((r.value2 ?? 0) / max) * 100)}%`, background: second.color, opacity: i === rows.length - 1 ? 1 : 0.38 }} />}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1 text-[11px] text-[var(--ink-2)]">
        {rows.map((r, i) => {
          // crowded rows: every other label (every 4th on phones); the current period always
          const back = rows.length - 1 - i;
          const show = rows.length <= 6 || back % 2 === 0;
          const phoneHide = rows.length > 4 && back % 4 !== 0;
          const last = i === rows.length - 1;
          return <span key={i} className={clsx("flex min-w-0 flex-1 whitespace-nowrap", last ? "justify-end font-bold text-[var(--ink)]" : "justify-center", phoneHide && "max-sm:invisible")}>{show ? r.label : ""}</span>;
        })}
      </div>
    </div>
  );
}

export function Table({ head, rows, empty = "Belum ada data.", right = [] }: { head: string[]; rows: React.ReactNode[][]; empty?: string; right?: number[] }) {
  if (!rows.length) return <Empty text={empty} />;
  return (
    <div className="scroll-thin -mx-1 overflow-x-auto px-1">
      <table className="w-full min-w-[320px] text-[13px]">
        <thead><tr className="border-b border-[var(--line)] text-left text-[11.5px] uppercase tracking-wide text-[var(--ink-2)]">
          {head.map((h, i) => <th key={i} className={clsx("px-1.5 py-1.5 font-semibold", right.includes(i) && "text-right")}>{h}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-[var(--line)]">
          {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={clsx("px-1.5 py-1.5 align-top", right.includes(j) && "text-right tabular-nums")}>{c}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  );
}

export function Pills({ data, labels }: { data: Record<string, number>; labels?: Record<string, string> }) {
  const e = Object.entries(data).sort((a, b) => b[1] - a[1]);
  if (!e.length) return <Empty />;
  return (
    <div className="flex flex-wrap gap-1.5">
      {e.map(([k, v]) => <span key={k} className="rounded-full bg-white/55 px-2.5 py-1 text-[12.5px] dark:bg-white/[.07]">{labels?.[k] ?? k} <b className="tabular-nums">{v}</b></span>)}
    </div>
  );
}

export function Empty({ text = "Belum ada data di periode ini." }: { text?: string }) {
  return <p className="py-4 text-center text-[13px] text-[var(--ink-2)]">{text}</p>;
}

export const Sub = ({ children }: { children: React.ReactNode }) => (
  <h3 className="mb-2 mt-4 text-[12px] font-semibold uppercase tracking-wide text-[var(--ink-2)] first:mt-0" style={display}>{children}</h3>
);

/** money: full on ≥640px, short (Rp8,7 jt) on phones so big amounts fit two-up cards */
export function Money({ n }: { n: number }) {
  if (Math.abs(n) < 1e4) return <>{rp(n)}</>;
  // the card's own width decides, a laptop card can be as narrow as a phone's
  const long = Math.abs(n) >= 1e9;
  return (
    <>
      <span className={long ? "@[260px]:hidden" : "@[210px]:hidden"} title={rp(n)}>{rupiahShort(n)}</span>
      <span className={long ? "hidden @[260px]:inline" : "hidden @[210px]:inline"}>{rp(n)}</span>
    </>
  );
}
