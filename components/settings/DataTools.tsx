"use client";
import { askConfirm } from "@/components/glass/Confirm";
import { useRef, useState } from "react";
import { motion } from "motion/react";
import { Database, Upload, Sparkles, Trash2, Loader2, FileSpreadsheet } from "lucide-react";
import type ExcelJSType from "exceljs";
import { ConfirmMorph } from "@/components/glass/ConfirmMorph";
import { useToast } from "@/components/glass/Toast";
import { demoData, importRows } from "@/app/(console)/actions";

type Row = Record<string, unknown>;
type Kind = "siswa" | "pendidik" | "ppdb";

const PHASE: Record<string, string> = { iprimary: "Primary", ilowersecondary: "Lower Secondary", "international gcse": "Upper Secondary", igcse: "Upper Secondary", "international a level": "Pre-University", "international as/a level": "Pre-University", fondasi: "Fondasi" };
const STAGE: Record<string, string> = { baru: "lead", lead: "lead", konsultasi: "konsultasi", "tes stifin": "tes_stifin", asesmen: "asesmen", plp: "plp", daftar: "aktif", aktif: "aktif", "tidak lanjut": "batal", batal: "batal" };
const STATUS_S: Record<string, string> = { aktif: "aktif", cuti: "cuti", lulus: "lulus", keluar: "keluar", calon: "calon" };
const STATUS_T: Record<string, string> = { aktif: "aktif", cuti: "cuti", nonaktif: "nonaktif", "non-aktif": "nonaktif", calon: "calon" };
const STIFIN = ["Sensing", "Thinking", "Intuiting", "Feeling", "Insting"];

const iso = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
const txt = (v: unknown) => {
  if (v === null || v === undefined) return null;
  if (typeof v === "object" && "result" in (v as object)) return txt((v as { result: unknown }).result);
  if (typeof v === "object" && "richText" in (v as object)) return (v as { richText: { text: string }[] }).richText.map((t) => t.text).join("");
  if (typeof v === "object" && "text" in (v as object)) return String((v as { text: string }).text);
  const s = String(v).trim(); return s || null;
};
const num = (v: unknown) => { const n = Number(txt(v)); return isNaN(n) ? null : n; };

function readSheet(ws: ExcelJSType.Worksheet, key: string) {
  let headerRow = 0; const headers: string[] = [];
  ws.eachRow((row, n) => { if (!headerRow && row.values && (row.values as unknown[]).some((v) => txt(v) === key)) headerRow = n; });
  if (!headerRow) return [];
  ws.getRow(headerRow).eachCell((c, i) => (headers[i] = txt(c.value) ?? ""));
  const out: Row[] = [];
  ws.eachRow((row, n) => {
    if (n <= headerRow) return;
    const r: Row = {};
    row.eachCell((c, i) => { if (headers[i]) r[headers[i]] = c.value instanceof Date ? c.value : txt(c.value) ?? (typeof c.value === "number" ? c.value : null); });
    const name = txt(r[key]);
    if (!name || /^CONTOH/i.test(name)) return;
    out.push(r);
  });
  return out;
}

