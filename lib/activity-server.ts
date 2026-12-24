import "server-only";
import { getMe } from "@/lib/data";
import { RES } from "@/lib/resources";
import { bulan, rupiah, tgl } from "@/lib/format";
import { bounds, describe, idsIn, moduleTables, roleName, TABLES, type Entry, type Filter, type LogRow, type Named, type Names, type Person } from "@/lib/activity";

type Row = Record<string, unknown>;
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const who = (r: Row, k = "student") => s((r[k] as Row | null)?.full_name);
const join = (...x: string[]) => x.filter(Boolean).join(" · ");
const PERIOD: Record<string, string> = { tengah_semester: "tengah semester", semester: "semester" };
const STUDENT = "student:students(full_name)";

/** columns and wording for a record's name; tables of data modules not listed here use their title field */
const NAMES: Record<string, { cols: string; name: (r: Row) => string; href?: (r: Row) => string; live?: false }> = {
  sessions: { cols: `subject, starts_at, ${STUDENT}`, name: (r) => join(s(r.subject), who(r), tgl(r.starts_at, true)) },
  incidents: { cols: `kind, occurred_at, ${STUDENT}`, name: (r) => join(s(r.kind), who(r), tgl(r.occurred_at)) },
  plps: { cols: STUDENT, name: (r) => who(r) },
  grades: { cols: `subject, assessment, ${STUDENT}`, name: (r) => join(s(r.subject), who(r)) },
  growth_ratings: { cols: `period, ${STUDENT}`, name: (r) => join(who(r), PERIOD[s(r.period)] ?? "") },
  portfolio_items: { cols: `title, ${STUDENT}`, name: (r) => join(s(r.title), who(r)) },
  reports: { cols: `period, ${STUDENT}`, name: (r) => join(who(r), PERIOD[s(r.period)] ?? "") },
  exam_entries: { cols: `subject_code, ${STUDENT}`, name: (r) => join(who(r), s(r.subject_code)) },
  invoices: { cols: `number, ${STUDENT}`, name: (r) => join(s(r.number), who(r)) },
  payments: { cols: `amount, invoice:invoices(number, ${STUDENT})`, name: (r) => { const i = (r.invoice ?? {}) as Row; return join(rupiah(r.amount), s(i.number), who(i)); } },
  cash_ledger: { cols: "description, amount", name: (r) => join(s(r.description), rupiah(r.amount)) },
  payroll: { cols: "period_month, teacher:teachers(full_name)", name: (r) => join(who(r, "teacher"), bulan(r.period_month)) },
  complaints: { cols: "category, reporter_name", name: (r) => join(s(r.category), s(r.reporter_name)) },
  letters: { cols: "number, subject", name: (r) => join(s(r.subject), s(r.number)) },
  ncrs: { cols: "number", name: (r) => s(r.number) },
  documents: { cols: "title", name: (r) => s(r.title), href: (r) => `/dokumen/${r.id}` },
  todos: { cols: "title", name: (r) => s(r.title), href: (r) => `/todo?t=${r.id}` },
  todo_lists: { cols: "name", name: (r) => s(r.name) },
  agenda_items: { cols: "title, starts_at", name: (r) => s(r.title), href: (r) => `/kalender?hari=${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(s(r.starts_at)))}&agenda=${r.id}` },
  rooms: { cols: "name", name: (r) => s(r.name) },
  room_bookings: { cols: "purpose, starts_at", name: (r) => join(s(r.purpose), tgl(r.starts_at, true)) },
  summary_notes: { cols: "period_from, period_to, unit", name: (r) => `${tgl(r.period_from)} – ${tgl(r.period_to)}`,
    href: (r) => (r.unit === "custom" ? `/ringkasan?p=kustom&from=${r.period_from}&to=${r.period_to}` : `/ringkasan?p=${r.unit}&d=${r.period_from}`) },
  profiles: { cols: "full_name", name: (r) => s(r.full_name), live: false },
};

