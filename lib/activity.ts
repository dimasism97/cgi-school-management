/** Activity log (backlog 9): filters, and audit_log rows turned into readable Indonesian sentences. No server imports, safe in the browser. */
import { RES, RESOURCES, STATIC_PAGES, type Field } from "@/lib/resources";
import { display, tgl } from "@/lib/format";
import { addDays, makePeriod, rangeLabel, todayJkt } from "@/lib/summary";

export type Kind = "tambah" | "ubah" | "hapus" | "berkas" | "sesi";
export const KINDS: [Kind, string][] = [["tambah", "Menambah data"], ["ubah", "Mengubah data"], ["hapus", "Menghapus data"], ["berkas", "Dokumen, ekspor & cetak"], ["sesi", "Masuk & keluar"]];

export type LogRow = { id: number; at: string; actor: string | null; actor_name: string | null; table_name: string; record_id: string | null; action: string; kind: Kind; changes: Record<string, unknown> | null };
/** a record's name as the reader may see it */
export type Named = { n: string; href?: string; gone?: boolean };
export type Names = Record<string, Record<string, Named>>;
export type Change = { label: string; from?: string; to?: string; note?: string };
export type Entry = {
  id: number; at: string; actor: string | null; who: string; table: string; icon: string; kind: Kind;
  verb: string; noun: string; name?: string; href?: string; gone?: boolean; tail?: string; changes: Change[];
};

/* ---------- tables: what a row of each is called ---------- */
type T = { noun: string; module: string; icon: string; res?: string };
const NOUN: Record<string, string> = {
  leads: "calon siswa", students: "siswa", teachers: "pendidik", sessions: "sesi", locations: "lokasi", lc_events: "Learning Center Day", incidents: "insiden",
  plps: "PLP", grades: "nilai", growth_ratings: "penilaian karakter", portfolio_items: "karya portofolio", reports: "laporan perkembangan", exams: "jadwal ujian", exam_entries: "peserta ujian",
  invoices: "tagihan", payments: "pembayaran", cash_ledger: "transaksi kas", payroll: "honor", fee_plans: "paket SPP", complaints: "keluhan", letters: "surat", inventory: "barang inventaris",
  quality_objectives: "sasaran mutu", risks: "risiko", ncrs: "NCR", academic_terms: "semester",
};
export const TABLES: Record<string, T> = {
  ...Object.fromEntries(RESOURCES.map((r) => [r.table, { noun: NOUN[r.table] ?? r.singular.toLowerCase(), module: r.module, icon: r.icon, res: r.key }])),
  documents: { noun: "dokumen", module: "dokumen", icon: "FileText" },
  todos: { noun: "to-do", module: "todo", icon: "ListTodo" },
  agenda_items: { noun: "agenda", module: "todo", icon: "CalendarDays" },
  rooms: { noun: "ruangan", module: "lokasi", icon: "MapPin" },
  room_bookings: { noun: "pemesanan ruangan", module: "lokasi", icon: "CalendarClock" },
  summary_notes: { noun: "catatan laporan", module: "dashboard", icon: "ClipboardList" },
  profiles: { noun: "akun", module: "akun", icon: "Users" },
  permissions: { noun: "hak akses", module: "akun", icon: "ShieldCheck" },
};
/** filter value → what activity_feed gets: the module's tables and the exports, prints and openings that belong to it */
export function moduleTables(m: string): string[] {
  const t = Object.entries(TABLES).filter(([, v]) => v.module === m);
  const files = [...t.map(([, v]) => v.res), ...Object.entries(STATIC_PAGES).filter(([, p]) => p.module === m).map(([k]) => k)].filter(Boolean);
  return [...t.map(([k]) => k), ...files.map((k) => `sesi:${k}`)];
}
export const tableOfRes = (res: string) => (res === "dokumen" ? "documents" : RES[res]?.table);

/* ---------- filters (URL) ---------- */
export type Span = "hari" | "7" | "30" | "rentang";
export type Filter = { orang?: string; modul?: string; jenis?: Kind; p: Span; from: string; to: string };
export const SPANS: [Span, string][] = [["hari", "Hari ini"], ["7", "7 hari"], ["30", "30 hari"], ["rentang", "Rentang"]];
const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i;
const YMD = /^\d{4}-\d{2}-\d{2}$/;

