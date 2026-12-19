import "server-only";
import fs from "node:fs";
import path from "node:path";
import { Document, Font, Image, Link, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { addDays, asDate } from "@/lib/calendar";
import { jktHm, jktYmd } from "@/lib/agenda";
import { ATT_LABEL, kindLabel, placeOf, type SchedFeed, type SchedRow } from "@/lib/schedule";

/** CGI-branded schedule PDF (A4): navy header band with the lockup, gold accents, one block per day. */

const C = { navy: "#153B59", navy2: "#1f4d72", blue: "#6D91AC", silver: "#D4DDE5", ivory: "#F5F6F4", gold: "#CF9D46", goldDk: "#a87b2e", ink: "#1b2a38", ink2: "#5b6b7a", line: "#e3e8ee", red: "#b42318", green: "#11744a" };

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
const logoWhite = () => (logo ??= fs.readFileSync(path.join(process.cwd(), "public/brand/lockup_white.png")));

const s = StyleSheet.create({
  page: { fontFamily: "Inter", fontSize: 9, color: C.ink, paddingTop: 0, paddingBottom: 54, backgroundColor: "#ffffff" },
  band: { backgroundColor: C.navy, paddingHorizontal: 36, paddingTop: 24, paddingBottom: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  goldLine: { height: 3, backgroundColor: C.gold },
  eyebrow: { fontFamily: "Montserrat", fontWeight: 700, fontSize: 7.5, letterSpacing: 1.6, color: C.gold, textAlign: "right" },
  title: { fontFamily: "DMSerif", fontSize: 21, color: "#ffffff", marginTop: 3, textAlign: "right", maxWidth: 330 },
  sub: { fontFamily: "Inter", fontSize: 9, color: C.silver, marginTop: 3, textAlign: "right" },
  body: { paddingHorizontal: 36, paddingTop: 2 },
  stats: { flexDirection: "row", gap: 8, marginBottom: 14 },
  stat: { flexGrow: 1, flexBasis: 0, backgroundColor: C.ivory, borderRadius: 6, paddingVertical: 7, paddingHorizontal: 10, borderLeftWidth: 2.5, borderLeftColor: C.gold },
  statN: { fontFamily: "Montserrat", fontWeight: 700, fontSize: 13, color: C.navy },
  statL: { fontSize: 7.5, color: C.ink2, marginTop: 1 },
  day: { marginBottom: 10 },
  dayHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: C.silver, paddingBottom: 4, marginBottom: 2 },
  dayName: { fontFamily: "Montserrat", fontWeight: 700, fontSize: 10.5, color: C.navy },
  dayDate: { fontFamily: "Inter", fontWeight: 500, fontSize: 9, color: C.ink2 },
  dayCount: { fontFamily: "Montserrat", fontWeight: 600, fontSize: 7.5, color: C.goldDk },
  th: { flexDirection: "row", paddingVertical: 4, paddingHorizontal: 6 },
  thT: { fontFamily: "Montserrat", fontWeight: 700, fontSize: 6.8, letterSpacing: 0.8, color: C.ink2 },
  row: { flexDirection: "row", paddingVertical: 5.5, paddingHorizontal: 6, borderRadius: 4, alignItems: "flex-start" },
  zebra: { backgroundColor: "#f6f8fa" },
  time: { fontFamily: "Montserrat", fontWeight: 600, fontSize: 8.6, color: C.navy },
  main: { fontFamily: "Inter", fontWeight: 600, fontSize: 9 },
  muted: { fontSize: 7.8, color: C.ink2, marginTop: 1.5 },
  chip: { fontFamily: "Montserrat", fontWeight: 700, fontSize: 6.6, letterSpacing: 0.5, paddingVertical: 2, paddingHorizontal: 5, borderRadius: 8, alignSelf: "flex-start" },
  empty: { fontSize: 8.5, color: C.ink2, paddingVertical: 5, paddingHorizontal: 6, fontStyle: "normal" },
  gap: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10, paddingVertical: 5, paddingHorizontal: 8, borderRadius: 4, backgroundColor: C.ivory },
  gapT: { fontSize: 8, color: C.ink2 },
  foot: { position: "absolute", bottom: 20, left: 36, right: 36, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", borderTopWidth: 1, borderTopColor: C.line, paddingTop: 7 },
  footT: { fontSize: 7, color: C.ink2 },
  footB: { fontFamily: "Montserrat", fontWeight: 700, fontSize: 7.2, color: C.navy },
  note: { marginTop: 8, fontSize: 7.8, color: C.ink2 },
});

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", ...o });
const dayName = (d: string) => fmt({ weekday: "long" }).format(asDate(d));
const dayDate = (d: string) => fmt({ day: "numeric", month: "long", year: "numeric" }).format(asDate(d));
const short = (d: string) => fmt({ day: "numeric", month: "short", year: "numeric" }).format(asDate(d));
const period = (a: string, b: string) => (a === b ? `${dayName(a)}, ${dayDate(a)}` : `${short(a)} – ${short(b)}`);
const hm = (iso: string) => jktHm(iso).replace(":", ".");

export type PdfOpts = { from: string; to: string; publicView?: boolean; showEmptyDays?: boolean };

function Status({ r, pub }: { r: SchedRow; pub: boolean }) {
  if (r.status === "batal") return <Text style={[s.chip, { color: C.red, backgroundColor: "#fde8e7" }]}>BATAL</Text>;
  if (!pub && r.attendance) return <Text style={[s.chip, { color: r.attendance === "hadir" ? C.green : C.goldDk, backgroundColor: r.attendance === "hadir" ? "#e3f4ea" : "#f8efdf" }]}>{(ATT_LABEL[r.attendance] ?? r.attendance).toUpperCase()}</Text>;
  if (r.status === "selesai") return <Text style={[s.chip, { color: C.ink2, backgroundColor: "#eef1f4" }]}>SELESAI</Text>;
  if (r.mode === "online") return <Text style={[s.chip, { color: C.navy2, backgroundColor: "#e6eef5" }]}>ONLINE</Text>;
  return null;
}

function SchedDoc({ feed, opts }: { feed: SchedFeed; opts: PdfOpts }) {
  const pub = !!opts.publicView;
  const who = feed.kind === "siswa" ? "teacher" : feed.kind === "pendidik" ? "student" : "both";
  const byDay = new Map<string, SchedRow[]>();
  for (const r of feed.rows) { const d = jktYmd(r.starts_at); (byDay.get(d) ?? byDay.set(d, []).get(d)!).push(r); }
  const days: string[] = [];
  const span = Math.round((Date.parse(opts.to) - Date.parse(opts.from)) / 86_400_000) + 1;
  const showEmpty = opts.showEmptyDays ?? span <= 14;
  for (let d = opts.from; d <= opts.to; d = addDays(d, 1)) if (byDay.has(d) || showEmpty) days.push(d);
  const live = feed.rows.filter((r) => r.status !== "batal");
  const hours = live.reduce((a, r) => a + (Date.parse(r.ends_at) - Date.parse(r.starts_at)) / 3_600_000, 0);
  const people = new Set(live.map((r) => (who === "student" ? r.student_id : r.teacher_id)).filter(Boolean)).size;
  const subjects = new Set(live.map((r) => r.subject).filter(Boolean)).size;
  const made = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date());
  const cols = who === "both"
    ? [{ k: "Waktu", w: 62 }, { k: "Siswa", w: 0 }, { k: "Mapel / pendidik", w: 0 }, { k: "Tempat", w: 104 }, { k: "", w: 50 }]
    : [{ k: "Waktu", w: 62 }, { k: "Mapel", w: 0 }, { k: who === "teacher" ? "Pendidik" : "Siswa", w: 0 }, { k: "Tempat", w: 112 }, { k: "", w: 50 }];
  const cell = (i: number) => (cols[i].w ? { width: cols[i].w, paddingRight: i === 3 ? 8 : 0 } : { flexGrow: 1, flexBasis: 0, paddingRight: 8 });
  // Consecutive empty days collapse into one quiet line ("Sabtu – Minggu · tidak ada sesi").
  const blocks: ({ d: string } | { gap: [string, string] })[] = [];
  for (const d of days) {
    if (byDay.has(d)) { blocks.push({ d }); continue; }
    const last = blocks[blocks.length - 1];
    if (last && "gap" in last && addDays(last.gap[1], 1) === d) last.gap[1] = d; else blocks.push({ gap: [d, d] });
  }
  const title = feed.kind === "kelompok" || feed.kind === "semua" ? feed.label : feed.label;
  const eyebrow = feed.kind === "pendidik" ? "JADWAL MENGAJAR" : feed.kind === "siswa" ? "JADWAL BELAJAR" : feed.kind === "kelompok" ? "JADWAL KELOMPOK" : "JADWAL SESI";
  return (
    <Document title={`Jadwal ${title} · ${period(opts.from, opts.to)}`} author="CGI Homeschool" creator="CGI School Management" language="id">
      <Page size="A4" style={s.page} wrap>
        <View fixed style={{ marginBottom: 14 }}>
          <View style={s.band}>
            <Image src={{ data: logoWhite(), format: "png" }} style={{ height: 46, width: 72 }} />
            <View style={{ alignItems: "flex-end" }}>
              <Text style={s.eyebrow}>{eyebrow}</Text>
              <Text style={s.title}>{title}</Text>
              <Text style={s.sub}>{[feed.sub, period(opts.from, opts.to)].filter(Boolean).join("  ·  ")}</Text>
            </View>
          </View>
          <View style={s.goldLine} />
        </View>
        <View style={s.body}>
          <View style={s.stats}>
            <View style={s.stat}><Text style={s.statN}>{live.length}</Text><Text style={s.statL}>sesi terjadwal</Text></View>
            <View style={s.stat}><Text style={s.statN}>{hours.toLocaleString("id-ID", { maximumFractionDigits: 1 })}</Text><Text style={s.statL}>jam belajar</Text></View>
            <View style={s.stat}><Text style={s.statN}>{subjects}</Text><Text style={s.statL}>mata pelajaran</Text></View>
            <View style={s.stat}><Text style={s.statN}>{people}</Text><Text style={s.statL}>{who === "student" ? "siswa" : "pendidik"}</Text></View>
          </View>
          {days.length === 0 && <Text style={s.empty}>Belum ada sesi pada rentang ini.</Text>}
          {blocks.map((b) => {
            if ("gap" in b) {
              const [a, z] = b.gap;
              return (
                <View key={a} style={s.gap} wrap={false}>
                  <Text style={[s.dayName, { fontSize: 8.6 }]}>{a === z ? dayName(a) : `${dayName(a)} – ${dayName(z)}`}</Text>
                  <Text style={s.gapT}>{a === z ? dayDate(a) : `${short(a)} – ${short(z)}`}  ·  tidak ada sesi</Text>
                </View>
              );
            }
            const d = b.d;
            const rows = byDay.get(d) ?? [];
            return (
              <View key={d} style={s.day} wrap={rows.length > 10}>
                <View style={s.dayHead} minPresenceAhead={40}>
                  <Text><Text style={s.dayName}>{dayName(d)}</Text><Text style={s.dayDate}>   {dayDate(d)}</Text></Text>
                  <Text style={s.dayCount}>{rows.length ? `${rows.length} SESI` : ""}</Text>
                </View>
                {(
                  <>
                    <View style={s.th}>{cols.map((c, i) => <Text key={i} style={[s.thT, cell(i)]}>{c.k.toUpperCase()}</Text>)}</View>
                    {rows.map((r, i) => {
                      const kind = kindLabel(r.kind);
                      const subj = [r.subject ?? "Sesi", kind].filter(Boolean).join(" · ");
                      const student = r.student_name ?? "—";
                      return (
                        <View key={r.id} style={[s.row, i % 2 === 1 ? s.zebra : {}]} wrap={false}>
                          <Text style={[s.time, cell(0)]}>{hm(r.starts_at)}–{hm(r.ends_at)}</Text>
                          {who === "both" ? (
                            <>
                              <View style={cell(1)}><Text style={s.main}>{student}</Text>{r.student_nick && r.student_nick !== student ? <Text style={s.muted}>{r.student_nick}</Text> : null}</View>
                              <View style={cell(2)}><Text style={s.main}>{subj}</Text><Text style={s.muted}>{r.teacher_name ?? "Pendidik belum ditentukan"}</Text></View>
                            </>
                          ) : (
                            <>
                              <View style={cell(1)}><Text style={s.main}>{subj}</Text>{!pub && r.topic ? <Text style={s.muted}>{r.topic}</Text> : null}</View>
                              <View style={cell(2)}><Text style={s.main}>{(who === "teacher" ? r.teacher_name : student) ?? "—"}</Text></View>
                            </>
                          )}
                          <View style={cell(3)}>
                            <Text style={{ fontSize: 8.4 }}>{placeOf(r)}</Text>
                            {!pub && r.mode === "online" && r.meeting_link ? <Link src={r.meeting_link} style={[s.muted, { color: C.navy2 }]}>Gabung kelas</Link> : null}
                            {!pub && r.mode !== "online" && r.venue_note && r.location_name ? <Text style={s.muted}>{r.venue_note}</Text> : null}
                          </View>
                          <View style={cell(4)}><Status r={r} pub={pub} /></View>
                        </View>
                      );
                    })}
                  </>
                )}
              </View>
            );
          })}
          <Text style={s.note}>Jadwal dapat berubah. Untuk konfirmasi atau perubahan, hubungi admin CGI Homeschool.</Text>
        </View>
        <View style={s.foot} fixed>
          <View>
            <Text style={s.footB}>CGI Homeschool</Text>
            <Text style={s.footT}>Yayasan Cendekia Global Intrapersona · Jakarta</Text>
          </View>
          <Text style={s.footT} render={({ pageNumber, totalPages }) => `Dibuat ${made} WIB  ·  Halaman ${pageNumber}/${totalPages}`} />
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
