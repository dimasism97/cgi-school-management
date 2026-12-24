// Convert between FortuneSheet sheet JSON and .xlsx (ExcelJS). Runs in the browser.
import type ExcelJSType from "exceljs";
import { isNativeApp, nativeShareBlob } from "@/lib/native";

export type Cell = { v?: string | number | boolean | null; m?: string; f?: string; bl?: number; it?: number; fc?: string; bg?: string; fs?: number; ht?: number; vt?: number; ct?: { fa?: string; t?: string } };
export type FSheet = {
  name: string; celldata?: { r: number; c: number; v: Cell | null }[]; data?: (Cell | null)[][];
  config?: { merge?: Record<string, { r: number; c: number; rs: number; cs: number }>; columnlen?: Record<string, number>; rowlen?: Record<string, number> };
  order?: number; status?: number; id?: string; frozen?: unknown;
};

const argb = (hex?: string) => (hex ? "FF" + hex.replace("#", "").toUpperCase().padStart(6, "0").slice(-6) : undefined);
const hex = (a?: string) => (a && a.length >= 6 ? "#" + a.slice(-6) : undefined);

async function lib(): Promise<typeof ExcelJSType> {
  const m = await import("exceljs");
  return (m.default ?? m) as typeof ExcelJSType;
}

/** FortuneSheet stores either `celldata` (sparse) or `data` (matrix) depending on state */
function cellsOf(s: FSheet) {
  if (s.data?.length) {
    const out: { r: number; c: number; v: Cell }[] = [];
    s.data.forEach((row, r) => row?.forEach((v, c) => { if (v && (v.v !== undefined && v.v !== null || v.f)) out.push({ r, c, v }); }));
    return out;
  }
  return (s.celldata ?? []).filter((x) => x.v) as { r: number; c: number; v: Cell }[];
}

export async function sheetsToXlsx(sheets: FSheet[]): Promise<Blob> {
  const ExcelJS = await lib();
  const wb = new ExcelJS.Workbook();
  wb.creator = "CGI School Management System";
  for (const s of sheets) {
    const ws = wb.addWorksheet((s.name || "Sheet").slice(0, 31));
    for (const { r, c, v } of cellsOf(s)) {
      const cell = ws.getCell(r + 1, c + 1);
      if (v.f) cell.value = { formula: v.f.replace(/^=/, ""), result: typeof v.v === "number" ? v.v : undefined } as ExcelJSType.CellFormulaValue;
      else if (typeof v.v === "number" || typeof v.v === "boolean") cell.value = v.v;
      else if (v.v !== undefined && v.v !== null) {
        const n = Number(v.v);
        cell.value = v.v !== "" && !isNaN(n) && v.ct?.t === "n" ? n : String(v.v);
      }
      cell.font = { name: "Arial", bold: !!v.bl, italic: !!v.it, size: v.fs || 10, color: v.fc ? { argb: argb(v.fc) } : undefined };
      if (v.bg) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(v.bg) } };
      if (v.ht !== undefined) cell.alignment = { horizontal: v.ht === 0 ? "center" : v.ht === 2 ? "right" : "left" };
      if (v.ct?.fa && v.ct.fa !== "General") cell.numFmt = v.ct.fa;
    }
    Object.values(s.config?.merge ?? {}).forEach((m) => ws.mergeCells(m.r + 1, m.c + 1, m.r + m.rs, m.c + m.cs));
    Object.entries(s.config?.columnlen ?? {}).forEach(([c, w]) => (ws.getColumn(Number(c) + 1).width = Math.max(4, Math.round(Number(w) / 7))));
    Object.entries(s.config?.rowlen ?? {}).forEach(([r, h]) => (ws.getRow(Number(r) + 1).height = Number(h) * 0.75));
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export async function xlsxToSheets(file: ArrayBuffer): Promise<FSheet[]> {
  const ExcelJS = await lib();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(file);
  const out: FSheet[] = [];
  wb.eachSheet((ws, i) => {
    const celldata: FSheet["celldata"] = [];
    const columnlen: Record<string, number> = {};
    ws.columns?.forEach((col, ci) => { if (col.width) columnlen[ci] = Math.round(col.width * 7); });
    ws.eachRow({ includeEmpty: false }, (row, rn) => {
      row.eachCell({ includeEmpty: false }, (cell, cn) => {
        const raw = cell.value as unknown;
        const v: Cell = {};
        if (raw && typeof raw === "object" && "formula" in (raw as object)) {
          const fv = raw as { formula: string; result?: unknown };
          v.f = "=" + fv.formula; const res = fv.result;
          v.v = typeof res === "number" || typeof res === "string" ? res : res == null ? "" : String(res);
        } else if (raw && typeof raw === "object" && "richText" in (raw as object)) {
          v.v = (raw as { richText: { text: string }[] }).richText.map((t) => t.text).join("");
        } else if (raw instanceof Date) {
          v.v = raw.toISOString().slice(0, 10);
        } else if (raw && typeof raw === "object" && "text" in (raw as object)) {
          v.v = String((raw as { text: string }).text);
        } else if (raw && typeof raw === "object" && "error" in (raw as object)) {
          v.v = String((raw as { error: string }).error);
        } else v.v = raw as string | number | boolean;
        if (typeof v.v === "number") v.ct = { fa: cell.numFmt && cell.numFmt !== "General" ? cell.numFmt : "General", t: "n" };
        else v.ct = { fa: "General", t: "g" };
        v.m = v.v === null || v.v === undefined ? "" : String(v.v);
        if (cell.font?.bold) v.bl = 1;
        if (cell.font?.italic) v.it = 1;
        if (cell.font?.size) v.fs = cell.font.size;
        if (cell.font?.color?.argb) v.fc = hex(cell.font.color.argb);
        const fill = cell.fill as { fgColor?: { argb?: string } } | undefined;
        if (fill?.fgColor?.argb) v.bg = hex(fill.fgColor.argb);
        const h = cell.alignment?.horizontal;
        if (h) v.ht = h === "center" ? 0 : h === "right" ? 2 : 1;
        celldata.push({ r: rn - 1, c: cn - 1, v });
      });
    });
    const merge: Record<string, { r: number; c: number; rs: number; cs: number }> = {};
    const merges = (ws as unknown as { _merges?: Record<string, { model: { top: number; left: number; bottom: number; right: number } }> })._merges ?? {};
    Object.values(merges).forEach(({ model: m }) => { merge[`${m.top - 1}_${m.left - 1}`] = { r: m.top - 1, c: m.left - 1, rs: m.bottom - m.top + 1, cs: m.right - m.left + 1 }; });
    out.push({ name: ws.name, celldata, config: { columnlen, merge }, order: i - 1 });
  });
  return out.length ? out : [{ name: "Sheet1", celldata: [] }];
}

export async function docxToHtml(file: ArrayBuffer): Promise<string> {
  const mammoth = (await import("mammoth/mammoth.browser")) as unknown as { convertToHtml: (i: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }> };
  const r = await mammoth.convertToHtml({ arrayBuffer: file });
  return r.value || "<p></p>";
}

export function download(blob: Blob, name: string) {
  if (isNativeApp()) { nativeShareBlob(blob, name).catch((e) => alert((e as Error)?.message || "Gagal menyimpan berkas")); return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