export function parseFilter(sp: Record<string, string | string[] | undefined>, me: string): Filter {
  const one = (k: string) => { const v = sp[k]; return typeof v === "string" && v ? v : undefined; };
  const today = todayJkt();
  const orang = one("orang"), jenis = one("jenis") as Kind | undefined, modul = one("modul");
  const base = {
    orang: orang === "saya" ? me : orang && UUID.test(orang) ? orang : undefined,
    jenis: KINDS.some(([k]) => k === jenis) ? jenis : undefined,
    modul: modul && Object.values(TABLES).some((t) => t.module === modul) ? modul : undefined,
  };
  const p = one("p"), from = one("from"), to = one("to");
  if (p === "rentang" && from && YMD.test(from) && !isNaN(Date.parse(from))) { const r = makePeriod("kustom", from, to); return { ...base, p, from: r.from, to: r.to }; }
  if (p === "hari") return { ...base, p, from: today, to: today };
  if (p === "30") return { ...base, p, from: addDays(today, -29), to: today };
  return { ...base, p: "7", from: addDays(today, -6), to: today };
}
export function filterHref(f: Filter, patch: Partial<Filter> = {}) {
  const n = { ...f, ...patch };
  const u = new URLSearchParams();
  if (n.orang) u.set("orang", n.orang);
  if (n.modul) u.set("modul", n.modul);
  if (n.jenis) u.set("jenis", n.jenis);
  if (n.p !== "7") u.set("p", n.p);
  if (n.p === "rentang") { u.set("from", n.from); u.set("to", n.to); }
  const s = u.toString();
  return `/aktivitas${s ? `?${s}` : ""}`;
}
export const spanLabel = (f: Filter) => (f.p === "hari" ? "hari ini" : f.p === "rentang" ? rangeLabel(f.from, f.to) : `${f.p} hari terakhir`);
export const bounds = (f: Filter) => ({ p_from: `${f.from}T00:00:00+07:00`, p_to: `${addDays(f.to, 1)}T00:00:00+07:00` });

/* ---------- people ---------- */
export type Person = {
  id: string; name: string; role: string; avatar: string | null; me: boolean; n: number; lastAt: string | null;
  /** last time the app was open (null = never); undefined = the reader may not see it */
  seen?: string | null;
  days: Record<string, number>; hours: Record<string, number>; tables: Record<string, number>;
};

/* ---------- sentences ---------- */
const HIDE = new Set(["id", "updated_at", "updated_by", "created_at", "created_by", "deleted_at", "is_demo", "content", "html", "locked_by", "locked_at", "search", "fts", "sort", "owner",
  "done_by", "approved_by", "approved_at", "sent_at", "list_name", "series_id", "payment_id", "payroll_id"]);
const FILES: Record<string, string> = { photo_path: "Foto", proof_path: "Bukti bayar", avatar_path: "Foto profil", file_url: "Berkas" };
const LABEL: Record<string, string> = {
  title: "Judul", notes: "Catatan", due_date: "Tenggat", due_time: "Jam", important: "Penting", my_day: "Hari Ini", remind_at: "Pengingat", repeat: "Ulangi", assigned_to: "Ditugaskan ke", list_id: "Daftar",
  shared: "Dibagikan", steps: "Langkah", starts_at: "Mulai", ends_at: "Selesai", all_day: "Seharian", location: "Tempat", meeting_link: "Link rapat", visibility: "Terlihat oleh", attendees: "Peserta",
  remind_min: "Pengingat (menit)", kind: "Jenis", folder: "Folder", highlights: "Sorotan", issues: "Kendala", actions: "Tindak lanjut", capacity: "Kapasitas", facilities: "Fasilitas", is_active: "Aktif",
  purpose: "Keperluan", booked_for: "Untuk", participants: "Peserta", status: "Status", name: "Nama", paid: "Terbayar", total: "Total", gross: "Bruto", net: "Diterima",
};
const JSON_COLS = new Set(["steps", "attendees", "availability_grid", "scope"]);

const cut = (s: string, n = 70) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const pair = (v: unknown) => (v ?? {}) as { dari?: unknown; ke?: unknown };
const opt = (res: string | undefined, col: string, v: unknown) => display(res ? RES[res]?.fields.find((f) => f.name === col) : undefined, v);

