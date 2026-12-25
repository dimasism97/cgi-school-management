"use client";
import { askConfirm } from "@/components/glass/Confirm";
import { Switch } from "@/components/glass/Switch";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Save, Star, Loader2, ListPlus, List, ChevronUp, History, AlertCircle } from "lucide-react";
import clsx from "clsx";
import { RES, type Field } from "@/lib/resources";
import { saveRecord } from "@/app/(console)/actions";
import { GlassLink } from "@/components/glass/GlassButton";
import { useSheetClose } from "@/components/shell/SideSheet";
import { Combobox } from "@/components/data/Combobox";
import { useHold, holdRingStyle } from "@/lib/hold";
import { DetailTabs, revealTab } from "@/components/data/DetailBar";
import { tgl } from "@/lib/format";
import { RoomField } from "@/components/rooms/RoomPicker";

/** Message shown by the shell after the save redirect lands (see Shell → flash). */
export const setFlash = (msg: string) => { try { sessionStorage.setItem("cgi-flash", msg); } catch { /* private mode */ } };

type Row = Record<string, unknown>;

function toInput(f: Field, v: unknown): string {
  if (v === null || v === undefined) return f.defaultValue !== undefined && typeof f.defaultValue !== "boolean" ? String(f.defaultValue) : "";
  if (f.type === "datetime") {
    const d = new Date(String(v));
    if (isNaN(d.getTime())) return "";
    const j = new Date(d.getTime() + 7 * 36e5); // show Asia/Jakarta wall-clock
    return j.toISOString().slice(0, 16);
  }
  if (f.type === "date") return String(v).slice(0, 10);
  return String(v);
}

function Rating({ name, value }: { name: string; value: string }) {
  const [v, setV] = useState(Number(value) || 0);
  const labels = ["", "Perlu Dukungan", "Berkembang", "Konsisten", "Melampaui"];
  return (
    <div className="flex items-center gap-1">
      <input type="hidden" name={name} value={v || ""} />
      {[1, 2, 3, 4].map((n) => (
        <motion.button key={n} type="button" whileTap={{ scale: 0.8 }} onClick={() => setV(v === n ? 0 : n)} aria-label={labels[n]}
          className="rounded-full p-1"><Star size={22} className={n <= v ? "fill-[var(--color-gold)] text-[var(--color-gold)]" : "text-[var(--ink-2)]/40"} /></motion.button>
      ))}
      <span className="ml-2 text-xs text-[var(--ink-2)]">{labels[v] ?? ""}</span>
    </div>
  );
}

const fmtThousands = (raw: string) => (raw ? Number(raw).toLocaleString("id-ID") : "");
/** Rupiah input: shows 1.500.000 while typing, submits the plain number. */
function MoneyInput({ f, value, invalid }: { f: Field; value: string; invalid?: boolean }) {
  const [raw, setRaw] = useState(value ? String(Math.round(Number(value))) : "");
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-[var(--ink-2)]">Rp</span>
      <input type="hidden" name={f.name} value={raw} />
      <input id={f.name} inputMode="numeric" autoComplete="off" required={f.required} aria-invalid={invalid || undefined}
        value={fmtThousands(raw)} className="field pl-10 tabular-nums"
        onChange={(e) => { const d = e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 13); setRaw(d); e.target.form?.dispatchEvent(new Event("input", { bubbles: true })); }} />
    </div>
  );
}

const ymdJkt = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
const addDays = (n: number) => ymdJkt(new Date(Date.now() + n * 864e5));
const DATE_CHIPS: [string, () => string][] = [
  ["Hari ini", () => addDays(0)],
  ["Besok", () => addDays(1)],
  ["+1 minggu", () => addDays(7)],
  ["Akhir bulan", () => { const t = addDays(0); const [y, m] = t.split("-").map(Number); return ymdJkt(new Date(Date.UTC(y, m, 0, 12))); }],
];
/** date input with quick chips (not for birth dates) */
function DateInput({ f, value, invalid }: { f: Field; value: string; invalid?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const set = (v: string) => { const el = ref.current; if (!el) return; el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); };
  return (
    <>
      <input ref={ref} name={f.name} id={f.name} type="date" defaultValue={value} required={f.required} aria-invalid={invalid || undefined} className="field" />
      {!/birth|lahir/.test(f.name) && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {DATE_CHIPS.map(([label, fn]) => (
            <button key={label} type="button" onClick={() => set(fn())} className="rounded-full border border-[var(--line)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-2)] transition hover:border-[var(--color-gold)] hover:text-[var(--ink)]">{label}</button>
          ))}
        </div>
      )}
    </>
  );
}

