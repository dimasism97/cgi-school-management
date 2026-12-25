"use server";
import { logActivity } from "@/lib/activity-log";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { isBlank, PART_NAME, PARTS, reportTexts, type ReportSource } from "@/lib/report";
import { getMe } from "@/lib/data";
import { RES, type Field } from "@/lib/resources";
import { tgl } from "@/lib/format";

type R = { error?: string; ok?: string } | null;

function coerce(f: Field, raw: FormDataEntryValue | null): unknown {
  if (f.type === "bool") return raw === "on" || raw === "true";
  const v = raw === null ? "" : String(raw).trim();
  if (v === "") return null;
  switch (f.type) {
    case "number": case "money": case "rating": {
      const n = Number(v.replace(/\./g, "").replace(",", "."));
      if (isNaN(n)) throw new Error(`${f.label} harus berupa angka`);
      if (f.min !== undefined && n < f.min) throw new Error(`${f.label} minimal ${f.min}`);
      if (f.max !== undefined && n > f.max) throw new Error(`${f.label} maksimal ${f.max}`);
      return n;
    }
    case "datetime": return v.length === 16 ? `${v}:00+07:00` : v;
    default: return v;
  }
}

function friendly(msg: string) {
  if (/row-level security|permission denied/i.test(msg)) return "Anda tidak punya hak untuk mengubah data ini.";
  if (/reports_one_per_period/.test(msg)) return "Siswa ini sudah punya laporan untuk semester dan periode itu.";
  if (/duplicate key/i.test(msg)) return "Data dengan nilai yang sama sudah ada.";
  if (/check constraint/i.test(msg)) return "Ada nilai yang tidak sesuai aturan. Periksa kembali isian.";
  return msg;
}

export async function saveRecord(resKey: string, id: string | null, _prev: R, fd: FormData): Promise<R> {
  const res = RES[resKey];
  if (!res) return { error: "Modul tidak dikenal" };
  const { supabase, perms } = await getMe();
  if (!perms[res.module]?.write) return { error: "Anda hanya punya akses baca di modul ini." };
  const row: Record<string, unknown> = {};
  try {
    for (const f of res.fields) {
      if (f.type === "readonly" || f.hideInForm) continue;
      if (!fd.has(f.name) && f.type !== "bool") continue;
      row[f.name] = coerce(f, fd.get(f.name));
      if (f.required && (row[f.name] === null || row[f.name] === "")) throw new Error(`${f.label} wajib diisi`);
    }
  } catch (e) { return { error: (e as Error).message }; }

  // the room of a session (components/rooms/RoomPicker → RoomField); undefined = the form has no room field
  const room = resKey === "jadwal" && fd.has("_room") ? String(fd.get("_room") || "") : undefined;
  const usesRoom = !!room && row.mode === "onsite" && row.status !== "batal";
  const roomTaken = async (starts: string[]) => {
    const mins = Math.round((+new Date(String(row.ends_at)) - +new Date(String(row.starts_at))) / 6e4);
    const { data } = await supabase.rpc("room_busy_at", { p_room: room, p_starts: starts, p_minutes: mins, p_session: id });
    const busy = (data ?? []) as string[];
    return busy.length ? `Ruang itu sudah dipakai pada ${busy.slice(0, 4).map((t) => tgl(t, true)).join("; ")}${busy.length > 4 ? ` dan ${busy.length - 4} tanggal lain` : ""}. Pilih ruang lain atau kosongkan ruangnya.` : null;
  };
  let roomFailed = false;
  const giveRoom = async (ids: string[]) => { const { error } = await supabase.rpc("assign_rooms", { p_sessions: ids, p_room: room }); if (error) roomFailed = true; };

  let newId = id;
  if (id) {
    const was = String(fd.get("_room_was") || "");
    const swap = room !== undefined && room !== was;
    if (swap && usesRoom) { const e = await roomTaken([String(row.starts_at)]); if (e) return { error: e }; }
    if (swap && was) await supabase.rpc("assign_room", { p_session: id, p_room: null });
    const { error } = await supabase.from(res.table).update(row).eq("id", id);
    if (error) {
      if (swap && was) await supabase.rpc("assign_room", { p_session: id, p_room: was });
      return { error: friendly(error.message) };
    }
    if (swap && usesRoom) await giveRoom([id]);
  } else {
    const repeat = Math.min(52, Math.max(1, Number(fd.get("_repeat") || 1)));
    if (resKey === "jadwal" && repeat > 1) {
      const series = crypto.randomUUID();
      const s = new Date(String(row.starts_at)), e = new Date(String(row.ends_at));
      const rows = Array.from({ length: repeat }, (_, i) => ({
        ...row, series_id: series,
        starts_at: new Date(s.getTime() + i * 7 * 864e5).toISOString(),
        ends_at: new Date(e.getTime() + i * 7 * 864e5).toISOString(),
      }));
      if (usesRoom) { const e = await roomTaken(rows.map((r) => r.starts_at)); if (e) return { error: e }; }
      const { data, error } = await supabase.from(res.table).insert(rows).select("id");
      if (error) return { error: friendly(error.message) };
      newId = data?.[0]?.id ?? null;
      if (usesRoom) await giveRoom((data ?? []).map((d) => d.id as string));
    } else {
      if (usesRoom) { const e = await roomTaken([String(row.starts_at)]); if (e) return { error: e }; }
      const { data, error } = await supabase.from(res.table).insert(row).select("id").single();
      if (error) return { error: friendly(error.message) };
      newId = data.id;
      if (usesRoom) await giveRoom([data.id]);
    }
  }
  revalidatePath("/", "layout");
  if (roomFailed) redirect(`/${resKey}/${newId}?ruang=gagal`); // saved, but someone took the room in the same moment
  const back = String(fd.get("_return") || "");
  const next = String(fd.get("_next") || "");
  if (next === "new") redirect(`/${resKey}/new?_t=${Date.now()}${back && back.startsWith("/") ? `&_return=${encodeURIComponent(back)}` : ""}`);
  if (next === "list") redirect(`/${resKey}`);
  redirect(back && back.startsWith("/") ? back : `/${resKey}/${newId}`);
}

