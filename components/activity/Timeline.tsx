"use client";
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ChevronDown, Loader2 } from "lucide-react";
import { Avatar } from "@/components/files/Avatar";
import { Icon } from "@/components/glass/Icon";
import { useToast } from "@/components/glass/Toast";
import { moreActivity } from "@/app/(console)/aktivitas/actions";
import type { Feed } from "@/lib/activity-server";
import { fold, type Change, type Entry, type Filter, type Item, type Person } from "@/lib/activity";
import { addDays, todayJkt } from "@/lib/summary";
import { jam } from "@/lib/format";

const JKT = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" });
const LONG = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", year: "numeric" });
function dayTitle(d: string, at: string) {
  const t = todayJkt(), long = LONG.format(new Date(at));
  return d === t ? `Hari ini, ${long}` : d === addDays(t, -1) ? `Kemarin, ${long}` : long;
}

function Name({ e }: { e: Entry }) {
  if (!e.name) return null;
  if (e.href) return <Link href={e.href} className="font-semibold text-[var(--ink)] underline decoration-[var(--line)] underline-offset-3 hover:decoration-current">{e.name}</Link>;
  return <span className={clsx("font-semibold", e.gone && "line-through decoration-1 opacity-75")}>{e.name}</span>;
}
const tail = (t?: string) => (t ? (t.startsWith(":") ? t : ` ${t}`) : "");

function Changes({ list }: { list: Change[] }) {
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, 2);
  return (
    <ul className="mt-1 space-y-0.5 text-[13px] text-[var(--ink-2)]">
      {shown.map((c, i) => (
        <li key={i} className="[overflow-wrap:anywhere]">{c.label}: {c.note ?? <><span className={c.from === "kosong" ? "" : "line-through decoration-1"}>{c.from}</span> → <span className="text-[var(--ink)]">{c.to}</span></>}</li>
      ))}
      {list.length > 2 && <li><button type="button" className="-my-1 py-1 font-semibold text-[var(--color-navy-2)] hover:underline dark:text-[var(--color-academic)]" onClick={() => setAll(!all)}>{all ? "Tampilkan lebih sedikit" : `+${list.length - 2} perubahan lain`}</button></li>}
    </ul>
  );
}

function Sentence({ it }: { it: Item }) {
  const { e, all } = it;
  if (all.length === 1) return <>{e.verb} {e.noun} <Name e={e} />{tail(e.tail)}</>;
  const n = new Set(all.map((x) => x.href ?? x.name ?? x.id)).size; // records, not edits
  if (n === 1) return <>{e.verb} {e.noun} <Name e={e} /> {all.length} kali</>;
  const same = all.every((x) => x.tail === e.tail);
  return <>{e.verb} <b>{n} {e.noun}</b>{same ? tail(e.tail) : ""}</>;
}

