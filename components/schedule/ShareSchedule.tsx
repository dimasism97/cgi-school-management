"use client";
import { askConfirm } from "@/components/glass/Confirm";
import { Switch } from "@/components/glass/Switch";
import { useEffect, useMemo, useState } from "react";
import clsx from "clsx";
import { ChevronLeft, ChevronRight, Copy, Download, Eye, FileText, Link2, Loader2, MessageCircle, Share2, Trash2, Users, User, GraduationCap, LayoutGrid } from "lucide-react";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { useToast } from "@/components/glass/Toast";
import { haptic } from "@/lib/prefs";
import { asDate, jktToday } from "@/lib/calendar";
import { nativeShareUrl } from "@/lib/native";
import { daySpan, MAX_DAYS, nextRange, pdfHref, RANGES, rangeFor, type RangeKind, type SchedScope } from "@/lib/schedule";
import { createShare, listShares, revokeShare, shareOptions, type ShareLink, type ShareOptions } from "@/app/(console)/share-actions";

/**
 * "Bagikan jadwal": PDF (view / download / share file) and public read-only links for a student, teacher, group or day.
 * With `pickScope` the sheet lets the user choose who the schedule is for (calendar toolbar).
 */

type ScopeTab = "semua" | "kelompok" | "siswa" | "pendidik";
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", ...o }).format(asDate(d));
const periodLabel = (from: string, to: string) => from === to ? fmt(from, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
  : `${fmt(from, { day: "numeric", month: "short" })} – ${fmt(to, { day: "numeric", month: "short", year: "numeric" })}`;
const EXPIRY = [{ d: 7, l: "7 hari" }, { d: 30, l: "30 hari" }, { d: 90, l: "90 hari" }, { d: 0, l: "Tanpa batas" }];
const MODE_LABEL: Record<string, string> = { online: "Online", onsite: "Tatap muka", hybrid: "Hybrid" };

export function ShareSchedule({ scope: fixedScope, label: fixedLabel, anchor, range: range0 = "minggu", pickScope = false, variant = "button", className }: {
  scope?: SchedScope; label?: string; anchor?: string; range?: RangeKind; pickScope?: boolean; variant?: "button" | "icon" | "small"; className?: string;
}) {
  const [open, setOpen] = useState(false);
  const btn = variant === "icon"
    ? <button type="button" className={clsx("btn btn-icon btn-sm", className)} title="Bagikan jadwal (PDF / link)" aria-label="Bagikan jadwal" onClick={() => setOpen(true)}><Share2 size={15} /></button>
    : <button type="button" className={clsx("btn", variant === "small" && "btn-sm", pickScope && "max-sm:w-10 max-sm:px-0", className)} aria-label="Bagikan jadwal" onClick={() => setOpen(true)}><Share2 size={variant === "small" ? 14 : 16} /> <span className={clsx(pickScope && "max-sm:hidden")}>Bagikan{variant === "small" ? <span className="max-sm:hidden"> jadwal</span> : " jadwal"}</span></button>;
  return (
    <>
      {btn}
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Bagikan jadwal" className="sm:!max-w-lg">
        {open && <Body fixedScope={fixedScope} fixedLabel={fixedLabel} anchor={anchor ?? jktToday()} range0={range0} pickScope={pickScope || !fixedScope} />}
      </BottomSheet>
    </>
  );
}

function Body({ fixedScope, fixedLabel, anchor: a0, range0, pickScope }: { fixedScope?: SchedScope; fixedLabel?: string; anchor: string; range0: RangeKind; pickScope: boolean }) {
  const toast = useToast();
  const [opts, setOpts] = useState<ShareOptions | null>(null);
  const [tab, setTab] = useState<ScopeTab>(fixedScope?.kind === "kelompok" ? "kelompok" : fixedScope?.kind ?? "semua");
  const [pid, setPid] = useState(fixedScope && "id" in fixedScope ? fixedScope.id : "");
  const [g, setG] = useState({ location_id: "", phase: "", year_level: "", learning_mode: "", label: "" });
  const [range, setRange] = useState<RangeKind>(range0);
  const [anchor, setAnchor] = useState(a0);
  const [fx, setFx] = useState({ from: a0, to: a0 });

  useEffect(() => { if (pickScope) shareOptions().then((r) => { if (!("error" in r)) setOpts(r); }).catch(() => {}); }, [pickScope]);

  const phases = useMemo(() => [...new Set((opts?.students ?? []).map((s) => s.phase).filter(Boolean) as string[])].sort(), [opts]);
  const years = useMemo(() => [...new Set((opts?.students ?? []).filter((s) => !g.phase || s.phase === g.phase).map((s) => s.year_level).filter(Boolean) as string[])]
    .sort((x, y) => x.localeCompare(y, "id", { numeric: true })), [opts, g.phase]);
  const groupCount = useMemo(() => (opts?.students ?? []).filter((s) => (!g.location_id || s.location_id === g.location_id) && (!g.phase || s.phase === g.phase)
    && (!g.year_level || s.year_level === g.year_level) && (!g.learning_mode || s.learning_mode === g.learning_mode)).length, [opts, g]);

  // resolved scope + label
  const { scope, label } = useMemo((): { scope: SchedScope | null; label: string } => {
    if (!pickScope && fixedScope) return { scope: fixedScope, label: fixedLabel ?? "Jadwal" };
    if (tab === "semua") return { scope: { kind: "semua" }, label: "Semua sesi" };
    if (tab === "siswa" || tab === "pendidik") {
      const list = tab === "siswa" ? opts?.students : opts?.teachers;
      const name = list?.find((x) => x.id === pid)?.full_name ?? (fixedScope && "id" in fixedScope && fixedScope.id === pid ? fixedLabel : undefined);
      return { scope: pid ? { kind: tab, id: pid } : null, label: name ?? "" };
    }
    const loc = opts?.locations.find((l) => l.id === g.location_id)?.name;
    const auto = [loc, g.phase, g.year_level && `Kelas ${g.year_level}`, g.learning_mode && MODE_LABEL[g.learning_mode]].filter(Boolean).join(" · ") || "Semua siswa";
    const s: SchedScope = { kind: "kelompok" };
    if (g.location_id) s.location_id = g.location_id;
    if (g.phase) s.phase = g.phase;
    if (g.year_level) s.year_level = g.year_level;
    if (g.learning_mode) s.learning_mode = g.learning_mode;
    if (g.label.trim()) s.label = g.label.trim().slice(0, 60);
    return { scope: s, label: g.label.trim() || auto };
  }, [pickScope, fixedScope, fixedLabel, tab, pid, opts, g]);

  const { from, to } = range === "tetap" ? rangeFor("tetap", anchor, fx.from, fx.to) : rangeFor(range, anchor);
  const tooLong = daySpan(from, to) > MAX_DAYS;
  const ready = !!scope && !tooLong;
  const view = ready ? pdfHref(scope!, from, to) : "#";
  const dl = ready ? pdfHref(scope!, from, to, true) : "#";

  const [sharing, setSharing] = useState(false);
  const shareFile = async () => {
    if (!ready) return;
    setSharing(true);
    try {
      if (await nativeShareUrl(view, `Jadwal ${label}`)) return;
      const res = await fetch(view);
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "Jadwal.pdf";
      const file = new File([blob], name, { type: "application/pdf" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: `Jadwal ${label}` });
      else { const u = URL.createObjectURL(blob); const el = Object.assign(document.createElement("a"), { href: u, download: name }); el.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast("PDF diunduh — bagikan dari folder unduhan"); }
    } catch (e) { if ((e as Error)?.name !== "AbortError") toast((e as Error)?.message?.slice(0, 120) || "Gagal membuat PDF", "err"); }
    finally { setSharing(false); }
  };

  return (
    <div className="space-y-5 pb-2">
      {pickScope && (
        <section>
          <Label>Jadwal untuk</Label>
          <div className="grid grid-cols-4 gap-1 rounded-2xl bg-black/[.04] p-1 dark:bg-white/[.06]" role="tablist">
            {([["semua", "Semua", LayoutGrid], ["kelompok", "Kelompok", Users], ["siswa", "Siswa", GraduationCap], ["pendidik", "Pendidik", User]] as const).map(([k, l, I]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setPid(""); haptic(6); }}
                className={clsx("flex h-11 flex-col items-center justify-center gap-0.5 rounded-xl text-[11.5px] font-semibold transition", tab === k ? "bg-[var(--color-navy)] text-white shadow" : "text-[var(--ink-2)] hover:text-[var(--ink)]")}>
                <I size={15} />{l}
              </button>
            ))}
          </div>
          <div className="mt-2.5">
            {!opts && tab !== "semua" && <p className="flex items-center gap-2 text-sm text-[var(--ink-2)]"><Loader2 size={14} className="animate-spin" /> Memuat daftar…</p>}
            {opts && (tab === "siswa" || tab === "pendidik") && (
              <select className="field w-full" value={pid} onChange={(e) => setPid(e.target.value)} aria-label={tab === "siswa" ? "Pilih siswa" : "Pilih pendidik"}>
                <option value="">— Pilih {tab === "siswa" ? "siswa" : "pendidik"} —</option>
                {(tab === "siswa" ? opts.students : opts.teachers).map((x) => <option key={x.id} value={x.id}>{x.full_name}</option>)}
              </select>
            )}
            {opts && tab === "kelompok" && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <select className="field" value={g.location_id} onChange={(e) => setG({ ...g, location_id: e.target.value })} aria-label="Lokasi">
                    <option value="">Semua lokasi</option>{opts.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                  <select className="field" value={g.learning_mode} onChange={(e) => setG({ ...g, learning_mode: e.target.value })} aria-label="Mode belajar">
                    <option value="">Semua mode</option>{Object.entries(MODE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <select className="field" value={g.phase} onChange={(e) => setG({ ...g, phase: e.target.value, year_level: "" })} aria-label="Fase">
                    <option value="">Semua fase</option>{phases.map((p) => <option key={p}>{p}</option>)}
                  </select>
                  <select className="field" value={g.year_level} onChange={(e) => setG({ ...g, year_level: e.target.value })} aria-label="Kelas">
                    <option value="">Semua kelas</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </div>
                <input className="field w-full" placeholder={`Nama kelompok (opsional), mis. "${label}"`} value={g.label} maxLength={60} onChange={(e) => setG({ ...g, label: e.target.value })} aria-label="Nama kelompok" />
                <p className="text-[12.5px] text-[var(--ink-2)]"><b className="text-[var(--ink)]">{groupCount}</b> siswa aktif cocok dengan filter ini.</p>
              </div>
            )}
          </div>
        </section>
      )}

      <section>
        <Label>Periode</Label>
        <div className="scroll-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {RANGES.map((r) => (
            <button key={r.key} type="button" onClick={() => { setRange(r.key); if (r.key === "tetap") setFx({ from, to }); haptic(6); }}
              className={clsx("h-8 shrink-0 rounded-full border px-3 text-[12.5px] font-semibold transition", range === r.key ? "border-transparent bg-[var(--color-navy)] text-white" : "border-[var(--line)] text-[var(--ink-2)] hover:text-[var(--ink)]")}>{r.label}</button>
          ))}
        </div>
        {range === "tetap" ? (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <label className="text-[11.5px] text-[var(--ink-2)]">Dari<input type="date" className="field mt-1 w-full" value={fx.from} onChange={(e) => e.target.value && setFx({ ...fx, from: e.target.value })} /></label>
            <label className="text-[11.5px] text-[var(--ink-2)]">Sampai<input type="date" className="field mt-1 w-full" value={fx.to} onChange={(e) => e.target.value && setFx({ ...fx, to: e.target.value })} /></label>
          </div>
        ) : (
          <div className="mt-2 flex items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--field)] p-1.5">
            <button type="button" className="btn btn-icon btn-sm" aria-label="Sebelumnya" onClick={() => setAnchor(nextRange(range, anchor, -1))}><ChevronLeft size={15} /></button>
            <span className="min-w-0 flex-1 truncate text-center text-[13.5px] font-semibold">{periodLabel(from, to)}</span>
            <button type="button" className="btn btn-icon btn-sm" aria-label="Berikutnya" onClick={() => setAnchor(nextRange(range, anchor, 1))}><ChevronRight size={15} /></button>
          </div>
        )}
        {tooLong && <p className="mt-1.5 text-[12.5px] text-red-600">Maksimal 3 bulan per jadwal.</p>}
      </section>

      <section>
        <Label>PDF · {label || "pilih dulu"}</Label>
        <div className="grid grid-cols-3 gap-2">
          <a href={view} target="_blank" rel="noopener" aria-disabled={!ready} className={clsx("btn flex-col !h-auto gap-1 py-3 text-[12.5px]", !ready && "pointer-events-none opacity-50")}><Eye size={17} /> Lihat</a>
          <a href={dl} aria-disabled={!ready} className={clsx("btn flex-col !h-auto gap-1 py-3 text-[12.5px]", !ready && "pointer-events-none opacity-50")}><Download size={17} /> Unduh</a>
          <button type="button" onClick={shareFile} disabled={!ready || sharing} className="btn btn-primary flex-col !h-auto gap-1 py-3 text-[12.5px] disabled:opacity-50">
            {sharing ? <Loader2 size={17} className="animate-spin" /> : <FileText size={17} />} Kirim file
          </button>
        </div>
      </section>

      {scope && <PublicLinks scope={scope} label={label} range={range} from={from} to={to} disabled={!ready} />}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 text-[11px] font-bold tracking-[0.08em] text-[var(--ink-2)] uppercase" style={{ fontFamily: "var(--font-display)" }}>{children}</p>;
}