export async function deleteRecord(resKey: string, id: string, returnTo?: string) {
  const res = RES[resKey];
  const { supabase } = await getMe();
  const { error } = await supabase.from(res.table).update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  redirect(returnTo && returnTo.startsWith("/") ? returnTo : `/${resKey}`);
}

/** Soft delete that returns instead of redirecting, so the client can offer "Urungkan". */
export async function softDelete(resKey: string, id: string) {
  const res = RES[resKey];
  if (!res) return { error: "Modul tidak dikenal" };
  const { supabase, perms } = await getMe();
  if (!perms[res.module]?.write) return { error: "Anda hanya punya akses baca di modul ini." };
  const { error } = await supabase.from(res.table).update({ deleted_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: `${res.singular} dihapus` };
}

/** Undo for softDelete. */
export async function restoreRecord(resKey: string, id: string) {
  const res = RES[resKey];
  if (!res) return { error: "Modul tidak dikenal" };
  const { supabase, perms } = await getMe();
  if (!perms[res.module]?.write) return { error: "Anda hanya punya akses baca di modul ini." };
  const { error } = await supabase.from(res.table).update({ deleted_at: null }).eq("id", id);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: `${res.singular} dikembalikan` };
}

export async function quickUpdate(resKey: string, id: string, patch: Record<string, unknown>) {
  const res = RES[resKey];
  const { supabase } = await getMe();
  const { error } = await supabase.from(res.table).update(patch).eq("id", id);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: "Tersimpan" };
}

