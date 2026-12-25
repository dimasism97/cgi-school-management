import { Avatar } from "@/components/files/Avatar";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getRes, RES } from "@/lib/resources";
import { emptyChild } from "@/lib/empty";
import { getMe, getRow, labelOf, listRows, resolveRefs } from "@/lib/data";
import { display, rupiah, tgl } from "@/lib/format";
import { PageHeader } from "@/components/data/PageHeader";
import { ListView, PayBar } from "@/components/data/ListView";
import { RecordActions, AttendanceBar } from "@/components/data/RecordActions";
import { NoAccess } from "@/components/data/NoAccess";
import { Crumb } from "@/components/shell/Crumbs";
import { Chip } from "@/components/glass/Chip";
import { StifinBadge } from "@/components/stifin/StifinBadge";
import { ContactCard, WaButton } from "@/components/contact/Contact";
import { pairingTip } from "@/lib/stifin";
import { DetailBar, DetailTabs } from "@/components/data/DetailBar";
import { PrevNext, RefHover } from "@/components/data/RecordExtras";
import { PhotoEdit } from "@/components/files/PhotoEdit";
import { ProofCard } from "@/components/files/ProofCard";
import { JoinButton, CopyLink } from "@/components/calendar/Join";
import { RoomCard } from "@/components/rooms/RoomPicker";
import { AvailabilityGrid } from "@/components/teachers/AvailabilityGrid";
import { cleanGrid, gridText, hoursOf, jktSlot } from "@/lib/availability";
import { SendReport } from "@/components/reports/SendReport";
import { PersonSchedule } from "@/components/calendar/PersonSchedule";

export async function generateMetadata({ params }: { params: Promise<{ res: string; id: string }> }) {
  const { res: key, id } = await params;
  const res = getRes(key);
  if (!res) return {};
  const row = await getRow(res, id);
  return { title: row ? labelOf(res, row) : res.singular };
}

