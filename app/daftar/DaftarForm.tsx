"use client";
import { useActionState, useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import clsx from "clsx";
import { ArrowRight, CheckCircle2, Loader2, MessageCircle, ShieldCheck, Users, Baby, Sparkles } from "lucide-react";
import { daftar, type DaftarState } from "./actions";

const PHASES = [
  { v: "Fondasi", hint: "± 4–7 th" }, { v: "Primary", hint: "± 7–11 th" }, { v: "Lower Secondary", hint: "± 11–14 th" },
  { v: "Upper Secondary", hint: "± 14–16 th" }, { v: "Pre-University", hint: "± 16–19 th" },
];
const MODES = [{ v: "online", l: "Online" }, { v: "hybrid", l: "Hybrid" }, { v: "onsite", l: "Tatap muka" }];
const HEARD = ["Instagram", "TikTok", "Google", "Teman / keluarga", "Sekolah / komunitas", "Lainnya"];
const EASE = [0.32, 0.72, 0, 1] as const;

export function DaftarForm() {
  const [state, action, pending] = useActionState<DaftarState, FormData>(daftar, null);
  const [t0, setT0] = useState(0);
  const [phase, setPhase] = useState("");
  const [mode, setMode] = useState("");
  useEffect(() => setT0(Date.now()), []);
  useEffect(() => { if (state?.ok) window.scrollTo({ top: 0, behavior: "smooth" }); }, [state]);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }}
      className="glass w-full max-w-[640px] self-start rounded-[32px] p-6 sm:p-9">
      <div className="flex flex-col items-center text-center">
        <img src="/brand/logo_lockup.png" alt="CGI Homeschool" className="h-20 w-auto dark:hidden" />
        <img src="/brand/lockup_white.png" alt="CGI Homeschool" className="hidden h-20 w-auto dark:block" />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        {state?.ok ? (
          <motion.div key="ok" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4, ease: EASE }} className="py-8 text-center">
            <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 380, damping: 18, delay: 0.1 }}>
              <CheckCircle2 size={64} className="mx-auto text-emerald-500" />
            </motion.div>
            <h1 className="mt-4 text-2xl font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>
              Terima kasih{state.name ? `, ${state.name}` : ""}!
            </h1>
            <p className="mx-auto mt-2 max-w-md text-[15px] text-[var(--ink-2)]">
              Pendaftaran Anda sudah kami terima. Tim CGI Homeschool akan menghubungi Anda lewat <b>WhatsApp</b> dalam 1×24 jam kerja untuk menjadwalkan konsultasi.
            </p>
            <button type="button" onClick={() => location.reload()} className="btn mt-6">Daftarkan anak lain</button>
          </motion.div>
        ) : (
          <motion.form key="form" action={action} exit={{ opacity: 0 }} className="mt-5">
            <h1 className="text-center text-[22px] font-extrabold tracking-tight text-[var(--color-navy)] sm:text-2xl dark:text-white" style={{ fontFamily: "var(--font-display)" }}>
              Formulir Pendaftaran Calon Siswa
            </h1>
            <p className="mx-auto mt-1.5 max-w-md text-center text-sm text-[var(--ink-2)]">Isi sekitar 2 menit. Setelah terkirim, tim kami menghubungi Anda untuk konsultasi gratis.</p>

            {/* honeypot + time trap */}
            <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
            <input type="hidden" name="_t" value={t0 || ""} />
            <input type="hidden" name="phase_interest" value={phase} />
            <input type="hidden" name="mode_interest" value={mode} />

            <Section icon={Users} title="Orang tua / wali">
              <Field label="Nama lengkap" req><input name="parent_name" required minLength={3} maxLength={120} autoComplete="name" className="field" placeholder="mis. Rina Hartono" /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Nomor WhatsApp" req><input name="phone" required inputMode="tel" autoComplete="tel" maxLength={20} className="field" placeholder="0812 3456 7890" /></Field>
                <Field label="Email"><input name="email" type="email" autoComplete="email" maxLength={120} className="field" placeholder="opsional" /></Field>
              </div>
              <Field label="Kota domisili"><input name="city" autoComplete="address-level2" maxLength={80} className="field" placeholder="mis. Jakarta Selatan" /></Field>
            </Section>

            <Section icon={Baby} title="Calon siswa">
              <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
                <Field label="Nama anak" req><input name="child_name" required minLength={2} maxLength={120} className="field" placeholder="Nama lengkap anak" /></Field>
                <Field label="Usia"><input name="child_age" type="number" min={2} max={25} inputMode="numeric" className="field" placeholder="th" /></Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Kelas saat ini"><input name="grade" maxLength={60} className="field" placeholder="mis. Kelas 4 SD" /></Field>
                <Field label="Sekolah sebelumnya"><input name="prev_school" maxLength={120} className="field" placeholder="opsional" /></Field>
              </div>
              <div>
                <span className="label">Jenjang yang diminati</span>
                <div className="flex flex-wrap gap-1.5">
                  {PHASES.map((p) => (
                    <Pick key={p.v} on={phase === p.v} onClick={() => setPhase(phase === p.v ? "" : p.v)}>{p.v}<span className="ml-1 font-normal opacity-70">{p.hint}</span></Pick>
                  ))}
                  <Pick on={phase === ""} onClick={() => setPhase("")}>Belum tahu</Pick>
                </div>
              </div>
              <div>
                <span className="label">Cara belajar yang diminati</span>
                <div className="flex flex-wrap gap-1.5">
                  {MODES.map((m) => <Pick key={m.v} on={mode === m.v} onClick={() => setMode(mode === m.v ? "" : m.v)}>{m.l}</Pick>)}
                </div>
              </div>
            </Section>

            <Section icon={Sparkles} title="Lainnya">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Tahu CGI dari">
                  <select name="heard" className="field" defaultValue=""><option value="">Pilih…</option>{HEARD.map((h) => <option key={h}>{h}</option>)}</select>
                </Field>
                <Field label="Waktu terbaik dihubungi">
                  <select name="contact_time" className="field" defaultValue=""><option value="">Kapan saja</option><option>Pagi (08–11)</option><option>Siang (11–15)</option><option>Sore (15–18)</option><option>Malam (18–20)</option></select>
                </Field>
              </div>
              <Field label="Pertanyaan atau kebutuhan khusus anak"><textarea name="notes" maxLength={600} className="field" placeholder="Ceritakan singkat tentang anak, minat, atau pertanyaan Anda" /></Field>
            </Section>

            <label className="mt-5 flex cursor-pointer items-start gap-2.5 text-[13px] text-[var(--ink-2)]">
              <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-navy)]" />
              <span>Saya setuju data ini digunakan CGI Homeschool untuk menghubungi saya terkait pendaftaran.</span>
            </label>

            {state?.error && <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} role="alert" className="mt-4 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{state.error}</motion.p>}
            <motion.button whileTap={{ scale: 0.97 }} disabled={pending} className="btn btn-primary mt-5 h-12 w-full text-[15px]">
              {pending ? <><Loader2 size={16} className="animate-spin" /> Mengirim…</> : <>Kirim pendaftaran <ArrowRight size={16} /></>}
            </motion.button>
            <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-[var(--ink-2)]"><ShieldCheck size={13} /> Data Anda hanya dilihat tim penerimaan CGI Homeschool.</p>
            <p className="mt-1 flex items-center justify-center gap-1.5 text-center text-xs text-[var(--ink-2)]"><MessageCircle size={13} /> Balasan kami kirim lewat WhatsApp.</p>
          </motion.form>
        )}
      </AnimatePresence>
      <p className="mt-6 text-center text-xs text-[var(--ink-2)]">Yayasan Cendekia Global Intrapersona · Discover Yourself. Develop Your World.</p>
    </motion.div>
  );
}

function Section({ icon: I, title, children }: { icon: typeof Users; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="mt-6 space-y-3">
      <legend className="mb-2 flex items-center gap-2 text-[13px] font-bold tracking-wide text-[var(--color-navy)] uppercase dark:text-white" style={{ fontFamily: "var(--font-display)" }}>
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--color-gold)]/20 text-[var(--color-gold-dk)]"><I size={15} /></span>{title}
      </legend>
      {children}
    </fieldset>
  );
}

function Field({ label, req, children }: { label: string; req?: boolean; children: React.ReactNode }) {
  return <label className="block"><span className="label">{label}{req && <span className="text-red-600"> *</span>}</span>{children}</label>;
}

function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={clsx("rounded-full border px-3 py-1.5 text-[13px] font-semibold transition active:scale-95", on ? "border-[var(--color-navy)] bg-[var(--color-navy)] text-white" : "border-[var(--line)] bg-[var(--field)] hover:border-[var(--color-academic)]")}>
      {children}
    </button>
  );
}