export async function convertLead(id: string) {
  const { supabase } = await getMe();
  const { data: l } = await supabase.from("leads").select("*").eq("id", id).single();
  if (!l) return { error: "Lead tidak ditemukan" };
  if (l.student_id) redirect(`/siswa/${l.student_id}`);
  const { data: s, error } = await supabase.from("students").insert({
    full_name: l.child_name || "Calon siswa", phase: l.phase_interest, learning_mode: l.mode_interest, city: l.city,
    guardian_name: l.parent_name, guardian_phone: l.phone, guardian_email: l.email, status: "aktif",
    stifin_type: l.stifin_type, stifin_drive: l.stifin_drive,
  }).select("id").single();
  if (error) return { error: friendly(error.message) };
  await supabase.from("leads").update({ stage: "aktif", student_id: s.id }).eq("id", id);
  revalidatePath("/", "layout");
  redirect(`/siswa/${s.id}`);
}

export async function generateInvoices(period: string) {
  const { supabase } = await getMe();
  const month = `${period.slice(0, 7)}-01`;
  const { data: studs } = await supabase.from("students").select("id, fee_plan_id, full_name").eq("status", "aktif").is("deleted_at", null).not("fee_plan_id", "is", null);
  const { data: plans } = await supabase.from("fee_plans").select("id, price_per_month, name");
  const { data: existing } = await supabase.from("invoices").select("student_id").eq("period_month", month).is("deleted_at", null);
  const has = new Set((existing ?? []).map((x) => x.student_id));
  const price = new Map((plans ?? []).map((p) => [p.id, p]));
  const due = new Date(month); due.setDate(10);
  const rows = (studs ?? []).filter((s) => !has.has(s.id)).map((s) => ({
    student_id: s.id, fee_plan_id: s.fee_plan_id, period_month: month, amount: price.get(s.fee_plan_id)?.price_per_month ?? 0,
    description: `SPP ${price.get(s.fee_plan_id)?.name ?? ""}`.trim(), due_date: due.toISOString().slice(0, 10),
  }));
  if (!rows.length) return { ok: "Semua siswa aktif sudah punya tagihan untuk periode ini." };
  const { error } = await supabase.from("invoices").insert(rows);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: `${rows.length} tagihan dibuat.` };
}

export async function computePayroll(period: string) {
  const { supabase } = await getMe();
  const start = new Date(`${period.slice(0, 7)}-01T00:00:00+07:00`);
  const end = new Date(start); end.setMonth(end.getMonth() + 1);
  const month = `${period.slice(0, 7)}-01`;
  const { data: sess, error: e1 } = await supabase.from("sessions").select("teacher_id, starts_at, ends_at, attendance, status")
    .gte("starts_at", start.toISOString()).lt("starts_at", end.toISOString()).is("deleted_at", null).neq("status", "batal").in("attendance", ["hadir", "alpa"]);
  if (e1) return { error: friendly(e1.message) };
  const agg = new Map<string, { n: number; h: number }>();
  (sess ?? []).forEach((s) => {
    if (!s.teacher_id) return;
    const a = agg.get(s.teacher_id) ?? { n: 0, h: 0 };
    a.n += 1; a.h += (new Date(s.ends_at).getTime() - new Date(s.starts_at).getTime()) / 36e5;
    agg.set(s.teacher_id, a);
  });
  if (!agg.size) return { ok: "Belum ada sesi berstatus hadir pada periode ini." };
  const { data: teachers } = await supabase.from("teachers").select("id, rate_per_hour").in("id", [...agg.keys()]);
  const rate = new Map((teachers ?? []).map((t) => [t.id, Number(t.rate_per_hour ?? 0)]));
  await supabase.from("payroll").update({ deleted_at: new Date().toISOString() }).eq("period_month", month).eq("status", "draft").is("deleted_at", null);
  const rows = [...agg.entries()].map(([tid, a]) => ({ teacher_id: tid, period_month: month, sessions_count: a.n, hours: Math.round(a.h * 100) / 100, rate_per_hour: rate.get(tid) ?? 0 }));
  const { error } = await supabase.from("payroll").insert(rows);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: `Honor ${rows.length} pendidik dihitung (draft).` };
}

