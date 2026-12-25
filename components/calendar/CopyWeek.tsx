"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { ChevronDown, CopyPlus, Loader2 } from "lucide-react";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { Switch } from "@/components/glass/Switch";
import { useToast } from "@/components/glass/Toast";
import { copyWeek, previewCopy, undoCopy, type CopyResult, type CopySkip } from "@/app/(console)/kalender/copy-actions";
import { addDays, asDate, fmtDay } from "@/lib/calendar";
import { tgl } from "@/lib/format";
import { haptic } from "@/lib/prefs";

const WHY: Record<CopySkip["why"], string> = {
  siswa_nonaktif: "siswa tidak aktif", pendidik_nonaktif: "pendidik tidak aktif", sudah_ada: "sudah ada di jadwal", bentrok_pendidik: "pendidik sudah punya jadwal lain", bentrok_siswa: "siswa sudah punya jadwal lain",
};
const MAX = 26;
const span = (mon: string) => `${fmtDay(mon)} – ${fmtDay(addDays(mon, 6))}`;

/** Calendar week view → copy this week's lessons to the coming weeks. Shows what will happen before anything is written. */
export function CopyWeek({ monday, filters, filterText }: { monday: string; filters: { t?: string; s?: string; l?: string }; filterText: string | null }) {
  // "Salin dari minggu lalu" on an empty week lands here with ?salin=1: open at once, for that one week
  const asked = useSearchParams().get("salin") === "1";
  const [open, setOpen] = useState(false);
  useEffect(() => { if (asked) setOpen(true); }, [asked]);
  return (
    <>
      <button type="button" className="btn max-sm:w-10 max-sm:px-0" onClick={() => setOpen(true)} title="Salin sesi minggu ini ke minggu lain" aria-label="Salin minggu"><CopyPlus size={16} /> <span className="max-sm:hidden">Salin minggu</span></button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Salin minggu" bare className="sm:!max-w-lg">
        {open && <Body monday={monday} filters={filters} filterText={filterText} one={asked} onDone={() => setOpen(false)} />}
      </BottomSheet>
    </>
  );
}

