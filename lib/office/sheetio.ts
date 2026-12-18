// Browser-side helpers to read any spreadsheet-like file (xlsx, csv, tsv) into a string matrix, and to write .xlsx.
import type ExcelJSType from "exceljs";

async function exceljs(): Promise<typeof ExcelJSType> {
  const m = await import("exceljs");
  return (m.default ?? m) as typeof ExcelJSType;
}

const iso = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return iso(v);
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if ("result" in o) return cellText(o.result);
    if ("richText" in o) return (o.richText as { text: string }[]).map((t) => t.text).join("");
    if ("text" in o) return String(o.text);
    if ("error" in o) return "";
  }
  return String(v).trim();
}

export type Book = { sheets: { name: string; rows: string[][] }[] };

export async function readBook(file: File): Promise<Book> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xls") && !name.endsWith(".xlsx")) throw new Error("Format .xls lama belum didukung. Buka di Excel lalu Simpan Sebagai .xlsx atau .csv.");
  if (/\.(csv|tsv|txt)$/.test(name)) {
    const Papa = (await import("papaparse")).default;
    const text = await file.text();
    const r = Papa.parse<string[]>(text.replace(/^\ufeff/, ""), { skipEmptyLines: "greedy", delimiter: name.endsWith(".tsv") ? "\t" : "" });
    return { sheets: [{ name: "CSV", rows: r.data.map((row) => row.map((c) => String(c ?? "").trim())) }] };
  }
  const ExcelJS = await exceljs();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const sheets: Book["sheets"] = [];
  wb.eachSheet((ws) => {
    const rows: string[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const arr: string[] = [];
      row.eachCell({ includeEmpty: true }, (c, col) => { arr[col - 1] = cellText(c.value); });
      rows.push(Array.from(arr, (x) => x ?? ""));
    });
    if (rows.length) sheets.push({ name: ws.name, rows });
  });
  if (!sheets.length) throw new Error("File tidak berisi data.");
  return { sheets };
}

export async function writeXlsx(sheets: { name: string; header: string[]; rows: (string | number | Date | null)[][]; widths?: number[]; note?: string }[]): Promise<Blob> {
  const ExcelJS = await exceljs();
  const wb = new ExcelJS.Workbook();
  wb.creator = "CGI School Management System";
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.slice(0, 31));
    const head = ws.addRow(s.header);
    head.eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" }, name: "Arial", size: 10 };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF153B59" } };
      c.alignment = { vertical: "middle", wrapText: true };
    });
    head.height = 30;
    s.rows.forEach((r) => {
      const row = ws.addRow(r.map((v) => (v === null || v === undefined ? "" : v)));
      row.eachCell((c) => { c.font = { name: "Arial", size: 10 }; if (c.value instanceof Date) c.numFmt = "dd/mm/yyyy"; });
    });
    s.header.forEach((h, i) => (ws.getColumn(i + 1).width = s.widths?.[i] ?? Math.min(40, Math.max(12, h.length + 4))));
    ws.views = [{ state: "frozen", ySplit: 1 }];
    if (s.note) { ws.getCell(1, s.header.length + 2).value = s.note; ws.getCell(1, s.header.length + 2).font = { italic: true, color: { argb: "FF9A6F24" }, name: "Arial", size: 9 }; }
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

const MON: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };

/** dd/mm/yyyy, d-m-yy, yyyy-mm-dd, 12 Mar 2016, Excel serial → yyyy-mm-dd (or null if unreadable) */
export function parseDate(s: string): string | null {
  const t = s.trim();
  if (!t) return null;
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) { const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]); return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`; }
  m = t.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{4})$/);
  if (m && MON[m[2].toLowerCase()]) return `${m[3]}-${String(MON[m[2].toLowerCase()]).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  if (/^\d{5}(\.\d+)?$/.test(t)) { const d = new Date(Date.UTC(1899, 11, 30) + Number(t) * 864e5); return iso(d); }
  return null;
}

export const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