/** Names come through the reader's own access: what they may not open stays unnamed. */
async function namesFor(rows: LogRow[]): Promise<Names> {
  const { supabase } = await getMe();
  const out: Names = {};
  await Promise.all(Object.entries(idsIn(rows)).map(async ([table, set]) => {
    const res = TABLES[table]?.res ? RES[TABLES[table].res!] : undefined;
    const def = NAMES[table] ?? (res && { cols: res.titleField, name: (r: Row) => s(r[res.titleField]) });
    if (!def) return;
    const live = (def as { live?: false }).live !== false;
    const ids = [...set], map: Record<string, Named> = (out[table] = {});
    // ids travel in the URL: keep each request short
    const parts = Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => ids.slice(i * 100, i * 100 + 100));
    await Promise.all(parts.map(async (p) => {
      const { data, error } = await supabase.from(table).select(`id, ${live ? "deleted_at, " : ""}${def.cols}`).in("id", p);
      if (error) console.warn("aktivitas:", table, error.message);
      for (const r of (data ?? []) as unknown as Row[]) {
        const href = (def as { href?: (r: Row) => string }).href?.(r) ?? (res ? `/${res.key}/${r.id}` : undefined);
        const n = def.name(r);
        map[s(r.id)] = { n: n.length > 90 ? `${n.slice(0, 89)}…` : n || "(tanpa nama)", href, gone: !!r.deleted_at };
      }
    }));
  }));
  return out;
}

export const PAGE = 60;
export type Feed = { entries: Entry[]; next: number | null; error?: string };

export async function loadFeed(f: Filter, before: number | null = null, limit = PAGE): Promise<Feed> {
  const { supabase } = await getMe();
  const { data, error } = await supabase.rpc("activity_feed", {
    p_actor: f.orang ?? null, p_tables: f.modul ? moduleTables(f.modul) : null, p_kinds: f.jenis ? [f.jenis] : null, ...bounds(f), p_before: before, p_limit: limit,
  });
  if (error) return { entries: [], next: null, error: error.message };
  const rows = (data ?? []) as LogRow[];
  const names = await namesFor(rows);
  return { entries: rows.map((r) => describe(r, names)), next: rows.length === limit ? rows[rows.length - 1].id : null };
}

type Counted = { actor: string; name: string | null; n: number; last_at: string; days: Record<string, number>; hours: Record<string, number>; tables: Record<string, number> };

/** everyone on the staff, busiest first, plus portal users who did something; quiet people are listed too */
export async function loadPeople(f: Filter): Promise<Person[]> {
  const { supabase, profile, perms } = await getMe();
  const [{ data: counted }, { data: profiles }] = await Promise.all([
    supabase.rpc("activity_people", bounds(f)),
    supabase.from("profiles").select("id, full_name, role, title, avatar_path, last_seen_at, is_active"),
  ]);
  const by = new Map(((counted ?? []) as Counted[]).map((c) => [c.actor, c]));
  const admin = !!perms.pengaturan?.write;
  const out: Person[] = [];
  for (const p of (profiles ?? []) as Row[]) {
    const c = by.get(s(p.id)); by.delete(s(p.id));
    const portal = p.role === "pendidik" || p.role === "orang_tua";
    if (!c && (portal || p.is_active === false) && p.id !== f.orang) continue;
    out.push({ id: s(p.id), name: s(p.full_name), role: s(p.title) || roleName(s(p.role)), avatar: (p.avatar_path as string | null) ?? null, me: p.id === profile.id, n: c?.n ?? 0, lastAt: c?.last_at ?? null,
      seen: admin || p.id === profile.id ? ((p.last_seen_at as string | null) ?? null) : undefined, days: c?.days ?? {}, hours: c?.hours ?? {}, tables: c?.tables ?? {} });
  }
  // accounts that no longer exist keep the name they had
  for (const c of by.values()) out.push({ id: c.actor, name: c.name ?? "Akun dihapus", role: "Akun dihapus", avatar: null, me: false, n: c.n, lastAt: c.last_at, days: c.days, hours: c.hours, tables: c.tables });
  return out.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

/** modules this user can filter by */
export async function moduleOptions(): Promise<string[]> {
  const { perms } = await getMe();
  const mods = [...new Set(Object.values(TABLES).map((t) => t.module))];
  return mods.filter((m) => (m === "todo" ? true : m === "akun" ? perms.pengaturan?.write : perms[m]?.read));
}
