import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity-log";

export const runtime = "nodejs";

export async function GET() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const user = claims?.claims?.sub ? { id: claims.claims.sub } : null;
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { data, error } = await supabase.from("cash_ledger").select("entry_date, direction, amount, category").is("deleted_at", null).order("entry_date");
  if (error) return new Response(error.message, { status: 403 });
  const rows = data ?? [];
  const months = [...new Set(rows.map((r) => r.entry_date.slice(0, 7)))].sort().slice(-12);
  const cats = [...new Set(rows.filter((r) => r.direction === "keluar").map((r) => r.category ?? "Lainnya"))].sort();

  const wb = new ExcelJS.Workbook();
  wb.creator = "CGI School Management System";
  const ws = wb.addWorksheet("Laba-Rugi");
  const navy = "FF153B59";
  ws.addRow(["CGI Homeschool — Laporan Laba-Rugi Bulanan (basis kas)"]).font = { bold: true, size: 14, color: { argb: navy }, name: "Arial" };
  ws.addRow([`Dicetak ${new Date().toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" })}`]).font = { italic: true, size: 9, name: "Arial" };
  ws.addRow([]);
  const head = ws.addRow(["Pos", ...months]);
  head.eachCell((c) => { c.font = { bold: true, color: { argb: "FFFFFFFF" }, name: "Arial" }; c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: navy } }; });
  const sum = (m: string, dir: string, cat?: string) => rows.filter((r) => r.entry_date.startsWith(m) && r.direction === dir && (!cat || (r.category ?? "Lainnya") === cat)).reduce((a, r) => a + Number(r.amount), 0);
  const income = ws.addRow(["Pemasukan", ...months.map((m) => sum(m, "masuk"))]);
  income.font = { bold: true, name: "Arial" };
  const firstCat = ws.rowCount + 1;
  cats.forEach((c) => ws.addRow([`   ${c}`, ...months.map((m) => sum(m, "keluar", c))]));
  const lastCat = ws.rowCount;
  const col = (i: number) => ws.getColumn(i + 2).letter;
  const tot = ws.addRow(["Total pengeluaran", ...months.map((_, i) => (cats.length ? { formula: `SUM(${col(i)}${firstCat}:${col(i)}${lastCat})` } : 0))]);
  tot.font = { bold: true, name: "Arial" };
  const pl = ws.addRow(["Laba / (rugi)", ...months.map((_, i) => ({ formula: `${col(i)}${income.number}-${col(i)}${tot.number}` }))]);
  pl.font = { bold: true, name: "Arial" };
  pl.eachCell((c, n) => { if (n > 1) c.border = { top: { style: "double" } }; });
  ws.getColumn(1).width = 34;
  months.forEach((_, i) => { const c = ws.getColumn(i + 2); c.width = 16; c.numFmt = '"Rp"#,##0;("Rp"#,##0);-'; });
  ws.eachRow((r) => r.eachCell((c) => { if (!c.font?.name) c.font = { ...(c.font ?? {}), name: "Arial" }; }));
  ws.views = [{ state: "frozen", xSplit: 1, ySplit: 4 }];

  const [buf] = await Promise.all([wb.xlsx.writeBuffer(), logActivity(supabase, "export", { res: "keuangan", format: "xlsx", name: "Laba-Rugi" })]);
  return new Response(buf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Laba-Rugi CGI ${new Date().toISOString().slice(0, 10)}.xlsx"`,
    },
  });
}