function mapRows(kind: Kind, rows: Row[]): Row[] {
  if (kind === "siswa") return rows.map((r) => {
    const prog = (txt(r["Program"]) ?? "").toLowerCase();
    const ibu = txt(r["Nama ibu"]), ayah = txt(r["Nama ayah"]);
    const nisLama = txt(r["NIS"]);
    const st = txt(r["Mesin STIFIn"]);
    return {
      full_name: txt(r["Nama lengkap"]), nickname: txt(r["Panggilan"]), gender: ["L", "P"].includes(txt(r["L/P"]) ?? "") ? txt(r["L/P"]) : null,
      birth_place: txt(r["Tempat lahir"]), birth_date: iso(r["Tgl lahir"]), phase: PHASE[prog] ?? null, year_level: txt(r["Year"]) ? `Year ${txt(r["Year"])}` : null,
      nisn: txt(r["NISN"]), guardian_name: ibu ?? ayah, guardian_relation: ibu ? "Ibu" : ayah ? "Ayah" : null, guardian2_name: ibu && ayah ? ayah : null,
      guardian_phone: txt(r["HP/WA ortu"]), guardian_email: txt(r["Email ortu"]), address: txt(r["Alamat sesi"]), join_date: iso(r["Tgl masuk"]),
      status: STATUS_S[(txt(r["Status"]) ?? "aktif").toLowerCase()] ?? "aktif", stifin_type: st && STIFIN.includes(st) ? st : null,
      stifin_drive: ["introvert", "extrovert"].includes((txt(r["Kemudi"]) ?? "").toLowerCase()) ? (txt(r["Kemudi"]) ?? "").toLowerCase() : null,
      interests: txt(r["Minat utama"]), notes: [nisLama ? `NIS lama: ${nisLama}` : null, txt(r["Catatan"])].filter(Boolean).join(" · ") || null,
    };
  });
  if (kind === "pendidik") return rows.map((r) => {
    const st = txt(r["Mesin STIFIn"]);
    return {
      full_name: txt(r["Nama lengkap"]), gender: ["L", "P"].includes(txt(r["L/P"]) ?? "") ? txt(r["L/P"]) : null, phone: txt(r["HP/WA"]), email: txt(r["Email"]),
      city: txt(r["Domisili"]), education: txt(r["Pendidikan & kampus"]), subjects: txt(r["Mapel"]), levels: txt(r["Jenjang"]), rate_level: txt(r["Level tarif"]),
      microteaching_score: num(r["Skor microteaching"]), contract_no: txt(r["No. perjanjian"]), contract_start: iso(r["Kontrak mulai"]), contract_end: iso(r["Kontrak berakhir"]),
      status: STATUS_T[(txt(r["Status"]) ?? "aktif").toLowerCase()] ?? "aktif", stifin_type: st && STIFIN.includes(st) ? st : null,
      notes: [txt(r["Kode"]) ? `Kode lama: ${txt(r["Kode"])}` : null, txt(r["Catatan"])].filter(Boolean).join(" · ") || null,
    };
  });
  return rows.map((r) => ({
    received_at: iso(r["Tgl masuk"]), parent_name: txt(r["Nama orang tua"]), phone: txt(r["HP/WA"]), child_name: txt(r["Nama anak"]), child_age: num(r["Usia anak"]),
    phase_interest: PHASE[(txt(r["Jenjang diminati"]) ?? "").toLowerCase()] ?? txt(r["Jenjang diminati"]), source: txt(r["Sumber"]),
    stage: STAGE[(txt(r["Status"]) ?? "baru").toLowerCase()] ?? "lead", pic: txt(r["PIC"]), next_followup: iso(r["Tgl follow-up berikutnya"]),
    lost_reason: txt(r["Alasan tidak lanjut"]), notes: txt(r["Catatan"]),
  }));
}

const SHEETS: { kind: Kind; sheet: string; key: string; label: string; module: string }[] = [
  { kind: "siswa", sheet: "Data Siswa", key: "Nama lengkap", label: "Siswa", module: "siswa" },
  { kind: "pendidik", sheet: "Data Tutor", key: "Nama lengkap", label: "Pendidik", module: "pendidik" },
  { kind: "ppdb", sheet: "Leads PPDB", key: "Nama orang tua", label: "Calon siswa (PPDB)", module: "ppdb" },
];

