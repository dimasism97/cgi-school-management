"use client";
import { useState, useTransition } from "react";
import { Pencil, Save, Loader2, NotebookPen } from "lucide-react";
import { useToast } from "@/components/glass/Toast";
import { saveSummaryNotes } from "@/app/(console)/ringkasan/actions";
import { tgl } from "@/lib/format";
import type { Notes, Period } from "@/lib/summary";

const FIELDS: [keyof Pick<Notes, "highlights" | "issues" | "actions">, string, string][] = [
  ["highlights", "Sorotan & capaian", "Hal baik yang terjadi periode ini…"],
  ["issues", "Kendala & catatan", "Masalah, risiko, keluhan penting…"],
  ["actions", "Tindak lanjut", "Rencana dan penanggung jawab periode berikutnya…"],
];

/** narrative notes stored with the period (summary_notes); printed with the report */
export function NotesCard({ period, notes, by, canEdit }: { period: Period; notes: Notes | null; by: string | null; canEdit: boolean }) {
  const toast = useToast();
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState({ highlights: notes?.highlights ?? "", issues: notes?.issues ?? "", actions: notes?.actions ?? "" });
  const [saved, setSaved] = useState<{ at?: string; by: string | null }>({ at: notes?.updated_at, by });
  const [pending, start] = useTransition();
  const empty = !val.highlights.trim() && !val.issues.trim() && !val.actions.trim();
  const save = () => start(async () => {
    const r = await saveSummaryNotes({ from: period.from, to: period.to, unit: period.unit, ...val });
    if (r.error) return toast(r.error, "err");
    setSaved({ at: r.at, by: "Anda" }); setEdit(false); toast("Catatan disimpan");
  });
  return (
    <section id="catatan" className="glass scroll-mt-[calc(var(--hdr)+16px)] rounded-[24px] p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[15.5px] font-bold" style={{ fontFamily: "var(--font-display)" }}>
          <span className="rounded-lg bg-white/60 p-1.5 text-[var(--color-gold-dk)] dark:bg-white/10 dark:text-[var(--color-gold)]"><NotebookPen size={15} /></span>
          Catatan pimpinan
        </h2>
        {canEdit && !edit && <button className="btn btn-sm" onClick={() => setEdit(true)}><Pencil size={13} /> {empty ? "Tulis catatan" : "Ubah"}</button>}
      </div>
      {edit ? (
        <form onSubmit={(e) => { e.preventDefault(); save(); }} onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") save(); }} className="space-y-3">
          {FIELDS.map(([k, l, ph]) => (
            <label key={k} className="block">
              <span className="mb-1 block text-[12.5px] font-semibold text-[var(--ink-2)]">{l}</span>
              <textarea value={val[k]} onChange={(e) => setVal((v) => ({ ...v, [k]: e.target.value }))} placeholder={ph} rows={3} maxLength={4000}
                className="field w-full !min-h-[84px]" />
            </label>
          ))}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-sm" onClick={() => { setEdit(false); setVal({ highlights: notes?.highlights ?? "", issues: notes?.issues ?? "", actions: notes?.actions ?? "" }); }}>Batal</button>
            <button className="btn btn-sm btn-primary" disabled={pending}>{pending ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Simpan</button>
          </div>
        </form>
      ) : empty ? (
        <p className="py-3 text-[13px] text-[var(--ink-2)]">{canEdit ? "Belum ada catatan. Tulis sorotan, kendala dan tindak lanjut agar ikut tercetak di laporan." : "Belum ada catatan untuk periode ini."}</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-3">
          {FIELDS.map(([k, l]) => val[k].trim() ? (
            <div key={k} className="rounded-2xl bg-white/45 p-3 dark:bg-white/[.04]">
              <p className="mb-1 text-[12px] font-semibold uppercase tracking-wide text-[var(--ink-2)]">{l}</p>
              <p className="whitespace-pre-line text-[13.5px] leading-relaxed">{val[k]}</p>
            </div>
          ) : null)}
        </div>
      )}
      {!edit && saved.at && !empty && <p className="mt-2 text-[11.5px] text-[var(--ink-2)]">Diperbarui {tgl(saved.at, true)}{saved.by ? ` · ${saved.by}` : ""}</p>}
    </section>
  );
}
