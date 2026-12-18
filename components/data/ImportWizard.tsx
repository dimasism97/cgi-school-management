"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import clsx from "clsx";
import { Upload, FileSpreadsheet, Download, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { RES, type Field } from "@/lib/resources";
import { KEYS } from "@/lib/import-keys";
import { readBook, writeXlsx, parseDate, norm, type Book } from "@/lib/office/sheetio";
import { download } from "@/lib/office/xlsx";
import { importRecords, type ImportResult } from "@/app/(console)/import-actions";
import { ConfirmMorph } from "@/components/glass/ConfirmMorph";
import { useToast } from "@/components/glass/Toast";
import { useSheetClose } from "@/components/shell/SideSheet";

type Opt = { value: string; label: string };
const ALIASES: Record<string, string[]> = {
  full_name: ["nama", "namasiswa", "namalengkap", "namapendidik", "namatutor"], gender: ["lp", "jk", "jeniskelamin"],
  birth_date: ["tgllahir", "tanggallahir"], birth_place: ["tempatlahir"], guardian_phone: ["hpwaortu", "hportu", "hpwali", "nohp", "whatsapp", "wa", "telepon"],
  guardian_email: ["emailortu", "email"], guardian_name: ["namaibu", "namaortu", "namawali", "orangtua"], guardian2_name: ["namaayah"],
  stifin_type: ["mesinstifin", "stifin", "mesinkecerdasan", "hasilstifin"], stifin_drive: ["kemudi"], interests: ["minatutama", "minat"],
  phone: ["hpwa", "hp", "nohp", "whatsapp", "wa"], city: ["domisili", "kota"], subjects: ["mapel"], levels: ["jenjang"], education: ["pendidikankampus", "pendidikan"],
  join_date: ["tglmasuk", "tanggalmasuk"], received_at: ["tglmasuk", "tanggal"], parent_name: ["namaorangtua", "orangtua"], child_name: ["namaanak"],
  child_age: ["usiaanak", "usia"], next_followup: ["tglfollowupberikutnya", "followup"], contract_no: ["noperjanjian", "nokontrak"],
};

export function ImportWizard({ resKey, options }: { resKey: string; options: Record<string, Opt[]> }) {
  const res = RES[resKey];
  const router = useRouter();
  const toast = useToast();
  const closeSheet = useSheetClose();
  const fileRef = useRef<HTMLInputElement>(null);
  const [book, setBook] = useState<Book | null>(null);
  const [fname, setFname] = useState("");
  const [sheetIx, setSheetIx] = useState(0);
  const [headerRow, setHeaderRow] = useState(0);
  const [map, setMap] = useState<Record<number, string>>({});
  const [mode, setMode] = useState<"insert" | "upsert">("upsert");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const key = KEYS[resKey];

  const targets = useMemo(() => {
    const fs = res.fields.filter((f) => !f.hideInForm && f.type !== "readonly");
    const keyField = key ? res.fields.find((f) => f.name === key && f.type === "readonly") : undefined;
    return [{ name: "id", label: "ID sistem (untuk memperbarui)", type: "text" } as Field, ...(keyField ? [{ ...keyField, label: `${keyField.label} (kunci pencocokan)` }] : []), ...fs];
  }, [res, key]);

  const rows = book?.sheets[sheetIx]?.rows ?? [];
  const header = rows[headerRow] ?? [];

  const autoMap = (hdr: string[]) => {
    const m: Record<number, string> = {}; const used = new Set<string>();
    hdr.forEach((h, i) => {
      const n = norm(h); if (!n) return;
      const hit = targets.find((f) => !used.has(f.name) && (norm(f.label.replace(/\(.*\)/, "")) === n || norm(f.name) === n || n === "id" && f.name === "id"))
        ?? targets.find((f) => !used.has(f.name) && ALIASES[f.name]?.includes(n));
      if (hit) { m[i] = hit.name; used.add(hit.name); }
    });
    return m;
  };

  const load = async (f: File) => {
    setBusy(true); setResult(null);
    try {
      const b = await readBook(f);
      // choose the sheet & header row with the most recognisable column names
      let best = { s: 0, h: 0, score: -1 };
      b.sheets.forEach((sh, si) => sh.rows.slice(0, 15).forEach((r, hi) => {
        const score = Object.keys(autoMap(r)).length;
        if (score > best.score) best = { s: si, h: hi, score };
      }));
      setBook(b); setFname(f.name); setSheetIx(best.s); setHeaderRow(best.h); setMap(autoMap(b.sheets[best.s].rows[best.h] ?? []));
    } catch (e) { toast((e as Error).message, "err"); }
    setBusy(false);
  };

  const convert = (f: Field, raw: string): { v: string | null; err?: string } => {
    const s = raw.trim();
    if (!s) return { v: null };
    if (f.type === "select" && f.options) {
      const o = f.options.find((x) => norm(x.value) === norm(s) || norm(x.label) === norm(s));
      return o ? { v: o.value } : { v: s, err: `${f.label}: "${s}" bukan pilihan yang dikenal` };
    }
    if (f.type === "ref") {
      const o = options[f.name]?.find((x) => x.value === s || norm(x.label) === norm(s));
      return o ? { v: o.value } : { v: null, err: `${f.label}: "${s}" tidak ditemukan` };
    }
    if (f.type === "date") { const d = parseDate(s); return d ? { v: d } : { v: null, err: `${f.label}: tanggal "${s}" tidak terbaca` }; }
    if (f.type === "datetime") { const d = parseDate(s.split(/[ T]/)[0]); const tm = s.match(/(\d{1,2})[:.](\d{2})/); return d ? { v: `${d}T${tm ? `${tm[1].padStart(2, "0")}:${tm[2]}` : "00:00"}` } : { v: null, err: `${f.label}: "${s}" tidak terbaca` }; }
    return { v: s };
  };

  const data = useMemo(() => {
    const body = rows.slice(headerRow + 1).filter((r) => r.some((c) => c && c.trim()) && !/^contoh/i.test((r.find((c) => c?.trim()) ?? "").trim()));
    return body.map((r) => {
      const out: Record<string, string | null> = {}; const errs: string[] = [];
      Object.entries(map).forEach(([ci, fname]) => {
        if (!fname) return;
        const f = targets.find((x) => x.name === fname)!;
        const c = convert(f, r[Number(ci)] ?? "");
        out[fname] = c.v; if (c.err) errs.push(c.err);
      });
      if (mode === "insert" || !(out.id || (key && out[key]))) res.fields.filter((f) => f.required && !f.hideInForm).forEach((f) => { if (!out[f.name]) errs.push(`${f.label} wajib diisi`); });
      return { out, errs };
    });
  }, [rows, headerRow, map, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const ok = data.filter((d) => !d.errs.length);
  const mapped = Object.values(map).filter(Boolean);

  const template = async () => {
    const fs = targets.filter((f) => f.name !== "id");
    const blob = await writeXlsx([
      { name: res.title, header: ["ID", ...fs.map((f) => f.label.replace(/ \(.*\)$/, ""))], rows: [], note: "Kolom ID biarkan kosong untuk data baru" },
      { name: "Petunjuk", header: ["Kolom", "Wajib", "Isi yang diterima"], widths: [32, 8, 90],
        rows: fs.map((f) => [f.label, f.required ? "Ya" : "", f.type === "select" ? (f.options ?? []).map((o) => o.label).join(" / ") : f.type === "ref" ? `Nama dari menu ${RES[f.ref!]?.title ?? ""}` : f.type === "date" ? "Tanggal, mis. 31/12/2026" : f.type === "bool" ? "Ya / Tidak" : f.type === "money" || f.type === "number" ? "Angka" : "Teks"]) },
    ]);
    download(blob, `Template impor ${res.title}.xlsx`);
  };

  const run = async () => {
    const r = await importRecords(resKey, ok.map((d) => d.out), mode);
    setResult(r);
    if (r.error) toast(r.error, "err"); else { toast(r.ok!); router.refresh(); }
  };

  return (
    <div className="space-y-4 pb-6">
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-primary" onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} Pilih file .xlsx / .csv</button>
        <button className="btn" onClick={template}><Download size={15} /> Template</button>
        <input ref={fileRef} type="file" accept=".xlsx,.csv,.tsv,.txt" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) load(f); e.target.value = ""; }} />
      </div>
      {!book && (
        <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) load(f); }}
          className="rounded-[22px] border-2 border-dashed border-[var(--line)] p-8 text-center text-sm text-[var(--ink-2)]">
          <FileSpreadsheet size={28} className="mx-auto mb-2 opacity-60" />
          Tarik file ke sini, atau klik <b>Pilih file</b>.<br />Kolom dikenali otomatis dari judulnya; baris yang diawali “CONTOH” dilewati.<br />
          Tip: <b>Ekspor .xlsx</b> dari daftar, ubah di Excel/Google Sheets, lalu impor lagi untuk memperbarui data sekaligus.
        </div>
      )}
      {book && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="chip chip-blue">{fname}</span>
            {book.sheets.length > 1 && (
              <select className="field !h-9 !w-auto" value={sheetIx} onChange={(e) => { const s = Number(e.target.value); setSheetIx(s); setHeaderRow(0); setMap(autoMap(book.sheets[s].rows[0] ?? [])); }} aria-label="Sheet">
                {book.sheets.map((s, i) => <option key={s.name} value={i}>Sheet: {s.name}</option>)}
              </select>
            )}
            <label className="flex items-center gap-1.5">Baris judul
              <input type="number" min={1} max={Math.max(1, rows.length)} value={headerRow + 1} onChange={(e) => { const h = Math.max(0, Number(e.target.value) - 1); setHeaderRow(h); setMap(autoMap(rows[h] ?? [])); }} className="field !h-9 !w-20" />
            </label>
          </div>
          <section>
            <h3 className="mb-2 text-sm font-bold">Cocokkan kolom <span className="font-normal text-[var(--ink-2)]">({mapped.length} dari {header.filter(Boolean).length} dikenali)</span></h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {header.map((h, i) => h ? (
                <label key={i} className="flex items-center gap-2 rounded-xl bg-white/40 px-2.5 py-1.5 text-sm dark:bg-white/5">
                  <span className="w-2/5 truncate font-medium" title={h}>{h}</span>
                  <select className={clsx("field !h-8 flex-1 !text-xs", !map[i] && "opacity-60")} value={map[i] ?? ""} onChange={(e) => setMap({ ...map, [i]: e.target.value })}>
                    <option value="">— abaikan —</option>
                    {targets.map((f) => <option key={f.name} value={f.name}>{f.label}{f.required ? " *" : ""}</option>)}
                  </select>
                </label>
              ) : null)}
            </div>
          </section>
          <section className="space-y-1.5 text-sm">
            <label className="flex items-start gap-2"><input type="radio" checked={mode === "upsert"} onChange={() => setMode("upsert")} className="mt-1" />
              <span><b>Perbarui bila cocok, tambah sisanya</b><span className="block text-xs text-[var(--ink-2)]">Baris dengan ID{key ? ` atau ${res.fields.find((f) => f.name === key)?.label}` : ""} yang sudah ada akan diperbarui; kolom yang diabaikan tidak berubah.</span></span></label>
            <label className="flex items-start gap-2"><input type="radio" checked={mode === "insert"} onChange={() => setMode("insert")} className="mt-1" />
              <span><b>Tambah semua sebagai data baru</b></span></label>
          </section>
          <section>
            <h3 className="mb-2 text-sm font-bold">Pratinjau <span className="font-normal text-[var(--ink-2)]">{data.length} baris · <span className="text-emerald-700 dark:text-emerald-400">{ok.length} siap</span>{data.length - ok.length ? <> · <span className="text-red-600">{data.length - ok.length} bermasalah</span></> : null}</span></h3>
            <div className="scroll-thin max-h-72 overflow-auto rounded-2xl border border-[var(--line)]">
              <table className="tbl text-xs">
                <thead><tr><th>#</th>{mapped.map((m) => <th key={m}>{targets.find((t) => t.name === m)?.label}</th>)}<th>Status</th></tr></thead>
                <tbody>
                  {data.slice(0, 50).map((d, i) => (
                    <tr key={i} className={d.errs.length ? "bg-red-500/5" : ""}>
                      <td>{i + headerRow + 2}</td>
                      {mapped.map((m) => <td key={m} className="max-w-40 truncate">{d.out[m] ?? ""}</td>)}
                      <td>{d.errs.length ? <span className="text-red-600" title={d.errs.join("\n")}><AlertTriangle size={13} className="inline" /> {d.errs[0]}</span> : <CheckCircle2 size={14} className="text-emerald-600" />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          {result && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={clsx("rounded-2xl p-3 text-sm", result.error ? "bg-red-500/10 text-red-700" : "bg-emerald-500/10")}>
              <p className="font-semibold">{result.error ?? result.ok}</p>
              {!!result.failed?.length && <ul className="mt-1 max-h-32 overflow-auto text-xs">{result.failed.map((f) => <li key={f.row}>Baris {f.row}: {f.message}</li>)}</ul>}
            </motion.div>
          )}
          <div className={clsx("sticky -mx-5 flex items-center justify-end gap-2 border-t border-[var(--line)] bg-[var(--th-bg)] px-5 py-3", closeSheet ? "bottom-0" : "bottom-[calc(5rem+env(safe-area-inset-bottom))] rounded-b-[24px] lg:bottom-0")}>
            {result && !result.error && <button className="btn" onClick={() => (closeSheet ? closeSheet() : router.push(`/${resKey}`))}>Selesai</button>}
            <ConfirmMorph variant="primary" disabled={!ok.length || !mapped.length} confirmText={`Impor ${ok.length} baris?`} onConfirm={run}>
              <Upload size={15} /> Impor {ok.length} baris
            </ConfirmMorph>
          </div>
        </>
      )}
    </div>
  );
}
