"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Save, Star, Loader2, ListPlus, List, ChevronUp } from "lucide-react";
import clsx from "clsx";
import { RES, type Field } from "@/lib/resources";
import { saveRecord } from "@/app/(console)/actions";
import { GlassLink } from "@/components/glass/GlassButton";
import { useSheetClose } from "@/components/shell/SideSheet";
import { Combobox } from "@/components/data/Combobox";
import { useHold, holdRingStyle } from "@/lib/hold";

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

export function FieldInput({ f, value, options }: { f: Field; value: string; options?: { value: string; label: string }[] }) {
  const common = { name: f.name, id: f.name, defaultValue: value, required: f.required, className: "field" };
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
          <input type="checkbox" name={f.name} defaultChecked={value === "true"} className="peer sr-only" />
          <span className="relative h-7 w-12 rounded-full bg-[var(--line)] transition peer-checked:bg-[var(--color-navy-2)] after:absolute after:top-0.5 after:left-0.5 after:h-6 after:w-6 after:rounded-full after:bg-white after:shadow after:transition-transform after:duration-300 peer-checked:after:translate-x-5" />
          <span className="text-sm text-[var(--ink-2)]">Ya</span>
        </label>
      );
    case "rating": return <Rating name={f.name} value={value} />;
    case "number": return <input {...common} type="number" step="any" min={f.min} max={f.max} />;
    case "money": return <input {...common} type="number" step="1" min={0} inputMode="numeric" />;
    case "date": return <input {...common} type="date" />;
    case "datetime": return <input {...common} type="datetime-local" />;
    case "email": return <input {...common} type="email" />;
    case "tel": return <input {...common} type="tel" />;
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
  const val = (f: Field) => {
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
  return (
    <form key={token} ref={formRef} action={action} onKeyDown={onKeyDown} className="space-y-4"
      onSubmit={() => setFlash(id ? "Perubahan tersimpan" : `${res.singular} tersimpan`)}>
      {returnTo && <input type="hidden" name="_return" value={returnTo} />}
      <input type="hidden" name="_next" value={next} />
      {sections.map((sec, si) => (
        <motion.section key={sec} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + si * 0.05, duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
          className={sheet ? "border-b border-[var(--line)] pb-5 last:border-0" : "glass rounded-[24px] p-5 sm:p-6"}>
          <h2 className="mb-4 text-sm font-bold tracking-wide text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{sec}</h2>
          <div className="grid grid-cols-1 gap-x-5 gap-y-4 md:grid-cols-2">
            {res.fields.filter((f) => (f.section ?? "Data") === sec && !f.hideInForm && !(f.type === "readonly" && !id)).map((f) => (
              <div key={f.name} className={clsx((f.wide || f.type === "textarea") && "md:col-span-2")}>
                <label htmlFor={f.name} className="label">{f.label}{f.required && <span className="text-[var(--color-gold-dk)]"> *</span>}</label>
                <FieldInput f={f} value={val(f)} options={options[f.name]} />
                {f.help && <p className="mt-1 text-xs text-[var(--ink-2)]">{f.help}</p>}
              </div>
            ))}
            {resKey === "jadwal" && !id && si === 1 && (
              <div>
                <label className="label" htmlFor="_repeat">Ulangi tiap minggu</label>
                <input id="_repeat" name="_repeat" type="number" min={1} max={52} defaultValue={1} className="field" />
                <p className="mt-1 text-xs text-[var(--ink-2)]">Jumlah pertemuan (1 = sekali saja)</p>
              </div>
            )}
          </div>
        </motion.section>
      ))}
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