function show(f: Field | undefined, col: string, v: unknown, names: Names): string {
  if (v === null || v === undefined || v === "") return "kosong";
  if (f?.type === "ref" && f.ref) return names[RES[f.ref].table]?.[String(v)]?.n ?? "(tidak terlihat)";
  if (col === "assigned_to") return names.profiles?.[String(v)]?.n ?? "(tidak terlihat)";
  if (col === "list_id") return names.todo_lists?.[String(v)]?.n ?? "(daftar lain)";
  if (f) return cut(display(f, v));
  if (typeof v === "boolean") return v ? "Ya" : "Tidak";
  if (/_at$/.test(col)) return tgl(v, true);
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return tgl(v);
  return cut(String(v).replace(/_/g, " "));
}

function changesOf(table: string, ch: Record<string, unknown>, names: Names, used: Set<string>): Change[] {
  const res = TABLES[table]?.res;
  const out: Change[] = [];
  for (const [k, v] of Object.entries(ch)) {
    if (HIDE.has(k) || used.has(k)) continue;
    const p = pair(v);
    if (typeof v !== "object" || v === null || !("ke" in p || "dari" in p)) continue;
    const f = res ? RES[res].fields.find((x) => x.name === k) : undefined;
    const label = FILES[k] ?? f?.label ?? LABEL[k] ?? k.replace(/_/g, " ");
    if (FILES[k]) out.push({ label, note: p.ke ? (p.dari ? "diganti" : "ditambahkan") : "dihapus" });
    else if (JSON_COLS.has(k) || (typeof p.ke === "object" && p.ke !== null)) out.push({ label, note: "diperbarui" });
    else out.push({ label, from: show(f, k, p.dari, names), to: show(f, k, p.ke, names) });
  }
  return out;
}

/** the record's own name inside an insert/delete row, for records that no longer exist */
function ownName(table: string, ch: Record<string, unknown>, names: Names): string | undefined {
  const s = (k: string) => (ch[k] === null || ch[k] === undefined || ch[k] === "" ? undefined : String(ch[k]));
  const student = s("student_id") && names.students?.[s("student_id")!]?.n;
  if (table === "sessions") return [s("subject"), student, s("starts_at") && tgl(s("starts_at"), true)].filter(Boolean).join(" · ") || undefined;
  if (table === "reports" || table === "growth_ratings" || table === "plps") return student || undefined;
  if (table === "profiles") return s("username") && `@${s("username")}`;
  if (table === "payments") return s("amount") && display({ name: "amount", label: "", type: "money" }, ch.amount);
  const n = s("full_name") ?? s("child_name") ?? s("title") ?? s("name") ?? s("number") ?? s("subject") ?? s("risk") ?? s("description") ?? s("category") ?? s("reference") ?? s("subject_code") ?? s("kind");
  return [n && cut(n, 60), student].filter(Boolean).join(" · ") || undefined;
}

const ROLE: Record<string, string> = { pimpinan: "Pimpinan", akademik: "Kepala Akademik", operasional: "Kepala Operasional", manager: "Manager Sekolah", admin_akademik: "Admin Akademik", admin_keuangan: "Admin Keuangan & TU", pendidik: "Pendidik", orang_tua: "Orang tua" };
export const roleName = (r: string) => ROLE[r] ?? r;
const access = (v: unknown) => { const a = (v ?? {}) as { read?: boolean; write?: boolean }; return a.write ? "lihat & ubah" : a.read ? "lihat saja" : "tanpa akses"; };
const FORMAT: Record<string, string> = { xlsx: "ke Excel", csv: "ke CSV", docx: "ke Word", pdf: "sebagai PDF" };

type Say = { verb: string; noun?: string; name?: string; tail?: string; used?: string[] };

