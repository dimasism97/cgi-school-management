"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { Search, ChevronLeft, ChevronRight, Download, Inbox, SlidersHorizontal, ChevronRight as Chev, Pencil, Trash2 } from "lucide-react";
import clsx from "clsx";
import { RES, optionLabel } from "@/lib/resources";
import { exportRows, countRows } from "@/app/(console)/import-actions";
import { writeXlsx } from "@/lib/office/sheetio";
import { download } from "@/lib/office/xlsx";
import { display, rupiah } from "@/lib/format";
import { Chip } from "@/components/glass/Chip";
import { useToast } from "@/components/glass/Toast";
import { StifinBadge } from "@/components/stifin/StifinBadge";
import { WaButton } from "@/components/contact/Contact";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { setMorphOrigin } from "@/lib/morph";
import { useUndoDelete } from "@/components/data/RecordActions";
import { haptic } from "@/lib/prefs";

type Row = Record<string, unknown>;
const CHIP_FIELDS = new Set(["status", "stage", "attendance", "fee_status", "entry_status", "direction", "condition", "severity", "kind", "period", "approved", "is_active"]);
const TITLE_FIELDS = ["full_name", "child_name", "name", "title", "subject", "number", "process", "description", "student_id", "teacher_id"];
const MONEY = new Set(["total", "paid", "gross", "net", "amount", "fee", "price_per_month", "rate_per_hour"]);

/** 1 … 4 5 [6] 7 8 … 20 */
function pageList(page: number, pages: number): (number | "…")[] {
  const out: (number | "…")[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) out.push(i);
    else if (out[out.length - 1] !== "…") out.push("…");
  }
  return out;
}

const ACTIONS_W = 148;
/** Phone card that slides left to reveal Edit / Hapus. Tapping an open card closes it. */
function SwipeCard({ enabled, open, onOpen, onEdit, onDelete, children, ...li }:
  { enabled: boolean; open: boolean; onOpen: (o: boolean) => void; onEdit: () => void; onDelete: () => void; children: React.ReactNode } & React.ComponentProps<typeof motion.li>) {
  const x = useMotionValue(0);
  const dragged = useRef(0);
  const actionsOpacity = useTransform(x, [-24, -2], [1, 0]);
  useEffect(() => { animate(x, open ? -ACTIONS_W : 0, { type: "spring", stiffness: 520, damping: 42 }); }, [open, x]);
  if (!enabled) return <motion.li {...li}>{children}</motion.li>;
  return (
    <motion.li {...li} onClick={undefined} className="relative overflow-hidden">
      <motion.div className="absolute inset-y-0 right-0 flex" style={{ width: ACTIONS_W, opacity: actionsOpacity }} aria-hidden={!open}>
        <button type="button" tabIndex={open ? 0 : -1} onClick={onEdit} className="flex flex-1 flex-col items-center justify-center gap-1 bg-[var(--color-academic)] text-xs font-semibold text-white"><Pencil size={17} /> Edit</button>
        <button type="button" tabIndex={open ? 0 : -1} onClick={onDelete} className="flex flex-1 flex-col items-center justify-center gap-1 bg-red-600 text-xs font-semibold text-white"><Trash2 size={17} /> Hapus</button>
      </motion.div>
      <motion.div drag="x" dragDirectionLock dragConstraints={{ left: -ACTIONS_W, right: 0 }} dragElastic={{ left: 0.15, right: 0 }} style={{ x }}
        onDragStart={() => { dragged.current = Date.now(); }}
        onDragEnd={(_, i) => { dragged.current = Date.now(); const o = i.offset.x < -50 || i.velocity.x < -400; if (o !== open) haptic(8); onOpen(o); if (!o) animate(x, 0, { type: "spring", stiffness: 520, damping: 42 }); else animate(x, -ACTIONS_W, { type: "spring", stiffness: 520, damping: 42 }); }}
        onClick={(e) => { if (Date.now() - dragged.current < 250) return; if (open) { e.stopPropagation(); onOpen(false); return; } (li.onClick as ((e: React.MouseEvent<HTMLElement>) => void) | undefined)?.(e as unknown as React.MouseEvent<HTMLElement>); }}
        className="relative flex min-h-16 cursor-pointer touch-pan-y items-center gap-3 bg-[var(--th-bg)] px-4 py-3 active:bg-black/5 dark:active:bg-white/5">
        {children}
      </motion.div>
    </motion.li>
  );
}