function Line({ it, people, solo }: { it: Item; people: Map<string, Person>; solo: boolean }) {
  const [open, setOpen] = useState(false);
  const { e, all } = it;
  const p = e.actor ? people.get(e.actor) : undefined;
  const many = all.length > 1;
  const names = many ? [...new Set(all.map((x) => x.name).filter(Boolean) as string[])] : [];
  const start = jam(it.from), end = jam(e.at);
  return (
    <li data-cv className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3 px-4 py-3 sm:grid-cols-[2.25rem_minmax(0,1fr)_auto] sm:px-5">
      <span className="relative row-span-2 mt-0.5 h-9 w-9">
        {solo || !e.actor
          ? <span className="grid h-9 w-9 place-items-center rounded-full bg-black/[.05] text-[var(--color-navy-2)] dark:bg-white/[.08] dark:text-[var(--color-academic)]"><Icon name={e.icon} size={17} /></span>
          : <Avatar path={p?.avatar} name={p?.name ?? e.who} size={36} />}
      </span>
      <div className="min-w-0 text-[14.5px] leading-snug [overflow-wrap:anywhere] text-[var(--ink-2)]">
        {/* the sentence carries the ink; connecting words stay lighter so names and records stand out */}
        <p className="first-letter:uppercase">{!solo && <span className="font-bold text-[var(--ink)]">{e.actor ? p?.name ?? e.who : "Sistem"} </span>}<Sentence it={it} /></p>
        {!many && <Changes list={e.changes} />}
        {many && names.length > 1 && !open && <p className="mt-0.5 line-clamp-2 text-[13px]">{names.slice(0, 3).join(", ")}{names.length > 3 && ` dan ${names.length - 3} lainnya`}</p>}
        {it.also.length > 0 && <p className="mt-0.5 text-[13px]">Ikut otomatis: {it.also.join(", ")}</p>}
        {many && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="-mb-1 flex items-center gap-1 py-1.5 text-[13px] font-semibold text-[var(--color-navy-2)] hover:underline dark:text-[var(--color-academic)]">
            {open ? "Tutup rincian" : `Lihat ${all.length} rincian`}<ChevronDown size={14} className={clsx("transition-transform", open && "rotate-180")} />
          </button>
        )}
        {open && (
          <ol className="mt-1 space-y-2 border-t border-[var(--line)] pt-2">
            {all.map((x) => (
              <li key={x.id} className="flex gap-3 text-[13.5px]">
                <span className="w-10 shrink-0 text-[12.5px] leading-[1.45] tabular-nums">{jam(x.at)}</span>
                <div className="min-w-0"><p><Name e={x} />{tail(x.tail)}{!x.name && !x.tail && x.noun}</p><Changes list={x.changes} /></div>
              </li>
            ))}
          </ol>
        )}
      </div>
      <time dateTime={e.at} className="col-start-2 mt-0.5 text-[12.5px] whitespace-nowrap tabular-nums text-[var(--ink-2)] sm:col-start-3 sm:row-start-1 sm:mt-0.5">{start === end ? end : `${start}–${end}`}</time>
    </li>
  );
}

export function Timeline({ filter, feed, people, solo, empty }: { filter: Filter; feed: Feed; people: Person[]; solo: boolean; empty: React.ReactNode }) {
  const toast = useToast();
  const [entries, setEntries] = useState(feed.entries);
  const [next, setNext] = useState(feed.next);
  const [busy, start] = useTransition();
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const days = useMemo(() => {
    const out: { d: string; at: string; items: Item[] }[] = [];
    for (const it of fold(entries)) {
      const d = JKT.format(new Date(it.e.at)), last = out[out.length - 1];
      if (last?.d === d) last.items.push(it); else out.push({ d, at: it.e.at, items: [it] });
    }
    return out;
  }, [entries]);
  const more = () => start(async () => {
    try {
      const r = await moreActivity(filter, next!);
      if (r.error) return toast("Aktivitas lama gagal dimuat. Coba lagi.", "err");
      setEntries((x) => [...x, ...r.entries]); setNext(r.next);
    } catch { toast("Aktivitas lama gagal dimuat. Periksa koneksi, lalu coba lagi.", "err"); }
  });
  if (!entries.length) return <>{empty}</>;
  return (
    <div>
      {days.map((g) => (
        <section key={g.d} className="mb-4">
          <h2 className="mb-1.5 px-1 text-[13.5px] font-bold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{dayTitle(g.d, g.at)}</h2>
          <ol className="glass divide-y divide-[var(--line)] rounded-[22px]">{g.items.map((it) => <Line key={it.key} it={it} people={byId} solo={solo} />)}</ol>
        </section>
      ))}
      {next
        ? <button type="button" className="btn mx-auto flex" onClick={more} disabled={busy}>{busy && <Loader2 size={15} className="animate-spin" />} Muat yang lebih lama</button>
        : <p className="text-center text-[13px] text-[var(--ink-2)]">Tidak ada lagi aktivitas pada periode ini.</p>}
    </div>
  );
}
