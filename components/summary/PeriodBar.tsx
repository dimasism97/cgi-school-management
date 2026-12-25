"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Printer, Share2, Copy, Loader2, CalendarCheck } from "lucide-react";
import { useToast } from "@/components/glass/Toast";
import { WaIcon } from "@/components/contact/WaIcon";
import { isCurrent, makePeriod, periodQuery, shiftPeriod, todayJkt, type Period, type Unit } from "@/lib/summary";

const UNITS: [Unit, string][] = [["minggu", "Mingguan"], ["bulan", "Bulanan"], ["kustom", "Rentang"]];

/** period switcher + print / share, sticky under the app header */
export function PeriodBar({ period, text, sections }: { period: Period; text: string; sections: [string, string][] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [from, setFrom] = useState(period.from);
  const [to, setTo] = useState(period.to);
  const go = (p: Period) => start(() => router.push(`/ringkasan?${periodQuery(p)}`, { scroll: false }));
  const setUnit = (u: Unit) => {
    if (u === period.unit) return;
    if (u === "kustom") go(makePeriod("kustom", period.from, period.to));
    else go(makePeriod(u, isCurrent(period) ? todayJkt() : period.from));
  };
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: `Laporan Ringkasan · ${period.label}`, text }); return; } catch { /* cancelled */ } }
    await navigator.clipboard?.writeText(text); toast("Ringkasan disalin");
  };
  const copy = async () => { await navigator.clipboard?.writeText(text); toast("Ringkasan disalin — tempel di WhatsApp atau email"); };
  const seg = "h-9 rounded-full px-3.5 text-[13px] font-semibold transition";
  return (
    <div className="sticky top-[calc(var(--hdr)+6px)] z-20 mb-[var(--sp-head)] print:hidden">
      <div className="glass flex flex-wrap items-center gap-2 rounded-[22px] p-2">
        <div className="flex w-full rounded-full bg-black/[.04] p-0.5 sm:w-auto dark:bg-white/[.06]" role="tablist" aria-label="Jenis periode">
          {UNITS.map(([u, l]) => (
            <button key={u} role="tab" aria-selected={period.unit === u} onClick={() => setUnit(u)}
              className={clsx(seg, "flex-1 sm:flex-none", period.unit === u ? "bg-[var(--color-navy)] text-white shadow" : "text-[var(--ink-2)] hover:text-[var(--ink)]")}>{l}</button>
          ))}
        </div>
        {period.unit === "kustom" ? (
          <form className="flex flex-wrap items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); if (to < from) return toast("Tanggal akhir sebelum tanggal awal", "err"); go(makePeriod("kustom", from, to)); }}>
            <input type="date" aria-label="Dari tanggal" value={from} onChange={(e) => setFrom(e.target.value)} className="field !h-9 !w-auto !px-2 !py-0 text-[13px]" />
            <span className="text-[var(--ink-2)]">–</span>
            <input type="date" aria-label="Sampai tanggal" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="field !h-9 !w-auto !px-2 !py-0 text-[13px]" />
            <button className="btn btn-sm btn-primary" disabled={pending}>Terapkan</button>
          </form>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-1 sm:flex-none">
            <button className="btn btn-icon btn-sm" aria-label="Periode sebelumnya" onClick={() => go(shiftPeriod(period, -1))}><ChevronLeft size={17} /></button>
            <span className="min-w-0 flex-1 truncate px-1 text-center text-[13.5px] font-bold sm:min-w-[150px] sm:text-[14px]" aria-live="polite">
              {pending ? <Loader2 size={15} className="mx-auto animate-spin" /> : <><span className="sm:hidden">{period.short.replace(/ \d{4}$/, "")}</span><span className="max-sm:hidden">{period.short}</span></>}
            </span>
            <button className="btn btn-icon btn-sm" aria-label="Periode berikutnya" onClick={() => go(shiftPeriod(period, 1))}><ChevronRight size={17} /></button>
            {!isCurrent(period) && <button className="btn btn-sm" onClick={() => go(makePeriod(period.unit, todayJkt()))}><CalendarCheck size={14} /> <span className="hidden sm:inline">Periode ini</span></button>}
          </div>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <button className="btn btn-icon btn-sm max-sm:!hidden" onClick={copy} aria-label="Salin ringkasan" title="Salin ringkasan teks"><Copy size={15} /></button>
          <a className="btn btn-icon btn-sm btn-wa" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer" aria-label="Kirim lewat WhatsApp" title="Kirim lewat WhatsApp"><WaIcon size={16} /></a>
          <button className="btn btn-icon btn-sm sm:hidden" onClick={share} aria-label="Bagikan"><Share2 size={15} /></button>
          <Link className="btn btn-sm btn-primary" href={`/cetak/ringkasan?${periodQuery(period)}`}><Printer size={14} /> <span className="hidden sm:inline">Cetak / PDF</span></Link>
        </div>
      </div>
      {/* solid chips: they stay above the cards while scrolling */}
      {sections.length > 1 && (
        <nav aria-label="Bagian laporan" className="no-scrollbar sp-bleed mt-2 flex gap-1.5 overflow-x-auto">
          {sections.map(([id, l]) => (
            <a key={id} href={`#${id}`} className="shrink-0 rounded-full border border-[var(--line)] px-3 py-1 text-[12.5px] font-medium text-[var(--ink-2)] [background:linear-gradient(var(--th-bg),var(--th-bg)),var(--bg-1)] hover:text-[var(--ink)]">{l}</a>
          ))}
        </nav>
      )}
    </div>
  );
}
