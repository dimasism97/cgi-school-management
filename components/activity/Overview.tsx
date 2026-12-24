"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Avatar } from "@/components/files/Avatar";
import { filterHref, MODULE_LABEL, spanLabel, TABLES, type Filter, type Person } from "@/lib/activity";
import { addDays } from "@/lib/summary";
import { tgl } from "@/lib/format";
import { seenText } from "./seen";

const display = { fontFamily: "var(--font-display)" } as const;
const DAY = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const dow = (d: string) => DAY[new Date(`${d}T00:00:00Z`).getUTCDay()];
const top = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0];
const sum = (list: Record<string, number>[]) => list.reduce<Record<string, number>>((a, o) => { for (const [k, v] of Object.entries(o)) a[k] = (a[k] ?? 0) + v; return a; }, {});
const hh = (h: number) => `${String(h).padStart(2, "0")}.00`;

type Bar = { key: string; n: number; tip: string; label: string; from?: string; to?: string };

/** One card: who or everyone, how much, and when. A bar opens that day. */
export function Overview({ filter: f, people, person, now }: { filter: Filter; people: Person[]; person?: Person; now: number }) {
  const router = useRouter();
  const [on, setOn] = useState<string | null>(null);
  const { total, days, hours, module, active, list, single } = useMemo(() => {
    const src = person ? [person] : people;
    const days = sum(src.map((p) => p.days)), hours = sum(src.map((p) => p.hours)), tables = sum(src.map((p) => p.tables));
    const mods: Record<string, number> = {};
    for (const [t, n] of Object.entries(tables)) { const m = TABLES[t]?.module; if (m) mods[m] = (mods[m] ?? 0) + n; }
    const list: string[] = [];
    for (let d = f.from; d <= f.to && list.length < 370; d = addDays(d, 1)) list.push(d);
    return { total: src.reduce((a, p) => a + p.n, 0), days, hours, module: top(mods), active: list.filter((d) => days[d]).length, list, single: f.from === f.to };
  }, [f, people, person]);

  const bars: Bar[] = useMemo(() => {
    if (single) {
      const used = Object.keys(hours).map(Number), a = Math.min(7, ...used), b = Math.max(18, ...used);
      return Array.from({ length: b - a + 1 }, (_, i) => a + i).map((h) => ({ key: String(h), n: hours[h] ?? 0, tip: `${hh(h)}–${hh((h + 1) % 24)}`, label: (h - a) % 3 === 0 ? hh(h) : "" }));
    }
    if (list.length <= 45) return list.map((d, i) => ({ key: d, n: days[d] ?? 0, tip: `${dow(d)}, ${tgl(d)}`, from: d, to: d,
      label: list.length <= 8 ? dow(d) : (list.length - 1 - i) % 7 === 0 ? tgl(d).replace(/ \d{4}$/, "") : "" }));
    // longer ranges: one bar per week
    const weeks: Bar[] = [];
    for (let i = 0; i < list.length; i += 7) {
      const w = list.slice(i, i + 7);
      weeks.push({ key: w[0], n: w.reduce((a, d) => a + (days[d] ?? 0), 0), tip: `${tgl(w[0])} – ${tgl(w[w.length - 1])}`, from: w[0], to: w[w.length - 1], label: (i / 7) % 6 === 0 ? tgl(w[0]).replace(/ \d{4}$/, "") : "" });
    }
    return weeks;
  }, [single, list, days, hours]);
  const max = Math.max(1, ...bars.map((b) => b.n));
  const busiest = top(hours);
  const tip = bars.find((b) => b.key === on);
  const quiet = people.filter((p) => !p.n).length;
  const facts: [string, string][] = person
    ? [...(single ? [] : [["Hari aktif", `${active} dari ${list.length}`] as [string, string]]), ["Paling sering di", module ? MODULE_LABEL[module] : "–"], ["Jam tersibuk", busiest ? `${hh(+busiest)}–${hh((+busiest + 1) % 24)}` : "–"]]
    : [["Orang aktif", `${people.length - quiet} dari ${people.length}`], ["Paling sering di", module ? MODULE_LABEL[module] : "–"], ["Jam tersibuk", busiest ? `${hh(+busiest)}–${hh((+busiest + 1) % 24)}` : "–"]];
  const what = single ? "per jam" : list.length <= 45 ? "per hari" : "per minggu";

  return (
    <section className="glass mb-[var(--sp-sec)] rounded-[24px] p-[var(--sp-card)]" aria-label={person ? `Ringkasan ${person.name}` : "Ringkasan semua orang"}>
      {person && (
        <div className="mb-4 flex items-center gap-3">
          <Avatar path={person.avatar} name={person.name} size={48} />
          <div className="min-w-0">
            <h2 className="truncate text-[17px] font-extrabold" style={display}>{person.name}{person.me && <span className="font-semibold text-[var(--ink-2)]"> (Anda)</span>}</h2>
            <p className="line-clamp-2 text-[13px] text-[var(--ink-2)]">{person.role}{person.seen !== undefined && ` · ${seenText(person.seen, now)}`}</p>
          </div>
        </div>
      )}
      <div className="grid gap-x-8 gap-y-4 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
        <div>
          <p className="text-[30px] leading-none font-extrabold tracking-tight tabular-nums" style={display}>{total.toLocaleString("id-ID")}</p>
          <p className="mt-1 text-[13px] text-[var(--ink-2)]">aktivitas, {spanLabel(f)}</p>
          <dl className="mt-3 space-y-1 text-[13px]">
            {facts.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-[var(--ink-2)]">{k}</dt><dd className="min-w-0 truncate text-right font-semibold tabular-nums">{v}</dd></div>)}
          </dl>
        </div>
        <figure className="min-w-0">
          <figcaption className="flex min-h-5 items-baseline justify-between gap-2 text-[12.5px]">
            <span className="font-semibold text-[var(--ink-2)]">Aktivitas {what}</span>
            <span className="truncate tabular-nums" aria-live="polite">{tip && <>{tip.tip}: <b>{tip.n}</b></>}</span>
          </figcaption>
          <div className="mt-2 flex h-24 items-end gap-[2px] border-b border-[var(--line)]" onPointerLeave={() => setOn(null)}>
            {bars.map((b) => {
              const fill = <span className={clsx("mx-auto block w-full max-w-7 rounded-t-[4px] transition-opacity", on && on !== b.key && "opacity-45")} style={{ height: b.n ? `${Math.max(4, (b.n / max) * 100)}%` : 0, background: "var(--ch-1)" }} />;
              const p = { className: "flex h-full min-w-0 flex-1 items-end rounded-t-[4px] focus-visible:outline-2 focus-visible:outline-[var(--color-gold)]", onPointerEnter: () => setOn(b.key), onFocus: () => setOn(b.key), onBlur: () => setOn(null) };
              return b.from && b.n
                ? <button key={b.key} type="button" {...p} aria-label={`${b.tip}: ${b.n} aktivitas. Lihat`} onClick={() => router.push(filterHref(f, { p: "rentang", from: b.from, to: b.to }), { scroll: false })}>{fill}</button>
                : <span key={b.key} {...p} role="img" aria-label={`${b.tip}: ${b.n} aktivitas`}>{fill}</span>;
            })}
          </div>
          <div className="mt-1 flex gap-[2px] text-[11px] text-[var(--ink-2)]" aria-hidden>
            {bars.map((b, i) => <span key={b.key} className={clsx("flex min-w-0 flex-1 whitespace-nowrap", i > bars.length - 3 && bars.length > 8 ? "justify-end" : i === 0 && bars.length > 8 ? "justify-start" : "justify-center")}>{b.label}</span>)}
          </div>
        </figure>
      </div>
    </section>
  );
}