function Body({ monday, filters, filterText, one, onDone }: { one?: boolean; monday: string; filters: { t?: string; s?: string; l?: string }; filterText: string | null; onDone: () => void }) {
  const router = useRouter();
  const sp = useSearchParams();
  const toast = useToast();
  const [n, setN] = useState(one ? 1 : 4);
  const [allKinds, setAllKinds] = useState(false);
  const [rooms, setRooms] = useState(true);
  const [pick, setPick] = useState<Record<number, boolean>>({}); // what the user ticked by hand
  const [res, setRes] = useState<CopyResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [more, setMore] = useState(false);
  const { t, s, l } = filters;
  const base = useMemo(() => ({ from: monday, t, s, l, allKinds, rooms }), [monday, t, s, l, allKinds, rooms]);

  useEffect(() => {
    let live = true; setLoading(true); setErr(null);
    previewCopy({ ...base, weeks: Array.from({ length: n }, (_, i) => i + 1) })
      .then((r) => { if (!live) return; setErr(r.error ?? null); if (r.data) setRes(r.data); setLoading(false); })
      .catch(() => { if (live) { setErr("Tidak tersambung. Coba lagi."); setLoading(false); } });
    return () => { live = false; };
  }, [base, n]);

  const terms = res?.terms ?? [];
  const inTerm = (w: number) => { const a = addDays(monday, w * 7), z = addDays(a, 6); return !terms.length || terms.some((x) => x.from <= z && x.to >= a); };
  const term = [...terms].sort((a, b) => a.from.localeCompare(b.from)).find((x) => x.to >= addDays(monday, 7)); // the running term, or the next one during a holiday
  const toEnd = term ? Math.min(MAX, Math.floor((+asDate(term.to) - +asDate(monday)) / (7 * 864e5))) : 0;
  const on = (w: number) => pick[w] ?? (one || inTerm(w));
  const weeks = Array.from({ length: n }, (_, i) => i + 1);
  const chosen = weeks.filter(on);
  const cell = (w: number) => res?.weeks[w] ?? { copy: 0, skip: 0 };
  const total = chosen.reduce((a, w) => a + cell(w).copy, 0);
  const skipped = (res?.skipped ?? []).filter((x) => on(x.week) && x.week <= n);
  const nSkip = chosen.reduce((a, w) => a + cell(w).skip, 0);
  const nothing = !!res && weeks.every((w) => !cell(w).copy && !cell(w).skip);

  const go = async () => {
    setSaving(true); haptic(10);
    const r = await copyWeek({ ...base, weeks: chosen.filter((w) => cell(w).copy) }).catch(() => ({ error: "Tidak tersambung. Coba lagi.", data: undefined }));
    setSaving(false);
    if (r.error || !r.data) { toast(r.error ?? "Gagal menyalin", "err"); return; }
    const { batch, copied } = r.data;
    onDone();
    toast(`${copied} sesi disalin`, "ok", { duration: 12000, action: { label: "Urungkan", onClick: async () => {
      const u = await undoCopy(batch!);
      toast(u.error ?? `${u.n} sesi salinan dihapus`, u.error ? "err" : "ok"); router.refresh();
    } } });
    const p = new URLSearchParams(sp.toString()); p.delete("w"); p.delete("salin"); p.set("d", addDays(monday, chosen[0] * 7));
    router.push(`/kalender?${p.toString()}`);
  };

  const presets: [string, number][] = [["1 minggu", 1], ["4 minggu", 4], ["8 minggu", 8], ...(toEnd > 0 && ![1, 4, 8].includes(toEnd) ? [[`Sampai akhir ${term!.name}`, toEnd] as [string, number]] : [])];
  return (
    <>
      <div className="px-5 pb-5">
        <p className="text-sm text-[var(--ink-2)]">Dari <b className="text-[var(--ink)]">{span(monday)}</b>{filterText ? <>, hanya <b className="text-[var(--ink)]">{filterText}</b> (sesuai filter kalender)</> : ", semua siswa dan pendidik"}.</p>
        <div className="mt-[var(--sp-part)]">
          <span className="label">Salin ke</span>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Jumlah minggu">
            {presets.map(([label, v]) => <button key={label} type="button" role="radio" aria-checked={n === v} onClick={() => { setN(v); haptic(6); }} className={clsx("min-h-9 rounded-full px-3.5 text-[13px] font-semibold", n === v ? "bg-[var(--color-navy)] text-white dark:bg-white dark:text-[var(--color-navy)]" : "border border-[var(--line)] text-[var(--ink-2)]")}>{label}</button>)}
          </div>
          {err ? <p className="py-6 text-sm text-red-600 dark:text-red-400">{err}</p>
            : !res ? <div className="mt-3 space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-11 animate-pulse rounded-xl bg-[var(--ink)]/5" />)}</div>
            : nothing ? <p className="py-6 text-sm text-[var(--ink-2)]">Tidak ada sesi {allKinds ? "" : "reguler "}di minggu ini yang bisa disalin.</p>
            : (
              <ul className={clsx("mt-3 divide-y divide-[var(--line)] transition-opacity", loading && "opacity-60")}>
                {weeks.map((w) => (
                  <li key={w}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5 text-sm">
                      <input type="checkbox" className="h-[18px] w-[18px] shrink-0 accent-[var(--color-navy)]" checked={on(w)} onChange={(e) => setPick((p) => ({ ...p, [w]: e.target.checked }))} />
                      <span className="min-w-0 flex-1"><span className="font-semibold tabular-nums">{span(addDays(monday, w * 7))}</span>{!inTerm(w) && <span className="block text-xs text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]">di luar semester</span>}</span>
                      <span className={clsx("shrink-0 text-right text-[13px] tabular-nums", !on(w) && "opacity-40")}>{cell(w).copy} sesi{cell(w).skip > 0 && <span className="block text-xs text-[var(--ink-2)]">{cell(w).skip} dilewati</span>}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
        </div>
        <div className="mt-[var(--sp-part)] space-y-1">
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm"><span>Pesan ruang yang sama<span className="block text-xs text-[var(--ink-2)]">{res && rooms && chosen.length === n && (res.rooms > 0 || res.rooms_busy > 0) ? `${res.rooms} ruang bisa dipesan${res.rooms_busy ? `, ${res.rooms_busy} sudah terpakai` : ""}` : "Untuk sesi tatap muka yang punya ruang"}</span></span><Switch checked={rooms} onChange={setRooms} /></label>
          <label className="flex min-h-11 items-center justify-between gap-3 text-sm"><span>Ikutkan sesi khusus<span className="block text-xs text-[var(--ink-2)]">Pengganti, asesmen, konsultasi, Learning Center Day</span></span><Switch checked={allKinds} onChange={setAllKinds} /></label>
        </div>
        {nSkip > 0 && (
          <div className="mt-[var(--sp-head)]">
            <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex min-h-11 w-full items-center gap-2 text-left text-sm font-semibold"><span className="flex-1">{nSkip} sesi dilewati</span><ChevronDown size={16} className={clsx("transition-transform", more && "rotate-180")} /></button>
            {more && (
              <ul className="divide-y divide-[var(--line)] text-[13px]">
                {skipped.slice(0, 60).map((x, i) => <li key={i} className="py-2"><span className="font-medium">{tgl(x.at, true)} · {x.subject ?? "Sesi"}{x.student ? ` · ${x.student}` : ""}</span><span className="block text-xs text-[var(--ink-2)]">{WHY[x.why]}{x.why.includes("pendidik") && x.teacher ? `: ${x.teacher}` : ""}</span></li>)}
                {nSkip > Math.min(60, skipped.length) && <li className="py-2 text-xs text-[var(--ink-2)]">dan {nSkip - Math.min(60, skipped.length)} lainnya</li>}
              </ul>
            )}
          </div>
        )}
        <p className="mt-[var(--sp-head)] text-xs text-[var(--ink-2)]">Absensi, topik, dan catatan tidak ikut disalin. Sesi yang batal juga tidak.</p>
      </div>
      <div className="sticky bottom-0 border-t border-[var(--line)] bg-[var(--th-bg)] px-5 py-3">
        <button type="button" className="btn btn-primary h-11 w-full" disabled={saving || loading || !total} onClick={go}>
          {saving ? <Loader2 size={16} className="animate-spin" /> : <CopyPlus size={16} />} {total ? `Salin ${total} sesi` : loading ? "Menghitung…" : "Tidak ada yang disalin"}
        </button>
      </div>
    </>
  );
}
