import { notFound } from "next/navigation";
import { getMe } from "@/lib/data";
import { rupiah, tgl, bulan } from "@/lib/format";
import { terbilang } from "@/lib/terbilang";
import { Sheet, Kop, Sign } from "@/components/print/PrintBar";

export const metadata = { title: "Invoice" };

export default async function InvoicePrint({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getMe();
  const { data: i } = await supabase.from("invoices")
    .select("*, student:students(full_name, nis, guardian_name, guardian_phone, address, city, learning_mode), plan:fee_plans(name)")
    .eq("id", id).maybeSingle();
  if (!i) notFound();
  const { data: pays } = await supabase.from("payments").select("paid_on, amount, method, reference").eq("invoice_id", id).is("deleted_at", null).order("paid_on");
  const s = i.student as { full_name: string; nis: string | null; guardian_name: string | null; guardian_phone: string | null; address: string | null; city: string | null } | null;
  const sub = Number(i.amount ?? 0), disc = sub * Number(i.discount_pct ?? 0) / 100, extra = Number(i.extra ?? 0), total = Number(i.total ?? 0), paid = Number(i.paid ?? 0);
  const sisa = total - paid;
  return (
    <Sheet>
      <Kop doc="INVOICE" no={i.number} />
      <div className="grid grid-cols-2 gap-6 text-[12.5px]">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#6D91AC]">Ditagihkan kepada</p>
          <p className="mt-1 font-semibold">{s?.guardian_name ?? "Orang tua/wali"}</p>
          <p>Orang tua/wali dari <b>{s?.full_name ?? "-"}</b>{s?.nis ? ` (${s.nis})` : ""}</p>
          {s?.address && <p>{s.address}{s.city ? `, ${s.city}` : ""}</p>}
          {s?.guardian_phone && <p>{s.guardian_phone}</p>}
        </div>
        <div className="text-right">
          <p><span className="text-[#5b6b7a]">Tanggal: </span>{tgl(i.created_at)}</p>
          <p><span className="text-[#5b6b7a]">Periode: </span>{bulan(i.period_month)}</p>
          <p><span className="text-[#5b6b7a]">Jatuh tempo: </span><b>{tgl(i.due_date)}</b></p>
          <p className="mt-2"><span className={`inline-block rounded-full px-3 py-0.5 text-[11px] font-bold ${i.status === "lunas" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{String(i.status).toUpperCase()}</span></p>
        </div>
      </div>
      <table className="mt-6 w-full border-collapse text-[12.5px]">
        <thead><tr className="bg-[#153B59] text-white"><th className="px-3 py-2 text-left">Uraian</th><th className="px-3 py-2 text-right">Jumlah</th></tr></thead>
        <tbody>
          <tr className="border-b border-[#d4dde5]"><td className="px-3 py-2">{i.description ?? "SPP"}{(i.plan as { name: string } | null)?.name ? ` — paket ${(i.plan as { name: string }).name}` : ""} ({bulan(i.period_month)})</td><td className="px-3 py-2 text-right">{rupiah(sub)}</td></tr>
          {disc > 0 && <tr className="border-b border-[#d4dde5]"><td className="px-3 py-2">Potongan {Number(i.discount_pct)}%</td><td className="px-3 py-2 text-right">({rupiah(disc)})</td></tr>}
          {extra > 0 && <tr className="border-b border-[#d4dde5]"><td className="px-3 py-2">Biaya tambahan</td><td className="px-3 py-2 text-right">{rupiah(extra)}</td></tr>}
          <tr className="font-bold"><td className="px-3 py-2 text-right">Total</td><td className="px-3 py-2 text-right">{rupiah(total)}</td></tr>
          {paid > 0 && <tr><td className="px-3 py-1 text-right text-[#5b6b7a]">Sudah dibayar</td><td className="px-3 py-1 text-right text-[#5b6b7a]">({rupiah(paid)})</td></tr>}
          <tr className="bg-[#F5F6F4] text-[14px] font-extrabold text-[#153B59]"><td className="px-3 py-2 text-right">Sisa tagihan</td><td className="px-3 py-2 text-right">{rupiah(Math.max(0, sisa))}</td></tr>
        </tbody>
      </table>
      <p className="mt-2 text-[11px] italic text-[#5b6b7a]">Terbilang: {terbilang(Math.max(0, sisa))}</p>
      {(pays ?? []).length > 0 && (
        <div className="mt-5 text-[11.5px]">
          <p className="font-semibold">Riwayat pembayaran</p>
          <ul>{(pays ?? []).map((p, k) => <li key={k}>{tgl(p.paid_on)} · {rupiah(p.amount)} · {p.method}{p.reference ? ` · ${p.reference}` : ""}</li>)}</ul>
        </div>
      )}
      <div className="mt-6 rounded-lg border border-[#D4DDE5] bg-[#F5F6F4] p-3 text-[11.5px]">
        <p className="font-semibold text-[#153B59]">Cara pembayaran</p>
        <p>Transfer ke rekening resmi Yayasan Cendekia Global Intrapersona sesuai informasi dari bagian keuangan CGI. Cantumkan nomor invoice di berita transfer dan kirim bukti transfer ke admin CGI.</p>
      </div>
      <Sign right={{ role: "Hormat kami, CGI Homeschool", name: "Dimas Ismanto" }} />
    </Sheet>
  );
}
