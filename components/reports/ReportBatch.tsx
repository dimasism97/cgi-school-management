"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import clsx from "clsx";
import { ChevronRight, Loader2, Wand2 } from "lucide-react";
import { prepareReports } from "@/app/(console)/report-actions";
import { askConfirm } from "@/components/glass/Confirm";
import { Switch } from "@/components/glass/Switch";
import { useToast } from "@/components/glass/Toast";
import { Avatar } from "@/components/files/Avatar";
import { SendReport, type SendInfo } from "@/components/reports/SendReport";
import { PERIODS } from "@/lib/report";
import { haptic } from "@/lib/prefs";

export type BatchRow = {
  student: string; name: string; photo: string | null; phase: string | null;
  /** null = no report yet */
  report: string | null; status: string | null; sent_at: string | null;
  source: string; /** parts that have data and are still blank */ blanks: string[]; /** parts that already have text */ filled: number;
  send: SendInfo | null;
};

const day = (d: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

/** One semester's reports as a line of work: prepare the drafts, read and finish them, tell the parents */
export function ReportBatch({ terms, term, period, rows, canWrite }: { terms: { id: string; name: string }[]; term: string; period: string; rows: BatchRow[]; canWrite: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const toast = useToast();
  const [moving, start] = useTransition();
  const [saving, setSaving] = useState(false);
  const [overwrite, setOverwrite] = useState(false);
  const draft = useMemo(() => rows.filter((r) => !r.status || r.status === "draft"), [rows]);
  const ready = rows.filter((r) => r.status === "final"), sent = rows.filter((r) => r.status === "terkirim");
  // chosen for you: everyone with something to write
  const suggested = useMemo(() => draft.filter((r) => r.blanks.length).map((r) => r.student), [draft]);
  const [sel, setSel] = useState<Set<string>>(() => new Set(suggested));
  useEffect(() => { setSel(new Set(suggested)); }, [suggested]);
  const chosen = draft.filter((r) => sel.has(r.student));
  const go = (t: string, p: string) => start(() => router.replace(`${path}?t=${t}&p=${p}`, { scroll: false }));
  const toggle = (id: string) => { haptic(4); setSel((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; }); };
  const all = draft.length > 0 && chosen.length === draft.length;
  const missing = chosen.filter((r) => !r.report).length, redo = chosen.filter((r) => r.report && r.filled).length;
  const run = async () => {
    if (overwrite && redo && !(await askConfirm({ title: `Tulis ulang ${redo} draf?`, message: "Isi nilai, karakter, portofolio, dan kehadiran diganti dengan data terbaru. Suntingan di bagian itu hilang; refleksi dan rekomendasi tetap.", action: "Tulis ulang" }))) return;
    setSaving(true);
    const r = await prepareReports(term, period, chosen.map((x) => x.student), overwrite).catch(() => ({ error: "Tidak tersambung. Coba lagi.", ok: undefined }));
    setSaving(false);
    if (r.error) { toast(r.error, "err"); return; }
    haptic(12); toast(r.ok ?? "Selesai"); setOverwrite(false); router.refresh();
  };
  const who = (r: BatchRow, sub: React.ReactNode) => (
    <>
      <Avatar path={r.photo} name={r.name} size={38} />
      <span className="min-w-0 flex-1"><b className="line-clamp-2 text-[15px] leading-snug font-semibold">{r.name}</b><span className="block text-[13px] text-[var(--ink-2)]">{sub}</span></span>
    </>
  );
  const open = (r: BatchRow, label: string) => <Link href={`/laporan/${r.report}`} className="btn btn-sm shrink-0" aria-label={`${label} laporan ${r.name}`}>{label} <ChevronRight size={14} /></Link>;
  return (
    <div className={clsx("sp-stack transition-opacity", moving && "opacity-60")} aria-busy={moving}>
      <section className="glass grid gap-x-3 gap-y-[var(--sp-bar)] rounded-[24px] p-[var(--sp-card)] sm:grid-cols-2" aria-label="Laporan yang disiapkan">
        <label className="block min-w-0"><span className="label">Semester</span>
          <select className="field w-full" value={term} onChange={(e) => go(e.target.value, period)}>{terms.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
        <div><span className="label">Periode</span>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Periode">
            {PERIODS.map((p) => <button key={p.value} type="button" role="radio" aria-checked={p.value === period} onClick={() => go(term, p.value)}
              className={clsx("min-h-11 rounded-full px-3 text-[13px] font-semibold", p.value === period ? "bg-[var(--color-navy)] text-white dark:bg-white dark:text-[var(--color-navy)]" : "border border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]")}>{p.label}</button>)}
          </div></div>
      </section>
      <div className="sp-cols">
        <section className="sec">
          <div className="sec-head"><h2 className="sec-title">Perlu disiapkan <span className="text-sm font-medium text-[var(--ink-2)]">{draft.length}</span></h2>
            {canWrite && draft.length > 1 && <button type="button" className="ml-auto min-h-9 px-1 text-[13px] font-semibold text-[var(--ink-2)] underline underline-offset-4" onClick={() => setSel(new Set(all ? [] : draft.map((r) => r.student)))}>{all ? "Lepas semua" : "Pilih semua"}</button>}</div>
          {draft.length ? (
            <div className="sec-body glass">
              <ul className="divide-y divide-[var(--line)]">
                {draft.map((r) => {
                  const sub = !r.report ? (r.source ? `Belum dibuat. Data: ${r.source}` : "Belum dibuat, dan belum ada data di periode ini") : r.blanks.length ? `Draf. Bisa diisi: ${r.blanks.join(", ")}` : r.filled ? "Draf sudah terisi, tinggal diperiksa" : "Draf kosong, belum ada data di periode ini";
                  return (
                    <li key={r.student} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                      {canWrite ? (
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                          <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--color-navy)] dark:accent-[var(--color-gold)]" checked={sel.has(r.student)} onChange={() => toggle(r.student)} aria-label={`Pilih ${r.name}`} />
                          {who(r, sub)}
                        </label>
                      ) : <span className="flex min-w-0 flex-1 items-center gap-3">{who(r, sub)}</span>}
                      {r.report && open(r, canWrite ? "Periksa" : "Buka")}
                    </li>
                  );
                })}
              </ul>
              {canWrite && (
                <label className="mt-[var(--sp-bar)] flex items-center justify-between gap-4 border-t border-[var(--line)] pt-[var(--sp-bar)]">
                  <span className="min-w-0"><b className="block text-sm font-semibold">Tulis ulang bagian yang sudah terisi</b><span className="block text-[13px] text-[var(--ink-2)]">Biasanya hanya bagian kosong yang diisi. Refleksi dan rekomendasi tidak pernah diubah.</span></span>
                  <Switch checked={overwrite} onChange={setOverwrite} label="Tulis ulang bagian yang sudah terisi" />
                </label>
              )}
            </div>
          ) : <p className="glass rounded-[24px] p-[var(--sp-card)] text-sm text-[var(--ink-2)]">{rows.length ? "Semua laporan periode ini sudah final." : "Belum ada siswa aktif."}</p>}
          {canWrite && chosen.length > 0 && (
            <div className="sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-10 mt-[var(--sp-bar)] flex justify-end lg:bottom-3">
              <button type="button" className="btn btn-primary max-sm:w-full" disabled={saving} onClick={run}>{saving ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />} {missing === chosen.length ? `Buat ${missing} laporan` : missing ? `Buat ${missing} laporan, lengkapi ${chosen.length - missing} draf` : `Lengkapi ${chosen.length} draf`}</button>
            </div>
          )}
        </section>
        {ready.length > 0 && (
          <section className="sec">
            <div className="sec-head"><h2 className="sec-title">Siap dikirim <span className="text-sm font-medium text-[var(--ink-2)]">{ready.length}</span></h2></div>
            <ul className="sec-body glass divide-y divide-[var(--line)]">
              {ready.map((r) => (
                <li key={r.student} className="flex flex-wrap items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Link href={`/laporan/${r.report}`} className="flex min-w-[200px] flex-1 items-center gap-3">{who(r, !r.send?.phone ? "Nomor WhatsApp wali belum diisi" : r.send.portal ? `${r.send.wali ?? "Wali"} bisa membaca di portal` : `${r.send.wali ?? "Wali"} belum punya akun portal, lampirkan PDF`)}</Link>
                  {r.send && <SendReport info={r.send} sent={false} canWrite={canWrite} small />}
                </li>
              ))}
            </ul>
          </section>
        )}
        {sent.length > 0 && (
          <section className="sec">
            <div className="sec-head"><h2 className="sec-title">Sudah dikirim <span className="text-sm font-medium text-[var(--ink-2)]">{sent.length}</span></h2></div>
            <ul className="sec-body glass divide-y divide-[var(--line)]">
              {sent.map((r) => <li key={r.student} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">{who(r, r.sent_at ? `Dikirim ${day(r.sent_at)}` : "Dikirim")}{open(r, "Buka")}</li>)}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
