"use client";
import { motion } from "motion/react";
import { MonitorSmartphone, RotateCcw } from "lucide-react";
import clsx from "clsx";
import { DEFAULT_PREFS, usePrefs, type Prefs } from "@/lib/prefs";
import { useInstall } from "@/lib/pwa";

function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { v: T; l: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-full bg-black/5 p-1 dark:bg-white/10">
      {options.map((o) => (
        <button key={String(o.v)} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}
          className={clsx("h-9 rounded-full px-3.5 text-[13px] font-semibold transition-colors",
            value === o.v ? "bg-[var(--color-navy)] text-white shadow-sm dark:bg-[var(--color-gold)] dark:text-[var(--color-navy)]" : "text-[var(--ink-2)] hover:text-[var(--ink)]")}>
          {o.l}
        </button>
      ))}
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={clsx("relative h-8 w-14 shrink-0 rounded-full transition-colors", on ? "bg-[var(--color-gold)]" : "bg-black/15 dark:bg-white/20")}>
      <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 36 }}
        className={clsx("absolute top-1 h-6 w-6 rounded-full bg-white shadow", on ? "right-1" : "left-1")} />
    </button>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] py-3.5 first:border-t-0">
      <div className="min-w-[12rem] flex-1">
        <p className="text-sm font-semibold">{title}</p>
        {hint && <p className="text-xs text-[var(--ink-2)]">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

/** Pengaturan → Tampilan: per-device display preferences (localStorage). */
export function DisplayPrefs() {
  const { prefs, set } = usePrefs();
  const reset = () => (Object.keys(DEFAULT_PREFS) as (keyof Prefs)[])
    .filter((k) => !["hubGroup", "quickFavs", "favorites"].includes(k))
    .forEach((k) => set(k, DEFAULT_PREFS[k]));
  return (
    <motion.section id="tampilan" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass scroll-mt-24 rounded-[24px] p-5">
      <div className="mb-1 flex items-center gap-2">
        <h2 className="flex flex-1 items-center gap-2 font-bold" style={{ fontFamily: "var(--font-display)" }}><MonitorSmartphone size={18} /> Tampilan</h2>
        <button type="button" className="btn btn-sm" onClick={reset}><RotateCcw size={14} /> Bawaan</button>
      </div>
      <p className="mb-2 text-xs text-[var(--ink-2)]">Berlaku di perangkat ini saja.</p>
      <Row title="Sembunyikan header & navigasi saat menggulir" hint="Matikan agar menu atas dan bawah selalu terlihat.">
        <Toggle on={prefs.collapseBars} onChange={(v) => set("collapseBars", v)} label="Sembunyikan saat menggulir" />
      </Row>
      <Row title="Ukuran navigasi bawah" hint="Ringkas = ikon saja, tanpa label (ponsel).">
        <Seg label="Ukuran navigasi" value={prefs.navSize} onChange={(v) => set("navSize", v)} options={[{ v: "normal", l: "Normal" }, { v: "compact", l: "Ringkas" }]} />
      </Row>
      <Row title="Tab grup di navigasi bawah" hint="Otomatis = sesuai peran akun (mis. Keuangan untuk admin keuangan). Bisa juga dengan menahan tab tersebut.">
        <select className="field !h-10 !w-56 text-sm" aria-label="Tab grup navigasi bawah" value={prefs.hubGroup} onChange={(e) => set("hubGroup", e.target.value)}>
          <option value="">Otomatis (sesuai peran)</option>
          {["Operasional", "Akademik", "Keuangan", "Administrasi", "Mutu"].map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </Row>
      <Row title="Ukuran teks">
        <Seg label="Ukuran teks" value={prefs.textSize} onChange={(v) => set("textSize", v)} options={[{ v: 100, l: "100%" }, { v: 112, l: "112%" }, { v: 125, l: "125%" }]} />
      </Row>
      <Row title="Animasi" hint="Kurangi = tanpa geser & morph, lebih hemat baterai.">
        <Seg label="Animasi" value={prefs.motion} onChange={(v) => set("motion", v)} options={[{ v: "system", l: "Ikuti sistem" }, { v: "reduce", l: "Kurangi" }]} />
      </Row>
      <Row title="Efek kaca" hint="Otomatis = mati saat baterai lemah atau animasi dikurangi.">
        <Seg label="Efek kaca" value={prefs.glass} onChange={(v) => set("glass", v)} options={[{ v: "auto", l: "Otomatis" }, { v: "on", l: "Selalu" }, { v: "off", l: "Mati" }]} />
      </Row>
      <Row title="Tampilan terbagi" hint="Layar lebar: daftar dan detail berdampingan.">
        <Toggle on={prefs.splitView} onChange={(v) => set("splitView", v)} label="Tampilan terbagi" />
      </Row>
      <InstallRow />
      <Row title="Tur pengenalan" hint="Tampilkan lagi panduan singkat di ponsel.">
        <button type="button" className="btn btn-sm" onClick={() => set("tourDone", false)} disabled={!prefs.tourDone}>Ulangi tur</button>
      </Row>
    </motion.section>
  );
}

/** "Pasang aplikasi": install dialog on Chrome/Edge/Android, steps for iPhone/iPad, status once installed. */
function InstallRow() {
  const { standalone, ios, canPrompt, install } = useInstall();
  if (standalone) return <Row title="Aplikasi" hint="Anda sedang memakai aplikasi yang terpasang."><span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Terpasang</span></Row>;
  if (canPrompt) return (
    <Row title="Pasang aplikasi" hint="Buka CGI SMS dari layar utama atau desktop, tanpa bilah browser.">
      <button type="button" className="btn btn-sm btn-primary" onClick={() => install()}>Pasang</button>
    </Row>
  );
  if (ios) return <Row title="Pasang aplikasi" hint="Di Safari: ketuk tombol Bagikan, lalu pilih “Tambah ke Layar Utama”."><span /></Row>;
  return null;
}
