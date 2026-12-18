"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { motion } from "motion/react";
import { Pencil, Trash2, UserCheck, Wand2, BadgeCheck, Printer, Wallet, CheckCircle2 } from "lucide-react";
import { ConfirmMorph } from "@/components/glass/ConfirmMorph";
import { GlassLink } from "@/components/glass/GlassButton";
import { useToast } from "@/components/glass/Toast";
import { deleteRecord, convertLead, quickUpdate, autofillReport, finalizeReport } from "@/app/(console)/actions";

type Flags = { canWrite: boolean; isPimpinan: boolean; row: Record<string, unknown> };

export function RecordActions({ resKey, id, flags }: { resKey: string; id: string; flags: Flags }) {
  const router = useRouter();
  const toast = useToast();
  const [, start] = useTransition();
  const run = async (p: Promise<{ error?: string; ok?: string } | undefined | void>) => {
    const r = await p;
    if (r && "error" in r && r.error) toast(r.error, "err");
    else { if (r && "ok" in r && r.ok) toast(r.ok); start(() => router.refresh()); }
  };
  const { row, canWrite, isPimpinan } = flags;
  const sisa = Number(row.total ?? 0) - Number(row.paid ?? 0);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {resKey === "ppdb" && canWrite && !row.student_id && (
        <ConfirmMorph variant="gold" confirmText="Jadikan siswa" onConfirm={() => run(convertLead(id))}><UserCheck size={16} /> Jadikan siswa</ConfirmMorph>
      )}
      {resKey === "tagihan" && (
        <>
          <GlassLink href={`/cetak/invoice/${id}`} target="_blank"><Printer size={16} /> Invoice</GlassLink>
          {canWrite && sisa > 0 && row.status !== "batal" && (
            <GlassLink variant="gold" href={`/pembayaran/new?invoice_id=${id}&amount=${sisa}&_return=/tagihan/${id}`}><Wallet size={16} /> Catat pembayaran</GlassLink>
          )}
        </>
      )}
      {resKey === "pembayaran" && <GlassLink href={`/cetak/kuitansi/${id}`} target="_blank"><Printer size={16} /> Kuitansi</GlassLink>}
      {resKey === "laporan" && (
        <>
          {canWrite && <ConfirmMorph variant="primary" confirmText="Isi ulang otomatis" onConfirm={() => run(autofillReport(id))}><Wand2 size={16} /> Isi otomatis</ConfirmMorph>}
          {canWrite && row.status === "draft" && <ConfirmMorph variant="gold" confirmText="Finalkan" onConfirm={() => run(finalizeReport(id))}><BadgeCheck size={16} /> Finalkan</ConfirmMorph>}
          <GlassLink href={`/cetak/laporan/${id}`} target="_blank"><Printer size={16} /> Cetak / PDF</GlassLink>
        </>
      )}
      {resKey === "kas" && isPimpinan && !row.payment_id && (
        <ConfirmMorph variant={row.approved ? "danger" : "gold"} confirmText={row.approved ? "Batalkan persetujuan" : "Setujui"} onConfirm={() => run(quickUpdate("kas", id, { approved: !row.approved }))}>
          <CheckCircle2 size={16} /> {row.approved ? "Batalkan persetujuan" : "Setujui transaksi"}
        </ConfirmMorph>
      )}
      {resKey === "honor" && isPimpinan && row.status !== "dibayar" && (
        <ConfirmMorph variant="gold" confirmText={row.status === "draft" ? "Setujui honor" : "Tandai dibayar"}
          onConfirm={() => run(quickUpdate("honor", id, row.status === "draft" ? { status: "disetujui" } : { status: "dibayar", paid_on: new Date().toISOString().slice(0, 10) }))}>
          <BadgeCheck size={16} /> {row.status === "draft" ? "Setujui" : "Tandai dibayar"}
        </ConfirmMorph>
      )}
      {canWrite && <GlassLink href={`/${resKey}/${id}/edit`} variant="primary"><Pencil size={16} /> Edit</GlassLink>}
      {canWrite && <ConfirmMorph confirmText="Hapus" onConfirm={() => run(deleteRecord(resKey, id))}><Trash2 size={16} /> Hapus</ConfirmMorph>}
    </div>
  );
}

const ATT = [["hadir", "Hadir"], ["izin", "Izin"], ["sakit", "Sakit"], ["alpa", "Alpa"], ["batal_pendidik", "Batal pendidik"]] as const;
export function AttendanceBar({ id, value, canWrite }: { id: string; value: string | null; canWrite: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const set = async (v: string) => {
    const patch: Record<string, unknown> = { attendance: v, status: v === "batal_pendidik" ? "batal" : "selesai" };
    const r = await quickUpdate("jadwal", id, patch);
    if (r?.error) toast(r.error, "err"); else { toast("Absensi tersimpan"); router.refresh(); }
  };
  return (
    <div className="glass flex flex-wrap items-center gap-1.5 rounded-full p-1.5">
      <span className="px-3 text-xs font-semibold text-[var(--ink-2)]">Absensi cepat</span>
      {ATT.map(([v, l]) => (
        <motion.button key={v} disabled={!canWrite} whileTap={{ scale: 0.9 }} onClick={() => set(v)}
          className={`btn btn-sm ${value === v ? (v === "hadir" ? "btn-primary" : v === "alpa" || v === "batal_pendidik" ? "btn-danger" : "btn-gold") : ""}`}>{l}</motion.button>
      ))}
    </div>
  );
}