/** updates that mean something more than "changed a field" */
function special(table: string, ch: Record<string, unknown>): Say | null {
  const has = (k: string) => k in ch;
  const to = (k: string) => pair(ch[k]).ke;
  const status = to("status");
  if (has("deleted_at")) return to("deleted_at") ? { verb: "menghapus", used: Object.keys(ch) } : { verb: "mengembalikan" };
  switch (table) {
    case "leads":
      if (has("stage")) return { verb: "memindahkan", tail: `ke tahap ${opt("ppdb", "stage", to("stage"))} (dari ${opt("ppdb", "stage", pair(ch.stage).dari) || "kosong"})`, used: ["stage"] };
      break;
    case "cash_ledger":
      if (has("approved")) return { verb: to("approved") ? "menyetujui" : "membatalkan persetujuan", used: ["approved"] };
      break;
    case "payroll":
      if (status === "disetujui") return { verb: "menyetujui", used: ["status"] };
      if (status === "dibayar") return { verb: "membayar", used: ["status", "paid_on"] };
      break;
    case "plps": if (status === "disetujui") return { verb: "menyetujui", used: ["status", "approved_date"] }; break;
    case "reports":
      if (status === "final") return { verb: "memfinalkan", used: ["status"] };
      if (status === "terkirim") return { verb: "menandai terkirim", used: ["status"] };
      break;
    case "sessions":
      if (has("attendance") && to("attendance")) return { verb: "mencatat kehadiran", tail: `: ${opt("jadwal", "attendance", to("attendance"))}`, used: ["attendance", ...(status === "selesai" ? ["status"] : [])] };
      if (status === "batal") return { verb: "membatalkan", used: ["status"] };
      if (has("starts_at")) return { verb: "memindahkan jadwal", tail: `ke ${tgl(to("starts_at"), true)} (dari ${tgl(pair(ch.starts_at).dari, true)})`, used: ["starts_at", "ends_at"] };
      break;
    case "todos":
      if (has("done_at")) return { verb: to("done_at") ? "menyelesaikan" : "membuka lagi", used: ["done_at"] };
      break;
    case "agenda_items": if (has("starts_at")) return { verb: "memindahkan jadwal", tail: `ke ${tgl(to("starts_at"), true)}`, used: ["starts_at", "ends_at"] }; break;
    case "complaints": if (has("resolved_on") && to("resolved_on")) return { verb: "menyelesaikan", used: ["resolved_on"] }; break;
    case "ncrs": if (has("closed_on") && to("closed_on")) return { verb: "menutup", used: ["closed_on"] }; break;
    case "documents":
      // older rows logged the edit lock; that is somebody opening the editor, not a change
      if (Object.keys(ch).every((k) => /^locked_|^updated_by$/.test(k))) return { verb: "membuka editor", used: [] };
      if (has("title")) return { verb: "mengganti nama", tail: `(sebelumnya “${cut(String(pair(ch.title).dari ?? ""), 50)}”)`, used: ["title"] }; break;
  }
  const visible = Object.keys(ch).filter((k) => !HIDE.has(k));
  if (visible.length === 1 && FILES[visible[0]]) {
    const p = pair(ch[visible[0]]), what = FILES[visible[0]].toLowerCase();
    return { verb: `${p.ke ? (p.dari ? "mengganti" : "menambahkan") : "menghapus"} ${what}`, used: visible };
  }
  if (visible.length === 1 && visible[0] === "status" && status) {
    if (["incidents", "risks", "plps", "letters"].includes(table) && status === "selesai") return { verb: "menyelesaikan", used: ["status"] };
    return { verb: "mengubah status", tail: `menjadi ${opt(TABLES[table]?.res, "status", status)}`, used: ["status"] };
  }
  return null;
}

