"use client";
import { useActionState, useState } from "react";
import { motion } from "motion/react";
import { Save, Star } from "lucide-react";
import clsx from "clsx";
import { RES, type Field } from "@/lib/resources";
import { saveRecord } from "@/app/(console)/actions";
import { GlassLink } from "@/components/glass/GlassButton";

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

export function RecordForm({ resKey, id, row, options, prefill, returnTo }:
  { resKey: string; id: string | null; row: Row | null; options: Record<string, { value: string; label: string }[]>; prefill?: Record<string, string>; returnTo?: string }) {
  const res = RES[resKey];
  const [state, action, pending] = useActionState(saveRecord.bind(null, resKey, id), null);
  const sections = [...new Set(res.fields.map((f) => f.section ?? "Data"))];
  const val = (f: Field) => {
    if (row) return f.type === "bool" ? String(!!row[f.name]) : toInput(f, row[f.name]);
    if (prefill?.[f.name] !== undefined) return prefill[f.name];
    return f.type === "bool" ? String(f.defaultValue === true) : toInput(f, null);
  };
  return (
    <form action={action} className="space-y-4">
      {returnTo && <input type="hidden" name="_return" value={returnTo} />}
      {sections.map((sec, si) => (
        <motion.section key={sec} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 + si * 0.05, duration: 0.5, ease: [0.32, 0.72, 0, 1] }}
          className="glass rounded-[24px] p-5 sm:p-6">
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
      <div className="glass sticky bottom-3 z-20 flex items-center justify-end gap-2 rounded-full p-2">
        <GlassLink href={returnTo ?? (id ? `/${resKey}/${id}` : `/${resKey}`)}>Batal</GlassLink>
        <motion.button whileTap={{ scale: 0.94 }} disabled={pending} className="btn btn-primary"><Save size={16} /> {pending ? "Menyimpan…" : "Simpan"}</motion.button>
      </div>
    </form>
  );
}
