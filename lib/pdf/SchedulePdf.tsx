import "server-only";
import fs from "node:fs";
import path from "node:path";
import { Document, Font, Image, Link, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { asDate } from "@/lib/calendar";
import { jktHm, jktYmd } from "@/lib/agenda";
import { ATT_LABEL, kindLabel, placeOf, type SchedFeed, type SchedRow } from "@/lib/schedule";

/**
 * CGI schedule PDF (A4 portrait): white page, colour lockup, one clear table (day · time · subject · person · place · note).
 * Calm and easy to read for parents and students: hairlines instead of boxes, gold only as an accent.
 */

const C = { navy: "#153B59", ink: "#1b2a38", ink2: "#5f6e7c", ink3: "#8a97a3", gold: "#CF9D46", goldDk: "#9a6f24", line: "#e4e8ec", hair: "#eef1f3", ivory: "#F8F7F3", red: "#b42318", green: "#11744a", blue: "#2c5577" };

let ready = false;
function setup() {
  if (ready) return;
  const dir = path.join(process.cwd(), "lib/pdf/fonts");
  const f = (n: string) => path.join(dir, n);
  Font.register({ family: "Montserrat", fonts: [400, 500, 600, 700, 800].map((w) => ({ src: f(`montserrat-latin-${w}-normal.woff`), fontWeight: w })) });
  Font.register({ family: "Inter", fonts: [400, 500, 600, 700].map((w) => ({ src: f(`inter-latin-${w}-normal.woff`), fontWeight: w })) });
  Font.register({ family: "DMSerif", src: f("dm-serif-display-latin-400-normal.woff") });
  Font.registerHyphenationCallback((w) => [w]);
  ready = true;
}
let logo: Buffer | null = null;
const lockup = () => (logo ??= fs.readFileSync(path.join(process.cwd(), "public/brand/logo_lockup.png")));

const M = 46; // page side margin
const s = StyleSheet.create({
  page: { fontFamily: "Inter", fontSize: 9, color: C.ink, paddingTop: 96, paddingBottom: 60, paddingHorizontal: M, backgroundColor: "#ffffff" },
  head: { position: "absolute", top: 0, left: 0, right: 0 },
  topLine: { height: 4, backgroundColor: C.navy },
  headRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: M, paddingTop: 18 },
  headRight: { alignItems: "flex-end" },
  headEyebrow: { fontFamily: "Montserrat", fontWeight: 700, fontSize: 6.8, letterSpacing: 1.8, color: C.goldDk },
  headSmall: { fontSize: 7.6, color: C.ink2, marginTop: 2.5 },
  eyebrow: { fontFamily: "Montserrat", fontWeight: 700, fontSize: 7.5, letterSpacing: 2.2, color: C.goldDk },
  title: { fontFamily: "DMSerif", fontSize: 26, color: C.navy, marginTop: 5, lineHeight: 1.1 },
  sub: { fontSize: 9.5, color: C.ink2, marginTop: 5 },
  rule: { width: 36, height: 1.5, backgroundColor: C.gold, marginTop: 13, marginBottom: 13 },
  facts: { flexDirection: "row", marginBottom: 20 },
  fact: { paddingRight: 18, marginRight: 18, borderRightWidth: 0.75, borderRightColor: C.line },
  factN: { fontFamily: "Montserrat", fontWeight: 700, fontSize: 13, color: C.navy },
  factL: { fontFamily: "Montserrat", fontWeight: 600, fontSize: 6.3, letterSpacing: 1.2, color: C.ink3, marginTop: 1.5 },
  th: { flexDirection: "row", borderTopWidth: 1.2, borderTopColor: C.navy, borderBottomWidth: 0.75, borderBottomColor: C.navy, paddingVertical: 6.5, backgroundColor: "#ffffff" },
  thT: { fontFamily: "Montserrat", fontWeight: 700, fontSize: 6.6, letterSpacing: 1.1, color: C.navy },
  day: { borderBottomWidth: 0.75, borderBottomColor: C.line },
  dayShade: { backgroundColor: C.ivory },
  row: { flexDirection: "row", paddingVertical: 7.5, alignItems: "flex-start" },
  rowLine: { borderTopWidth: 0.5, borderTopColor: C.hair },
  dayName: { fontFamily: "Montserrat", fontWeight: 700, fontSize: 9, color: C.navy },
  dayDate: { fontSize: 8, color: C.ink2, marginTop: 1.5 },
  time: { fontFamily: "Montserrat", fontWeight: 600, fontSize: 8.8, color: C.ink },
  timeEnd: { fontSize: 7.4, color: C.ink3, marginTop: 1.5 },
  main: { fontWeight: 600, fontSize: 9.2, color: C.ink },
  small: { fontSize: 7.8, color: C.ink2, marginTop: 1.5 },
  note: { fontSize: 8, fontWeight: 600 },
  foot: { position: "absolute", bottom: 24, left: M, right: M, flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 0.5, borderTopColor: C.line, paddingTop: 8 },
  footT: { fontSize: 7, color: C.ink3 },
  footB: { fontFamily: "Montserrat", fontWeight: 700, fontSize: 7, color: C.navy, letterSpacing: 0.6 },
  legend: { marginTop: 14, fontSize: 7.6, color: C.ink2, lineHeight: 1.5 },
});

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", ...o });
const dayName = (d: string) => fmt({ weekday: "long" }).format(asDate(d));
const dayShort = (d: string) => fmt({ day: "numeric", month: "short" }).format(asDate(d));
const long = (d: string) => fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(asDate(d));
const mid = (d: string, y = false) => fmt({ day: "numeric", month: "long", ...(y ? { year: "numeric" as const } : {}) }).format(asDate(d));
const period = (a: string, b: string) => (a === b ? long(a) : `${mid(a, a.slice(0, 4) !== b.slice(0, 4))} – ${mid(b, true)}`);
const hm = (iso: string) => jktHm(iso).replace(":", ".");