export function DataTools({ isBoss, demoCount, perms }: { isBoss: boolean; demoCount: number; perms: Record<string, { read: boolean; write: boolean }> }) {
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<{ kind: Kind; label: string; rows: Row[] }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const done = (r: { ok?: string; error?: string } | undefined) => (r?.error ? toast(r.error, "err") : r?.ok && toast(r.ok));

  const read = async (f: File) => {
    setBusy(true);
    try {
      const m = await import("exceljs"); const ExcelJS = (m.default ?? m) as typeof ExcelJSType;
      const wb = new ExcelJS.Workbook(); await wb.xlsx.load(await f.arrayBuffer());
      const found = SHEETS.filter((s) => perms[s.module]?.write).map((s) => {
        const ws = wb.getWorksheet(s.sheet);
        return { kind: s.kind, label: s.label, rows: ws ? mapRows(s.kind, readSheet(ws, s.key)).filter((r) => Object.values(r).some(Boolean)) : [] };
      }).filter((x) => x.rows.length);
      if (!found.length) toast("Tidak ada baris yang bisa diimpor (baris CONTOH dilewati). Pastikan nama sheet: Data Siswa, Data Tutor, Leads PPDB.", "err");
      setPreview(found.length ? found : null);
    } catch (e) { toast(`Gagal membaca file: ${(e as Error).message}`, "err"); }
    setBusy(false);
  };

  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-[24px] p-5">
      <h2 className="flex items-center gap-2 font-bold" style={{ fontFamily: "var(--font-display)" }}><Database size={18} /> Data</h2>
      <div className="mt-3 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--line)] p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold"><FileSpreadsheet size={16} /> Impor dari Excel lama</h3>
          <p className="mt-1 text-xs text-[var(--ink-2)]">Pilih <b>Database_Siswa_Tutor.xlsx</b>. Sheet Data Siswa, Data Tutor dan Leads PPDB dibaca; baris “CONTOH” dilewati. NIS/kode lama disimpan di catatan, nomor baru dibuat otomatis.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn" disabled={busy} onClick={() => file.current?.click()}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} Pilih file .xlsx</button>
            <input ref={file} type="file" accept=".xlsx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); e.target.value = ""; }} />
          </div>
          {preview && (
            <ul className="mt-3 space-y-2 text-sm">
              {preview.map((p) => (
                <li key={p.kind} className="flex items-center justify-between gap-2 rounded-xl bg-white/40 px-3 py-2 dark:bg-white/5">
                  <span><b>{p.rows.length}</b> {p.label}<span className="block text-xs text-[var(--ink-2)]">{p.rows.slice(0, 3).map((r) => String(r.full_name ?? r.child_name ?? r.parent_name)).join(", ")}{p.rows.length > 3 ? "…" : ""}</span></span>
                  <ConfirmMorph size="sm" variant="primary" confirmText="Impor?" onConfirm={async () => {
                    const r = await importRows(p.kind, p.rows); done(r);
                    if (!r?.error) setPreview((s) => s?.filter((x) => x.kind !== p.kind) || null);
                  }}>Impor</ConfirmMorph>
                </li>
              ))}
            </ul>
          )}
        </div>
        {isBoss && (
          <div className="rounded-2xl border border-[var(--line)] p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><Sparkles size={16} /> Data contoh (DEMO)</h3>
            <p className="mt-1 text-xs text-[var(--ink-2)]">Data contoh berlokasi Jakarta untuk mencoba semua fitur: 8 siswa, 4 pendidik, jadwal 4 minggu (termasuk 1 bentrok), nilai, tagihan, kas, ujian. Semua diberi tanda “(contoh)” dan bisa dihapus sekali klik tanpa menyentuh data asli.</p>
            <p className="mt-2 text-xs">Saat ini: <b>{demoCount ? `${demoCount} siswa contoh termuat` : "tidak ada data contoh"}</b></p>
            <div className="mt-3 flex flex-wrap gap-2">
              <ConfirmMorph variant="gold" confirmText={demoCount ? "Muat ulang?" : "Muat contoh?"} onConfirm={async () => done(await demoData("seed"))}><Sparkles size={15} /> {demoCount ? "Muat ulang contoh" : "Muat data contoh"}</ConfirmMorph>
              {demoCount > 0 && <button type="button" className="btn text-red-700 dark:text-red-300" onClick={async () => { if (await askConfirm({ title: "Hapus semua data contoh?", message: `${demoCount} siswa contoh beserta jadwal, nilai, tagihan, dan kas contohnya dihapus permanen. Data asli tidak tersentuh.` })) done(await demoData("purge")); }}><Trash2 size={15} /> Hapus data contoh</button>}
            </div>
          </div>
        )}
      </div>
    </motion.section>
  );
}
