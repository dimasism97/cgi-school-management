"use server";
import { logActivity } from "@/lib/activity-log";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getMe } from "@/lib/data";
import { RES, type Field } from "@/lib/resources";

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

  let newId = id;
  if (id) {
    const { error } = await supabase.from(res.table).update(row).eq("id", id);
    if (error) return { error: friendly(error.message) };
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
      const { data, error } = await supabase.from(res.table).insert(rows).select("id");
      if (error) return { error: friendly(error.message) };
      newId = data?.[0]?.id ?? null;
    } else {
      const { data, error } = await supabase.from(res.table).insert(row).select("id").single();
      if (error) return { error: friendly(error.message) };
      newId = data.id;
    }
  }
  revalidatePath("/", "layout");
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

const lvl = (s: number) => (s >= 90 ? "Melampaui" : s >= 80 ? "Konsisten" : s >= 70 ? "Berkembang" : "Perlu Dukungan");
const lvl4 = (a: number) => (a >= 3.5 ? "Melampaui" : a >= 2.75 ? "Konsisten" : a >= 2 ? "Berkembang" : "Perlu Dukungan");

export async function autofillReport(id: string) {
  const { supabase } = await getMe();
  const { data: rep } = await supabase.from("reports").select("*").eq("id", id).single();
  if (!rep) return { error: "Laporan tidak ditemukan" };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const termF = (q: any) => (rep.term_id ? q.eq("term_id", rep.term_id) : q);
  type G = { subject: string; score: number }; type P = { title: string; program: string | null; rubric_score: number | null };
  const [{ data: grades }, { data: growth }, { data: port }] = (await Promise.all([
    termF(supabase.from("grades").select("subject, score").eq("student_id", rep.student_id).is("deleted_at", null)),
    termF(supabase.from("growth_ratings").select("*").eq("student_id", rep.student_id).is("deleted_at", null)),
    termF(supabase.from("portfolio_items").select("title, program, rubric_score").eq("student_id", rep.student_id).is("deleted_at", null)),
  ])) as [{ data: G[] | null }, { data: Record<string, unknown>[] | null }, { data: P[] | null }];
  const bySub = new Map<string, number[]>();
  (grades ?? []).forEach((g) => bySub.set(g.subject, [...(bySub.get(g.subject) ?? []), Number(g.score)]));
  const academic = [...bySub.entries()].map(([s, v]) => {
    const avg = v.reduce((a, b) => a + b, 0) / v.length;
    return `• ${s}: rata-rata ${avg.toFixed(1)} (${lvl(avg)}) dari ${v.length} asesmen`;
  }).join("\n") || "Belum ada nilai tercatat.";
  const vals = ["integrity", "curiosity", "empathy", "independence", "growth", "global_mindedness"] as const;
  const names: Record<string, string> = { integrity: "Integrity", curiosity: "Curiosity", empathy: "Empathy", independence: "Independence", growth: "Growth", global_mindedness: "Global-mindedness" };
  const gr = (growth ?? []).filter((g) => g.period === rep.period);
  const src = gr.length ? gr : growth ?? [];
  const growthTxt = src.length ? vals.map((k) => {
    const xs = src.map((g) => Number(g[k])).filter((x) => x > 0);
    if (!xs.length) return null;
    const a = xs.reduce((p, c) => p + c, 0) / xs.length;
    return `• ${names[k]}: ${lvl4(a)} (${a.toFixed(1)}/4)`;
  }).filter(Boolean).join("\n") + (src.at(-1)?.evidence ? `\nBukti: ${src.at(-1)?.evidence}` : "") : "Belum ada penilaian Personal Growth.";
  const portTxt = (port ?? []).map((p) => `• ${p.title}${p.program ? ` (${p.program})` : ""}${p.rubric_score ? ` — ${lvl(Math.round((p.rubric_score / 24) * 100))}` : ""}`).join("\n") || "Belum ada karya di portofolio.";
  let attTxt = "";
  const { data: term } = rep.term_id ? await supabase.from("academic_terms").select("*").eq("id", rep.term_id).single() : { data: null };
  let sq = supabase.from("sessions").select("attendance").eq("student_id", rep.student_id).is("deleted_at", null).not("attendance", "is", null);
  if (term) sq = sq.gte("starts_at", term.start_date).lte("starts_at", rep.period === "tengah_semester" && term.mid_date ? term.mid_date : term.end_date);
  const { data: att } = await sq;
  if (att?.length) {
    const h = att.filter((a) => a.attendance === "hadir").length;
    attTxt = `Hadir ${h} dari ${att.length} sesi (${Math.round((h / att.length) * 100)}%).`;
  }
  await supabase.from("reports").update({ academic_summary: academic, growth_summary: growthTxt, portfolio_summary: portTxt, attendance_summary: attTxt || rep.attendance_summary }).eq("id", id);
  revalidatePath("/", "layout");
  return { ok: "Laporan diisi otomatis dari nilai, penilaian karakter, portofolio, dan absensi." };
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