export async function autofillReport(id: string) {
  const { supabase, perms } = await getMe();
  if (!perms.akademik?.write) return { error: "Anda hanya punya akses baca di modul ini." };
  const { data: rep } = await supabase.from("reports").select("student_id, term_id, period, status, academic_summary, growth_summary, portfolio_summary, attendance_summary").eq("id", id).maybeSingle();
  if (!rep) return { error: "Laporan tidak ditemukan" };
  if (rep.status !== "draft") return { error: "Laporan ini sudah final. Ubah statusnya ke draft bila perlu diisi ulang." };
  const { data, error } = await supabase.rpc("report_sources", { p_term: rep.term_id, p_period: rep.period, p_students: [rep.student_id] });
  if (error) return { error: friendly(error.message) };
  const next = reportTexts((data as Record<string, ReportSource> | null)?.[rep.student_id]);
  const none = PARTS.filter((k) => !next[k]).map((k) => PART_NAME[k]);
  if (none.length === PARTS.length) return { error: "Belum ada nilai, penilaian karakter, portofolio, atau absensi untuk periode ini." };
  // parts with data are rewritten; the rest keeps its text, apart from the old "belum ada" sentences
  const patch = Object.fromEntries(PARTS.map((k) => [k, next[k] ?? (isBlank(rep[k]) ? null : rep[k])]));
  const { error: e2 } = await supabase.from("reports").update(patch).eq("id", id).eq("status", "draft");
  if (e2) return { error: friendly(e2.message) };
  revalidatePath("/", "layout");
  return { ok: none.length ? `Laporan diisi. Belum ada data: ${none.join(", ")}.` : "Laporan diisi dari nilai, karakter, portofolio, dan absensi." };
}

export async function finalizeReport(id: string) {
  const { supabase, user } = await getMe();
  const { error } = await supabase.from("reports").update({ status: "final", approved_by: user.id, approved_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: "Laporan difinalkan." };
}

export async function changePassword(_: R, fd: FormData): Promise<R> {
  const { supabase, user } = await getMe();
  const p1 = String(fd.get("p1") ?? ""), p2 = String(fd.get("p2") ?? "");
  if (p1.length < 10) return { error: "Password minimal 10 karakter." };
  if (!/[A-Za-z]/.test(p1) || !/\d/.test(p1)) return { error: "Gunakan kombinasi huruf dan angka." };
  if (p1 !== p2) return { error: "Konfirmasi password tidak sama." };
  const { error } = await supabase.auth.updateUser({ password: p1 });
  if (error) return { error: error.message };
  await supabase.from("profiles").update({ must_change_password: false }).eq("id", user.id);
  await logActivity(supabase, "password");
  revalidatePath("/", "layout");
  return { ok: "Password berhasil diganti." };
}

export async function demoData(action: "seed" | "purge") {
  const { supabase } = await getMe();
  const { error } = await supabase.rpc(action === "seed" ? "seed_demo" : "purge_demo");
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  return { ok: action === "seed" ? "Data contoh dimuat." : "Semua data contoh dihapus." };
}

export async function importRows(kind: "siswa" | "pendidik" | "ppdb" | "kas", rows: Record<string, unknown>[]) {
  const { supabase, perms } = await getMe();
  const res = RES[kind];
  if (!perms[res.module]?.write) return { error: "Anda tidak punya hak menulis di modul ini." };
  const allowed = new Set(res.fields.filter((f) => f.type !== "readonly").map((f) => f.name));
  const clean = rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k, v]) => allowed.has(k) && v !== "" && v !== null && v !== undefined)))
    .filter((r) => Object.keys(r).length > 1);
  if (!clean.length) return { error: "Tidak ada baris yang bisa diimpor." };
  for (let i = 0; i < clean.length; i += 200) {
    const { error } = await supabase.from(res.table).insert(clean.slice(i, i + 200));
    if (error) return { error: `Baris ${i + 1}–${i + 200}: ${friendly(error.message)}` };
  }
  await logActivity(supabase, "import", { res: kind, inserted: clean.length });
  revalidatePath("/", "layout");
  return { ok: `${clean.length} baris diimpor ke ${res.title}.` };
}
