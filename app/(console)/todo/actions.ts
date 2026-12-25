"use server";
import { getMe } from "@/lib/data";
import { LIST_COLS, LIST_COLORS, TODO_COLS, addDays, nextDue, todayJkt, type Repeat, type Step, type Todo, type TodoList } from "@/lib/todo";

type R<T> = { error: string } | { data: T };
const friendly = (m: string) =>
  /row-level|permission/i.test(m) ? "Anda tidak punya hak untuk mengubah tugas ini"
  : /Daftar tidak ditemukan/i.test(m) ? "Daftar tidak ditemukan atau tidak dibagikan kepada Anda" : m;

const REPEATS = ["harian", "hari_kerja", "mingguan", "bulanan"];
const isDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isTime = (v: unknown) => typeof v === "string" && /^\d{2}:\d{2}(:\d{2})?$/.test(v);
const isUuid = (v: unknown) => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

/** Only these fields can be changed from the client, each validated */
function cleanPatch(p: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p)) {
    switch (k) {
      case "title": { const t = String(v ?? "").trim().slice(0, 300); if (!t) throw new Error("Judul tugas wajib diisi"); out.title = t; break; }
      case "notes": out.notes = v ? String(v).slice(0, 5000) : null; break;
      case "important": out.important = !!v; break;
      case "my_day": case "due_date": if (v !== null && !isDate(v)) throw new Error("Tanggal tidak valid"); out[k] = v; break;
      case "due_time": if (v !== null && !isTime(v)) throw new Error("Jam tidak valid"); out.due_time = v; break;
      case "remind_at": if (v !== null && (typeof v !== "string" || isNaN(Date.parse(v)))) throw new Error("Waktu pengingat tidak valid"); out.remind_at = v; break;
      case "repeat": if (v !== null && !REPEATS.includes(String(v))) throw new Error("Pengulangan tidak valid"); out.repeat = v; break;
      case "list_id": case "assigned_to": if (v !== null && !isUuid(v)) throw new Error("Pilihan tidak valid"); out[k] = v; break;
      case "sort": if (typeof v !== "number" || !isFinite(v)) throw new Error("Urutan tidak valid"); out.sort = v; break;
      case "steps": {
        if (!Array.isArray(v)) throw new Error("Langkah tidak valid");
        out.steps = (v as Step[]).slice(0, 50).map((s) => ({ id: String(s.id).slice(0, 40), title: String(s.title ?? "").trim().slice(0, 300), done: !!s.done })).filter((s) => s.title);
        break;
      }
      default: break; // ignore anything else (owner, shared, done_*: server/trigger controlled)
    }
  }
  return out;
}

export async function addTodo(input: { title: string; list_id?: string | null; important?: boolean; my_day?: string | null; due_date?: string | null; due_time?: string | null; assigned_to?: string | null; repeat?: Repeat | null; notes?: string | null }): Promise<R<Todo>> {
  const { supabase } = await getMe();
  let row: Record<string, unknown>;
  try {
    row = cleanPatch({ title: input.title, list_id: input.list_id ?? null, important: !!input.important, my_day: input.my_day ?? null, due_date: input.due_date ?? null, assigned_to: input.assigned_to ?? null,
      due_time: input.due_date ? input.due_time ?? null : null, repeat: input.repeat ?? null, notes: input.notes ?? null });
    if (row.repeat && !row.due_date) row.due_date = todayJkt();
  }
  catch (e) { return { error: (e as Error).message }; }
  const { data, error } = await supabase.from("todos").insert(row).select(TODO_COLS).single();
  if (error) return { error: friendly(error.message) };
  return { data: data as Todo };
}

export async function updateTodo(id: string, patch: Record<string, unknown>): Promise<R<Todo>> {
  if (!isUuid(id)) return { error: "Tugas tidak ditemukan" };
  const { supabase } = await getMe();
  let clean: Record<string, unknown>;
  try { clean = cleanPatch(patch); } catch (e) { return { error: (e as Error).message }; }
  if (!Object.keys(clean).length) return { error: "Tidak ada perubahan" };
  const { data, error } = await supabase.from("todos").update(clean).eq("id", id).select(TODO_COLS).single();
  if (error) return { error: friendly(error.message) };
  return { data: data as Todo };
}

