"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { motion } from "motion/react";
import { Search, ChevronLeft, ChevronRight, Download, Inbox } from "lucide-react";
import clsx from "clsx";
import { RES, optionLabel } from "@/lib/resources";
import { exportRows } from "@/app/(console)/import-actions";
import { writeXlsx } from "@/lib/office/sheetio";
import { download } from "@/lib/office/xlsx";
import { display } from "@/lib/format";
import { Chip } from "@/components/glass/Chip";
import { useToast } from "@/components/glass/Toast";
import { StifinBadge } from "@/components/stifin/StifinBadge";
import { WaButton } from "@/components/contact/Contact";

type Row = Record<string, unknown>;
const CHIP_FIELDS = new Set(["status", "stage", "attendance", "fee_status", "entry_status", "direction", "condition", "severity", "kind", "period", "approved", "is_active"]);

export function ListView({ resKey, rows, refs, count, page, pageSize, compact, hideSearch, basePath, hideCols }:
  { resKey: string; rows: Row[]; refs: Record<string, Record<string, string>>; count: number; page: number; pageSize: number; compact?: boolean; hideSearch?: boolean; basePath?: string; hideCols?: string[] }) {
  const res = RES[resKey];
  const router = useRouter();
  const toast = useToast();
  const alertErr = (m: string) => toast(m, "err");
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [pending, start] = useTransition();
  useEffect(() => {
    if (compact || hideSearch) return;
    const t = setTimeout(() => {
      if ((sp.get("q") ?? "") === q) return;
      const p = new URLSearchParams(sp.toString()); if (q) p.set("q", q); else p.delete("q"); p.delete("page");
      start(() => router.replace(`${pathname}?${p.toString()}`));
    }, 320);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const setParam = (k: string, v: string | null) => {
    const p = new URLSearchParams(sp.toString()); if (v) p.set(k, v); else p.delete(k); if (k !== "page") p.delete("page");
    start(() => router.replace(`${pathname}?${p.toString()}`));
  };
  const cols = res.columns.filter((c) => !hideCols?.includes(c)).map((c) => res.fields.find((f) => f.name === c) ?? { name: c, label: c, type: "text" as const });
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const exportCsv = () => {
    const head = cols.map((c) => c.label);
    const lines = rows.map((r) => cols.map((c) => `"${display(c, r[c.name], refs[c.name]).replace(/"/g, '""')}"`).join(","));
    const blob = new Blob(["\ufeff" + [head.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${res.key}.csv`; a.click();
  };
  const [exporting, setExporting] = useState(false);
  const exportXlsx = async () => {
    setExporting(true);
    try {
      const filters = Object.fromEntries([...sp.entries()].filter(([k]) => k.startsWith("f_")).map(([k, v]) => [k.slice(2), v]));
      const r = await exportRows(res.key, filters, sp.get("q") ?? undefined);
      if ("error" in r && r.error) throw new Error(r.error);
      const fs = res.fields.filter((f) => !f.hideInForm || f.type === "readonly");
      const out = (r.rows ?? []).map((row) => [String(row.id), ...fs.map((f) => {
        const v = row[f.name];
        if (v === null || v === undefined || v === "") return null;
        if (f.type === "ref") return r.refs?.[f.name]?.[String(v)] ?? "";
        if (f.type === "select") return optionLabel(f, v);
        if (f.type === "bool") return v ? "Ya" : "Tidak";
        if (f.type === "date") return new Date(`${String(v).slice(0, 10)}T00:00:00Z`);
        if (f.type === "datetime") return display(f, v);
        return typeof v === "number" ? v : String(v);
      })]);
      const blob = await writeXlsx([{ name: res.title, header: ["ID", ...fs.map((f) => f.label)], rows: out, note: "Jangan ubah kolom ID bila ingin memperbarui lewat Impor" }]);
      download(blob, `${res.title} ${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (e) { alertErr((e as Error).message); }
    setExporting(false);
  };
  return (
    <div className={clsx("glass overflow-hidden", compact ? "rounded-[22px]" : "rounded-[26px]")}>
      {!compact && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] p-3">
          {!hideSearch && (
            <label className="relative min-w-[220px] flex-1">
              <Search size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--ink-2)]" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Cari ${res.title.toLowerCase()}…`} className="field h-10 rounded-full pl-10" />
            </label>
          )}
          {res.filters?.map((fname) => {
            const f = res.fields.find((x) => x.name === fname);
            if (!f?.options) return null;
            return (
              <select key={fname} value={sp.get(`f_${fname}`) ?? ""} onChange={(e) => setParam(`f_${fname}`, e.target.value || null)} className="field h-10 w-auto rounded-full pr-8 text-[13px]" aria-label={f.label}>
                <option value="">{f.label}: semua</option>
                {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            );
          })}
          <button onClick={exportXlsx} disabled={exporting} className="btn btn-sm" title="Ekspor semua data (sesuai filter) ke Excel"><Download size={14} /> {exporting ? "Mengekspor…" : ".xlsx"}</button>
          <button onClick={exportCsv} className="btn btn-sm" title="Ekspor halaman ini ke CSV">.csv</button>
        </div>
      )}
      <div className={clsx("scroll-thin overflow-x-auto transition-opacity", pending && "opacity-60")}>
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-[var(--ink-2)]">
            <Inbox size={28} className="opacity-50" />
            <p className="text-sm">Belum ada data{sp.get("q") ? " yang cocok" : ""}.</p>
          </div>
        ) : (
          <table className="tbl">
            <thead><tr>{cols.map((c) => <th key={c.name}>{c.label}</th>)}</tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <motion.tr key={String(r.id)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 14) * 0.018, duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
                  data-href={`/${res.key}/${r.id}`} data-ctx-title={display(cols[1] ?? cols[0], r[(cols[1] ?? cols[0]).name], refs[(cols[1] ?? cols[0]).name]) || res.singular}
                  onClick={() => router.push(`${basePath ?? ""}/${res.key}/${r.id}`)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && router.push(`/${res.key}/${r.id}`)}>
                  {cols.map((c, ci) => {
                    const val = r[c.name];
                    const txt = display(c, val, refs[c.name]);
                    let content: React.ReactNode = txt;
                    if (CHIP_FIELDS.has(c.name) && val !== null && val !== undefined && val !== "") content = <Chip value={c.type === "bool" ? (val ? "aktif" : "batal") : c.name === "direction" && val === "keluar" ? "keluar_" : String(val)} label={txt} />;
                    if (c.name === "stifin_type" && val) content = <StifinBadge type={String(val)} drive={r.stifin_drive as string | null} who={String(r.full_name ?? r.child_name ?? "")} />;
                    if (c.type === "tel" && val) content = <span data-ctx-phone={String(val)} className="inline-flex items-center gap-1.5">{txt}<WaButton phone={String(val)} /></span>;
                    if (c.name === "score" && val !== null) content = <span className={clsx("font-semibold", Number(val) >= 70 ? "text-emerald-700 dark:text-emerald-300" : "text-red-600")}>{txt}</span>;
                    return <td key={c.name} className={clsx(ci === 1 && "font-medium", c.type === "money" || ["total", "paid", "gross", "net", "amount"].includes(c.name) ? "text-right tabular-nums" : "", "max-w-[280px] truncate")}>{content}</td>;
                  })}
                </motion.tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {!compact && pages > 1 && (
        <div className="flex items-center justify-between border-t border-[var(--line)] px-4 py-2.5 text-sm text-[var(--ink-2)]">
          <span>{count} data · halaman {page} dari {pages}</span>
          <div className="flex gap-1.5">
            <button className="btn btn-sm btn-icon" disabled={page <= 1} onClick={() => setParam("page", String(page - 1))} aria-label="Sebelumnya"><ChevronLeft size={15} /></button>
            <button className="btn btn-sm btn-icon" disabled={page >= pages} onClick={() => setParam("page", String(page + 1))} aria-label="Berikutnya"><ChevronRight size={15} /></button>
          </div>
        </div>
      )}
      {!compact && pages <= 1 && rows.length > 0 && <div className="border-t border-[var(--line)] px-4 py-2.5 text-xs text-[var(--ink-2)]">{count} data</div>}
    </div>
  );
}
