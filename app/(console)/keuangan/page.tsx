import { EmptyLine } from "@/components/data/EmptyState";
import Link from "next/link";
import { getMe } from "@/lib/data";
import { rupiah, bulan, tgl } from "@/lib/format";
import { PageHeader } from "@/components/data/PageHeader";
import { NoAccess } from "@/components/data/NoAccess";
import { Kpi } from "@/components/dash/Widgets";
import { GlassLink } from "@/components/glass/GlassButton";
import { FinanceTools } from "@/components/finance/FinanceTools";
import { ReceiptText, Wallet } from "lucide-react";

export const metadata = { title: "Ringkasan Keuangan" };

type Inv = { id: string; number: string | null; total: number; paid: number; due_date: string | null; status: string; student: { full_name: string } | null };
type Led = { entry_date: string; direction: string; amount: number; category: string | null; approved: boolean };

export default async function Keuangan() {
  const { supabase, perms, profile } = await getMe();
  if (!perms.keuangan?.read && !perms.honor?.read) return <NoAccess title="Keuangan" />;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const since = new Date(`${today.slice(0, 7)}-01T00:00:00Z`); since.setUTCMonth(since.getUTCMonth() - 11);
  const [{ data: inv }, { data: led }, { data: pay }] = await Promise.all([
    perms.keuangan?.read ? supabase.from("invoices").select("id, number, total, paid, due_date, status, student:students(full_name)").in("status", ["belum", "sebagian"]).is("deleted_at", null).order("due_date") : Promise.resolve({ data: [] }),
    perms.keuangan?.read ? supabase.from("cash_ledger").select("entry_date, direction, amount, category, approved").is("deleted_at", null).gte("entry_date", since.toISOString().slice(0, 10)) : Promise.resolve({ data: [] }),
    perms.honor?.read ? supabase.from("payroll").select("id, period_month, status, net, teacher:teachers(full_name)").is("deleted_at", null).order("period_month", { ascending: false }).limit(12) : Promise.resolve({ data: [] }),
  ]);
  const invoices = (inv ?? []) as unknown as Inv[];
  const ledger = (led ?? []) as Led[];
  const out = (i: Inv) => Number(i.total) - Number(i.paid);
  const days = (d: string | null) => (d ? Math.floor((new Date(today).getTime() - new Date(d).getTime()) / 864e5) : -1);
  const buckets = [
    { k: "Belum jatuh tempo", f: (d: number) => d < 0 }, { k: "1–30 hari", f: (d: number) => d >= 0 && d <= 30 },
    { k: "31–60 hari", f: (d: number) => d > 30 && d <= 60 }, { k: "61–90 hari", f: (d: number) => d > 60 && d <= 90 }, { k: "> 90 hari", f: (d: number) => d > 90 },
  ].map((b) => { const xs = invoices.filter((i) => b.f(days(i.due_date))); return { ...b, n: xs.length, sum: xs.reduce((a, i) => a + out(i), 0) }; });
  const receivable = invoices.reduce((a, i) => a + out(i), 0);
  const overdue = buckets.slice(1).reduce((a, b) => a + b.sum, 0);
  const allLedger = perms.keuangan?.read ? (await supabase.from("cash_ledger").select("direction, amount").is("deleted_at", null)).data ?? [] : [];
  const balance = allLedger.reduce((a, r) => a + (r.direction === "masuk" ? 1 : -1) * Number(r.amount), 0);
  const pendingApprovals = ledger.filter((l) => !l.approved).length;

  // monthly P&L (cash basis)
  const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(since); d.setUTCMonth(since.getUTCMonth() + i); return d.toISOString().slice(0, 7); });
  const cats = [...new Set(ledger.filter((l) => l.direction === "keluar").map((l) => l.category ?? "Lainnya"))].sort();
  const sum = (m: string, dir: string, cat?: string) => ledger.filter((l) => l.entry_date.startsWith(m) && l.direction === dir && (!cat || (l.category ?? "Lainnya") === cat)).reduce((a, l) => a + Number(l.amount), 0);
  const active = months.filter((m) => sum(m, "masuk") || sum(m, "keluar"));
  const shown = active.length ? months.slice(months.indexOf(active[0])) : months.slice(-3);

  return (
    <div>
      <PageHeader title="Ringkasan Keuangan" subtitle="Piutang, arus kas, laba-rugi bulanan (basis kas), tagihan & honor otomatis" icon="PieChart">
        {perms.keuangan?.read && <GlassLink href="/tagihan"><ReceiptText size={16} /> Tagihan</GlassLink>}
        {perms.keuangan?.read && <GlassLink href="/kas"><Wallet size={16} /> Buku kas</GlassLink>}
      </PageHeader>
      {perms.keuangan?.read && (
        <div className="sp-cards grid-cols-2 lg:grid-cols-4">
          <Kpi i={0} label="Piutang" value={receivable} money icon="ReceiptText" href="/tagihan" hint={`${invoices.length} tagihan terbuka`} />
          <Kpi i={1} label="Lewat jatuh tempo" value={overdue} money icon="AlarmClock" tone={overdue > 0 ? "red" : "green"} />
          <Kpi i={2} label="Saldo kas & bank" value={balance} money icon="Landmark" href="/kas" tone="gold" />
          <Kpi i={3} label="Menunggu approval" value={pendingApprovals} icon="ShieldCheck" href="/kas?f_approved=false" tone={pendingApprovals ? "red" : "green"} hint={profile.role === "pimpinan" ? "Anda yang menyetujui" : "Disetujui Pimpinan"} />
        </div>
      )}

      <FinanceTools canInvoice={!!perms.keuangan?.write} canPayroll={!!perms.honor?.write} />

      {perms.keuangan?.read && (
        <section className="sec mt-[var(--sp-sec)]">
        <div className="sec-head"><h2 className="sec-title">Piutang & laba-rugi</h2></div>
        <div className="sp-cols xl:grid-cols-3">
          <section className="card glass">
            <div className="card-head"><h3 className="card-title">Umur piutang</h3></div>
            <ul className="space-y-3">
              {buckets.map((b, i) => (
                <li key={b.k} className="text-sm">
                  <div className="flex justify-between"><span>{b.k} <span className="text-[var(--ink-2)]">({b.n})</span></span><b className="tabular-nums">{rupiah(b.sum)}</b></div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--line)]">
                    <div className={`h-full rounded-full ${i === 0 ? "bg-sky-500" : i === 1 ? "bg-amber-400" : "bg-red-500"}`} style={{ width: `${receivable ? (b.sum / receivable) * 100 : 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <h4 className="mt-[var(--sp-part)] text-sm font-semibold">Tagihan tertua</h4>
            <ul className="mt-[var(--sp-item)] divide-y divide-[var(--line)] text-sm">
              {invoices.slice(0, 6).map((i) => (
                <li key={i.id}><Link href={`/tagihan/${i.id}`} className="flex justify-between gap-2 py-1.5 hover:underline">
                  <span className="truncate">{i.student?.full_name ?? "-"} <span className="text-[var(--ink-2)]">· {tgl(i.due_date)}</span></span><span className="tabular-nums">{rupiah(out(i))}</span>
                </Link></li>
              ))}
              {!invoices.length && <li className="pt-[var(--sp-item)]"><EmptyLine text="Tidak ada tagihan yang menunggu dibayar." action={perms.keuangan.write ? { label: "Buat tagihan bulan ini", icon: "ReceiptText", href: "#bulanan" } : null} /></li>}
            </ul>
          </section>
          <section className="card glass xl:col-span-2">
            <div className="card-head">
              <h3 className="card-title">Laba-rugi bulanan (basis kas)</h3>
              <a className="btn btn-sm" href={`/api/export/pl`} download>Ekspor Excel</a>
            </div>
            <div className="scroll-thin overflow-x-auto">
              <table className="tbl min-w-[560px] text-sm">
                <thead><tr><th>Pos</th>{shown.map((m) => <th key={m} className="text-right">{bulan(m)}</th>)}</tr></thead>
                <tbody>
                  <tr className="font-semibold"><td>Pemasukan</td>{shown.map((m) => <td key={m} className="text-right tabular-nums text-emerald-700 dark:text-emerald-400">{rupiah(sum(m, "masuk"))}</td>)}</tr>
                  {cats.map((c) => <tr key={c}><td className="pl-5 text-[var(--ink-2)]">{c}</td>{shown.map((m) => <td key={m} className="text-right tabular-nums">{sum(m, "keluar", c) ? rupiah(sum(m, "keluar", c)) : "–"}</td>)}</tr>)}
                  <tr className="font-semibold"><td>Total pengeluaran</td>{shown.map((m) => <td key={m} className="text-right tabular-nums text-red-700 dark:text-red-400">{rupiah(sum(m, "keluar"))}</td>)}</tr>
                  <tr className="border-t-2 border-[var(--line)] font-bold"><td>Laba / (rugi)</td>{shown.map((m) => { const v = sum(m, "masuk") - sum(m, "keluar"); return <td key={m} className={`text-right tabular-nums ${v < 0 ? "text-red-700 dark:text-red-400" : ""}`}>{v < 0 ? `(${rupiah(-v)})` : rupiah(v)}</td>; })}</tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
        </section>
      )}

      {perms.honor?.read && (
        <section id="honor" className="sec mt-[var(--sp-sec)] scroll-mt-24">
          <div className="sec-head"><h2 className="sec-title">Honor pendidik terbaru</h2><Link href="/honor" className="text-sm">Semua →</Link></div>
          <div className="sec-body glass"><ul className="-my-[var(--sp-row)] divide-y divide-[var(--line)] text-sm">
            {((pay ?? []) as unknown as { id: string; period_month: string; status: string; net: number; teacher: { full_name: string } | null }[]).map((p) => (
              <li key={p.id}><Link href={`/honor/${p.id}`} className="flex items-center justify-between gap-2 py-[var(--sp-row)] hover:underline">
                <span>{p.teacher?.full_name ?? "-"} <span className="text-[var(--ink-2)]">· {bulan(p.period_month)}</span></span>
                <span className="flex items-center gap-2"><span className={`chip chip-${p.status === "draft" ? "amber" : "green"}`}>{p.status}</span><b className="tabular-nums">{rupiah(p.net)}</b></span>
              </Link></li>
            ))}
            {!(pay ?? []).length && <li className="py-[var(--sp-row)]"><EmptyLine text="Belum ada honor yang dihitung. Sesi yang sudah diabsen bisa langsung dijadikan slip." action={perms.honor.write ? { label: "Hitung honor", icon: "HandCoins", href: "#bulanan" } : null} /></li>}
          </ul></div>
        </section>
      )}
    </div>
  );
}