/** sign-ins, exports, imports, prints and documents */
function event(r: LogRow, names: Names): Say & { icon: string; href?: string; gone?: boolean } {
  const c = r.changes ?? {};
  const s = (k: string) => (typeof c[k] === "string" && c[k] ? (c[k] as string) : undefined);
  const n = (k: string) => (typeof c[k] === "number" ? (c[k] as number) : 0);
  const res = s("res") ?? "", table = tableOfRes(res);
  const page = RES[res]?.title ?? STATIC_PAGES[res]?.label ?? res;
  const rec = table && s("id") ? names[table]?.[s("id")!] : undefined;
  const noun = table ? TABLES[table].noun : "halaman";
  const known = { name: rec?.n ?? "(tidak terlihat)", href: rec?.gone ? undefined : rec?.href, gone: rec?.gone };
  switch (r.action) {
    case "login": return { verb: "masuk", noun: "", tail: s("device") ? `lewat ${s("device")}` : undefined, icon: "LogIn" };
    case "logout": return { verb: "keluar", noun: "", tail: s("device") ? `dari ${s("device")}` : undefined, icon: "LogOut" };
    case "password": return { verb: "mengganti password", noun: "", icon: "KeyRound" };
    case "open_document": return { verb: "membuka", noun: "dokumen", ...known, icon: "FileText" };
    case "edit_document": return { verb: "mengedit isi", noun: "dokumen", ...known, icon: "FileText" };
    case "print": return s("id") ? { verb: "mencetak", noun, ...known, icon: "Printer" } : { verb: "mencetak", noun: "halaman", name: s("name") ? `${page} · ${s("name")}` : page, icon: "Printer" };
    case "import": {
      const parts = [n("inserted") && `${n("inserted")} ditambahkan`, n("updated") && `${n("updated")} diperbarui`, n("failed") && `${n("failed")} gagal`].filter(Boolean).join(", ");
      return { verb: "mengimpor", noun: "data", name: page, tail: parts ? `(${parts})` : undefined, icon: "Upload" };
    }
    case "export": {
      const f = FORMAT[s("format") ?? ""];
      if (s("id")) return { verb: "mengekspor", noun, ...known, tail: f, icon: "Download" };
      return { verb: "mengekspor", noun: "data", name: s("name") ?? page, tail: [f, c.n !== undefined && `(${n("n")} baris)`].filter(Boolean).join(" ") || undefined, icon: "Download" };
    }
    default: return { verb: r.action.replace(/_/g, " "), noun: "", icon: "History" };
  }
}

export function describe(r: LogRow, names: Names): Entry {
  const base = { id: r.id, at: r.at, actor: r.actor, who: r.actor_name ?? "Sistem", table: r.table_name, kind: r.kind };
  const ch = r.changes ?? {};
  if (r.table_name === "sesi") { const { used: _u, ...e } = event(r, names); return { ...base, ...e, noun: e.noun ?? "", changes: [] }; }
  const t = TABLES[r.table_name] ?? { noun: r.table_name.replace(/_/g, " "), module: "", icon: "History" };
  if (r.table_name === "permissions") {
    const p = ch as { role?: string; module?: string; dari?: unknown; ke?: unknown };
    return { ...base, icon: t.icon, verb: "mengubah", noun: "hak akses", name: roleName(p.role ?? ""), changes: [{ label: MODULE_LABEL[p.module ?? ""] ?? p.module ?? "", from: access(p.dari), to: access(p.ke) }] };
  }
  const rec = r.record_id ? names[r.table_name]?.[r.record_id] : undefined;
  const name = rec?.n ?? ownName(r.table_name, ch, names);
  const link = r.action === "delete" || rec?.gone ? undefined : rec?.href;
  const head = { ...base, icon: t.icon, noun: t.noun, name, href: link, gone: r.action === "delete" || rec?.gone };
  if (r.table_name === "profiles") {
    if (r.action === "insert") return { ...head, verb: "membuat", tail: `sebagai ${roleName(String(ch.role ?? ""))}`, changes: [] };
    if ("tautan_portal" in ch) return { ...head, verb: "mengatur tautan portal", changes: [] };
    if (ch.reset_password) return { ...head, verb: "mereset password", changes: [] };
    return { ...head, verb: ch.aktif === false ? "menonaktifkan" : "memperbarui", changes: ch.role ? [{ label: "Peran", note: roleName(String(ch.role)) }] : [] };
  }
  if (r.action === "insert") return { ...head, verb: r.table_name === "payments" ? "mencatat" : "menambahkan", changes: [] };
  if (r.action === "delete") return { ...head, verb: "menghapus permanen", changes: [] };
  const sp = special(r.table_name, ch);
  // a moved session: its name ends with the new time, which the sentence already says
  if (r.table_name === "sessions" && "starts_at" in ch && sp?.verb === "memindahkan jadwal") head.name = name?.split(" · ").slice(0, -1).join(" · ") || name;
  return { ...head, verb: sp?.verb ?? "mengubah", tail: sp?.tail, changes: changesOf(r.table_name, ch, names, new Set(sp?.used)) };
}

