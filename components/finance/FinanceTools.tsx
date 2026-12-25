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
    <section id="bulanan" className="sec mt-[var(--sp-sec)] scroll-mt-24">
    <div className="sec-head"><h2 className="sec-title">Proses bulanan</h2></div>
    <div className="sp-cols md:grid-cols-2">
      {canInvoice && (
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1] }} className="card glass">
          <div className="card-head"><h3 className="card-title"><ReceiptText size={18} /> Tagihan SPP semua siswa</h3></div>
          <p className="text-sm text-[var(--ink-2)]">Satu tagihan untuk setiap siswa aktif yang punya paket tarif. Siswa yang sudah ditagih di periode itu dilewati.</p>
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-[var(--sp-head)]">
            <input type="month" value={inv} onChange={(e) => setInv(e.target.value)} className="field !w-auto min-w-[10.5rem] flex-1 sm:!w-44 sm:flex-none" aria-label="Periode tagihan" />
            <ConfirmMorph variant="primary" confirmText="Buat tagihan?" onConfirm={async () => done(await generateInvoices(inv))}>Buat tagihan</ConfirmMorph>
          </div>
        </motion.section>
      )}
      {canPayroll && (
        <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1], delay: 0.05 }} className="card glass">
          <div className="card-head"><h3 className="card-title"><Calculator size={18} /> Honor dari absensi</h3></div>
          <p className="text-sm text-[var(--ink-2)]">Jam mengajar dari sesi berstatus hadir (dan alpa siswa) dikali tarif per jam pendidik. Hasilnya draft; Pimpinan yang menyetujui.</p>
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-[var(--sp-head)]">
            <input type="month" value={pay} onChange={(e) => setPay(e.target.value)} className="field !w-auto min-w-[10.5rem] flex-1 sm:!w-44 sm:flex-none" aria-label="Periode honor" />
            <ConfirmMorph variant="gold" confirmText="Hitung ulang?" onConfirm={async () => done(await computePayroll(pay))}>Hitung honor</ConfirmMorph>
          </div>
        </motion.section>
      )}
    </div>
    </section>
  );
}
