"use client";
import { Workbook, type WorkbookInstance } from "@fortune-sheet/react";
import "@fortune-sheet/react/dist/index.css";
import { useRef, useState } from "react";
import { FileDown, Upload, Printer } from "lucide-react";
import { sheetsToXlsx, xlsxToSheets, download, type FSheet } from "@/lib/office/xlsx";
import { useToast } from "@/components/glass/Toast";
import { track } from "@/lib/track";

export function SheetEditor({ title, initial, editable, onChange }: { title: string; initial: FSheet[]; editable: boolean; onChange: (c: FSheet[]) => void }) {
  const ref = useRef<WorkbookInstance>(null);
  const file = useRef<HTMLInputElement>(null);
  const [data, setData] = useState<FSheet[]>(() => initial.map((s, i) => ({ ...s, order: s.order ?? i, status: i === 0 ? 1 : 0 })));
  const [key, setKey] = useState(0);
  const first = useRef(true);
  const toast = useToast();

  const current = (): FSheet[] => {
    const all = (ref.current?.getAllSheets() ?? data) as unknown as FSheet[];
    return all.map((s) => ({ name: s.name, order: s.order, config: s.config, celldata: s.data ? (ref.current?.dataToCelldata(s.data as never) as FSheet["celldata"]) : s.celldata }));
  };

  const exportXlsx = async () => {
    try { download(await sheetsToXlsx(current()), `${title || "spreadsheet"}.xlsx`); track("export", { res: "dokumen", id: location.pathname.split("/")[2], format: "xlsx" }); }
    catch (e) { toast(`Ekspor gagal: ${(e as Error).message}`, "err"); }
  };
  const importXlsx = async (f: File) => {
    try {
      const sheets = await xlsxToSheets(await f.arrayBuffer());
      const withStatus = sheets.map((s, i) => ({ ...s, status: i === 0 ? 1 : 0 }));
      setData(withStatus); setKey((k) => k + 1); onChange(withStatus);
      toast(`${sheets.length} sheet diimpor dari ${f.name}`);
    } catch (e) { toast(`Gagal membaca file: ${(e as Error).message}`, "err"); }
  };

  return (
    <div>
      <div className="mb-3 flex flex-wrap justify-end gap-2">
        {editable && <button className="btn btn-sm" onClick={() => file.current?.click()}><Upload size={14} /> Impor .xlsx</button>}
        <button className="btn btn-sm" onClick={exportXlsx}><FileDown size={14} /> Ekspor .xlsx</button>
        <button className="btn btn-sm" onClick={() => window.print()}><Printer size={14} /> Cetak</button>
        <input ref={file} type="file" accept=".xlsx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) importXlsx(f); e.target.value = ""; }} />
      </div>
      <div className="glass sheet-host overflow-hidden rounded-[24px]" style={{ height: "72vh" }}>
        <Workbook key={key} ref={ref} data={data as never} lang="en" allowEdit={editable} showFormulaBar
          onChange={() => {
            if (first.current) { first.current = false; return; }
            if (editable) onChange(current());
          }} />
      </div>
    </div>
  );
}
