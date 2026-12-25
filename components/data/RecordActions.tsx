"use client";
import { askConfirm, UNDO_HINT } from "@/components/glass/Confirm";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { motion } from "motion/react";
import { Pencil, Trash2, UserCheck, Wand2, BadgeCheck, Printer, Wallet, CheckCircle2, CopyPlus, Link2 } from "lucide-react";
import { ConfirmMorph } from "@/components/glass/ConfirmMorph";
import { GlassButton, GlassLink } from "@/components/glass/GlassButton";
import { useToast } from "@/components/glass/Toast";
import { softDelete, restoreRecord, convertLead, quickUpdate, autofillReport, finalizeReport } from "@/app/(console)/actions";
import { HoldMenu } from "@/components/glass/HoldMenu";
import { RES } from "@/lib/resources";

/** Fields that must stay unique are left out when duplicating. */
const UNIQUE = new Set(["nis", "number", "code", "ref_no", "series_id", "student_id_converted"]);

/** /res/new?… prefilled from an existing row ("Duplikat"). */
export function duplicateHref(resKey: string, row: Record<string, unknown>) {
  const res = RES[resKey];
  const p = new URLSearchParams();
  for (const f of res.fields) {
    if (f.type === "readonly" || f.hideInForm || UNIQUE.has(f.name)) continue;
    const v = row[f.name];
    if (v === null || v === undefined || v === "") continue;
    let s: string;
    if (f.type === "datetime") { const d = new Date(String(v)); if (isNaN(d.getTime())) continue; s = new Date(d.getTime() + 7 * 36e5).toISOString().slice(0, 16); }
    else if (f.type === "date") s = String(v).slice(0, 10);
    else s = String(v);
    if (s.length > 400) continue;
    p.set(f.name, s);
  }
  return `/${resKey}/new?${p.toString()}`;
}

/** Name shown in questions about a record ("Hapus siswa “Citra”?"). */
export const nameOf = (resKey: string, row: Record<string, unknown>) => { const v = row[RES[resKey]?.titleField ?? ""]; return typeof v === "string" && !/^\d{4}-\d\d-\d\dT/.test(v) ? v : undefined; };

/** Asks first, then soft-deletes with an "Urungkan" toast; returns true when deleted. */
export function useUndoDelete() {
  const toast = useToast();
  const router = useRouter();
  return async (resKey: string, id: string, after?: () => void, name?: string) => {
    const what = (RES[resKey]?.singular ?? "data").toLowerCase();
    if (!(await askConfirm({ title: name ? `Hapus ${what} “${name}”?` : `Hapus ${what} ini?`, message: UNDO_HINT }))) return false;
    const r = await softDelete(resKey, id);
    if (r.error) { toast(r.error, "err"); return false; }
    toast(r.ok!, "ok", { action: { label: "Urungkan", onClick: async () => {
      const u = await restoreRecord(resKey, id);
      if (u.error) toast(u.error, "err"); else { toast(u.ok!); router.refresh(); }
    } } });
    after?.();
    return true;
  };
}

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
  const undoDelete = useUndoDelete();
  const copyLink = () => navigator.clipboard.writeText(`${location.origin}/${resKey}/${id}`).then(() => toast("Tautan disalin"));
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
          {canWrite && row.status === "draft" && <ConfirmMorph variant="primary" confirmText="Isi ulang otomatis" onConfirm={() => run(autofillReport(id))}><Wand2 size={16} /> Isi otomatis</ConfirmMorph>}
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
      {/* phones get Edit / Hapus in the bottom action bar (DetailBar) */}
      <span className="hidden lg:contents">
      {canWrite && (
        <HoldMenu title="Pilihan lain" items={[
          { label: "Duplikat", sub: "Buat data baru dengan isian yang sama", icon: CopyPlus, href: duplicateHref(resKey, row) },
          { label: "Salin tautan", icon: Link2, onSelect: copyLink },
          { label: "Cetak halaman", icon: Printer, onSelect: () => window.print() },
        ]}>
          <GlassLink href={`/${resKey}/${id}/edit`} variant="primary" title="Edit (E) · tahan untuk pilihan lain"><Pencil size={16} /> Edit</GlassLink>
        </HoldMenu>
      )}
      {canWrite && <GlassButton onClick={() => undoDelete(resKey, id, () => router.push(`/${resKey}`), nameOf(resKey, row))} className="text-red-700 dark:text-red-300"><Trash2 size={16} /> Hapus</GlassButton>}
      </span>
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
    <div className="glass flex flex-wrap items-center gap-1.5 rounded-[26px] p-1.5">
      <span className="px-3 text-xs font-semibold text-[var(--ink-2)]">Absensi cepat</span>
      {ATT.map(([v, l]) => (
        <motion.button key={v} disabled={!canWrite} whileTap={{ scale: 0.9 }} onClick={() => set(v)}
          className={`btn btn-sm ${value === v ? (v === "hadir" ? "btn-primary" : v === "alpa" || v === "batal_pendidik" ? "btn-danger" : "btn-gold") : ""}`}>{l}</motion.button>
      ))}
    </div>
  );
}
