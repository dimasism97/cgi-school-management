"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Loader2 } from "lucide-react";
import { cleanGrid, DAY_NAMES, gridText, HOURS, isFilled, totalHours, type Grid } from "@/lib/availability";
import { saveAvailability } from "@/app/(console)/teacher-actions";
import { useToast } from "@/components/glass/Toast";
import { haptic } from "@/lib/prefs";

const h2 = (n: number) => String(n).padStart(2, "0");
const DAYS = [1, 2, 3, 4, 5, 6, 7];
const fill = (days: number[], from: number, to: number): Grid => Object.fromEntries(days.map((d) => [d, HOURS.filter((h) => h >= from && h < to)]));
const PRESETS: [string, Grid][] = [["Sen–Jum pagi", fill([1, 2, 3, 4, 5], 8, 12)], ["Sen–Jum siang", fill([1, 2, 3, 4, 5], 13, 17)], ["Sen–Jum sore", fill([1, 2, 3, 4, 5], 17, 20)], ["Sabtu", fill([6], 8, 15)]];
const merge = (a: Grid, b: Grid): Grid => cleanGrid(Object.fromEntries(DAYS.map((d) => [d, [...(a[d] ?? []), ...(b[d] ?? [])]])));
const key = (g: Grid) => DAYS.map((d) => (g[d] ?? []).join(",")).join("|");