/** Indonesian phone numbers: strip spaces/dashes, +62/62 → 0, 8xx → 08xx */
export function normalizePhone(v: string) {
  let x = v.trim().replace(/[\s\-().]/g, "");
  if (!x) return "";
  if (x.startsWith("+62")) x = "0" + x.slice(3);
  else if (x.startsWith("62") && x.length > 9) x = "0" + x.slice(2);
  else if (x.startsWith("8") && x.length >= 9) x = "0" + x;
  return x.replace(/(?!^\+)\D/g, "");
}

export function FieldInput({ f, value, options, invalid }: { f: Field; value: string; options?: { value: string; label: string }[]; invalid?: boolean }) {
  const common = { name: f.name, id: f.name, defaultValue: value, required: f.required, className: "field", "aria-invalid": invalid || undefined };
  switch (f.type) {
    case "textarea": return <textarea {...common} rows={4} />;
    case "select":
      return (<select {...common}><option value="">—</option>{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>);
    case "ref":
      if ((options?.length ?? 0) > 8) return <Combobox name={f.name} id={f.name} options={options!} defaultValue={value} required={f.required} placeholder={`Pilih ${f.label.toLowerCase()}`} />;
      return (<select {...common}><option value="">—</option>{options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>);
    case "bool":
      return (
        <label className="flex h-[2.6rem] cursor-pointer items-center gap-3">
          <Switch name={f.name} defaultChecked={value === "true"} />
          <span className="text-sm text-[var(--ink-2)]">Ya</span>
        </label>
      );
    case "rating": return <Rating name={f.name} value={value} />;
    case "number": return <input {...common} type="number" step="any" min={f.min} max={f.max} />;
    case "money": return <MoneyInput f={f} value={value} invalid={invalid} />;
    case "date": return <DateInput f={f} value={value} invalid={invalid} />;
    case "datetime": return <input {...common} type="datetime-local" />;
    case "email": return <input {...common} type="email" />;
    case "tel": return <input {...common} type="tel" inputMode="tel" placeholder="08…" onBlur={(e) => { const n = normalizePhone(e.target.value); if (n !== e.target.value) e.target.value = n; }} />;
    case "url": return <input {...common} type="url" placeholder="https://" />;
    case "readonly": return <div className="field flex items-center opacity-70">{value || "otomatis"}</div>;
    default: return <input {...common} type="text" />;
  }
}

export function RecordForm({ resKey, id, row, options, prefill, returnTo, variant = "page" }:
  { resKey: string; id: string | null; row: Row | null; options: Record<string, { value: string; label: string }[]>; prefill?: Record<string, string>; returnTo?: string; variant?: "page" | "sheet" }) {
  const res = RES[resKey];
  const closeSheet = useSheetClose();
  const sheet = variant === "sheet";
  const [state, action, pending] = useActionState(saveRecord.bind(null, resKey, id), null);
  const sections = [...new Set(res.fields.map((f) => f.section ?? "Data"))];
  const draftKey = `cgi-draft-${resKey}${id ? `-${id}` : ""}`;
  const [draftVals, setDraftVals] = useState<Record<string, string> | null>(null);
  const [draftOffer, setDraftOffer] = useState<{ at: number; vals: Record<string, string> } | null>(null);
  const [restoreKey, setRestoreKey] = useState(0);
  const dirty = useRef(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const val = (f: Field) => {
    if (draftVals && draftVals[f.name] !== undefined) return draftVals[f.name];
    if (row) return f.type === "bool" ? String(!!row[f.name]) : toInput(f, row[f.name]);
    if (prefill?.[f.name] !== undefined) return prefill[f.name];
    return f.type === "bool" ? String(f.defaultValue === true) : toInput(f, null);
  };
  const formRef = useRef<HTMLFormElement>(null);
  const [next, setNext] = useState("");
  const [saveMenu, setSaveMenu] = useState(false);
  const token = useSearchParams().get("_t") ?? "";
  const submitWith = (n: string) => { setNext(n); setSaveMenu(false); setTimeout(() => formRef.current?.requestSubmit(), 0); };
  const hold = useHold(() => setSaveMenu(true));
  useEffect(() => { if (state?.error) { try { sessionStorage.removeItem("cgi-flash"); } catch { /* ignore */ } } }, [state]);
  // server error that names a column → show it under that field
  useEffect(() => {
    if (!state?.error) return;
    const msg = state.error.toLowerCase();
    const hit = res.fields.find((f) => msg.includes(`(${f.name})`) || msg.includes(`"${f.name}"`) || msg.includes(f.label.toLowerCase()));
    if (hit) { setErrors((e) => ({ ...e, [hit.name]: state.error! })); const el = document.getElementById(hit.name); revealTab(el); setTimeout(() => el?.focus(), 450); }
  }, [state, res.fields]);
  // drafts: offer to restore what was typed last time (kept 7 days)
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) || "null") as { at: number; vals: Record<string, string> } | null;
      if (d && Date.now() - d.at < 7 * 864e5 && Object.keys(d.vals).length) setDraftOffer(d); else if (d) localStorage.removeItem(draftKey);
    } catch { /* ignore */ }
  }, [draftKey]);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onInput = (e: React.FormEvent<HTMLFormElement>) => {
    dirty.current = true;
    const name = (e.target as HTMLInputElement).name;
    if (name && errors[name]) setErrors((x) => { const n = { ...x }; delete n[name]; return n; });
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const form = formRef.current; if (!form) return;
      const vals: Record<string, string> = {};
      for (const f of res.fields) {
        if (f.type === "readonly" || f.hideInForm) continue;
        const el = form.elements.namedItem(f.name) as HTMLInputElement | null;
        if (!el) continue;
        vals[f.name] = f.type === "bool" ? String(el.checked) : el.value;
      }
      try { localStorage.setItem(draftKey, JSON.stringify({ at: Date.now(), vals })); } catch { /* full */ }
    }, 600);
  };
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  const tabs = useMemo(() => sections.map((sec) => ({ id: `f-${sec.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`, label: sec })), [sections.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!saveMenu) return;
    const close = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest("[data-save-menu]")) setSaveMenu(false); };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [saveMenu]);
  // Ctrl/⌘+Enter = Simpan, Ctrl/⌘+Shift+Enter = Simpan & tambah lagi
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submitWith(e.shiftKey && !id ? "new" : ""); }
  };
  const sectionEls = sections.map((sec, si) => (
        <motion.section key={sec} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + si * 0.05, duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
          className={sheet ? "border-b border-[var(--line)] pb-[var(--sp-sub)] last:border-0 last:pb-0" : "sec"}>
          {sheet ? <h2 className="mb-[var(--sp-head)] text-[15px] font-bold tracking-wide text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{sec}</h2> : <div className="sec-head"><h2 className="sec-title">{sec}</h2></div>}
          <div className={clsx("sp-fields md:grid-cols-2", !sheet && "sec-body glass")}>
            {res.fields.filter((f) => (f.section ?? "Data") === sec && !f.hideInForm && !(f.type === "readonly" && !id)).map((f) => (
              <div key={f.name} className={clsx((f.wide || f.type === "textarea") && "md:col-span-2")}>
                <label htmlFor={f.name} className="label">{f.label}{f.required && <span className="text-[var(--color-gold-dk)]"> *</span>}</label>
                <FieldInput f={f} value={val(f)} options={options[f.name]} invalid={!!errors[f.name]} />
                {errors[f.name] && <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400" role="alert"><AlertCircle size={12} /> {errors[f.name]}</p>}
                {f.help && !errors[f.name] && <p className="mt-1 text-xs text-[var(--ink-2)]">{f.help}</p>}
              </div>
            ))}
            {resKey === "jadwal" && si === 1 && <RoomField session={id} initial={prefill?._room} />}
            {resKey === "jadwal" && !id && si === 1 && (
              <div>
                <label className="label" htmlFor="_repeat">Ulangi tiap minggu</label>
                <input id="_repeat" name="_repeat" type="number" min={1} max={52} defaultValue={Math.min(52, Math.max(1, Number(prefill?._repeat) || 1))} className="field" />
                <p className="mt-1 text-xs text-[var(--ink-2)]">Jumlah pertemuan (1 = sekali saja)</p>
              </div>
            )}
          </div>
        </motion.section>
  ));
  return (
    <form key={`${token}-${restoreKey}`} ref={formRef} action={action} onKeyDown={onKeyDown} className={sheet ? "space-y-[var(--sp-sub)]" : "space-y-[var(--sp-bar)]"} onInput={onInput}
      onInvalidCapture={(e) => {
        e.preventDefault();
        const el = e.target as HTMLInputElement;
        const name = el.name || el.dataset.field || el.id;
        const first = !Object.keys(errors).length;
        setErrors((x) => ({ ...x, [name]: el.validity.valueMissing ? "Wajib diisi" : el.validationMessage }));
        if (first) setTimeout(() => el.closest("div")?.scrollIntoView({ block: "center", behavior: "smooth" }), 450);
      }}
      onSubmit={() => { setErrors({}); dirty.current = false; try { localStorage.removeItem(draftKey); } catch { /* */ } setFlash(id ? "Perubahan tersimpan" : `${res.singular} tersimpan`); }}>
      {draftOffer && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--color-gold)]/40 bg-[var(--color-gold)]/10 px-4 py-2.5 text-sm" role="status">
          <History size={16} className="shrink-0 text-[var(--color-gold-dk)]" />
          <span className="flex-1">Ada draf yang belum tersimpan dari {tgl(new Date(draftOffer.at).toISOString(), true)}.</span>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => { setDraftVals(draftOffer.vals); setDraftOffer(null); setRestoreKey((k) => k + 1); dirty.current = true; }}>Pulihkan</button>
          <button type="button" className="btn btn-sm" onClick={async () => { if (!(await askConfirm({ title: "Buang draf ini?", message: "Isian yang belum tersimpan akan hilang.", action: "Buang" }))) return; setDraftOffer(null); try { localStorage.removeItem(draftKey); } catch { /* */ } }}>Buang</button>
        </div>
      )}
      {returnTo && <input type="hidden" name="_return" value={returnTo} />}
      <input type="hidden" name="_next" value={next} />
      {sheet ? sectionEls : <DetailTabs tabs={tabs} param={false} panels={Object.fromEntries(sectionEls.map((el, i) => [tabs[i].id, el]))} />}
      {state?.error && <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">{state.error}</motion.p>}
      <div className={clsx("sticky z-20 flex items-center justify-end gap-2", sheet ? "-mx-5 bottom-0 border-t border-[var(--line)] bg-[var(--th-bg)] px-5 py-3" : "glass bottom-[calc(5.75rem+env(safe-area-inset-bottom))] rounded-full p-2 lg:bottom-3")}>
        {sheet && <span className="mr-auto hidden text-xs text-[var(--ink-2)] sm:inline">Esc untuk menutup</span>}
        {sheet && closeSheet ? <button type="button" className="btn" onClick={closeSheet}>Batal</button>
          : <GlassLink href={returnTo ?? (id ? `/${resKey}/${id}` : `/${resKey}`)}>Batal</GlassLink>}
        <span className="relative" data-save-menu>
          <AnimatePresence>
            {saveMenu && (
              <motion.div role="menu" initial={{ opacity: 0, y: 8, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 520, damping: 34 }} style={{ transformOrigin: "bottom right" }}
                className="absolute right-0 bottom-full mb-2 w-60 rounded-2xl border border-[var(--line)] bg-[var(--th-bg)] p-1.5 shadow-2xl">
                {!id && <button type="button" role="menuitem" onClick={() => submitWith("new")} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm hover:bg-black/5 dark:hover:bg-white/10"><ListPlus size={16} /> Simpan & tambah lagi</button>}
                <button type="button" role="menuitem" onClick={() => submitWith("list")} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm hover:bg-black/5 dark:hover:bg-white/10"><List size={16} /> Simpan & ke daftar</button>
                <button type="button" role="menuitem" onClick={() => submitWith("")} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm hover:bg-black/5 dark:hover:bg-white/10"><Save size={16} /> Simpan</button>
              </motion.div>
            )}
          </AnimatePresence>
          <span className="inline-flex">
            <motion.button whileTap={{ scale: 0.94 }} disabled={pending} {...hold.bind} onClick={() => setNext("")}
              title="Tahan untuk pilihan lain · Ctrl+Enter" className="btn btn-primary relative rounded-r-none">
              <span aria-hidden className="pointer-events-none absolute -inset-1 rounded-l-full" style={holdRingStyle(hold.progress)} />
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={pending ? "p" : "s"} initial={{ opacity: 0, scale: 0.6, rotate: -30 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.6 }} className="inline-flex">
                  {pending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                </motion.span>
              </AnimatePresence>
              {pending ? "Menyimpan…" : "Simpan"}
            </motion.button>
            <button type="button" disabled={pending} aria-label="Pilihan simpan lainnya" aria-expanded={saveMenu} onClick={() => setSaveMenu((o) => !o)}
              className="btn btn-primary btn-icon rounded-l-none border-l border-white/20 !px-0"><ChevronUp size={15} /></button>
          </span>
        </span>
      </div>
    </form>
  );
}