export function ListView({ resKey, rows, refs, count, page, pageSize, compact, hideSearch, basePath, hideCols, canWrite }:
  { resKey: string; rows: Row[]; refs: Record<string, Record<string, string>>; count: number; page: number; pageSize: number; compact?: boolean; hideSearch?: boolean; basePath?: string; hideCols?: string[]; canWrite?: boolean }) {
  const res = RES[resKey];
  const router = useRouter();
  const toast = useToast();
  const alertErr = (m: string) => toast(m, "err");
  const pathname = usePathname();
  const sp = useSearchParams();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const [pending, start] = useTransition();
  useEffect(() => {
    if (compact || hideSearch) return;
    const t = setTimeout(() => {
      if ((sp.get("q") ?? "") === q) return;
      const p = new URLSearchParams(sp.toString()); if (q) p.set("q", q); else p.delete("q"); p.delete("page");
      start(() => router.replace(`${pathname}?${p.toString()}`));
    }, 320);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const setParam = (k: string, v: string | null) => {
    const p = new URLSearchParams(sp.toString()); if (v) p.set(k, v); else p.delete(k); if (k !== "page") p.delete("page");
    start(() => router.replace(`${pathname}?${p.toString()}`));
  };
  const cols = res.columns.filter((c) => !hideCols?.includes(c)).map((c) => res.fields.find((f) => f.name === c) ?? { name: c, label: c, type: "text" as const });
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const firstPaint = useRef(true);
  useEffect(() => { firstPaint.current = false; }, []);
  const titleCol = cols.find((c) => TITLE_FIELDS.includes(c.name) && !(c.name.endsWith("_id") && cols.some((x) => ["full_name", "child_name", "name", "title"].includes(x.name)))) ?? cols[1] ?? cols[0];
  const chipCol = cols.find((c) => c.name !== titleCol.name && CHIP_FIELDS.has(c.name) && ["status", "stage", "attendance", "approved", "is_active", "entry_status", "condition", "severity", "direction"].includes(c.name));
  const moneyCol = cols.find((c) => c.type === "money" || MONEY.has(c.name));
  const phoneCol = cols.find((c) => c.type === "tel");
  const metaCols = cols.filter((c) => c !== titleCol && c !== chipCol && c !== moneyCol && c !== phoneCol && c.name !== "stifin_type").slice(0, 3);
  const titleOf = (r: Row) => display(titleCol, r[titleCol.name], refs[titleCol.name]);
  // month group headers for ledgers (rows come sorted by date desc)
  const monthField = ({ kas: "entry_date", pembayaran: "paid_on" } as Record<string, string>)[res.key];
  const monthKey = (r: Row) => (monthField && r[monthField] ? String(r[monthField]).slice(0, 7) : "");
  const monthHead = (i: number): { label: string; sum: React.ReactNode } | null => {
    if (!monthField) return null;
    const k = monthKey(rows[i]);
    if (!k || (i > 0 && monthKey(rows[i - 1]) === k)) return null;
    const inMonth = rows.filter((x) => monthKey(x) === k);
    const label = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${k}-01T00:00:00Z`));
    if (res.key === "kas") {
      const masuk = inMonth.filter((x) => x.direction === "masuk").reduce((a, x) => a + Number(x.amount ?? 0), 0);
      const keluar = inMonth.filter((x) => x.direction === "keluar").reduce((a, x) => a + Number(x.amount ?? 0), 0);
      return { label, sum: <span className="flex flex-wrap justify-end gap-x-2 text-[11px] whitespace-nowrap font-semibold normal-case sm:text-xs tracking-normal tabular-nums"><span className="text-emerald-700 dark:text-emerald-300">+{rupiah(masuk)}</span><span className="text-red-600 dark:text-red-400">−{rupiah(keluar)}</span><span>= {masuk < keluar ? "−" : ""}{rupiah(Math.abs(masuk - keluar))}</span></span> };
    }
    return { label, sum: <span className="font-semibold normal-case tracking-normal tabular-nums">{rupiah(inMonth.reduce((a, x) => a + Number(x.amount ?? 0), 0))}</span> };
  };
  const metaOf = (r: Row) => metaCols.map((c) => display(c, r[c.name], refs[c.name])).filter(Boolean).join(" · ");
  const [swiped, setSwiped] = useState<string | null>(null);
  const undoDelete = useUndoDelete();
  const go = (r: Row, el: HTMLElement) => {
    const t = (el.querySelector("[data-morph-title]") as HTMLElement | null) ?? el;
    setMorphOrigin(t.getBoundingClientRect(), { id: String(r.id), title: titleOf(r) });
    router.push(`${basePath ?? ""}/${res.key}/${r.id}`);
  };
  // phone filter sheet
  const filterFields = (res.filters ?? []).map((n) => res.fields.find((f) => f.name === n)).filter((f): f is NonNullable<typeof f> => !!f?.options);
  const activeFilters = filterFields.filter((f) => sp.get(`f_${f.name}`)).length;
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [liveCount, setLiveCount] = useState<number | null>(null);
  useEffect(() => {
    if (!filterOpen) return;
    setDraft(Object.fromEntries(filterFields.map((f) => [f.name, sp.get(`f_${f.name}`) ?? ""])));
  }, [filterOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!filterOpen) return;
    let alive = true;
    const t = setTimeout(() => countRows(res.key, draft, sp.get("q") ?? undefined).then((r) => alive && setLiveCount(r.count)).catch(() => {}), 180);
    return () => { alive = false; clearTimeout(t); };
  }, [draft, filterOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const applyFilters = () => {
    const p = new URLSearchParams(sp.toString());
    for (const f of filterFields) { const v = draft[f.name]; if (v) p.set(`f_${f.name}`, v); else p.delete(`f_${f.name}`); }
    p.delete("page");
    setFilterOpen(false);
    start(() => router.replace(`${pathname}?${p.toString()}`));
  };
  const exportCsv = () => {
    const head = cols.map((c) => c.label);
    const lines = rows.map((r) => cols.map((c) => `"${display(c, r[c.name], refs[c.name]).replace(/"/g, '""')}"`).join(","));
    const blob = new Blob(["\ufeff" + [head.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `${res.key}.csv`; a.click();
  };
  const [exporting, setExporting] = useState(false);
  const exportXlsx = async () => {
    setExporting(true);
    try {
      const filters = Object.fromEntries([...sp.entries()].filter(([k]) => k.startsWith("f_")).map(([k, v]) => [k.slice(2), v]));
      const r = await exportRows(res.key, filters, sp.get("q") ?? undefined);
      if ("error" in r && r.error) throw new Error(r.error);
      const fs = res.fields.filter((f) => !f.hideInForm || f.type === "readonly");
      const out = (r.rows ?? []).map((row) => [String(row.id), ...fs.map((f) => {
        const v = row[f.name];
        if (v === null || v === undefined || v === "") return null;
        if (f.type === "ref") return r.refs?.[f.name]?.[String(v)] ?? "";
        if (f.type === "select") return optionLabel(f, v);
        if (f.type === "bool") return v ? "Ya" : "Tidak";
        if (f.type === "date") return new Date(`${String(v).slice(0, 10)}T00:00:00Z`);
        if (f.type === "datetime") return display(f, v);
        return typeof v === "number" ? v : String(v);
      })]);
      const blob = await writeXlsx([{ name: res.title, header: ["ID", ...fs.map((f) => f.label)], rows: out, note: "Jangan ubah kolom ID bila ingin memperbarui lewat Impor" }]);
      download(blob, `${res.title} ${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (e) { alertErr((e as Error).message); }
    setExporting(false);
  };
  return (
    <div className={clsx("glass overflow-hidden", compact ? "rounded-[22px]" : "rounded-[26px]")}>
      {!compact && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] p-3">
          {!hideSearch && (
            <label className="relative min-w-[160px] flex-1 sm:min-w-[220px]">
              <Search size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--ink-2)]" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Cari ${res.title.toLowerCase()}…`} className="field h-10 rounded-full pl-10" />
            </label>
          )}
          {filterFields.length > 0 && (
            <button onClick={() => setFilterOpen(true)} className="btn btn-sm relative md:hidden" aria-label="Filter">
              <SlidersHorizontal size={15} /> Filter
              {activeFilters > 0 && <span className="ml-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-gold)] px-1 text-[11px] font-bold text-[var(--color-navy)]">{activeFilters}</span>}
            </button>
          )}
          {res.filters?.map((fname) => {
            const f = res.fields.find((x) => x.name === fname);
            if (!f?.options) return null;
            return (
              <select key={fname} value={sp.get(`f_${fname}`) ?? ""} onChange={(e) => setParam(`f_${fname}`, e.target.value || null)} className="field hidden h-10 w-auto rounded-full pr-8 text-[13px] md:block" aria-label={f.label}>
                <option value="">{f.label}: semua</option>
                {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            );
          })}
          <button onClick={exportXlsx} disabled={exporting} className="btn btn-sm" title="Ekspor semua data (sesuai filter) ke Excel"><Download size={14} /> {exporting ? "Mengekspor…" : ".xlsx"}</button>
          <button onClick={exportCsv} className="btn btn-sm hidden sm:inline-flex" title="Ekspor halaman ini ke CSV">.csv</button>
        </div>
      )}
      <div className={clsx("scroll-thin overflow-x-auto transition-opacity", pending && "opacity-60")}>
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-[var(--ink-2)]">
            <Inbox size={28} className="opacity-50" />
            <p className="text-sm">Belum ada data{sp.get("q") ? " yang cocok" : ""}.</p>
          </div>
        ) : (
          <>
          {/* phones: cards */}
          <ul className="divide-y divide-[var(--line)] md:hidden">
            {rows.map((r, i) => {
              const chipVal = chipCol ? r[chipCol.name] : null;
              const money = moneyCol ? r[moneyCol.name] : null;
              const mh = monthHead(i);
              return (
                <Fragment key={String(r.id)}>
                {mh && <li className="sticky top-[calc(var(--hdr)+0px)] z-[1] flex items-center justify-between gap-3 whitespace-nowrap bg-[var(--th-bg)] px-4 py-2 text-xs font-bold tracking-wide text-[var(--ink-2)] uppercase">{mh.label}{mh.sum}</li>}
                <SwipeCard key={String(r.id)} enabled={!!canWrite && !compact} open={swiped === String(r.id)} onOpen={(o) => setSwiped(o ? String(r.id) : null)}
                  onEdit={() => { setSwiped(null); router.push(`/${res.key}/${r.id}/edit`); }}
                  onDelete={() => { setSwiped(null); undoDelete(res.key, String(r.id), () => router.refresh()); }}
                  initial={firstPaint.current ? { opacity: 0, y: 8 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.02, duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
                  data-href={`/${res.key}/${r.id}`} data-ctx-title={titleOf(r) || res.singular}
                  onClick={(e) => go(r, e.currentTarget)} className="flex min-h-16 cursor-pointer items-center gap-3 px-4 py-3 active:bg-black/5 dark:active:bg-white/5">
                  <div className="min-w-0 flex-1">
                    <p data-morph-title className="truncate text-[15px] font-semibold">{titleOf(r) || "—"}</p>
                    <p className="truncate text-xs text-[var(--ink-2)]">{metaOf(r) || "\u00a0"}</p>
                    {res.key === "tagihan" && Number(r.total) > 0 && <PayBar paid={Number(r.paid ?? 0)} total={Number(r.total)} className="mt-1.5 max-w-48" />}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {chipCol && chipVal !== null && chipVal !== undefined && chipVal !== "" && (
                      <Chip value={chipCol.type === "bool" ? (chipVal ? "aktif" : "batal") : chipCol.name === "direction" && chipVal === "keluar" ? "keluar_" : String(chipVal)} label={display(chipCol, chipVal, refs[chipCol.name])} />
                    )}
                    {moneyCol && money !== null && money !== undefined && <span className="text-xs font-semibold tabular-nums">{display(moneyCol, money, refs[moneyCol.name])}</span>}
                  </div>
                  {phoneCol && r[phoneCol.name] ? <span onClick={(e) => e.stopPropagation()} data-ctx-phone={String(r[phoneCol.name])}><WaButton phone={String(r[phoneCol.name])} /></span> : <Chev size={16} className="shrink-0 text-[var(--ink-2)]/60" />}
                </SwipeCard>
                </Fragment>
              );
            })}
          </ul>
          <table className="tbl hidden md:table">
            <thead><tr>{cols.map((c) => <th key={c.name}>{c.label}</th>)}</tr></thead>
            <tbody>
              {rows.map((r, i) => { const mh = monthHead(i); return (
                <Fragment key={String(r.id)}>
                {mh && <tr className="pointer-events-none"><td colSpan={cols.length} className="!bg-[var(--color-navy)]/[.04] !py-2 text-xs font-bold tracking-wide text-[var(--ink-2)] uppercase"><span className="flex items-baseline justify-between gap-3">{mh.label}{mh.sum}</span></td></tr>}
                <motion.tr initial={firstPaint.current ? { opacity: 0, y: 6 } : false} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 14) * 0.018, duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
                  data-href={`/${res.key}/${r.id}`} data-ctx-title={titleOf(r) || res.singular}
                  onClick={(e) => go(r, e.currentTarget)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && go(r, e.currentTarget)}>
                  {cols.map((c, ci) => {
                    const val = r[c.name];
                    const txt = display(c, val, refs[c.name]);
                    let content: React.ReactNode = txt;
                    if (CHIP_FIELDS.has(c.name) && val !== null && val !== undefined && val !== "") content = <Chip value={c.type === "bool" ? (val ? "aktif" : "batal") : c.name === "direction" && val === "keluar" ? "keluar_" : String(val)} label={txt} />;
                    if (c.name === "stifin_type" && val) content = <StifinBadge type={String(val)} drive={r.stifin_drive as string | null} who={String(r.full_name ?? r.child_name ?? "")} />;
                    if (c.type === "tel" && val) content = <span data-ctx-phone={String(val)} className="inline-flex items-center gap-1.5">{txt}<WaButton phone={String(val)} /></span>;
                    if (res.key === "tagihan" && c.name === "paid" && Number(r.total) > 0) content = <span className="inline-flex flex-col items-end gap-1">{txt}<PayBar paid={Number(val ?? 0)} total={Number(r.total)} className="w-20" /></span>;
                    if (c.name === "score" && val !== null) content = <span className={clsx("font-semibold", Number(val) >= 70 ? "text-emerald-700 dark:text-emerald-300" : "text-red-600")}>{txt}</span>;
                    return <td key={c.name} className={clsx(ci === 1 && "font-medium", c.type === "money" || ["total", "paid", "gross", "net", "amount"].includes(c.name) ? "text-right tabular-nums" : "", "max-w-[280px] truncate")}>{content}</td>;
                  })}
                </motion.tr>
                </Fragment>
              ); })}
            </tbody>
          </table>
          </>
        )}
      </div>
      {!compact && pages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] px-4 py-2.5 text-sm text-[var(--ink-2)]">
          <span>{count} data · hal. {page}/{pages}</span>
          <nav className="flex items-center gap-1" aria-label="Halaman">
            <button className="btn btn-sm btn-icon" disabled={page <= 1} onClick={() => setParam("page", String(page - 1))} aria-label="Sebelumnya"><ChevronLeft size={15} /></button>
            {pageList(page, pages).map((p, i) => p === "…"
              ? <span key={`e${i}`} className="hidden px-1 sm:inline">…</span>
              : <button key={p} onClick={() => setParam("page", String(p))} aria-current={p === page ? "page" : undefined}
                  className={clsx("btn btn-sm min-w-9 px-2 tabular-nums", p === page ? "btn-primary" : "hidden sm:inline-flex")}>{p}</button>)}
            <button className="btn btn-sm btn-icon" disabled={page >= pages} onClick={() => setParam("page", String(page + 1))} aria-label="Berikutnya"><ChevronRight size={15} /></button>
          </nav>
        </div>
      )}
      {!compact && pages <= 1 && rows.length > 0 && <div className="border-t border-[var(--line)] px-4 py-2.5 text-xs text-[var(--ink-2)]">{count} data</div>}
      {!compact && filterFields.length > 0 && (
        <BottomSheet open={filterOpen} onClose={() => setFilterOpen(false)} title={`Filter ${res.title.toLowerCase()}`}
          footer={
            <div className="flex gap-2">
              <button className="btn flex-1" onClick={() => setDraft({})}>Reset</button>
              <button className="btn btn-primary flex-[2]" onClick={applyFilters}>Terapkan{liveCount !== null ? ` (${liveCount} data)` : ""}</button>
            </div>
          }>
          <div className="space-y-4">
            {filterFields.map((f) => (
              <fieldset key={f.name}>
                <legend className="label mb-1.5">{f.label}</legend>
                <div className="flex flex-wrap gap-1.5">
                  {[{ value: "", label: "Semua" }, ...f.options!].map((o) => {
                    const on = (draft[f.name] ?? "") === o.value;
                    return (
                      <button key={o.value || "_all"} type="button" aria-pressed={on} onClick={() => setDraft((d) => ({ ...d, [f.name]: o.value }))}
                        className={clsx("h-10 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
                          on ? "border-transparent bg-[var(--color-navy)] text-white dark:bg-[var(--color-gold)] dark:text-[var(--color-navy)]" : "border-[var(--line)] bg-white/40 dark:bg-white/5")}>
                        {o.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        </BottomSheet>
      )}
    </div>
  );
}

/** paid/total progress for invoices */
export function PayBar({ paid, total, className }: { paid: number; total: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round((paid / total) * 100)));
  return (
    <span role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Terbayar ${pct}%`}
      className={clsx("block h-1.5 overflow-hidden rounded-full bg-[var(--line)]", className)}>
      <span className={clsx("block h-full rounded-full", pct >= 100 ? "bg-emerald-500" : pct > 0 ? "bg-[var(--color-gold)]" : "bg-transparent")} style={{ width: `${pct}%` }} />
    </span>
  );
}
