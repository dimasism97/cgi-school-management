"use client";
import { useActionState } from "react";
import { motion } from "motion/react";
import { KeyRound, UserRound, Loader2 } from "lucide-react";
import { changePassword } from "@/app/(console)/actions";
import { saveProfile } from "@/app/(console)/admin-actions";
import { PhotoEdit } from "@/components/files/PhotoEdit";

const Msg = ({ s }: { s: { error?: string; ok?: string } | null }) =>
  s?.error ? <p className="text-sm text-red-600">{s.error}</p> : s?.ok ? <p className="text-sm text-emerald-700 dark:text-emerald-400">{s.ok}</p> : null;

export function AccountForms({ fullName, title, username, avatar }: { fullName: string; title: string; username: string; avatar: string | null }) {
  const [ps, pAct, pBusy] = useActionState(changePassword, null);
  const [fs, fAct, fBusy] = useActionState(saveProfile, null);
  return (
    <div className="sp-cols lg:grid-cols-2">
      <motion.form action={fAct} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="sec glass">
        <div className="sec-head"><h2 className="sec-title"><UserRound size={18} /> Profil saya</h2></div>
        <div className="sec-body glass sp-fields">
        <div className="flex items-center gap-4 rounded-2xl bg-[var(--color-navy)]/[.04] p-3 dark:bg-white/5">
          <PhotoEdit kind="avatar" id={null} path={avatar} name={fullName} canWrite size={60} />
          <div className="min-w-0 text-sm"><p className="font-semibold">Foto profil</p><p className="text-xs text-[var(--ink-2)]">Tampil di menu akun dan riwayat. Ketuk foto untuk mengganti.</p></div>
        </div>
        <label className="block"><span className="label">Username</span><input className="field" value={username} readOnly /></label>
        <label className="block"><span className="label">Nama lengkap</span><input name="full_name" className="field" defaultValue={fullName} required /></label>
        <label className="block"><span className="label">Jabatan</span><input name="title" className="field" defaultValue={title} /></label>
        <div className="flex items-center gap-3"><button className="btn btn-primary" disabled={fBusy}>{fBusy && <Loader2 size={15} className="animate-spin" />} Simpan profil</button><Msg s={fs} /></div>
        </div>
      </motion.form>
      <motion.form action={pAct} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className="sec glass">
        <div className="sec-head"><h2 className="sec-title"><KeyRound size={18} /> Ganti password</h2></div>
        <div className="sec-body glass sp-fields content-start">
        <p className="text-xs text-[var(--ink-2)]">Minimal 10 karakter, kombinasi huruf dan angka.</p>
        <label className="block"><span className="label">Password baru</span><input name="p1" type="password" className="field" autoComplete="new-password" required /></label>
        <label className="block"><span className="label">Ulangi password baru</span><input name="p2" type="password" className="field" autoComplete="new-password" required /></label>
        <div className="flex items-center gap-3"><button className="btn btn-gold" disabled={pBusy}>{pBusy && <Loader2 size={15} className="animate-spin" />} Simpan password</button><Msg s={ps} /></div>
        </div>
      </motion.form>
    </div>
  );
}