/** ids to look up before describe() can name things: table → ids */
export function idsIn(rows: LogRow[]) {
  const out: Record<string, Set<string>> = {};
  const add = (t: string | undefined, id: unknown) => { if (t && typeof id === "string" && UUID.test(id)) (out[t] ??= new Set()).add(id); };
  for (const r of rows) {
    const ch = r.changes ?? {};
    if (r.table_name === "sesi") { add(tableOfRes(String(ch.res ?? "")), ch.id); continue; }
    add(r.table_name, r.record_id);
    if (r.action !== "update") { add("students", ch.student_id); continue; }
    const res = TABLES[r.table_name]?.res;
    for (const [k, v] of Object.entries(ch)) {
      const f = res ? RES[res].fields.find((x) => x.name === k) : undefined;
      const t = f?.type === "ref" && f.ref ? RES[f.ref].table : k === "assigned_to" ? "profiles" : k === "list_id" ? "todo_lists" : undefined;
      if (t) { add(t, pair(v).dari); add(t, pair(v).ke); }
    }
  }
  return out;
}

export const MODULE_LABEL: Record<string, string> = {
  dashboard: "Dashboard & laporan", todo: "To Do & agenda", ppdb: "Pendaftaran (PPDB)", siswa: "Siswa", pendidik: "Pendidik", jadwal: "Jadwal & absensi", lokasi: "Lokasi & kegiatan", akademik: "Akademik", ujian: "Ujian",
  keuangan: "Keuangan", honor: "Honor pendidik", layanan: "Keluhan & layanan", tu: "Tata usaha", dokumen: "Dokumen", mutu: "Mutu (ISO)", pengaturan: "Tahun ajaran", akun: "Akun & hak akses",
};

/** plain text of an entry, for the Excel file */
export const sentence = (e: Entry) => `${[e.verb, e.noun, e.name].filter(Boolean).join(" ")}${e.tail ? (e.tail.startsWith(":") ? e.tail : ` ${e.tail}`) : ""}`;
export const changeText = (c: Change) => (c.note ? `${c.label}: ${c.note}` : `${c.label}: ${c.from} → ${c.to}`);

/* ---------- folding: one action = one line ---------- */
export type Item = { key: string; e: Entry; all: Entry[]; also: string[]; from: string };
const RANK: Record<string, number> = { payments: 0, payroll: 0, invoices: 2, cash_ledger: 3 };
const DONE: Record<Kind, string> = { tambah: "ditambahkan", ubah: "diperbarui", hapus: "dihapus", berkas: "dicatat", sesi: "dicatat" };
const RUN_GAP = 5 * 60e3;

export function fold(list: Entry[]): Item[] {
  // 1. rows written by one save share actor and timestamp: the main record leads, what triggers changed with it goes under "otomatis"
  const tx = new Map<string, Entry[]>();
  for (const e of list) { const k = `${e.actor}|${e.at}`; const g = tx.get(k); if (g) g.push(e); else tx.set(k, [e]); }
  const items: Item[] = [];
  for (const g of tx.values()) {
    const rank = (e: Entry) => RANK[e.table] ?? 1;
    const lead = g.reduce((a, b) => (rank(b) < rank(a) ? b : a));
    const all = g.filter((e) => e.table === lead.table && e.verb === lead.verb);
    const rest = new Map<string, { n: number; e: Entry }>();
    for (const e of g) if (!all.includes(e)) { const k = `${e.noun}|${e.kind}`; const x = rest.get(k); if (x) x.n++; else rest.set(k, { n: 1, e }); }
    items.push({ key: String(lead.id), e: lead, all, also: [...rest.values()].map(({ n, e }) => `${n > 1 ? `${n} ` : ""}${e.noun} ${DONE[e.kind]}`), from: lead.at });
  }
  // 2. the same thing three times or more in a row, minutes apart, becomes one line that opens
  const out: Item[] = [];
  const same = (a: Item, b: Item) => a.e.actor === b.e.actor && a.e.table === b.e.table && a.e.verb === b.e.verb && a.e.noun === b.e.noun && a.e.kind !== "sesi" && !a.also.length && !b.also.length;
  for (let i = 0; i < items.length;) {
    let j = i + 1;
    while (j < items.length && same(items[i], items[j]) && Date.parse(items[j - 1].from) - Date.parse(items[j].from) <= RUN_GAP) j++;
    const run = items.slice(i, j), all = run.flatMap((x) => x.all);
    if (run.length > 1 && all.length >= 3) out.push({ ...run[0], all, from: run[run.length - 1].from }); else out.push(...run);
    i = j;
  }
  return out;
}