export type PdfOpts = { from: string; to: string; publicView?: boolean; showEmptyDays?: boolean };

/** right-hand note: cancelled / attendance / online join / done */
function Note({ r, pub }: { r: SchedRow; pub: boolean }) {
  if (r.status === "batal") return <Text style={[s.note, { color: C.red }]}>Dibatalkan</Text>;
  if (!pub && r.attendance) return <Text style={[s.note, { color: r.attendance === "hadir" ? C.green : C.goldDk }]}>{ATT_LABEL[r.attendance] ?? r.attendance}</Text>;
  if (!pub && r.mode === "online" && r.meeting_link && r.status === "terjadwal") return <Link src={r.meeting_link} style={[s.note, { color: C.blue, textDecoration: "underline" }]}>Gabung kelas</Link>;
  if (r.status === "selesai") return <Text style={[s.note, { color: C.ink3, fontWeight: 500 }]}>Selesai</Text>;
  return null;
}

function SchedDoc({ feed, opts }: { feed: SchedFeed; opts: PdfOpts }) {
  const pub = !!opts.publicView;
  const who = feed.kind === "siswa" ? "teacher" : feed.kind === "pendidik" ? "student" : "both";
  const byDay = new Map<string, SchedRow[]>();
  for (const r of feed.rows) { const d = jktYmd(r.starts_at); (byDay.get(d) ?? byDay.set(d, []).get(d)!).push(r); }
  const days = [...byDay.keys()].sort();
  const live = feed.rows.filter((r) => r.status !== "batal");
  const hours = live.reduce((a, r) => a + (Date.parse(r.ends_at) - Date.parse(r.starts_at)) / 3_600_000, 0);
  const people = new Set(live.map((r) => (who === "student" ? r.student_id : r.teacher_id)).filter(Boolean)).size;
  const subjects = new Set(live.map((r) => r.subject).filter(Boolean)).size;
  const made = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date());
  const eyebrow = feed.kind === "pendidik" ? "Jadwal mengajar" : feed.kind === "siswa" ? "Jadwal belajar" : feed.kind === "kelompok" ? "Jadwal kelompok" : "Jadwal sesi";
  const W = { day: 66, time: 50, place: 116, note: 62 };
  const dense = feed.rows.length > 28; // month views: tighter rows
  const rowPad = dense ? { paddingVertical: 5 } : {};
  const flex = { flexGrow: 1, flexBasis: 0, paddingRight: 10 };
  const head = who === "both" ? ["HARI", "WAKTU", "SISWA", "MAPEL · PENDIDIK", "TEMPAT", "KET."]
    : ["HARI", "WAKTU", "MATA PELAJARAN", who === "teacher" ? "PENDIDIK" : "SISWA", "TEMPAT", "KET."];

  return (
    <Document title={`${eyebrow} ${feed.label} · ${period(opts.from, opts.to)}`} author="CGI Homeschool" creator="CGI School Management" language="id">
      <Page size="A4" style={s.page} wrap>
        {/* running header */}
        <View style={s.head} fixed>
          <View style={s.topLine} />
          <View style={s.headRow}>
            <Image src={{ data: lockup(), format: "png" }} style={{ height: 42, width: 66 }} />
            <View style={s.headRight}>
              <Text style={s.headEyebrow}>CGI HOMESCHOOL</Text>
              <Text style={s.headSmall} render={({ pageNumber }) => (pageNumber > 1 ? `${feed.label}  ·  ${period(opts.from, opts.to)}` : "Yayasan Cendekia Global Intrapersona")} />
            </View>
          </View>
        </View>

        {/* title */}
        <Text style={s.eyebrow}>{eyebrow.toUpperCase()}</Text>
        <Text style={s.title}>{feed.label}</Text>
        <Text style={s.sub}>{[feed.sub, period(opts.from, opts.to)].filter(Boolean).join("   ·   ")}</Text>
        <View style={s.rule} />
        <View style={s.facts}>
          <View style={s.fact}><Text style={s.factN}>{live.length}</Text><Text style={s.factL}>SESI</Text></View>
          <View style={s.fact}><Text style={s.factN}>{hours.toLocaleString("id-ID", { maximumFractionDigits: 1 })}</Text><Text style={s.factL}>JAM BELAJAR</Text></View>
          <View style={s.fact}><Text style={s.factN}>{subjects}</Text><Text style={s.factL}>MATA PELAJARAN</Text></View>
          <View style={[s.fact, { borderRightWidth: 0 }]}><Text style={s.factN}>{people}</Text><Text style={s.factL}>{who === "student" ? "SISWA" : "PENDIDIK"}</Text></View>
        </View>

        {/* table */}
        {days.length === 0 ? <Text style={{ fontSize: 9.5, color: C.ink2, paddingVertical: 18 }}>Belum ada sesi pada periode ini.</Text> : (
          <View>
            <View style={s.th} fixed>
              <Text style={[s.thT, { width: W.day, paddingLeft: 4 }]}>{head[0]}</Text>
              <Text style={[s.thT, { width: W.time }]}>{head[1]}</Text>
              <Text style={[s.thT, flex]}>{head[2]}</Text>
              <Text style={[s.thT, flex]}>{head[3]}</Text>
              <Text style={[s.thT, { width: W.place }]}>{head[4]}</Text>
              <Text style={[s.thT, { width: W.note, textAlign: "right", paddingRight: 4 }]}>{head[5]}</Text>
            </View>
            {days.map((d, di) => {
              const rows = byDay.get(d)!;
              return (
                <View key={d} style={[s.day, di % 2 === 1 ? s.dayShade : {}]} wrap={rows.length > 6}>
                  {rows.map((r, i) => {
                    const subj = [r.subject ?? "Sesi", kindLabel(r.kind)].filter(Boolean).join(" · ");
                    const strike = r.status === "batal" ? { textDecoration: "line-through" as const, color: C.ink3 } : {};
                    return (
                      <View key={r.id} style={[s.row, rowPad, i > 0 ? s.rowLine : {}]} wrap={false}>
                        <View style={{ width: W.day, paddingLeft: 4 }}>
                          {i === 0 ? <><Text style={s.dayName}>{dayName(d)}</Text><Text style={s.dayDate}>{dayShort(d)}</Text></> : null}
                        </View>
                        <View style={{ width: W.time }}>
                          <Text style={[s.time, strike]}>{hm(r.starts_at)}</Text>
                          <Text style={s.timeEnd}>s.d. {hm(r.ends_at)}</Text>
                        </View>
                        {who === "both" ? (
                          <>
                            <View style={flex}><Text style={[s.main, strike]}>{r.student_name ?? "—"}</Text></View>
                            <View style={flex}><Text style={[s.main, { fontWeight: 500 }, strike]}>{subj}</Text><Text style={s.small}>{r.teacher_name ?? "Pendidik belum ditentukan"}</Text></View>
                          </>
                        ) : (
                          <>
                            <View style={flex}><Text style={[s.main, strike]}>{subj}</Text>{!pub && r.topic ? <Text style={s.small}>{r.topic}</Text> : null}</View>
                            <View style={flex}><Text style={[s.main, { fontWeight: 500 }, strike]}>{(who === "teacher" ? r.teacher_name : r.student_name) ?? "—"}</Text></View>
                          </>
                        )}
                        <View style={{ width: W.place, paddingRight: 8 }}>
                          <Text style={[{ fontSize: 8.4 }, strike]}>{placeOf(r)}</Text>
                          {!pub && r.mode !== "online" && r.venue_note && r.location_name ? <Text style={s.small}>{r.venue_note}</Text> : null}
                        </View>
                        <View style={{ width: W.note, alignItems: "flex-end", paddingRight: 4 }}><Note r={r} pub={pub} /></View>
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </View>
        )}

        <Text style={s.legend} wrap={false}>
          Hari tanpa sesi tidak ditampilkan. Semua waktu dalam WIB. Jadwal dapat berubah — untuk konfirmasi{pub ? ", link kelas online," : ""} atau perubahan, silakan hubungi admin CGI Homeschool.
        </Text>

        <View style={s.foot} fixed>
          <Text style={s.footT}><Text style={s.footB}>CGI HOMESCHOOL</Text>   Yayasan Cendekia Global Intrapersona · Jakarta</Text>
          <Text style={s.footT} render={({ pageNumber, totalPages }) => `Dibuat ${made} WIB   ·   ${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export async function schedulePdf(feed: SchedFeed, opts: PdfOpts): Promise<Buffer> {
  setup();
  return renderToBuffer(<SchedDoc feed={feed} opts={opts} />);
}

export function pdfName(feed: SchedFeed, from: string, to: string) {
  const slug = feed.label.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 40) || "jadwal";
  return `Jadwal-${slug}-${from}${from === to ? "" : `_${to}`}.pdf`;
}