export default async function DetailPage({ params, searchParams }: { params: Promise<{ res: string; id: string }>; searchParams: Promise<{ tab?: string; ruang?: string }> }) {
  const { res: key, id } = await params;
  const { tab, ruang } = await searchParams;
  const res = getRes(key);
  if (!res) notFound();
  const { perms, profile } = await getMe();
  if (!perms[res.module]?.read) return <NoAccess title={res.title} />;
  const row = await getRow(res, id);
  if (!row || row.deleted_at) notFound();
  const refs = await resolveRefs(res, [row]);
  const label = labelOf(res, row);
  const sections = [...new Set(res.fields.map((f) => f.section ?? "Data"))];
  const children = await Promise.all((res.children ?? []).filter((c) => perms[RES[c.res].module]?.read).map(async (c) => {
    const cr = RES[c.res];
    const { rows, count } = await listRows(cr, { fk: [c.fk, id] });
    const crefs = await resolveRefs(cr, rows);
    return { c, cr, rows, count, crefs, canWrite: !!perms[cr.module]?.write };
  }));
  const statusVal = (row.status ?? row.stage) as string | undefined;
  const canWrite = !!perms[res.module]?.write;
  const slug = (t: string) => "sec-" + t.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const summary = key === "siswa" || key === "pendidik" || key === "ppdb";
  const tabs = [...(summary ? [{ id: "sec-ringkasan", label: "Ringkasan" }] : []), ...(key === "pendidik" ? [{ id: "sec-ketersediaan", label: "Ketersediaan" }] : []), ...(key === "pembayaran" ? [{ id: "sec-bukti", label: "Bukti" }] : []), ...sections.map((s) => ({ id: slug(s), label: s })), ...children.map(({ c, count }) => ({ id: slug("c-" + c.res), label: c.title, count })), { id: "sec-riwayat", label: "Riwayat" }];
  const phone = (row.guardian_phone ?? row.phone ?? null) as string | null;
  const printHref = key === "tagihan" ? `/cetak/invoice/${id}` : key === "pembayaran" ? `/cetak/kuitansi/${id}` : key === "laporan" ? `/cetak/laporan/${id}` : undefined;
  return (
    <div className="mx-auto max-w-6xl">
      <Crumb path={`/${key}/${id}`} label={label} />
      <PageHeader morphId={id} title={label} context={res.title} dockMedia={key === "siswa" || key === "pendidik" ? <Avatar path={(row.photo_path as string) ?? null} name={String(row.full_name || label)} size={32} /> : undefined}
         subtitle={`${res.singular}${res.subtitle ? " · " + res.subtitle(row) : ""}`} icon={res.icon}
        media={key === "siswa" || key === "pendidik" ? <PhotoEdit kind={key} id={id} path={(row.photo_path as string) ?? null} name={String(row.full_name || label)} canWrite={canWrite} size={56} /> : undefined}
        chips={<>
          {statusVal && <Chip value={statusVal} />}
          {row.is_demo === true && <span className="chip chip-violet">DATA CONTOH</span>}
          {key === "tagihan" && <span className="chip chip-blue">Sisa {rupiah(Number(row.total) - Number(row.paid))}</span>}
        </>}>
        <span className="hidden md:inline-flex"><PrevNext resKey={key} id={id} /></span>
        <RecordActions resKey={key} id={id} flags={{ canWrite, isPimpinan: profile.role === "pimpinan", row }} />
      </PageHeader>
      <DetailBar resKey={key} id={id} row={row} canWrite={canWrite} phone={phone} printHref={printHref} />
      {key === "tagihan" && Number(row.total) > 0 && (
        <div className="card glass mb-[var(--sp-gap)]">
          <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
            <span><b className="tabular-nums">{rupiah(Number(row.paid ?? 0))}</b> <span className="text-[var(--ink-2)]">dari {rupiah(Number(row.total))}</span></span>
            <span className="font-semibold tabular-nums">{Math.min(100, Math.round((Number(row.paid ?? 0) / Number(row.total)) * 100))}%</span>
          </div>
          <PayBar paid={Number(row.paid ?? 0)} total={Number(row.total)} className="!h-2.5" />
        </div>
      )}
      {ruang === "gagal" && <p role="status" className="mb-[var(--sp-gap)] rounded-2xl bg-amber-400/20 px-4 py-3 text-sm">Sesi tersimpan, tetapi ruangnya keburu dipakai kegiatan lain. Pilih ruang lain di bawah.</p>}
      {!summary && <Extras resKey={key} row={row} />}
      {key === "jadwal" && <div className="mb-[var(--sp-gap)]"><AttendanceBar id={id} value={(row.attendance as string) ?? null} canWrite={!!perms.jadwal?.write} /></div>}
      <DetailTabs tabs={tabs} initial={tab} panels={{
        ...(summary ? { "sec-ringkasan": <Extras resKey={key} row={row} /> } : {}),
        ...(key === "pendidik" ? { "sec-ketersediaan": <Availability id={id} row={row} canWrite={canWrite} /> } : {}),
        ...(key === "pembayaran" ? { "sec-bukti": <ProofCard id={id} path={(row.proof_path as string) ?? null} canWrite={canWrite} /> } : {}),
        ...Object.fromEntries(sections.map((sec) => {
          const fs = res.fields.filter((f) => (f.section ?? "Data") === sec);
          return [slug(sec), (
            <section key={sec} className="sec">
              <h2 className="sr-only">{sec}</h2>
              <div className="sec-body glass"><dl className="sp-fields sm:grid-cols-2 lg:grid-cols-3">
                {fs.map((f) => {
                  const v = row[f.name];
                  const txt = display(f, v, refs[f.name]);
                  const target = f.type === "ref" && v ? `/${f.ref}/${v}` : null;
                  return (
                    <div key={f.name} className={f.type === "textarea" || f.wide ? "sm:col-span-2 lg:col-span-3" : ""}>
                      <dt className="text-[11px] font-semibold tracking-wider text-[var(--ink-2)] uppercase" style={{ fontFamily: "var(--font-display)" }}>{f.label}</dt>
                      <dd className="mt-0.5 text-[14px] whitespace-pre-wrap">
                        {f.name.endsWith("stifin_type") && v ? <StifinBadge type={String(v)} drive={row[f.name.replace("type", "drive")] as string | null} who={f.label} />
                          : f.type === "tel" && v ? <span className="inline-flex items-center gap-2">{txt}<WaButton phone={String(v)} label="Chat" /></span>
                          : f.type === "email" && v ? <a href={`mailto:${v}`} className="text-[var(--color-navy-2)] underline dark:text-[var(--color-academic)]">{txt}</a>
                          : target ? <RefHover resKey={f.ref!} id={String(v)}><Link className="font-medium text-[var(--color-navy-2)] underline decoration-[var(--color-gold)]/50 underline-offset-4 dark:text-[var(--color-academic)]" href={target}>{txt || "—"}</Link></RefHover>
                          : f.type === "url" && v ? <a href={String(v)} target="_blank" rel="noreferrer" className="text-[var(--color-navy-2)] underline">{String(v)}</a>
                          : txt || <span className="text-[var(--ink-2)]/60">—</span>}
                      </dd>
                    </div>
                  );
                })}
              </dl></div>
            </section>
          )];
        })),
        ...Object.fromEntries(children.map(({ c, cr, rows, count, crefs, canWrite }) => [slug("c-" + c.res), c.res === "jadwal" && (key === "siswa" || key === "pendidik") ? (
          <PersonSchedule key={c.res} who={key} id={id} name={String(row.nickname || row.full_name || label)} fullName={String(row.full_name || label)} total={count} canWrite={canWrite} canShare={!!perms.jadwal?.read} />
        ) : (
          <section key={c.res}>
            <div className={count ? "sec-head" : "sr-only"}>
              <h2 className="text-sm text-[var(--ink-2)]"><span className="sr-only">{c.title}: </span>{count ? `${count} data` : ""}</h2>
              {canWrite && count > 0 && <Link href={`/${c.res}/new?${c.fk}=${id}&_return=/${key}/${id}`} className="btn btn-sm"><Plus size={14} /> Tambah</Link>}
            </div>
            <ListView resKey={cr.key} rows={rows} refs={crefs} count={count} page={1} pageSize={50} compact hideCols={[c.fk]}
              emptyLine={emptyChild(cr.key, label, canWrite ? `/${c.res}/new?${c.fk}=${id}&_return=/${key}/${id}` : null)} />
          </section>
        )])),
        "sec-riwayat": (
          <>
            <History resKey={key} id={id} />
            <p className="mt-[var(--sp-head)] text-xs text-[var(--ink-2)]">Dibuat {display({ name: "x", label: "", type: "datetime" }, row.created_at)} · diperbarui {display({ name: "x", label: "", type: "datetime" }, row.updated_at)}</p>
          </>
        ),
      }} />
    </div>
  );
}

