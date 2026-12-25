"use client";
import { useEffect, useState } from "react";
import { Link2, Copy, MessageCircle, ExternalLink, Share2 } from "lucide-react";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { useToast } from "@/components/glass/Toast";
import { haptic } from "@/lib/prefs";

/** "Link pendaftaran": the public /daftar form to share anywhere; submissions land in PPDB. */
export function ShareRegistration() {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const toast = useToast();
  useEffect(() => setUrl(`${location.origin}/daftar`), []);
  useEffect(() => { const on = () => setOpen(true); window.addEventListener("cgi:share-registration", on); return () => window.removeEventListener("cgi:share-registration", on); }, []); // from an empty page
  const text = `Assalamu'alaikum / Halo 👋\nUntuk mendaftar di CGI Homeschool, silakan isi formulir singkat ini (±2 menit):\n${url}\n\nTim kami akan menghubungi Anda lewat WhatsApp. Terima kasih 🙏`;
  const copy = async (v: string, msg: string) => { try { await navigator.clipboard.writeText(v); haptic(10); toast(msg); } catch { toast("Gagal menyalin", "err"); } };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn"><Link2 size={16} /> Link pendaftaran</button>
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Link pendaftaran publik">
        <div className="space-y-4 p-5">
          <p className="text-sm text-[var(--ink-2)]">Siapa pun bisa membuka link ini tanpa login. Setiap pendaftaran langsung masuk ke <b>PPDB</b> (tahap Lead, sumber &quot;Website&quot;) dan muncul di notifikasi.</p>
          <div className="flex items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--field)] p-2 pl-3">
            <span className="min-w-0 flex-1 truncate font-mono text-[13px]">{url}</span>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => copy(url, "Link disalin")}><Copy size={14} /> Salin</button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <a className="btn !border-[#25D366]/40 !bg-[#25D366]/15 !text-[#128C7E] dark:!text-[#4ce08a]" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} /> Bagikan WA</a>
            <button type="button" className="btn" onClick={() => copy(text, "Pesan ajakan disalin")}><Copy size={15} /> Salin pesan</button>
            <a className="btn" href="/daftar" target="_blank" rel="noopener noreferrer"><ExternalLink size={15} /> Buka formulir</a>
            <button type="button" className="btn" onClick={async () => { try { await navigator.share({ title: "Pendaftaran CGI Homeschool", text, url }); } catch { copy(url, "Link disalin"); } }}><Share2 size={15} /> Bagikan…</button>
          </div>
          <p className="text-xs text-[var(--ink-2)]">Tips: taruh link ini di bio Instagram, status WhatsApp, atau Google Business. Bot dicegah otomatis dan satu nomor maksimal 3 pendaftaran per hari.</p>
        </div>
      </BottomSheet>
    </>
  );
}
