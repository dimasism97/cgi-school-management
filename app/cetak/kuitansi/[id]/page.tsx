import { notFound } from "next/navigation";
import { getMe } from "@/lib/data";
import { rupiah, tgl, bulan } from "@/lib/format";
import { terbilang } from "@/lib/terbilang";
import { Sheet, Kop, Sign } from "@/components/print/PrintBar";

export const metadata = { title: "Kuitansi" };

const METHOD: Record<string, string> = { transfer: "Transfer bank", tunai: "Tunai", qris: "QRIS", lainnya: "Lainnya" };

export default async function KuitansiPrint({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getMe();
  const { data: p } = await supabase.from("payments")
    .select("*, invoice:invoices(number, description, period_month, total, paid, status, student:students(full_name, nis, guardian_name))")
    .eq("id", id).maybeSingle();
  if (!p) notFound();
  const inv = p.invoice as { number: string | null; description: string | null; period_month: string | null; total: number; paid: number; status: string; student: { full_name: string; nis: string | null; guardian_name: string | null } | null } | null;
  const no = `KW/${inv?.number?.replace(/^INV\//, "") ?? String(p.id).slice(0, 8).toUpperCase()}`;
  return (
    <Sheet>
      <Kop doc="KUITANSI" no={no} />
      <table className="w-full text-[13px]">
        <tbody>
          {[
            ["Telah diterima dari", inv?.student?.guardian_name ?? "Orang tua/wali"],
            ["Untuk pembayaran", `${inv?.description ?? "SPP"} ${inv?.period_month ? bulan(inv.period_month) : ""} — ${inv?.student?.full_name ?? ""}${inv?.student?.nis ? ` (${inv.student.nis})` : ""}`],
            ["Nomor invoice", inv?.number ?? "-"],
            ["Tanggal bayar", tgl(p.paid_on)],
            ["Metode", `${METHOD[p.method as string] ?? p.method}${p.reference ? ` · ref. ${p.reference}` : ""}`],
          ].map(([k, v]) => (
            <tr key={k} className="border-b border-dashed border-[#D4DDE5]"><td className="w-44 py-2 text-[#5b6b7a]">{k}</td><td className="py-2 font-medium">{v}</td></tr>
          ))}
        </tbody>
      </table>
      <div className="mt-6 flex items-center justify-between gap-6 rounded-xl border-2 border-[#CF9D46] bg-[#CF9D46]/10 px-5 py-4">
        <div><p className="text-[10px] font-semibold uppercase tracking-wider text-[#9A6F24]">Jumlah</p><p className="text-[26px] font-extrabold text-[#153B59]" style={{ fontFamily: "var(--font-display)" }}>{rupiah(p.amount)}</p></div>
        <p className="max-w-[60%] text-right text-[12px] italic">{terbilang(Number(p.amount))}</p>
      </div>
      {inv && <p className="mt-3 text-[11.5px] text-[#5b6b7a]">Status invoice setelah pembayaran ini: <b>{inv.status}</b> · sisa {rupiah(Math.max(0, Number(inv.total) - Number(inv.paid)))}</p>}
      <Sign right={{ role: `Jakarta, ${tgl(p.paid_on)}`, name: "Dimas Ismanto" }} />
    </Sheet>
  );
}