type R = Record<string, unknown>;
const str = (v: unknown) => (v === null || v === undefined || v === "" ? null : String(v));

/** Contact + STIFIn cards on top of student / teacher / lead / invoice pages */
async function Extras({ resKey, row }: { resKey: string; row: R }) {
  if (resKey === "siswa") {
    const { supabase } = await getMe();
    const { data: t } = row.homeroom_teacher_id
      ? await supabase.from("teachers").select("full_name, phone, stifin_type, stifin_drive").eq("id", row.homeroom_teacher_id as string).maybeSingle()
      : { data: null };
    const name = String(row.nickname || row.full_name);
    const tip = pairingTip(t?.stifin_type, str(row.stifin_type));
    return (
      <div className="sp-cols lg:grid-cols-2">
        <section className="card glass">
          <div className="card-head"><h2 className="card-title">Profil STIFIn keluarga</h2></div>
          <ul className="space-y-3 text-sm">
            {[
              { who: `Siswa · ${name}`, t: str(row.stifin_type), d: str(row.stifin_drive) },
              { who: `${str(row.guardian_relation) ?? "Wali"} · ${str(row.guardian_name) ?? "—"}`, t: str(row.guardian_stifin_type), d: str(row.guardian_stifin_drive) },
              ...(row.guardian2_name ? [{ who: `${str(row.guardian2_relation) ?? "Wali kedua"} · ${str(row.guardian2_name)}`, t: str(row.guardian2_stifin_type), d: str(row.guardian2_stifin_drive) }] : []),
              ...(t ? [{ who: `Wali belajar · ${t.full_name}`, t: str(t.stifin_type), d: str(t.stifin_drive) }] : []),
            ].map((p) => (
              <li key={p.who} className="flex items-center justify-between gap-3"><span className="min-w-0 truncate">{p.who}</span><StifinBadge type={p.t} drive={p.d} who={p.who} /></li>
            ))}
          </ul>
          {tip && <p className="mt-[var(--sp-head)] rounded-2xl bg-[var(--color-gold)]/10 p-3 text-xs">{tip}</p>}
          {!row.stifin_type && <p className="mt-3 text-xs text-[var(--ink-2)]">Belum ada hasil tes STIFIn siswa. Isi lewat tombol Edit.</p>}
        </section>
        <ContactCard siswa={name} title="Hubungi orang tua" people={[
          { role: str(row.guardian_relation) ?? "Wali utama", name: str(row.guardian_name), phone: str(row.guardian_phone), email: str(row.guardian_email) },
          { role: str(row.guardian2_relation) ?? "Wali kedua", name: str(row.guardian2_name), phone: str(row.guardian2_phone) },
          ...(row.emergency_contact ? [{ role: "Kontak darurat", name: str(row.emergency_contact) }] : []),
          ...(t?.phone ? [{ role: "Wali belajar (pendidik)", name: t.full_name, phone: t.phone }] : []),
        ]} />
      </div>
    );
  }
  if (resKey === "pendidik") {
    return <div><ContactCard title="Hubungi pendidik" people={[{ role: str(row.code) ?? "Pendidik", name: str(row.full_name), phone: str(row.phone), email: str(row.email), stifin: str(row.stifin_type), drive: str(row.stifin_drive) }]} /></div>;
  }
  if (resKey === "ppdb") {
    return <div><ContactCard title="Hubungi orang tua calon siswa" siswa={str(row.child_name) ?? undefined} people={[{ role: "Orang tua", name: str(row.parent_name), phone: str(row.phone), email: str(row.email), stifin: null }]} /></div>;
  }
  if (resKey === "jadwal" && row.status !== "batal") {
    const { supabase, perms } = await getMe();
    const onsite = row.mode === "onsite" && !!perms.lokasi?.read;
    const { data: b } = onsite ? await supabase.from("room_bookings").select("room:rooms(id, name, location:locations(name))").eq("session_id", String(row.id)).is("deleted_at", null).neq("status", "batal").maybeSingle() : { data: null };
    const room = (b as unknown as { room: { id: string; name: string; location: { name: string } | null } | null } | null)?.room;
    return (
      <>
      {onsite && <RoomCard session={{ id: String(row.id), starts_at: String(row.starts_at), ends_at: String(row.ends_at), location_id: str(row.location_id), title: str(row.subject) ?? "Sesi" }}
        room={room ? { id: room.id, name: room.name, location: room.location?.name ?? "" } : null} canWrite={!!perms.jadwal?.write} />}
      {row.meeting_link ? (
      <div className="glass mb-[var(--sp-gap)] flex flex-wrap items-center gap-2 rounded-[24px] p-[var(--sp-card)]">
        <span className="mr-auto text-sm text-[var(--ink-2)]">Sesi online — bergabung dengan satu klik</span>
        <JoinButton link={String(row.meeting_link)} starts={String(row.starts_at)} ends={str(row.ends_at)} />
        <CopyLink link={String(row.meeting_link)} />
      </div>
      ) : null}
      </>
    );
  }
  if (resKey === "laporan" && row.student_id && row.status !== "draft") {
    const { supabase, perms } = await getMe();
    const [{ data: s }, { data: t }, { count }] = await Promise.all([
      supabase.from("students").select("full_name, nickname, guardian_name, guardian_phone").eq("id", String(row.student_id)).maybeSingle(),
      row.term_id ? supabase.from("academic_terms").select("name").eq("id", String(row.term_id)).maybeSingle() : Promise.resolve({ data: null }),
      supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "orang_tua").eq("is_active", true).contains("student_ids", [String(row.student_id)]),
    ]);
    if (!s) return null;
    const sent = row.status === "terkirim", portal = !!count;
    return (
      <div className="glass mb-[var(--sp-gap)] flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[24px] p-[var(--sp-card)]">
        <span className="mr-auto min-w-0 text-sm">
          <b className="block">{sent ? `Sudah dikirim${row.sent_at ? ` ${tgl(String(row.sent_at))}` : ""}` : "Siap dikirim ke orang tua"}</b>
          <span className="text-[13px] text-[var(--ink-2)]">{!s.guardian_phone ? "Nomor WhatsApp wali belum diisi di data siswa." : portal ? "Pesan berisi tautan ke laporan ini di portal orang tua." : "Orang tua belum punya akun portal. Cetak sebagai PDF, lalu lampirkan di WhatsApp."}</span>
        </span>
        <SendReport sent={sent} canWrite={!!perms.akademik?.write} info={{ id: String(row.id), siswa: s.nickname || s.full_name, wali: s.guardian_name, phone: s.guardian_phone, period: String(row.period), term: t?.name ?? null, portal }} />
      </div>
    );
  }
  if (resKey === "tagihan" && row.student_id) {
    const { supabase } = await getMe();
    const { data: s } = await supabase.from("students").select("full_name, nickname, guardian_name, guardian_phone").eq("id", row.student_id as string).maybeSingle();
    if (!s?.guardian_phone) return null;
    const sisa = Number(row.total ?? 0) - Number(row.paid ?? 0);
    const text = `Halo ${s.guardian_name ?? "Bapak/Ibu"}, kami dari CGI Homeschool menginformasikan tagihan ${row.description ?? "SPP"} ${s.nickname || s.full_name} nomor ${row.number ?? ""} sebesar Rp${sisa.toLocaleString("id-ID")} dengan jatuh tempo ${String(row.due_date ?? "").split("-").reverse().join("/")}. Terima kasih 🙏`;
    return sisa > 0 ? <div className="mb-[var(--sp-gap)] flex flex-wrap items-center gap-2"><span className="text-sm text-[var(--ink-2)]">Kirim pengingat ke {s.guardian_name ?? "wali"}:</span><WaButton phone={s.guardian_phone} text={text} label="Pengingat via WhatsApp" /></div> : null;
  }
  return null;
}