function PublicLinks({ scope, label, range, from, to, disabled }: { scope: SchedScope; label: string; range: RangeKind; from: string; to: string; disabled: boolean }) {
  const toast = useToast();
  const key = JSON.stringify(scope);
  const [links, setLinks] = useState<ShareLink[] | null>(null);
  const [live, setLive] = useState(range !== "hari" && range !== "tetap");
  const [exp, setExp] = useState(30);
  const [busy, setBusy] = useState(false);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(location.origin), []);
  useEffect(() => { setLive(range !== "hari" && range !== "tetap"); }, [range]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    let on = true; setLinks(null);
    const t = setTimeout(() => listShares(scope).then((l) => on && setLinks(l)).catch(() => on && setLinks([])), 350);
    return () => { on = false; clearTimeout(t); };
  }, [key]);

  const rolling = live && (range === "minggu" || range === "dua_minggu" || range === "bulan");
  const urlOf = (l: ShareLink) => `${origin}/j/${l.token}`;
  const msg = (l: ShareLink) => `Assalamu'alaikum / Halo 👋\nBerikut jadwal *${l.label}* dari CGI Homeschool:\n${urlOf(l)}\n\n(Bisa dibuka tanpa login, ada tombol unduh PDF.)`;
  const copy = async (v: string, m: string) => { try { await navigator.clipboard.writeText(v); haptic(10); toast(m); } catch { toast("Gagal menyalin", "err"); } };
  const make = async () => {
    setBusy(true);
    const r = await createShare({ scope, label, range_kind: rolling ? (range as "minggu" | "dua_minggu" | "bulan") : "tetap", from, to, expires_days: exp || null }).catch(() => ({ error: "Gagal membuat link. Periksa koneksi." }));
    setBusy(false);
    if ("error" in r && r.error) return toast(r.error, "err");
    const l = (r as { link: ShareLink }).link;
    setLinks((x) => [l, ...(x ?? [])]);
    copy(`${location.origin}/j/${l.token}`, "Link dibuat & disalin");
  };
  const revoke = async (l: ShareLink) => {
    if (!(await askConfirm({ title: `Cabut link “${l.label}”?`, message: "Orang yang memegang link ini tidak bisa membukanya lagi. Link yang dicabut tidak bisa dihidupkan kembali.", action: "Cabut" }))) return;
    const r = await revokeShare(l.id);
    if (r.error) return toast(r.error, "err");
    setLinks((x) => (x ?? []).filter((y) => y.id !== l.id)); toast("Link dicabut");
  };
  const rangeText = (l: ShareLink) => l.range_kind === "tetap" && l.date_from && l.date_to ? periodLabel(l.date_from, l.date_to)
    : l.range_kind === "bulan" ? "Bulan berjalan" : l.range_kind === "dua_minggu" ? "2 minggu berjalan" : "Minggu berjalan";

  return (
    <section className="rounded-2xl border border-[var(--line)] p-3.5">
      <div className="flex items-start gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[var(--color-gold)]/15 text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]"><Link2 size={17} /></span>
        <div className="min-w-0">
          <p className="text-[14px] font-bold">Link publik (tanpa login)</p>
          <p className="text-[12.5px] text-[var(--ink-2)]">Untuk orang tua / pendidik. Hanya jadwal — link kelas online, absensi & catatan tidak ikut.</p>
        </div>
      </div>
      <div className="mt-3 space-y-2">
        {(range === "minggu" || range === "dua_minggu" || range === "bulan") && (
          <label className="flex min-h-11 items-center justify-between gap-3 text-[13px]">
            <span>Selalu tampilkan {range === "bulan" ? "bulan" : range === "dua_minggu" ? "2 minggu" : "minggu"} berjalan (diperbarui otomatis)</span>
            <Switch checked={live} onChange={setLive} />
          </label>
        )}
        <div className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
          <span className="text-[var(--ink-2)]">Berlaku</span>
          {EXPIRY.map((e) => (
            <button key={e.d} type="button" onClick={() => setExp(e.d)} className={clsx("h-7 rounded-full border px-2.5 font-semibold", exp === e.d ? "border-transparent bg-[var(--color-navy)] text-white" : "border-[var(--line)] text-[var(--ink-2)]")}>{e.l}</button>
          ))}
        </div>
        <button type="button" onClick={make} disabled={busy || disabled} className="btn btn-primary w-full disabled:opacity-50">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Link2 size={15} />} Buat link {rolling ? "otomatis" : `· ${periodLabel(from, to)}`}
        </button>
      </div>
      {links === null ? <p className="mt-3 flex items-center gap-2 text-[12.5px] text-[var(--ink-2)]"><Loader2 size={13} className="animate-spin" /> Memuat link aktif…</p> : links.length > 0 && (
        <ul className="mt-3 space-y-2">
          {links.map((l) => (
            <li key={l.id} className="rounded-xl bg-black/[.03] p-2.5 dark:bg-white/[.05]">
              <div className="flex flex-wrap items-center justify-end gap-2">
                <div className="min-w-[170px] flex-1">
                  <p className="truncate text-[13px] font-semibold">{rangeText(l)}</p>
                  <p className="truncate text-[11.5px] text-[var(--ink-2)]">Dibuka {l.open_count}× · {l.expires_at ? `s.d. ${new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" }).format(new Date(l.expires_at))}` : "tanpa batas"}{l.mine ? "" : " · dibuat staf lain"}</p>
                </div>
                <button type="button" className="btn btn-icon btn-sm" title="Salin link" aria-label="Salin link" onClick={() => copy(urlOf(l), "Link disalin")}><Copy size={14} /></button>
                <a className="btn btn-icon btn-sm btn-wa" title="Kirim lewat WhatsApp" aria-label="Kirim lewat WhatsApp" href={`https://wa.me/?text=${encodeURIComponent(msg(l))}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={14} /></a>
                <a className="btn btn-icon btn-sm" title="Buka" aria-label="Buka link" href={`/j/${l.token}`} target="_blank" rel="noopener"><Eye size={14} /></a>
                <button type="button" className="btn btn-icon btn-sm text-red-600" title="Cabut link" aria-label="Cabut link" onClick={() => revoke(l)}><Trash2 size={14} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
