import Link from "next/link";
import { tgl, jam } from "@/lib/format";
import { PageHeader } from "@/components/data/PageHeader";
import { Split } from "@/components/dash/Widgets";
import { PeriodBar } from "@/components/summary/PeriodBar";
import { NotesCard } from "@/components/summary/NotesCard";
import { Card, Stat, BarList, MiniTrend, Table, Pills, Empty, Sub, Money } from "@/components/summary/Parts";
import {
  summaryText, trendLabel, rp, num, MODE_LABEL, ATT_LABEL, STAGE_LABEL, GROWTH_LABEL,
  type Period, type Summary, type TrendRow, type Notes,
} from "@/lib/summary";


const short = (n: number) => (n >= 1e9 ? `${num(n / 1e9, 1)} M` : n >= 1e6 ? `${num(n / 1e6, 1)} jt` : n >= 1e3 ? `${num(n / 1e3, 0)} rb` : num(n));

/** the management dashboard for one period (data comes from loadSummary) */
export function SummaryView({ period, prevPeriod, s, prev, trend, trendUnit, notes, notesBy, canEdit, error }: {
  period: Period; prevPeriod: Period; s: Summary; prev: Summary; trend: TrendRow[]; trendUnit: "minggu" | "bulan"; notes: Notes | null; notesBy: string | null; canEdit: boolean; error: string | null;
}) {
  const { siswa, jadwal, keuangan: k, honor, ppdb, akademik: ak, ujian, insiden, lc_day, keluhan, mutu } = s;
  const p = prev;

  const sections: [string, string][] = [
    ["tren", "Tren"], ["catatan", "Catatan"],
    ...(siswa || ppdb ? [["siswa", "Siswa & PPDB"] as [string, string]] : []),
    ...(jadwal ? [["kehadiran", "Kehadiran"] as [string, string]] : []),
    ...(ak || ujian ? [["akademik", "Akademik"] as [string, string]] : []),
    ...(k || honor ? [["keuangan", "Keuangan"] as [string, string]] : []),
    ...(insiden ? [["insiden", "Insiden"] as [string, string]] : []),
    ...(keluhan ? [["keluhan", "Keluhan"] as [string, string]] : []),
  ];
  const tr = trend.map((t) => ({ ...t, label: trendLabel(trendUnit, t.from) }));
  const hasTrend = tr.length > 0 && Object.keys(tr[0]).some((x) => !["from", "to", "label"].includes(x));
  const collectPct = k && k.invoiced ? Math.round((k.collected / k.invoiced) * 100) : null;
  const att = jadwal?.attendance ?? {};
  const attOrdered = Object.fromEntries(["hadir", "izin", "sakit", "alpa", "belum"].filter((x) => att[x]).map((x) => [x, att[x]]));
  const nothing = !siswa && !jadwal && !k && !ppdb && !ak && !insiden && !keluhan;

  return (
    <div>
      <PageHeader title="Laporan Ringkasan" context={period.label} subtitle={`${period.label} · dibanding ${prevPeriod.short}`} icon="ClipboardList" />
      <PeriodBar period={period} text={summaryText(period, s, notes)} sections={sections} />
      {error && <p className="mb-[var(--sp-head)] rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">Ringkasan gagal dimuat: {error}</p>}
      {nothing && !error && <Card title="Tidak ada data"><Empty text="Peran Anda belum punya akses ke modul yang dirangkum di sini." /></Card>}

      {/* headline numbers with change vs the previous period */}
      <div className="sp-cards grid-cols-2 md:grid-cols-4 [&>*]:min-w-0">
        {siswa && <Stat big label="Siswa aktif" value={num(siswa.active)} now={siswa.new} before={p.siswa?.new} hint={siswa.new ? `+${siswa.new} siswa baru` : "Tidak ada siswa baru"} href="/siswa?f_status=aktif" />}
        {jadwal && <Stat big label="Sesi belajar" value={num(jadwal.total)} now={jadwal.total} before={p.jadwal?.total} hint={`${num(jadwal.hours, 1)} jam`} href="/kalender" />}
        {jadwal && <Stat big label="Kehadiran" value={jadwal.rate == null ? "–" : `${num(jadwal.rate, 1)}%`} now={jadwal.rate} before={p.jadwal?.rate} hint={`${att.alpa ?? 0} alpa · ${att.belum ?? 0} belum diabsen`} href="/jadwal?f_attendance=alpa" />}
        {k && <Stat big label="Kas masuk" value={<Money n={k.cash_in} />} now={k.cash_in} before={p.keuangan?.cash_in} hint={`keluar ${rp(k.cash_out)}`} href="/kas" />}
        {k && <Stat big label="Piutang" value={<Money n={k.receivable} />} hint={k.overdue ? <span className="text-red-600 dark:text-red-400">{rp(k.overdue)} lewat jatuh tempo</span> : "Tidak ada yang lewat"} href="/tagihan?f_status=belum" />}
        {ppdb && <Stat big label="Pendaftar baru" value={num(ppdb.new)} now={ppdb.new} before={p.ppdb?.new} hint={`${ppdb.converted} jadi siswa · ${ppdb.followups_due} perlu follow-up`} href="/papan-ppdb" />}
        {keluhan && <Stat big label="Keluhan" value={num(keluhan.received)} now={keluhan.received} before={p.keluhan?.received} good="down" hint={`${keluhan.open_now} masih terbuka`} href="/keluhan" />}
        {insiden && <Stat big label="Insiden" value={num(insiden.total)} now={insiden.total} before={p.insiden?.total} good="down" hint={`${insiden.open_now} belum selesai`} href="/insiden" />}
      </div>

      <div className="sp-stack mt-[var(--sp-sec)]">
        {/* the period at a glance */}
        <section className="sec">
        <div className="sec-head"><h2 className="sec-title">Sekilas periode ini</h2></div>
        <div className="sp-cols">
          {hasTrend && (
            <Card id="tren" title={`Tren ${trendUnit === "bulan" ? "6 bulan" : "8 minggu"}`} icon="TrendingUp">
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5 xl:grid-cols-3 [&>*]:min-w-0">
                {"sessions" in tr[0] && <MiniTrend title="Sesi belajar" rows={tr.map((t) => ({ label: t.label, value: t.sessions ?? 0 }))} />}
                {"rate" in tr[0] && <MiniTrend title="Kehadiran (%)" color="#2f8f5b" rows={tr.map((t) => ({ label: t.label, value: t.rate ?? null }))} />}
                {"cash_in" in tr[0] && <MiniTrend title="Kas masuk / keluar" format={short} rows={tr.map((t) => ({ label: t.label, value: t.cash_in ?? 0, value2: t.cash_out ?? 0 }))} second={{ label: "Keluar", color: "#cf9d46" }} />}
                {"leads" in tr[0] && <MiniTrend title="Pendaftar baru" color="#6d91ac" rows={tr.map((t) => ({ label: t.label, value: t.leads ?? 0 }))} />}
                {"complaints" in tr[0] && <MiniTrend title="Keluhan" color="#b4533a" rows={tr.map((t) => ({ label: t.label, value: t.complaints ?? 0 }))} />}
                {"incidents" in tr[0] && <MiniTrend title="Insiden" color="#8a3b2e" rows={tr.map((t) => ({ label: t.label, value: t.incidents ?? 0 }))} />}
              </div>
            </Card>
          )}
          <NotesCard key={`${period.from}-${period.to}`} period={period} notes={notes} by={notesBy} canEdit={canEdit} />
        </div>
        </section>
        {/* pupils and lessons */}
        {(siswa || ppdb || jadwal || ak || ujian) && <section className="sec">
        <div className="sec-head"><h2 className="sec-title">Siswa & belajar</h2></div>
        <div className="sp-cols lg:grid-cols-2 lg:[&>:last-child:nth-child(odd)]:col-span-2 [&>*]:min-w-0">
          {(siswa || ppdb) && (
            <Card id="siswa" title="Siswa & pendaftaran" icon="GraduationCap" href={siswa ? "/siswa" : "/papan-ppdb"} hrefLabel={siswa ? "Data siswa" : "Papan PPDB"}>
              {siswa && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div><Sub>Mode belajar</Sub><Split data={siswa.by_mode} labels={MODE_LABEL} /></div>
                    <div><Sub>Fase</Sub><Split data={siswa.by_phase} /></div>
                  </div>
                  <Sub>Siswa baru ({siswa.new})</Sub>
                  {siswa.new_list.length ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {siswa.new_list.map((x) => <li key={x.id}><Link href={`/siswa/${x.id}`} className="block rounded-full bg-white/55 px-2.5 py-1 text-[12.5px] hover:bg-white/80 dark:bg-white/[.07]">{x.full_name} <span className="text-[var(--ink-2)]">· {tgl(x.join_date)}</span></Link></li>)}
                    </ul>
                  ) : <Empty text="Tidak ada siswa baru." />}
                </>
              )}
              {ppdb && (
                <>
                  <Sub>Pendaftar baru per sumber</Sub>
                  <BarList items={Object.entries(ppdb.by_source).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ label: l, value: v }))} color="var(--color-academic)" />
                  <div className="mt-[var(--sp-head)] grid grid-cols-3 gap-2">
                    <Stat label="Baru" value={ppdb.new} now={ppdb.new} before={p.ppdb?.new} />
                    <Stat label="Jadi siswa" value={ppdb.converted} hint={ppdb.new ? `${Math.round((ppdb.converted / ppdb.new) * 100)}%` : undefined} />
                    <Stat label="Batal" value={ppdb.lost} good="down" />
                  </div>
                  <Sub>Proses berjalan (semua)</Sub>
                  <Pills data={ppdb.open_now} labels={STAGE_LABEL} />
                </>
              )}
            </Card>
          )}
          {jadwal && (
            <Card id="kehadiran" title="Jadwal & kehadiran" icon="CalendarClock" href="/kalender" hrefLabel="Kalender">
              <div className="grid grid-cols-3 gap-2">
                <Stat label="Selesai" value={jadwal.done} hint={`dari ${jadwal.total}`} />
                <Stat label="Pengganti" value={jadwal.makeup} good="none" />
                <Stat label="Bentrok" value={jadwal.conflicts} hint={jadwal.conflicts ? <span className="text-red-600">cek kalender</span> : "aman"} />
              </div>
              <Sub>Kehadiran</Sub>
              <Split data={attOrdered} labels={ATT_LABEL} />
              <Sub>Per pendidik</Sub>
              <Table head={["Pendidik", "Sesi", "Jam", "Hadir"]} right={[1, 2, 3]}
                rows={jadwal.by_teacher.map((t) => [t.name, t.n, num(t.hours, 1), t.rate == null ? "–" : `${num(t.rate, 1)}%`])} />
              <Sub>Mata pelajaran</Sub>
              <BarList items={jadwal.by_subject.map((x) => ({ label: x.subject, value: x.n }))} format={(n) => `${n} sesi`} />
              {!!jadwal.low_attendance.length && (
                <>
                  <Sub>Perlu perhatian (kehadiran &lt; 80%)</Sub>
                  <ul className="space-y-1 text-[13px]">
                    {jadwal.low_attendance.map((x) => (
                      <li key={x.id}><Link href={`/siswa/${x.id}?tab=jadwal`} className="flex items-center justify-between gap-2 rounded-lg px-1 py-1 hover:bg-white/40 dark:hover:bg-white/5">
                        <span className="truncate">{x.name}</span><span className="shrink-0 tabular-nums text-red-600 dark:text-red-400">{num(x.rate, 1)}% · {x.alpa} alpa</span></Link></li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          )}
          {(ak || ujian) && (
            <Card id="akademik" title="Akademik" icon="BookOpenCheck" href="/nilai" hrefLabel="Nilai">
              {ak && (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <Stat label="Penilaian" value={ak.grades} now={ak.grades} before={p.akademik?.grades} hint={ak.avg_score != null ? `rata-rata ${num(ak.avg_score, 1)}` : undefined} />
                    <Stat label="Portofolio" value={ak.portfolio} now={ak.portfolio} before={p.akademik?.portfolio} />
                    <Stat label="Laporan final" value={ak.reports_final} hint={`${ak.reports_draft} draf`} />
                  </div>
                  <Sub>Nilai per mata pelajaran</Sub>
                  <BarList items={ak.by_subject.map((x) => ({ label: x.subject, value: Number(x.avg ?? 0), extra: `${x.n}×` }))} max={100} format={(n) => num(n, 1)} />
                  <Sub>Personal growth (skala 1–4{ak.growth.n ? ` · ${ak.growth.n} penilaian` : ""})</Sub>
                  {ak.growth.n ? (
                    <BarList max={4} color="var(--color-gold)" format={(n) => num(n, 2)}
                      items={GROWTH_LABEL.filter(([key]) => ak.growth[key] != null).map(([key, l]) => ({ label: l, value: Number(ak.growth[key]) }))} />
                  ) : <Empty text="Belum ada penilaian karakter di periode ini." />}
                  <p className="mt-[var(--sp-head)] text-[12.5px] text-[var(--ink-2)]">PLP berjalan: <b className="text-[var(--ink)]">{ak.plp_active}</b>{ak.plp_avg != null && <> · capaian rata-rata <b className="text-[var(--ink)]">{num(ak.plp_avg, 1)}%</b></>}</p>
                </>
              )}
              {ujian && (
                <>
                  <Sub>Ujian di periode ini</Sub>
                  <Table head={["Ujian", "Tenggat daftar", "Mulai", "Peserta"]} right={[3]} empty="Tidak ada ujian."
                    rows={ujian.map((e) => [<Link key="l" href={`/ujian/${e.id}`} className="hover:underline">{e.name}</Link>, tgl(e.entry_deadline) || "–", tgl(e.exam_start) || "–", e.entries])} />
                </>
              )}
            </Card>
          )}
        </div>
        </section>}
        {/* money, safety and service */}
        {(k || honor || insiden || keluhan) && <section className="sec">
        <div className="sec-head"><h2 className="sec-title">Operasional</h2></div>
        <div className="sp-cols lg:grid-cols-2 lg:[&>:last-child:nth-child(odd)]:col-span-2 [&>*]:min-w-0">
          {(k || honor) && (
            <Card id="keuangan" title="Keuangan" icon="Wallet" href="/keuangan" hrefLabel="Ringkasan keuangan">
              {k && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Stat label="Ditagihkan" value={<Money n={k.invoiced} />} hint={`${k.invoices} tagihan`} />
                    <Stat label="Diterima" value={<Money n={k.collected} />} now={k.collected} before={p.keuangan?.collected} hint={collectPct != null ? `${collectPct}% dari tagihan` : `${k.payments} pembayaran`} />
                    <Stat label="Arus kas bersih" value={<Money n={k.cash_in - k.cash_out} />} now={k.cash_in - k.cash_out} before={p.keuangan ? p.keuangan.cash_in - p.keuangan.cash_out : undefined} />
                    <Stat label="Saldo akhir periode" value={<Money n={k.balance} />} />
                  </div>
                  <Sub>Per kategori</Sub>
                  <Table head={["Kategori", "Arah", "Jumlah"]} right={[2]}
                    rows={k.by_category.map((c) => [c.category, <span key="d" className={c.direction === "masuk" ? "text-emerald-700 dark:text-emerald-400" : "text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]"}>{c.direction === "masuk" ? "Masuk" : "Keluar"}</span>, rp(c.amount)])} />
                  {!!k.overdue_list.length && (
                    <>
                      <Sub>Tagihan lewat jatuh tempo</Sub>
                      <ul className="space-y-1 text-[13px]">
                        {k.overdue_list.map((x) => (
                          <li key={x.id}><Link href={`/tagihan/${x.id}`} className="flex items-center justify-between gap-2 rounded-lg px-1 py-1 hover:bg-white/40 dark:hover:bg-white/5">
                            <span className="min-w-0 truncate">{x.name ?? "-"} <span className="text-[var(--ink-2)]">· {x.number}</span></span>
                            <span className="shrink-0 tabular-nums"><b>{rp(x.amount)}</b> <span className="text-red-600 dark:text-red-400">· {tgl(x.due_date)}</span></span></Link></li>
                        ))}
                      </ul>
                    </>
                  )}
                </>
              )}
              {honor && (
                <>
                  <Sub>Honor pendidik (bulan dalam periode)</Sub>
                  {honor.count ? (
                    <div className="grid grid-cols-2 gap-2">
                      <Stat label="Total bersih" value={<Money n={honor.net} />} hint={`${honor.count} slip · ${num(honor.hours, 1)} jam`} />
                      <div className="rounded-2xl bg-white/45 p-3 dark:bg-white/[.04]"><Pills data={honor.by_status} /></div>
                    </div>
                  ) : <Empty text="Belum ada slip honor untuk bulan ini." />}
                </>
              )}
            </Card>
          )}
          {insiden && (
            <Card id="insiden" title="Insiden & keselamatan" icon="ShieldAlert" href="/insiden" hrefLabel="Semua insiden">
              <div className="grid grid-cols-3 gap-2">
                <Stat label="Kejadian" value={insiden.total} now={insiden.total} before={p.insiden?.total} good="down" />
                <Stat label="Ortu dikabari" value={insiden.total ? `${insiden.parent_notified}/${insiden.total}` : "–"} />
                <Stat label="Belum selesai" value={insiden.open_now} hint="semua periode" />
              </div>
              {insiden.total > 0 && <><Sub>Tingkat</Sub><Pills data={insiden.by_severity} /><Sub>Jenis</Sub><Pills data={insiden.by_kind} /></>}
              <Sub>Daftar kejadian</Sub>
              <Table head={["Waktu", "Jenis", "Tingkat", "Status"]} empty="Tidak ada insiden di periode ini."
                rows={insiden.list.map((x) => [<Link key="l" href={`/insiden/${x.id}`} className="whitespace-nowrap hover:underline">{tgl(x.occurred_at)} {jam(x.occurred_at)}</Link>, `${x.kind ?? "-"}${x.student ? ` · ${x.student}` : ""}`, x.severity ?? "-", x.status ?? "-"])} />
              {lc_day && lc_day.events > 0 && (
                <p className="mt-[var(--sp-head)] text-[12.5px] text-[var(--ink-2)]">Learning Center Day: <b className="text-[var(--ink)]">{lc_day.events}</b> kegiatan · hadir <b className="text-[var(--ink)]">{lc_day.attended}</b> dari {lc_day.registered} terdaftar · biaya {rp(lc_day.cost)}</p>
              )}
            </Card>
          )}
          {keluhan && (
            <Card id="keluhan" title="Keluhan & layanan" icon="MessageSquareWarning" href="/keluhan" hrefLabel="Semua keluhan">
              <div className="grid grid-cols-3 gap-2">
                <Stat label="Masuk" value={keluhan.received} now={keluhan.received} before={p.keluhan?.received} good="down" />
                <Stat label="Selesai" value={keluhan.resolved} />
                <Stat label="Terbuka" value={keluhan.open_now} hint="semua periode" />
                <Stat label="Tanggapan ≤ 2 hari" value={keluhan.sla_response == null ? "–" : `${keluhan.sla_response}%`} hint={keluhan.avg_response_days != null ? `rata-rata ${num(keluhan.avg_response_days, 1)} hari` : undefined} />
                <Stat label="Lama selesai" value={keluhan.avg_resolve_days == null ? "–" : `${num(keluhan.avg_resolve_days, 1)} hr`} hint="SLA ≤ 7 hari" />
                <Stat label="Keluarga puas" value={keluhan.satisfied_pct == null ? "–" : `${keluhan.satisfied_pct}%`} />
              </div>
              {keluhan.received > 0 && <><Sub>Kategori</Sub><Pills data={keluhan.by_category} /></>}
              {!!keluhan.open_list.length && (
                <>
                  <Sub>Masih terbuka</Sub>
                  <ul className="space-y-1 text-[13px]">
                    {keluhan.open_list.map((x) => (
                      <li key={x.id}><Link href={`/keluhan/${x.id}`} className="flex items-center justify-between gap-2 rounded-lg px-1 py-1 hover:bg-white/40 dark:hover:bg-white/5">
                        <span className="min-w-0 truncate">{x.category ?? "Keluhan"} · {x.reporter_name ?? "-"}</span>
                        <span className="shrink-0 text-[var(--ink-2)]">{tgl(x.received_on)}{x.pic ? ` · ${x.pic}` : ""}</span></Link></li>
                    ))}
                  </ul>
                </>
              )}
              {mutu && (
                <p className="mt-[var(--sp-head)] text-[12.5px] text-[var(--ink-2)]">Mutu: NCR baru <b className="text-[var(--ink)]">{mutu.ncr_found}</b> · ditutup <b className="text-[var(--ink)]">{mutu.ncr_closed}</b> · terbuka <b className="text-[var(--ink)]">{mutu.ncr_open}</b>{mutu.risk_high ? <> · <span className="text-red-600">{mutu.risk_high} risiko tinggi</span></> : null}</p>
              )}
            </Card>
          )}
        </div>
        </section>}
      </div>
    </div>
  );
}