/** Weekly hours grid of a teacher, with the hours that already have lessons in the next four weeks */
async function Availability({ id, row, canWrite }: { id: string; row: R; canWrite: boolean }) {
  const { supabase, perms } = await getMe();
  const now = new Date();
  const { data } = perms.jadwal?.read ? await supabase.from("sessions").select("starts_at, ends_at").eq("teacher_id", id).is("deleted_at", null).neq("status", "batal")
    .gte("starts_at", now.toISOString()).lt("starts_at", new Date(now.getTime() + 28 * 864e5).toISOString()).limit(500) : { data: [] };
  const busy: Record<string, number> = {};
  for (const s of (data ?? []) as { starts_at: string; ends_at: string }[]) {
    const a = jktSlot(s.starts_at), len = (Date.parse(s.ends_at) - Date.parse(s.starts_at)) / 6e4;
    for (const h of hoursOf(a.min, a.min + len)) busy[`${a.day}-${h}`] = (busy[`${a.day}-${h}`] ?? 0) + 1;
  }
  return <AvailabilityGrid id={id} value={row.availability_grid} note={str(row.availability)} busy={busy} canWrite={canWrite} />;
}

const SKIP = new Set(["updated_at", "created_at", "updated_by", "created_by", "search", "fts", "deleted_at"]);
const FILE_COLS: Record<string, string> = { photo_path: "Foto", proof_path: "Bukti bayar", avatar_path: "Foto profil" };
const ACT: Record<string, string> = { insert: "membuat data", update: "mengubah", delete: "menghapus permanen" };

