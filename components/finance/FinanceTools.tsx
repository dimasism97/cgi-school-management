"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { ReceiptText, Calculator } from "lucide-react";
import { ConfirmMorph } from "@/components/glass/ConfirmMorph";
import { useToast } from "@/components/glass/Toast";
import { generateInvoices, computePayroll } from "@/app/(console)/actions";

const thisMonth = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date()).slice(0, 7);
const lastMonth = () => { const d = new Date(`${thisMonth()}-01T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 7); };

export function FinanceTools({ canInvoice, canPayroll }: { canInvoice: boolean; canPayroll: boolean }) {
  const [inv, setInv] = useState(thisMonth());
  const [pay, setPay] = useState(lastMonth());
  const toast = useToast();
  if (!canInvoice && !canPayroll) return null;
  const done = (r: { ok?: string; error?: string } | undefined) => (r?.error ? toast(r.error, "err") : r?.ok && toast(r.ok));
  return (
    <div className="mt-3 grid gap-3 sm:mt-4 sm:gap-4 md:grid-cols-2">
      {canInvoice && (
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }} className="glass rounded-[24px] p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-bold" style={{ fontFamily: "var(--font-display)" }}><ReceiptText size={18} /> Buat tagihan SPP massal</h2>
          <p className="mt-1 text-sm text-[var(--ink-2)]">Satu tagihan untuk setiap siswa aktif yang punya paket tarif. Siswa yang sudah ditagih di periode itu dilewati.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input type="month" value={inv} onChange={(e) => setInv(e.target.value)} className="field !w-auto min-w-[10.5rem] flex-1 sm:!w-44 sm:flex-none" aria-label="Periode tagihan" />
            <ConfirmMorph variant="primary" confirmText="Buat tagihan?" onConfirm={async () => done(await generateInvoices(inv))}>Buat tagihan</ConfirmMorph>
          </div>
        </motion.section>
      )}
      {canPayroll && (
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1], delay: 0.05 }} className="glass rounded-[24px] p-4 sm:p-5">
          <h2 className="flex items-center gap-2 font-bold" style={{ fontFamily: "var(--font-display)" }}><Calculator size={18} /> Hitung honor dari absensi</h2>
          <p className="mt-1 text-sm text-[var(--ink-2)]">Jam mengajar dari sesi berstatus hadir (dan alpa siswa) dikali tarif per jam pendidik. Hasilnya draft; Pimpinan yang menyetujui.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input type="month" value={pay} onChange={(e) => setPay(e.target.value)} className="field !w-auto min-w-[10.5rem] flex-1 sm:!w-44 sm:flex-none" aria-label="Periode honor" />
            <ConfirmMorph variant="gold" confirmText="Hitung ulang?" onConfirm={async () => done(await computePayroll(pay))}>Hitung honor</ConfirmMorph>
          </div>
        </motion.section>
      )}
    </div>
  );
}
