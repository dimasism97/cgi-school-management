"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Download, Loader2, Users, X } from "lucide-react";
import { PageHeader } from "@/components/data/PageHeader";
import { Avatar } from "@/components/files/Avatar";
import { useToast } from "@/components/glass/Toast";
import { exportActivity } from "@/app/(console)/aktivitas/actions";
import type { Feed } from "@/lib/activity-server";
import { filterHref, KINDS, MODULE_LABEL, spanLabel, SPANS, type Filter, type Kind, type Person, type Span } from "@/lib/activity";
import { writeXlsx } from "@/lib/office/sheetio";
import { download } from "@/lib/office/xlsx";
import { tgl } from "@/lib/format";
import { Overview } from "./Overview";
import { Timeline } from "./Timeline";
import { isOnline, seenText } from "./seen";

export function ActivityView({ filter: f, people, feed, modules, all, now }: { filter: Filter; people: Person[]; feed: Feed; modules: string[]; all: boolean; now: number }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [saving, setSaving] = useState(false);
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const go = (patch: Partial<Filter>) => start(() => router.replace(filterHref(f, patch), { scroll: false }));
  const person = people.find((p) => p.id === f.orang);
  const rangeOpen = !!range || f.p === "rentang";
  const r = range ?? { from: f.from, to: f.to };
  const setSpan = (p: Span) => { if (p === "rentang") return setRange({ from: f.from, to: f.to }); setRange(null); if (p !== f.p) go({ p }); };
  const filtered = !!(f.modul || f.jenis);
  // phones: the people are a row that scrolls sideways; keep the chosen one on screen
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = strip.current, on = box?.querySelector<HTMLElement>("[aria-current]");
    if (box && on && box.scrollWidth > box.clientWidth) box.scrollTo({ left: on.offsetLeft - box.offsetLeft - 16 });
  }, [f.orang]);

  const save = async () => {
    setSaving(true);
    try {
      const x = await exportActivity(f);
      if (x.error || !x.rows) throw new Error(x.error);
      if (!x.rows.length) toast("Tidak ada aktivitas untuk diekspor pada filter ini.", "err");
      else {
        const blob = await writeXlsx([{ name: "Log Aktivitas", header: ["Waktu", "Nama", "Jenis", "Modul", "Aktivitas", "Perubahan"], widths: [20, 26, 24, 24, 60, 60], rows: x.rows.map(([at, ...rest]) => [tgl(at, true), ...rest]) }]);
        download(blob, `Log Aktivitas ${f.from} sd ${f.to}.xlsx`);
        toast(x.more ? "5.000 aktivitas terbaru diekspor. Persempit periode untuk sisanya." : `${x.rows.length} aktivitas diekspor`);
      }
    } catch { toast("Ekspor gagal. Periksa koneksi, lalu coba lagi.", "err"); }
    setSaving(false);
  };

  const pill = "h-10 shrink-0 rounded-full px-3.5 text-[13px] font-semibold transition sm:h-9";
  const select = (label: string, value: string, set: (v: string) => void, first: string, opts: [string, string][], cls?: string) => (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)} className={clsx("field !h-10 !rounded-full !py-0 !pr-8 !pl-3.5 text-[13px] font-semibold sm:!h-9", value && "!border-[var(--color-gold)]", cls)}>
      <option value="">{first}</option>
      {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );

  const row = (p: Person | null) => {
    const on = p ? p.id === f.orang : !f.orang;
    const online = isOnline(p?.seen, now);
    return (
      <Link key={p?.id ?? "semua"} href={filterHref(f, { orang: on && p ? undefined : p?.id })} replace scroll={false} aria-current={on ? "true" : undefined}
        className={clsx("flex items-center gap-3 rounded-[18px] px-3 py-2.5 transition", on ? "sel" : "hover:bg-black/[.04] dark:hover:bg-white/[.06]", "max-lg:w-[232px] max-lg:shrink-0", !on && "max-lg:bg-white/45 dark:max-lg:bg-white/[.05]")}>
        {p ? (
          <span className="relative shrink-0">
            <Avatar path={p.avatar} name={p.name} size={38} />
            {online && <span className="absolute -right-0.5 -bottom-0.5 h-3 w-3 rounded-full border-2 border-[var(--th-bg)] bg-emerald-500" title="Sedang membuka aplikasi" />}
          </span>
        ) : <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full bg-black/[.06] text-[var(--color-navy-2)] dark:bg-white/10 dark:text-[var(--color-academic)]"><Users size={18} /></span>}
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[14px] font-semibold">{p ? p.name : "Semua orang"}</span>
          <span className="mt-0.5 block truncate text-[12.5px] text-[var(--ink-2)]">{p ? (p.me ? "Anda" : p.seen !== undefined ? seenText(p.seen, now).replace(/^terakhir aktif /, "") : p.role) : `${people.length} orang`}</span>
        </span>
        <span className={clsx("text-[13.5px] font-bold tabular-nums", p && !p.n && "font-medium text-[var(--ink-2)]")} title="Jumlah aktivitas pada periode ini">{(p ? p.n : people.reduce((a, x) => a + x.n, 0)).toLocaleString("id-ID")}</span>
      </Link>
    );
  };

  return (
    <div>
      <PageHeader title="Log Aktivitas" subtitle={all ? "Siapa melakukan apa, dan kapan" : "Aktivitas Anda dan perubahan di modul yang bisa Anda buka"} icon="History">
        <button type="button" className="btn btn-sm max-sm:!w-10 max-sm:!px-0" onClick={save} disabled={saving} aria-label="Ekspor Excel" title="Ekspor log sesuai filter ke Excel">{saving ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}<span className="max-sm:hidden">Ekspor Excel</span></button>
      </PageHeader>

      <div className="z-20 mb-[var(--sp-bar)] sm:sticky sm:top-[calc(var(--hdr)+6px)]">
        <div className="glass flex flex-wrap items-center gap-2 rounded-[24px] p-2" aria-busy={pending}>
          <div className="flex w-full rounded-full bg-black/[.04] p-0.5 sm:w-auto dark:bg-white/[.06]" role="group" aria-label="Periode">
            {SPANS.map(([k, l]) => {
              const on = k === "rentang" ? rangeOpen : !rangeOpen && f.p === k;
              return <button key={k} type="button" aria-pressed={on} onClick={() => setSpan(k)} className={clsx(pill, "flex-1 !px-2 sm:flex-none sm:!px-3.5", on ? "bg-[var(--color-navy)] text-white shadow" : "text-[var(--ink-2)] hover:text-[var(--ink)]")}>{l}</button>;
            })}
          </div>
          {rangeOpen && (
            <form className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:flex-nowrap" onSubmit={(e) => { e.preventDefault(); if (!r.from || !r.to) return; if (r.to < r.from) return toast("Tanggal akhir lebih awal dari tanggal mulai", "err"); setRange(null); go({ p: "rentang", ...r }); }}>
              <input type="date" aria-label="Dari tanggal" value={r.from} onChange={(e) => setRange({ ...r, from: e.target.value })} className="field !h-10 min-w-0 flex-1 !px-2 !py-0 text-[13px] sm:!h-9 sm:!w-auto" />
              <span className="text-[var(--ink-2)]">–</span>
              <input type="date" aria-label="Sampai tanggal" value={r.to} min={r.from} onChange={(e) => setRange({ ...r, to: e.target.value })} className="field !h-10 min-w-0 flex-1 !px-2 !py-0 text-[13px] sm:!h-9 sm:!w-auto" />
              <button className="btn btn-sm btn-primary max-sm:!h-10 max-sm:w-full" disabled={pending}>Terapkan</button>
            </form>
          )}
          <div className="grid w-full grid-cols-2 gap-2 sm:ml-auto sm:flex sm:w-auto">
            {select("Modul", f.modul ?? "", (v) => go({ modul: v || undefined }), "Semua modul", modules.map((m) => [m, MODULE_LABEL[m] ?? m]), "min-w-0 sm:!w-44")}
            {select("Jenis aktivitas", f.jenis ?? "", (v) => go({ jenis: (v || undefined) as Kind | undefined }), "Semua jenis", KINDS, "min-w-0 sm:!w-44")}
          </div>
        </div>
      </div>

      <div className={clsx("gap-[var(--sp-side)] transition-opacity lg:grid lg:grid-cols-[270px_minmax(0,1fr)] lg:items-start", pending && "opacity-60")}>
        <nav aria-label="Pilih orang" className="glass rounded-[24px] p-3 max-lg:contents lg:sticky lg:top-[calc(var(--hdr)+74px)] lg:max-h-[calc(100dvh-var(--hdr)-100px)] lg:overflow-y-auto">
          <div ref={strip} className="no-scrollbar max-lg:-mx-[var(--sp-page)] max-lg:mb-[var(--sp-bar)] max-lg:flex max-lg:gap-2 max-lg:overflow-x-auto max-lg:px-[var(--sp-page)] lg:space-y-0.5">
            {row(null)}
            {people.map(row)}
          </div>
        </nav>
        <div className="min-w-0">
          {(person || !f.orang) && !filtered && <Overview filter={f} people={people} person={person} now={now} />}
          {filtered && (
            <div className="mb-[var(--sp-head)] flex flex-wrap items-center gap-2 px-1 text-[13.5px]">
              <span className="text-[var(--ink-2)]">{person ? person.name : "Semua orang"}, {spanLabel(f)}:</span>
              {f.jenis && <button type="button" className="btn btn-sm" onClick={() => go({ jenis: undefined })} aria-label="Hapus filter jenis">{KINDS.find(([k]) => k === f.jenis)?.[1]} <X size={13} /></button>}
              {f.modul && <button type="button" className="btn btn-sm" onClick={() => go({ modul: undefined })} aria-label="Hapus filter modul">{MODULE_LABEL[f.modul]} <X size={13} /></button>}
            </div>
          )}
          <Timeline key={filterHref(f) + (feed.entries[0]?.id ?? "")} filter={f} feed={feed} people={people} solo={!!person} empty={
            <div className="glass rounded-[24px] px-6 py-10 text-center">
              <p className="text-[16px] font-bold" style={{ fontFamily: "var(--font-display)" }}>{feed.error ? "Log aktivitas gagal dimuat" : "Belum ada aktivitas"}</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-[var(--ink-2)]">
                {feed.error ? "Periksa koneksi internet, lalu muat ulang halaman ini." : `${person ? person.name : "Tidak ada orang"} ${person ? "tidak tercatat melakukan" : "yang tercatat melakukan"} ${filtered ? "aktivitas yang cocok dengan filter ini" : "apa pun"}, ${spanLabel(f)}.`}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {feed.error ? <button type="button" className="btn btn-sm btn-primary" onClick={() => start(() => router.refresh())}>Muat ulang</button> : <>
                  {filtered && <button type="button" className="btn btn-sm btn-primary" onClick={() => go({ modul: undefined, jenis: undefined })}>Hapus filter</button>}
                  {f.p !== "30" && <button type="button" className="btn btn-sm" onClick={() => { setRange(null); go({ p: "30" }); }}>Lihat 30 hari terakhir</button>}
                </>}
              </div>
            </div>
          } />
        </div>
      </div>
    </div>
  );
}
