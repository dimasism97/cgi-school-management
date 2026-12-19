"use server";
import { getMe } from "@/lib/data";
import { AGENDA_COLS, KIND_LABEL, hmDot, jktYmd, platformOf, type AgendaItem } from "@/lib/agenda";

/** One-click actions the notification sheet can run. kind decides which server action the client calls. */
export type NAction =
  | { kind: "link"; label: string; href: string; newTab?: boolean; primary?: boolean; join?: boolean }
  | { kind: "wa"; label: string; phone: string; text: string }
  | { kind: "update"; label: string; res: string; id: string; patch: Record<string, unknown>; primary?: boolean }
  | { kind: "autofill"; label: string; id: string };
export type Notice = { id: string; group: string; tone: "red" | "amber" | "blue" | "green"; title: string; detail: string; href?: string; actions: NAction[] };

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
const addDays = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const rp = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
const dmy = (d?: string | null) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "");

export async function getNotifications(): Promise<Notice[]> {
  const { supabase, perms, profile, user } = await getMe();
  const t = today();
  const out: Notice[] = [];
  const jobs: Promise<void>[] = [];

  if (perms.keuangan?.read) jobs.push((async () => {
    const { data } = await supabase.from("invoices").select("id, number, total, paid, due_date, description, student:students(full_name, nickname, guardian_name, guardian_phone)")
      .in("status", ["belum", "sebagian"]).lt("due_date", t).is("deleted_at", null).order("due_date").limit(20);
    (data ?? []).forEach((i) => {
      const s = i.student as unknown as { full_name: string; nickname: string | null; guardian_name: string | null; guardian_phone: string | null } | null;
      const sisa = Number(i.total) - Number(i.paid);
      const acts: NAction[] = [];
      if (s?.guardian_phone) acts.push({ kind: "wa", label: "Kirim pengingat", phone: s.guardian_phone, text: `Halo ${s.guardian_name ?? "Bapak/Ibu"}, kami dari CGI Homeschool mengingatkan tagihan ${i.description ?? "SPP"} ${s.nickname || s.full_name} (${i.number}) sebesar ${rp(sisa)} yang jatuh tempo ${dmy(i.due_date)}. Terima kasih 🙏` });
      if (perms.keuangan?.write) acts.push({ kind: "link", label: "Catat pembayaran", href: `/pembayaran/new?invoice_id=${i.id}&amount=${sisa}&_return=/tagihan/${i.id}` });
      out.push({ id: `inv-${i.id}`, group: "Keuangan", tone: "red", title: `Tagihan lewat jatuh tempo · ${s?.full_name ?? ""}`, detail: `${i.number} · sisa ${rp(sisa)} · jatuh tempo ${dmy(i.due_date)}`, href: `/tagihan/${i.id}`, actions: acts });
    });
    if (profile.role === "pimpinan") {
      const { data: kas } = await supabase.from("cash_ledger").select("id, entry_date, description, amount, direction").eq("approved", false).is("deleted_at", null).order("entry_date").limit(15);
      (kas ?? []).forEach((k) => out.push({ id: `kas-${k.id}`, group: "Persetujuan", tone: "amber", title: `Kas menunggu persetujuan · ${k.description}`, detail: `${k.direction === "keluar" ? "Keluar" : "Masuk"} ${rp(Number(k.amount))} · ${dmy(k.entry_date)}`, href: `/kas/${k.id}`,
        actions: [{ kind: "update", label: "Setujui", res: "kas", id: k.id, patch: { approved: true }, primary: true }] }));
    }
  })());

  if (perms.honor?.read && profile.role === "pimpinan") jobs.push((async () => {
    const { data } = await supabase.from("payroll").select("id, period_month, net, teacher:teachers(full_name)").eq("status", "draft").is("deleted_at", null).limit(15);
    (data ?? []).forEach((p) => out.push({ id: `pay-${p.id}`, group: "Persetujuan", tone: "amber", title: `Honor menunggu persetujuan · ${(p.teacher as unknown as { full_name: string } | null)?.full_name ?? ""}`, detail: `Periode ${String(p.period_month).slice(0, 7)} · ${rp(Number(p.net))}`, href: `/honor/${p.id}`,
      actions: [{ kind: "update", label: "Setujui", res: "honor", id: p.id, patch: { status: "disetujui" }, primary: true }] }));
  })());

  // new sign-ups from the public /daftar link that nobody has scheduled a follow-up for yet
  if (perms.ppdb?.read) jobs.push((async () => {
    const { data } = await supabase.from("leads").select("id, child_name, parent_name, phone, received_at, phase_interest").eq("source", "Website").eq("stage", "lead")
      .is("next_followup", null).gte("received_at", addDays(t, -14)).is("deleted_at", null).order("received_at", { ascending: false }).limit(20);
    (data ?? []).forEach((l) => {
      const acts: NAction[] = [];
      if (l.phone) acts.push({ kind: "wa", label: "Sapa via WA", phone: l.phone, text: `Halo ${l.parent_name ?? "Bapak/Ibu"}, terima kasih sudah mendaftarkan ${l.child_name ?? "ananda"} di CGI Homeschool 🙏 Kami ingin menjadwalkan konsultasi singkat. Kapan waktu yang nyaman untuk Bapak/Ibu?` });
      if (perms.ppdb?.write) acts.push({ kind: "update", label: "Sudah dihubungi", res: "ppdb", id: l.id, patch: { next_followup: addDays(t, 3) }, primary: true });
      out.push({ id: `new-${l.id}`, group: "Pendaftar baru", tone: "amber", title: `Pendaftar baru · ${l.child_name ?? "calon siswa"}`, detail: `${l.parent_name ?? ""}${l.phase_interest ? ` · ${l.phase_interest}` : ""} · lewat link pendaftaran ${dmy(l.received_at)}`, href: `/ppdb/${l.id}`, actions: acts });
    });
  })());

  if (perms.ppdb?.read) jobs.push((async () => {
    const { data } = await supabase.from("leads").select("id, child_name, parent_name, phone, stage, next_followup").lte("next_followup", t).not("stage", "in", "(aktif,batal)").is("deleted_at", null).order("next_followup").limit(20);
    (data ?? []).forEach((l) => {
      const acts: NAction[] = [];
      if (l.phone) acts.push({ kind: "wa", label: "WhatsApp", phone: l.phone, text: `Halo ${l.parent_name ?? "Bapak/Ibu"}, kami dari CGI Homeschool menindaklanjuti pendaftaran ${l.child_name ?? "ananda"}. ` });
      if (perms.ppdb?.write) acts.push({ kind: "update", label: "Sudah dihubungi (+3 hari)", res: "ppdb", id: l.id, patch: { next_followup: addDays(t, 3) } });
      out.push({ id: `lead-${l.id}`, group: "PPDB", tone: l.next_followup! < t ? "red" : "amber", title: `Follow-up ${l.child_name ?? "calon siswa"}`, detail: `${l.parent_name ?? ""} · tahap ${l.stage.replace("_", " ")} · ${l.next_followup! < t ? "terlambat sejak" : "hari ini"} ${dmy(l.next_followup)}`, href: `/ppdb/${l.id}`, actions: acts });
    });
  })());

  if (perms.jadwal?.read) jobs.push((async () => {
    const { data } = await supabase.from("sessions").select("id, subject, starts_at, ends_at, student:students(full_name, nickname), teacher:teachers(full_name)")
      .is("attendance", null).neq("status", "batal").lt("ends_at", new Date().toISOString()).gte("starts_at", `${addDays(t, -7)}T00:00:00+07:00`).is("deleted_at", null).order("starts_at").limit(25);
    (data ?? []).forEach((s) => {
      const st = s.student as unknown as { full_name: string; nickname: string | null } | null;
      const when = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(s.starts_at));
      out.push({ id: `ses-${s.id}`, group: "Absensi", tone: "blue", title: `Absensi belum diisi · ${st?.nickname || st?.full_name || ""}`, detail: `${s.subject ?? "Sesi"} · ${when} · ${(s.teacher as unknown as { full_name: string } | null)?.full_name ?? ""}`, href: `/jadwal/${s.id}`,
        actions: perms.jadwal?.write ? [
          { kind: "update", label: "Hadir", res: "jadwal", id: s.id, patch: { attendance: "hadir", status: "selesai" }, primary: true },
          { kind: "update", label: "Izin", res: "jadwal", id: s.id, patch: { attendance: "izin", status: "selesai" } },
          { kind: "update", label: "Sakit", res: "jadwal", id: s.id, patch: { attendance: "sakit", status: "selesai" } },
          { kind: "update", label: "Alpa", res: "jadwal", id: s.id, patch: { attendance: "alpa", status: "selesai" } },
        ] : [] });
    });
  })());

  if (perms.akademik?.read) jobs.push((async () => {
    const { data: term } = await supabase.from("academic_terms").select("id, mid_date, end_date").eq("is_active", true).maybeSingle();
    if (!term) return;
    const due = (term.mid_date && term.mid_date <= addDays(t, 14)) || (term.end_date && term.end_date <= addDays(t, 14));
    if (!due) return;
    const { data } = await supabase.from("reports").select("id, period, academic_summary, student:students(full_name)").eq("status", "draft").is("deleted_at", null).limit(15);
    (data ?? []).forEach((r) => out.push({ id: `rep-${r.id}`, group: "Akademik", tone: "amber", title: `Laporan belum final · ${(r.student as unknown as { full_name: string } | null)?.full_name ?? ""}`, detail: r.period === "semester" ? "Laporan semester" : "Laporan tengah semester", href: `/laporan/${r.id}`,
      actions: perms.akademik?.write && !r.academic_summary ? [{ kind: "autofill", label: "Isi otomatis", id: r.id }] : [{ kind: "link", label: "Tinjau", href: `/laporan/${r.id}` }] }));
  })());

  if (perms.ujian?.read) jobs.push((async () => {
    const { data } = await supabase.from("exams").select("id, name, entry_deadline").gte("entry_deadline", t).lte("entry_deadline", addDays(t, 21)).is("deleted_at", null).limit(10);
    (data ?? []).forEach((e) => out.push({ id: `exam-${e.id}`, group: "Ujian", tone: "amber", title: `Tenggat entry ujian · ${e.name}`, detail: `Batas pendaftaran ${dmy(e.entry_deadline)}`, href: `/ujian/${e.id}`, actions: [{ kind: "link", label: "Peserta", href: `/ujian/${e.id}` }] }));
  })());

  if (perms.layanan?.read) jobs.push((async () => {
    const { data } = await supabase.from("complaints").select("id, received_on, category, reporter_name, responded_on").is("resolved_on", null).is("deleted_at", null).limit(15);
    (data ?? []).forEach((c) => {
      const late = c.received_on <= addDays(t, -2);
      out.push({ id: `cmp-${c.id}`, group: "Layanan", tone: late ? "red" : "amber", title: `Keluhan ${late ? "melewati SLA 2×24 jam" : "terbuka"} · ${c.category}`, detail: `${c.reporter_name ?? ""} · diterima ${dmy(c.received_on)}${c.responded_on ? "" : " · belum direspons"}`, href: `/keluhan/${c.id}`,
        actions: perms.layanan?.write && !c.responded_on ? [{ kind: "update", label: "Tandai sudah direspons", res: "keluhan", id: c.id, patch: { responded_on: t } }] : [] });
    });
  })());

  // meetings about to start / running: one-click join
  jobs.push((async () => {
    const now = Date.now();
    const [{ data: ag }, { data: ss }] = await Promise.all([
      supabase.from("agenda_items").select(AGENDA_COLS).is("deleted_at", null).eq("all_day", false)
        .gte("starts_at", new Date(now - 4 * 36e5).toISOString()).lte("starts_at", new Date(now + 60 * 6e4).toISOString()).order("starts_at").limit(15),
      perms.jadwal?.read
        ? supabase.from("sessions").select("id, subject, starts_at, ends_at, meeting_link, student:students(full_name, nickname), teacher:teachers(full_name)")
          .not("meeting_link", "is", null).neq("status", "batal").is("deleted_at", null)
          .gte("ends_at", new Date(now).toISOString()).lte("starts_at", new Date(now + 30 * 6e4).toISOString()).order("starts_at").limit(15)
        : Promise.resolve({ data: [] }),
    ]);
    const when = (st: string, en: string | null) => {
      const s0 = new Date(st).getTime(), e0 = en ? new Date(en).getTime() : s0 + 36e5;
      return now >= s0 ? `berlangsung · sampai ${hmDot(new Date(e0).toISOString())}` : `mulai ${hmDot(st)} (${Math.max(1, Math.round((s0 - now) / 6e4))} menit lagi)`;
    };
    for (const a of (ag ?? []) as AgendaItem[]) {
      const end = a.ends_at ? new Date(a.ends_at).getTime() : new Date(a.starts_at).getTime() + 36e5;
      if (end <= now) continue;
      const acts: NAction[] = [];
      if (a.meeting_link) acts.push({ kind: "link", label: `Gabung ${platformOf(a.meeting_link).short}`, href: a.meeting_link, newTab: true, primary: true, join: true });
      acts.push({ kind: "link", label: "Detail", href: `/kalender?d=${jktYmd(a.starts_at)}&hari=${jktYmd(a.starts_at)}&agenda=${a.id}` });
      out.push({ id: `ag-${a.id}`, group: "Rapat", tone: "green", title: `${KIND_LABEL[a.kind]} · ${a.title}`, detail: `${when(a.starts_at, a.ends_at)}${a.location ? ` · ${a.location}` : ""}`, href: `/kalender?d=${jktYmd(a.starts_at)}&hari=${jktYmd(a.starts_at)}&agenda=${a.id}`, actions: acts });
    }
    for (const s of (ss ?? []) as unknown as { id: string; subject: string | null; starts_at: string; ends_at: string; meeting_link: string; student: { full_name: string; nickname: string | null } | null; teacher: { full_name: string } | null }[]) {
      out.push({ id: `live-${s.id}`, group: "Rapat", tone: "green", title: `Sesi online · ${s.subject ?? "Sesi"} · ${s.student?.nickname || s.student?.full_name || ""}`, detail: `${when(s.starts_at, s.ends_at)} · ${s.teacher?.full_name ?? ""}`, href: `/jadwal/${s.id}`,
        actions: [{ kind: "link", label: `Gabung ${platformOf(s.meeting_link).short}`, href: s.meeting_link, newTab: true, primary: true, join: true }] });
    }
  })());

  jobs.push((async () => {
    const { data } = await supabase.from("todos").select("id, title, due_date, list_name, shared").is("done_at", null).is("deleted_at", null)
      .or(`due_date.lte.${t},remind_at.lte.${new Date().toISOString()}`)
      .or(`owner.eq.${user.id},assigned_to.eq.${user.id}`).order("due_date", { nullsFirst: false }).limit(20);
    (data ?? []).forEach((d) => out.push({ id: `todo-${d.id}`, group: "To Do", tone: d.due_date && d.due_date < t ? "red" : "blue", title: d.title, detail: `${d.list_name}${d.shared ? " · bersama" : ""} · ${!d.due_date || d.due_date > t ? "pengingat" : d.due_date < t ? "terlambat" : "jatuh tempo hari ini"}`, href: `/todo?t=${d.id}`,
      actions: [{ kind: "update", label: "Selesai", res: "todo", id: d.id, patch: { done_at: new Date().toISOString(), done_by: user.id }, primary: true }] }));
  })());

  await Promise.all(jobs);
  const order = { red: 0, amber: 1, blue: 2, green: 3 };
  // live meetings first, then by urgency
  const rank = (n: Notice) => (n.group === "Rapat" ? -1 : order[n.tone]);
  return out.sort((a, b) => rank(a) - rank(b));
}

/** Update whitelisted by notification kind (todos are not a generic resource) */
export async function runNoticeUpdate(res: string, id: string, patch: Record<string, unknown>) {
  const { supabase } = await getMe();
  const table: Record<string, string> = { kas: "cash_ledger", honor: "payroll", ppdb: "leads", jadwal: "sessions", keluhan: "complaints", todo: "todos" };
  if (!table[res]) return { error: "Aksi tidak dikenal" };
  const { error } = await supabase.from(table[res]).update(patch).eq("id", id);
  if (error) return { error: /row-level|permission/i.test(error.message) ? "Anda tidak punya hak untuk aksi ini" : error.message };
  return { ok: "Selesai" };
}