/** Change timeline from audit_log (who changed what, newest first). */
async function History({ resKey, id }: { resKey: string; id: string }) {
  const res = getRes(resKey)!;
  const { supabase } = await getMe();
  const { data } = await supabase.from("audit_log").select("id, at, actor_name, action, changes")
    .eq("table_name", res.table).eq("record_id", id).order("at", { ascending: false }).limit(20);
  const items = (data ?? []) as { id: number; at: string; actor_name: string | null; action: string; changes: Record<string, unknown> | null }[];
  const fieldOf = (n: string) => res.fields.find((f) => f.name === n);
  return (
    <section className="sec">
      <h2 className="sr-only">Riwayat perubahan</h2>
      <div className="sec-body glass">
      {!items.length ? <p className="text-sm text-[var(--ink-2)]">Belum ada riwayat tercatat.</p> : (
        <ol className="relative space-y-4 border-l border-[var(--line)] pl-5">
          {items.map((it) => {
            const ch = it.action === "update" && it.changes ? Object.entries(it.changes).filter(([k]) => !SKIP.has(k)) : [];
            const restored = ch.length === 1 && ch[0][0] === "deleted_at";
            return (
              <li key={it.id} className="relative">
                <span className="absolute top-1.5 -left-[25px] h-2.5 w-2.5 rounded-full border-2 border-[var(--th-bg)] bg-[var(--color-gold)]" aria-hidden />
                <p className="text-sm"><b>{it.actor_name ?? "Sistem"}</b> {restored ? "menghapus / mengembalikan" : ACT[it.action] ?? it.action}
                  <span className="ml-2 text-xs text-[var(--ink-2)]">{display({ name: "at", label: "", type: "datetime" }, it.at)}</span></p>
                {ch.length > 0 && (
                  <ul className="mt-1 space-y-0.5 text-xs text-[var(--ink-2)]">
                    {ch.slice(0, 8).map(([k, v]) => {
                      const f = fieldOf(k);
                      const pair = (v ?? {}) as { dari?: unknown; ke?: unknown };
                      if (k === "availability_grid") return <li key={k}><span className="font-semibold text-[var(--ink)]">Ketersediaan mengajar</span>: {gridText(cleanGrid(pair.ke)) || "dikosongkan"}</li>;
                      if (FILE_COLS[k]) return <li key={k}><span className="font-semibold text-[var(--ink)]">{FILE_COLS[k]}</span>: {pair.ke ? (pair.dari ? "diganti" : "ditambahkan") : "dihapus"}</li>;
                      const show = (x: unknown) => (x === null || x === undefined || x === "" ? "—" : f && f.type !== "ref" ? display(f, x) : String(x).length > 60 ? String(x).slice(0, 60) + "…" : String(x));
                      return <li key={k}><span className="font-semibold text-[var(--ink)]">{f?.label ?? k}</span>: <span className="line-through opacity-70">{show(pair.dari)}</span> → {show(pair.ke)}</li>;
                    })}
                    {ch.length > 8 && <li>+{ch.length - 8} kolom lain</li>}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      )}
      </div>
    </section>
  );
}