/** Complete / reopen. Completing a repeating task creates its next occurrence (like Microsoft To Do). */
export async function setDone(id: string, done: boolean): Promise<R<{ todo: Todo; next?: Todo }>> {
  if (!isUuid(id)) return { error: "Tugas tidak ditemukan" };
  const { supabase, user } = await getMe();
  const { data, error } = await supabase.from("todos")
    .update(done ? { done_at: new Date().toISOString(), done_by: user.id } : { done_at: null, done_by: null })
    .eq("id", id).select(TODO_COLS).single();
  if (error) return { error: friendly(error.message) };
  const t = data as Todo;
  if (!done || !t.repeat) return { data: { todo: t } };
  // only spawn once: skip if the next occurrence already exists (re-complete after an undo)
  const base = t.due_date ?? todayJkt();
  const due = nextDue(t.repeat as Repeat, base);
  const { data: dup } = await supabase.from("todos").select("id").eq("title", t.title).eq("due_date", due).is("done_at", null).is("deleted_at", null)
    .filter("list_id", t.list_id ? "eq" : "is", t.list_id ?? null).limit(1);
  if (dup?.length) return { data: { todo: t } };
  const shift = Math.round((Date.parse(`${due}T00:00:00Z`) - Date.parse(`${base}T00:00:00Z`)) / 864e5);
  const remind = t.remind_at ? new Date(Date.parse(t.remind_at) + shift * 864e5).toISOString() : null;
  const { data: next, error: e2 } = await supabase.from("todos").insert({
    title: t.title, notes: t.notes, list_id: t.list_id, important: t.important, due_date: due, due_time: t.due_time, remind_at: remind,
    repeat: t.repeat, steps: (t.steps ?? []).map((s) => ({ ...s, done: false })), assigned_to: t.assigned_to,
    my_day: t.my_day && t.my_day >= todayJkt() && due === todayJkt() ? due : null,
  }).select(TODO_COLS).single();
  if (e2) return { data: { todo: t } };
  return { data: { todo: t, next: next as Todo } };
}

export async function removeTodo(id: string): Promise<R<true>> {
  const { supabase } = await getMe();
  const { error } = await supabase.from("todos").update({ deleted_at: new Date().toISOString() }).eq("id", id);
  return error ? { error: friendly(error.message) } : { data: true };
}
export async function restoreTodo(id: string): Promise<R<Todo>> {
  const { supabase } = await getMe();
  const { data, error } = await supabase.from("todos").update({ deleted_at: null }).eq("id", id).select(TODO_COLS).single();
  return error ? { error: friendly(error.message) } : { data: data as Todo };
}

function cleanList(p: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  if ("name" in p) { const n = String(p.name ?? "").trim().slice(0, 60); if (!n) throw new Error("Nama daftar wajib diisi"); out.name = n; }
  if ("color" in p) { if (!(String(p.color) in LIST_COLORS)) throw new Error("Warna tidak valid"); out.color = p.color; }
  if ("emoji" in p) out.emoji = p.emoji ? String(p.emoji).slice(0, 8) : null;
  if ("shared" in p) out.shared = !!p.shared;
  if ("members" in p) { if (!Array.isArray(p.members) || !p.members.every(isUuid)) throw new Error("Anggota tidak valid"); out.members = [...new Set(p.members as string[])].slice(0, 50); }
  if ("sort" in p && typeof p.sort === "number") out.sort = p.sort;
  return out;
}

export async function addList(input: { name: string; color?: string; emoji?: string | null }): Promise<R<TodoList>> {
  const { supabase } = await getMe();
  let row: Record<string, unknown>;
  try { row = cleanList({ name: input.name, color: input.color ?? "navy", emoji: input.emoji ?? null }); } catch (e) { return { error: (e as Error).message }; }
  const { data, error } = await supabase.from("todo_lists").insert(row).select(LIST_COLS).single();
  if (error) return { error: friendly(error.message) };
  return { data: data as TodoList };
}

export async function updateList(id: string, patch: Record<string, unknown>): Promise<R<TodoList>> {
  if (!isUuid(id)) return { error: "Daftar tidak ditemukan" };
  const { supabase } = await getMe();
  let clean: Record<string, unknown>;
  try { clean = cleanList(patch); } catch (e) { return { error: (e as Error).message }; }
  const { data, error } = await supabase.from("todo_lists").update(clean).eq("id", id).select(LIST_COLS).single();
  if (error) return { error: /0 rows|single/i.test(error.message) ? "Hanya pembuat daftar yang dapat mengubahnya" : friendly(error.message) };
  return { data: data as TodoList };
}

