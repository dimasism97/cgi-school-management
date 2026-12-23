import { tgl, jam } from "@/lib/format";
import { Sheet, Kop, Sign } from "@/components/print/PrintBar";
import { delta, rp, num, MODE_LABEL, ATT_LABEL, STAGE_LABEL, GROWTH_LABEL, type Period, type Summary, type Notes } from "@/lib/summary";


const H = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mb-2 mt-6 break-after-avoid border-l-4 border-[#CF9D46] pl-2 text-[14px] font-bold text-[#153B59]" style={{ fontFamily: "var(--font-display)" }}>{children}</h2>
);
const H3 = ({ children }: { children: React.ReactNode }) => <h3 className="mb-1 mt-3 text-[11px] font-semibold uppercase tracking-wide text-[#5b6b7a]">{children}</h3>;
const Muted = ({ children }: { children: React.ReactNode }) => <p className="text-[11.5px] text-[#5b6b7a]">{children}</p>;

function Delta({ now, before, good = "up" }: { now?: number | null; before?: number | null; good?: "up" | "down" }) {
  const d = delta(now, before);
  if (d == null || before === undefined) return null;
  const ok = d === 0 ? null : (d > 0) === (good === "up");
  return <span className={ok == null ? "text-[#5b6b7a]" : ok ? "text-[#1d7a4e]" : "text-[#b23a2e]"}> ({d > 0 ? "+" : ""}{d}%)</span>;
}
function KV({ rows }: { rows: [string, React.ReactNode][] }) {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-1 rounded-lg bg-[#F5F6F4] px-4 py-3 text-[12px]">
      {rows.map(([k, v]) => <p key={k} className="flex justify-between gap-3"><span className="text-[#5b6b7a]">{k}</span><b className="text-right tabular-nums">{v}</b></p>)}
    </div>
  );
}
function T({ head, rows, right = [], empty = "Tidak ada data." }: { head: string[]; rows: React.ReactNode[][]; right?: number[]; empty?: string }) {
  if (!rows.length) return <Muted>{empty}</Muted>;
  return (
    <table className="w-full break-inside-avoid border-collapse text-[11.5px]">
      <thead><tr className="bg-[#153B59] text-left text-white">{head.map((h, i) => <th key={i} className={`px-2 py-1 font-semibold ${right.includes(i) ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-[#D4DDE5] even:bg-[#F5F6F4]">{r.map((c, j) => <td key={j} className={`px-2 py-1 align-top ${right.includes(j) ? "text-right tabular-nums" : ""}`}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}
const list = (o: Record<string, number>, labels?: Record<string, string>) =>
  Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${labels?.[k] ?? k} ${v}`).join(" · ") || "–";

/** A4 print of the summary (data comes from loadSummary) */
export function SummaryPrint({ period, prevPeriod, s, prev: p, notes, author, head }: {
  period: Period; prevPeriod: Period; s: Summary; prev: Summary; notes: Notes | null; author: string; head: string | null;
}) {
  const { siswa, jadwal, keuangan: k, honor, ppdb, akademik: ak, ujian, insiden, lc_day, keluhan, mutu } = s;
  const printed = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "long", timeStyle: "short" }).format(new Date());
  const kind = period.unit === "minggu" ? "LAPORAN MINGGUAN" : period.unit === "bulan" ? "LAPORAN BULANAN" : "LAPORAN RINGKASAN";

  return (
    <Sheet>
      <Kop doc={kind} no={period.label} />
      <Muted>Periode {tgl(period.from)} – {tgl(period.to)} · perubahan (%) dibanding {prevPeriod.short} · dicetak {printed} oleh {author}</Muted>

      {/* headline */}
      <div className="mt-4 grid grid-cols-4 gap-2 text-center">
        {[
          siswa && ["Siswa aktif", num(siswa.active), siswa.new ? `+${siswa.new} baru` : ""],
          jadwal && ["Sesi belajar", num(jadwal.total), `${num(jadwal.hours, 1)} jam`],
          jadwal && ["Kehadiran", jadwal.rate == null ? "–" : `${num(jadwal.rate, 1)}%`, ""],
          k && ["Kas masuk", rp(k.cash_in), `keluar ${rp(k.cash_out)}`],
          ppdb && ["Pendaftar baru", num(ppdb.new), `${ppdb.converted} jadi siswa`],
          keluhan && ["Keluhan", num(keluhan.received), `${keluhan.open_now} terbuka`],
          insiden && ["Insiden", num(insiden.total), `${insiden.open_now} belum selesai`],
          k && ["Piutang", rp(k.receivable), k.overdue ? `${rp(k.overdue)} lewat tempo` : ""],
        ].filter(Boolean).map((x) => {
          const [l, v, h] = x as string[];
          return (
            <div key={l} className="rounded-lg border border-[#D4DDE5] px-2 py-2">
              <p className="text-[9.5px] font-semibold uppercase tracking-wide text-[#5b6b7a]">{l}</p>
              <p className="mt-0.5 text-[15px] font-extrabold text-[#153B59]" style={{ fontFamily: "var(--font-display)" }}>{v}</p>
              {h && <p className="text-[9.5px] text-[#5b6b7a]">{h}</p>}
            </div>
          );
        })}
      </div>

      {(notes?.highlights || notes?.issues || notes?.actions) && (
        <>
          <H>Catatan pimpinan</H>
          {([["Sorotan & capaian", notes?.highlights], ["Kendala & catatan", notes?.issues], ["Tindak lanjut", notes?.actions]] as const).map(([l, t]) => t?.trim() ? (
            <div key={l} className="break-inside-avoid"><H3>{l}</H3><p className="whitespace-pre-line text-[12px]">{t}</p></div>
          ) : null)}
        </>
      )}

      {siswa && (
        <>
          <H>Siswa</H>
          <KV rows={[
            ["Siswa aktif", num(siswa.active)], ["Siswa baru", <>{siswa.new}<Delta now={siswa.new} before={p.siswa?.new} /></>],
            ["Mode belajar", list(siswa.by_mode, MODE_LABEL)], ["Fase", list(siswa.by_phase)],
            ["Status (semua)", list(siswa.by_status)], ["", ""],
          ]} />
          {!!siswa.new_list.length && <><H3>Siswa baru</H3><p className="text-[11.5px]">{siswa.new_list.map((x) => `${x.full_name} (${tgl(x.join_date)})`).join(" · ")}</p></>}
        </>
      )}

      {ppdb && (
        <>
          <H>Penerimaan siswa baru (PPDB)</H>
          <KV rows={[
            ["Pendaftar baru", <>{ppdb.new}<Delta now={ppdb.new} before={p.ppdb?.new} /></>], ["Jadi siswa", ppdb.new ? `${ppdb.converted} (${Math.round((ppdb.converted / ppdb.new) * 100)}%)` : ppdb.converted],
            ["Batal", ppdb.lost], ["Perlu follow-up", ppdb.followups_due],
            ["Sumber", list(ppdb.by_source)], ["Proses berjalan", list(ppdb.open_now, STAGE_LABEL)],
          ]} />
        </>
      )}

      {jadwal && (
        <>
          <H>Jadwal & kehadiran</H>
          <KV rows={[
            ["Sesi terjadwal", <>{jadwal.total}<Delta now={jadwal.total} before={p.jadwal?.total} /></>], ["Jam belajar", num(jadwal.hours, 1)],
            ["Sesi selesai", jadwal.done], ["Sesi pengganti", jadwal.makeup],
            ["Tingkat kehadiran", <>{jadwal.rate == null ? "–" : `${num(jadwal.rate, 1)}%`}<Delta now={jadwal.rate} before={p.jadwal?.rate} /></>], ["Jadwal bentrok", jadwal.conflicts],
            ["Rincian absensi", list(jadwal.attendance, ATT_LABEL)], ["Mode", list(jadwal.by_mode, MODE_LABEL)],
          ]} />
          <H3>Per pendidik</H3>
          <T head={["Pendidik", "Sesi", "Jam", "Hadir"]} right={[1, 2, 3]} rows={jadwal.by_teacher.map((t) => [t.name, t.n, num(t.hours, 1), t.rate == null ? "–" : `${num(t.rate, 1)}%`])} />
          <H3>Mata pelajaran</H3>
          <p className="text-[11.5px]">{jadwal.by_subject.map((x) => `${x.subject} ${x.n}`).join(" · ") || "–"}</p>
          {!!jadwal.low_attendance.length && <><H3>Kehadiran di bawah 80%</H3><T head={["Siswa", "Diabsen", "Alpa", "Hadir"]} right={[1, 2, 3]} rows={jadwal.low_attendance.map((x) => [x.name, x.marked, x.alpa, `${num(x.rate, 1)}%`])} /></>}
        </>
      )}

      {k && (
        <>
          <H>Keuangan</H>
          <KV rows={[
            ["Ditagihkan", `${rp(k.invoiced)} (${k.invoices})`], ["Diterima", <>{rp(k.collected)}<Delta now={k.collected} before={p.keuangan?.collected} /></>],
            ["Kas masuk", rp(k.cash_in)], ["Kas keluar", rp(k.cash_out)],
            ["Arus kas bersih", rp(k.cash_in - k.cash_out)], ["Saldo akhir periode", rp(k.balance)],
            ["Piutang (saat ini)", rp(k.receivable)], ["Lewat jatuh tempo", rp(k.overdue)],
          ]} />
          <H3>Arus kas per kategori</H3>
          <T head={["Kategori", "Arah", "Transaksi", "Jumlah"]} right={[2, 3]} rows={k.by_category.map((c) => [c.category, c.direction === "masuk" ? "Masuk" : "Keluar", c.n, rp(c.amount)])} />
          {!!k.overdue_list.length && <><H3>Tagihan lewat jatuh tempo</H3><T head={["No.", "Siswa", "Jatuh tempo", "Sisa"]} right={[3]} rows={k.overdue_list.map((x) => [x.number, x.name ?? "-", tgl(x.due_date), rp(x.amount)])} /></>}
        </>
      )}
      {honor && honor.count > 0 && <><H3>Honor pendidik</H3><p className="text-[11.5px]">{honor.count} slip · {num(honor.hours, 1)} jam · bruto {rp(honor.gross)} · bersih {rp(honor.net)} · status {list(honor.by_status)}</p></>}

      {ak && (
        <>
          <H>Akademik</H>
          <KV rows={[
            ["Penilaian", <>{ak.grades}<Delta now={ak.grades} before={p.akademik?.grades} /></>], ["Rata-rata nilai", ak.avg_score == null ? "–" : num(ak.avg_score, 1)],
            ["Karya portofolio", ak.portfolio], ["Laporan difinalkan", `${ak.reports_final} (${ak.reports_draft} draf)`],
            ["PLP berjalan", ak.plp_active], ["Capaian PLP rata-rata", ak.plp_avg == null ? "–" : `${num(ak.plp_avg, 1)}%`],
          ]} />
          {!!ak.by_subject.length && <><H3>Nilai per mata pelajaran</H3><T head={["Mata pelajaran", "Penilaian", "Rata-rata"]} right={[1, 2]} rows={ak.by_subject.map((x) => [x.subject, x.n, num(x.avg, 1)])} /></>}
          {!!ak.growth.n && <><H3>Personal growth (skala 1–4, {ak.growth.n} penilaian)</H3><p className="text-[11.5px]">{GROWTH_LABEL.filter(([key]) => ak.growth[key] != null).map(([key, l]) => `${l} ${num(ak.growth[key], 2)}`).join(" · ")}</p></>}
        </>
      )}
      {ujian && ujian.length > 0 && <><H3>Ujian</H3><T head={["Ujian", "Tenggat daftar", "Mulai", "Peserta"]} right={[3]} rows={ujian.map((e) => [e.name, tgl(e.entry_deadline) || "–", tgl(e.exam_start) || "–", e.entries])} /></>}

      {insiden && (
        <>
          <H>Insiden & keselamatan</H>
          <KV rows={[
            ["Kejadian", <>{insiden.total}<Delta now={insiden.total} before={p.insiden?.total} good="down" /></>], ["Orang tua dikabari", insiden.total ? `${insiden.parent_notified} dari ${insiden.total}` : "–"],
            ["Tingkat", list(insiden.by_severity)], ["Belum selesai (semua)", insiden.open_now],
          ]} />
          {!!insiden.list.length && <><H3>Daftar kejadian</H3><T head={["Waktu", "Jenis", "Siswa", "Tingkat", "Status"]} rows={insiden.list.map((x) => [`${tgl(x.occurred_at)} ${jam(x.occurred_at)}`, x.kind ?? "-", x.student ?? "-", x.severity ?? "-", x.status ?? "-"])} /></>}
          {lc_day && lc_day.events > 0 && <Muted>Learning Center Day: {lc_day.events} kegiatan · hadir {lc_day.attended} dari {lc_day.registered} terdaftar · biaya {rp(lc_day.cost)}</Muted>}
        </>
      )}

      {keluhan && (
        <>
          <H>Keluhan & layanan</H>
          <KV rows={[
            ["Keluhan masuk", <>{keluhan.received}<Delta now={keluhan.received} before={p.keluhan?.received} good="down" /></>], ["Selesai di periode", keluhan.resolved],
            ["Ditanggapi ≤ 2 hari", keluhan.sla_response == null ? "–" : `${keluhan.sla_response}%`], ["Rata-rata lama selesai", keluhan.avg_resolve_days == null ? "–" : `${num(keluhan.avg_resolve_days, 1)} hari`],
            ["Keluarga puas", keluhan.satisfied_pct == null ? "–" : `${keluhan.satisfied_pct}%`], ["Masih terbuka (semua)", keluhan.open_now],
            ["Kategori", list(keluhan.by_category)], ["Kanal", list(keluhan.by_channel)],
          ]} />
          {!!keluhan.open_list.length && <><H3>Keluhan terbuka</H3><T head={["Diterima", "Kategori", "Pelapor", "PIC"]} rows={keluhan.open_list.map((x) => [tgl(x.received_on), x.category ?? "-", x.reporter_name ?? "-", x.pic ?? "-"])} /></>}
        </>
      )}
      {mutu && <><H3>Mutu</H3><p className="text-[11.5px]">NCR baru {mutu.ncr_found} · ditutup {mutu.ncr_closed} · terbuka {mutu.ncr_open} · risiko tinggi {mutu.risk_high}</p></>}

      <div className="break-inside-avoid">
        <Sign left={{ role: "Disusun oleh", name: author }} right={{ role: "Mengetahui, Pimpinan", name: head ?? "" }} />
      </div>
    </Sheet>
  );
}