/** Weekly hours a teacher can teach. Tap hours, days or a preset; with a mouse, drag to paint. `busy`: hours with lessons in the next four weeks ("1-8": 4). */
export function AvailabilityGrid({ id, value, note, busy, canWrite }: { id: string; value: unknown; note: string | null; busy: Record<string, number>; canWrite: boolean }) {
  const saved = cleanGrid(value);
  const [g, setG] = useState<Grid>(saved);
  const [saving, setSaving] = useState(false);
  const [at, setAt] = useState<[number, number]>([1, HOURS[0]]);
  const paint = useRef<boolean | null>(null);
  const mouse = useRef(false);
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const toast = useToast();
  const savedKey = key(saved);
  useEffect(() => { setG(cleanGrid(value)); }, [savedKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const up = () => { paint.current = null; }; window.addEventListener("pointerup", up); return () => window.removeEventListener("pointerup", up); }, []);
  const has = (d: number, h: number) => (g[d] ?? []).includes(h);
  const set = (d: number, h: number, on: boolean) => setG((x) => cleanGrid({ ...x, [d]: on ? [...(x[d] ?? []), h] : (x[d] ?? []).filter((y) => y !== h) }));
  const day = (d: number) => { haptic(6); setG((x) => cleanGrid({ ...x, [d]: (x[d] ?? []).length ? [] : HOURS.filter((h) => h >= 8 && h < 17) })); };
  const dirty = key(g) !== savedKey;
  const lost = Object.keys(busy).filter((k) => { const [d, h] = k.split("-").map(Number); return isFilled(g) && HOURS.includes(h) && !has(d, h); }).length;
  const store = async (grid: Grid, msg: string, undo?: Grid) => {
    setSaving(true);
    const r = await saveAvailability(id, grid).catch(() => ({ error: "Tidak tersambung. Coba lagi." }));
    setSaving(false);
    if (r.error) { toast(r.error, "err"); return; }
    toast(msg, "ok", undo ? { action: { label: "Urungkan", onClick: () => store(undo, "Ketersediaan dikembalikan") } } : undefined);
    router.refresh();
  };
  const move = (e: React.KeyboardEvent, d: number, h: number) => {
    const to: Record<string, [number, number]> = { ArrowRight: [Math.min(7, d + 1), h], ArrowLeft: [Math.max(1, d - 1), h], ArrowDown: [d, Math.min(HOURS[HOURS.length - 1], h + 1)], ArrowUp: [d, Math.max(HOURS[0], h - 1)] };
    const n = to[e.key]; if (!n) return;
    e.preventDefault(); e.stopPropagation(); setAt(n);
    box.current?.querySelector<HTMLElement>(`[data-c="${n[0]}-${n[1]}"]`)?.focus();
  };
  return (
    <section className="sec">
      <div className="sec-head"><h2 className="sec-title">Ketersediaan mengajar</h2></div>
      <div className="sec-body glass">
        <p className="text-sm">{isFilled(g) ? <><b>{totalHours(g)} jam per minggu</b> <span className="text-[var(--ink-2)]">{gridText(g)}</span></> : <span className="text-[var(--ink-2)]">Belum diisi. {canWrite ? "Pilih jam di bawah supaya pendidik ini muncul tepat di Cari Pendidik." : ""}</span>}</p>
        {note && <p className="mt-1 text-sm text-[var(--ink-2)]">Catatan: {note}</p>}
        {canWrite && (
          <div className="mt-[var(--sp-bar)] flex flex-wrap gap-2">
            {PRESETS.map(([label, p]) => <button key={label} type="button" onClick={() => { haptic(6); setG((x) => merge(x, p)); }} className="min-h-9 rounded-full border border-[var(--line)] px-3 text-[13px] font-medium text-[var(--ink-2)] transition hover:border-[var(--color-gold)] hover:text-[var(--ink)]">+ {label}</button>)}
            {isFilled(g) && <button type="button" onClick={() => setG({})} className="min-h-9 rounded-full px-3 text-[13px] font-medium text-[var(--ink-2)] underline underline-offset-4">Kosongkan</button>}
          </div>
        )}
        <div ref={box} role="grid" aria-label="Jam tersedia per hari" className="mt-[var(--sp-bar)] grid max-w-3xl grid-cols-[34px_repeat(7,minmax(0,1fr))] gap-[3px] select-none">
          <span />
          {DAYS.map((d) => <button key={d} type="button" disabled={!canWrite} onClick={() => day(d)} title={canWrite ? `${DAY_NAMES[d - 1]}: isi 08–17 atau kosongkan` : undefined} className="h-9 rounded-lg text-[12px] font-bold enabled:hover:bg-[var(--ink)]/5">{DAY_NAMES[d - 1].slice(0, 3)}</button>)}
          {HOURS.map((h) => (
            <div key={h} role="row" className="contents">
              <span className="flex items-center text-[11px] text-[var(--ink-2)] tabular-nums">{h2(h)}</span>
              {DAYS.map((d) => {
                const on = has(d, h), n = busy[`${d}-${h}`] ?? 0;
                return (
                  <button key={d} type="button" role="gridcell" data-c={`${d}-${h}`} aria-selected={on} disabled={!canWrite} tabIndex={at[0] === d && at[1] === h ? 0 : -1}
                    aria-label={`${DAY_NAMES[d - 1]} ${h2(h)}.00, ${on ? "tersedia" : "tidak tersedia"}${n ? ", ada sesi" : ""}`} title={n ? `${n} sesi dalam 4 minggu ke depan` : undefined}
                    onKeyDown={(e) => move(e, d, h)} onFocus={() => setAt([d, h])}
                    onPointerDown={(e) => { mouse.current = e.pointerType === "mouse"; if (mouse.current && e.button === 0) { paint.current = !on; set(d, h, !on); } }}
                    onPointerEnter={() => { if (paint.current !== null) set(d, h, paint.current); }}
                    onClick={(e) => { if (mouse.current && e.detail > 0) return; haptic(4); set(d, h, !on); }}
                    className={clsx("relative h-[34px] rounded-lg transition-colors sm:h-[30px]", on ? "bg-emerald-500/70 dark:bg-emerald-500/55" : "bg-[var(--ink)]/6", canWrite && (on ? "hover:bg-emerald-500/85" : "hover:bg-[var(--ink)]/12"))}>
                    {n > 0 && <i className={clsx("absolute top-1/2 left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full", on ? "bg-white" : "bg-[var(--color-gold)]")} aria-hidden />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-2)]">
          <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded bg-emerald-500/70" /> Tersedia</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[var(--color-gold)]" /> Ada sesi dalam 4 minggu ke depan</span>
          {lost > 0 && <span className="font-medium text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]">{lost} jam berisi sesi di luar ketersediaan</span>}
        </p>
        {dirty && (
          <div className="sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-10 mt-[var(--sp-bar)] flex items-center justify-end gap-2 lg:bottom-3">
            <button type="button" className="btn" disabled={saving} onClick={() => setG(saved)}>Batal</button>
            <button type="button" className="btn btn-primary" disabled={saving} onClick={() => store(g, "Ketersediaan tersimpan", saved)}>{saving && <Loader2 size={15} className="animate-spin" />} Simpan ketersediaan</button>
          </div>
        )}
      </div>
    </section>
  );
}