export async function removeList(id: string): Promise<R<true>> {
  const { supabase } = await getMe();
  const { data, error } = await supabase.from("todo_lists").update({ deleted_at: new Date().toISOString() }).eq("id", id).select("id");
  if (error) return { error: friendly(error.message) };
  if (!data?.length) return { error: "Hanya pembuat daftar yang dapat menghapusnya" };
  return { data: true };
}
export async function restoreList(id: string): Promise<R<true>> {
  const { supabase } = await getMe();
  const { error } = await supabase.from("todo_lists").update({ deleted_at: null }).eq("id", id);
  return error ? { error: friendly(error.message) } : { data: true };
}

/** Refetch everything the To Do screen shows (after undo of a list delete, or to sync with others' changes). */
export async function loadTodo() {
  const { supabase } = await getMe();
  const since = addDays(todayJkt(), -60);
  const [{ data: todos }, { data: lists }] = await Promise.all([
    supabase.from("todos").select(TODO_COLS).is("deleted_at", null).or(`done_at.is.null,done_at.gte.${since}`).order("sort", { ascending: false }).limit(2000),
    supabase.from("todo_lists").select(LIST_COLS).is("deleted_at", null).order("sort"),
  ]);
  return { todos: (todos ?? []) as Todo[], lists: (lists ?? []) as TodoList[] };
}

/** Bottom-nav badge: my open tasks for today (in Hari Ini, or due today / overdue). */
export async function todoBadge(): Promise<number> {
  const { supabase, user } = await getMe();
  const today = todayJkt();
  const { count } = await supabase.from("todos").select("id", { count: "exact", head: true })
    .is("deleted_at", null).is("done_at", null)
    .or(`and(or(owner.eq.${user.id},assigned_to.eq.${user.id}),or(my_day.eq.${today},due_date.lte.${today}))`);
  return count ?? 0;
}

/** Work waiting in the modules this person looks after, worded as tasks. Only asked for when a to-do list is empty. */
export type Idea = { title: string; hint: string };
export async function todoIdeas(): Promise<Idea[]> {
  const { supabase, perms } = await getMe();
  const today = todayJkt(), now = new Date().toISOString(), since = new Date(Date.now() - 14 * 864e5).toISOString();
  const w = (m: string) => !!perms[m]?.write;
  const n = { count: "exact" as const, head: true };
  const none = Promise.resolve({ count: 0, data: [] as { child_name: string | null; parent_name: string | null }[] });
  const [leads, att, bills, reports, complaints] = await Promise.all([
    w("ppdb") ? supabase.from("leads").select("child_name, parent_name", { count: "exact" }).lte("next_followup", today).not("stage", "in", "(aktif,batal)").is("deleted_at", null).order("next_followup").limit(2) : none,
    w("jadwal") ? supabase.from("sessions").select("id", n).gte("ends_at", since).lt("ends_at", now).is("attendance", null).neq("status", "batal").is("deleted_at", null) : none,
    w("keuangan") ? supabase.from("invoices").select("id", n).lt("due_date", today).in("status", ["belum", "sebagian"]).is("deleted_at", null) : none,
    w("akademik") ? supabase.from("reports").select("id", n).eq("status", "draft").is("deleted_at", null) : none,
    w("layanan") ? supabase.from("complaints").select("id", n).is("resolved_on", null).is("deleted_at", null) : none,
  ]);
  const out: Idea[] = [];
  if (complaints.count) out.push({ title: `Tindak lanjuti ${complaints.count} keluhan`, hint: "Belum selesai di Keluhan & Layanan" });
  if (att.count) out.push({ title: `Isi absensi ${att.count} sesi`, hint: "Sudah berlangsung dalam 14 hari terakhir" });
  for (const l of leads.data ?? []) out.push({ title: `Follow-up ${l.child_name ?? l.parent_name ?? "calon siswa"}`, hint: "Jadwal follow-up PPDB sudah tiba" });
  if (bills.count) out.push({ title: `Ingatkan ${bills.count} tagihan lewat jatuh tempo`, hint: "Belum lunas di Tagihan SPP" });
  if (reports.count) out.push({ title: `Selesaikan ${reports.count} laporan perkembangan`, hint: "Masih berstatus draf" });
  return out.slice(0, 5);
}
