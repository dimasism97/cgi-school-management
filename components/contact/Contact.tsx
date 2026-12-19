"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MessageCircle, Phone, Mail, ChevronDown } from "lucide-react";
import { StifinBadge } from "@/components/stifin/StifinBadge";
import { HoldMenu, type HoldItem } from "@/components/glass/HoldMenu";
import { WaIcon } from "@/components/contact/WaIcon";

/** 0812… / +62 812… / 62812… → 62812… for wa.me */
export function waNumber(phone: string) {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  else if (d.startsWith("8")) d = "62" + d;
  return d;
}
export const waLink = (phone: string, text?: string) => `https://wa.me/${waNumber(phone)}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/** WhatsApp chip: tap = chat, hold = pick a message template. */
export function WaButton({ phone, text, label, wali, siswa }: { phone: string; text?: string; label?: string; wali?: string; siswa?: string }) {
  return (
    <HoldMenu title="Kirim WhatsApp" items={waItems(phone, wali, siswa)} align="right">
      <WaChip phone={phone} text={text} label={label} />
    </HoldMenu>
  );
}

function WaChip({ phone, text, label }: { phone: string; text?: string; label?: string }) {
  return (
    <a href={waLink(phone, text)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} title="Chat WhatsApp"
      className="inline-flex h-6 items-center gap-1 rounded-full bg-[#25D366]/15 px-1.5 text-[#128C7E] transition hover:bg-[#25D366]/30 dark:text-[#4ce08a]">
      <WaIcon size={13} />{label && <span className="text-xs font-semibold">{label}</span>}
    </a>
  );
}

export type Person = { role: string; name?: string | null; phone?: string | null; email?: string | null; stifin?: string | null; drive?: string | null };

/** Ready-made WhatsApp openers; {wali} and {siswa} are filled in. */
const TEMPLATES: { label: string; text: string }[] = [
  { label: "Sapaan", text: "Halo {wali}, kami dari CGI Homeschool. " },
  { label: "Pengingat jadwal", text: "Halo {wali}, mengingatkan jadwal belajar {siswa} berikutnya. Mohon konfirmasi kehadirannya ya. Terima kasih 🙏" },
  { label: "Pengingat SPP", text: "Halo {wali}, kami informasikan tagihan SPP {siswa} bulan ini sudah terbit. Invoice dapat kami kirimkan bila diperlukan. Terima kasih 🙏" },
  { label: "Laporan siap", text: "Halo {wali}, laporan perkembangan {siswa} sudah siap. Kapan waktu yang nyaman untuk kami kirimkan dan diskusikan?" },
  { label: "Tanpa pesan", text: "" },
];

const fillT = (t: string, wali?: string, siswa?: string) => t.replace("{wali}", wali || "Bapak/Ibu").replace("{siswa}", siswa || "ananda");
function waItems(phone: string, wali?: string, siswa?: string): HoldItem[] {
  return TEMPLATES.map((t) => ({ label: t.label, sub: t.text ? fillT(t.text, wali, siswa) : undefined, icon: MessageCircle, href: waLink(phone, fillT(t.text, wali, siswa) || undefined), newTab: true }));
}

function WaMenu({ phone, wali, siswa }: { phone: string; wali: string; siswa?: string }) {
  const [open, setOpen] = useState(false);
  const fill = (t: string) => t.replace("{wali}", wali || "Bapak/Ibu").replace("{siswa}", siswa ?? "ananda");
  return (
    <div className="relative inline-flex">
      <HoldMenu title="Kirim WhatsApp" items={waItems(phone, wali, siswa)}>
        <a href={waLink(phone, fill(TEMPLATES[0].text))} target="_blank" rel="noreferrer" title="Chat WhatsApp · tahan untuk memilih template" aria-label="WhatsApp" className="btn btn-sm btn-icon btn-wa !w-12 rounded-r-none"><WaIcon size={18} /></a>
      </HoldMenu>
      <button type="button" className="btn btn-sm btn-icon btn-wa !w-8 rounded-l-none !border-l-white/40" onClick={() => setOpen((o) => !o)} aria-label="Pilih template pesan"><ChevronDown size={14} /></button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} onMouseLeave={() => setOpen(false)}
            className="glass absolute top-full left-0 z-30 mt-1.5 w-60 rounded-2xl p-1.5 text-sm">
            {TEMPLATES.map((t) => (
              <a key={t.label} href={waLink(phone, fill(t.text) || undefined)} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}
                className="block rounded-xl px-3 py-2 hover:bg-white/50 dark:hover:bg-white/10">
                <b className="block text-[13px]">{t.label}</b>
                {t.text && <span className="line-clamp-2 text-xs text-[var(--ink-2)]">{fill(t.text)}</span>}
              </a>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Contact card for parents / teachers: WhatsApp (with templates), call, email, STIFIn chip. */
export function ContactCard({ people, siswa, title = "Hubungi" }: { people: Person[]; siswa?: string; title?: string }) {
  const shown = people.filter((p) => p.name || p.phone || p.email);
  if (!shown.length) return null;
  return (
    <section className="glass rounded-[24px] p-5">
      <h2 className="mb-3 text-sm font-bold tracking-wide text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{title}</h2>
      <ul className="space-y-3">
        {shown.map((p, i) => (
          <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <div className="min-w-40 flex-1">
              <p className="text-xs text-[var(--ink-2)]">{p.role}</p>
              <p className="font-semibold">{p.name ?? "—"}</p>
            </div>
            {p.stifin && <StifinBadge type={p.stifin} drive={p.drive} who={`${p.role}: ${p.name ?? ""}`} />}
            <div className="flex flex-wrap items-center gap-1.5">
              {p.phone && <WaMenu phone={p.phone} wali={p.name ?? ""} siswa={siswa} />}
              {p.phone && <a href={`tel:${p.phone.replace(/[^\d+]/g, "")}`} className="btn btn-sm"><Phone size={14} /> Telepon</a>}
              {p.email && <a href={`mailto:${p.email}`} className="btn btn-sm"><Mail size={14} /> Email</a>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
