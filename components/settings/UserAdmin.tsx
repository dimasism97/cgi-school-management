"use client";
import { useActionState, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Users, UserPlus, Copy, Loader2, KeyRound, Save } from "lucide-react";
import clsx from "clsx";
import { createUser, updateUser } from "@/app/(console)/admin-actions";
import { ConfirmMorph } from "@/components/glass/ConfirmMorph";
import { useToast } from "@/components/glass/Toast";

export type U = { id: string; username: string; full_name: string; role: string; title: string | null; is_active: boolean; must_change_password: boolean };
type Role = { value: string; label: string; description: string | null };

function Secret({ pw, onClose }: { pw: string; onClose: () => void }) {
  const toast = useToast();
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} className="rounded-2xl border border-[var(--color-gold)]/60 bg-[var(--color-gold)]/10 p-3 text-sm">
      <p>Password sementara (hanya ditampilkan sekali):</p>
      <div className="mt-2 flex items-center gap-2">
        <code className="rounded-lg bg-white/70 px-3 py-1.5 font-mono text-base dark:bg-black/30">{pw}</code>
        <button className="btn btn-sm" onClick={() => { navigator.clipboard.writeText(pw); toast("Disalin"); }}><Copy size={13} /> Salin</button>
        <button className="btn btn-sm" onClick={onClose}>Tutup</button>
      </div>
    </motion.div>
  );
}

function Row({ u, roles, me }: { u: U; roles: Role[]; me: string }) {
  const [v, setV] = useState({ full_name: u.full_name, role: u.role, title: u.title ?? "", active: u.is_active });
  const [pw, setPw] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const toast = useToast();
  const dirty = v.full_name !== u.full_name || v.role !== u.role || v.title !== (u.title ?? "") || v.active !== u.is_active;
  const self = u.id === me;
  const save = (reset = false) => new Promise<void>((done) => start(async () => {
    const r = await updateUser(u.id, { ...v, resetPassword: reset });
    if (r.error) toast(r.error, "err"); else { toast(r.ok!); if (r.password) setPw(r.password); }
    done();
  }));
  return (
    <li className={clsx("rounded-2xl p-3 transition", !v.active && "opacity-60")}>
      <div className="grid items-center gap-2 md:grid-cols-[1.2fr_1fr_1.2fr_auto_auto]">
        <div className="min-w-0">
          <input className="field !h-9" value={v.full_name} onChange={(e) => setV({ ...v, full_name: e.target.value })} aria-label="Nama" />
          <p className="mt-1 truncate pl-1 text-xs text-[var(--ink-2)]">@{u.username}{u.must_change_password ? " · belum ganti password" : ""}{self ? " · Anda" : ""}</p>
        </div>
        <select className="field !h-9" value={v.role} disabled={self} onChange={(e) => setV({ ...v, role: e.target.value })} aria-label="Peran">
          {roles.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
        <input className="field !h-9" value={v.title} placeholder="Jabatan" onChange={(e) => setV({ ...v, title: e.target.value })} aria-label="Jabatan" />
        <label className={clsx("flex items-center gap-2 text-xs", self && "opacity-50")}>
          <input type="checkbox" checked={v.active} disabled={self} onChange={(e) => setV({ ...v, active: e.target.checked })} /> Aktif
        </label>
        <div className="flex items-center gap-1.5">
          <button className="btn btn-sm btn-primary" disabled={!dirty || busy} onClick={() => save()}>{busy ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Simpan</button>
          {!self && <ConfirmMorph size="sm" variant="gold" confirmText="Reset?" title="Reset password" onConfirm={() => save(true)}><KeyRound size={13} /></ConfirmMorph>}
        </div>
      </div>
      <AnimatePresence>{pw && <div className="mt-2"><Secret pw={pw} onClose={() => setPw(null)} /></div>}</AnimatePresence>
    </li>
  );
}

export function UserAdmin({ users, roles, me }: { users: U[]; roles: Role[]; me: string }) {
  const [state, act, busy] = useActionState(createUser, null);
  const [hide, setHide] = useState(false);
  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-[24px] p-5">
      <h2 className="flex items-center gap-2 font-bold" style={{ fontFamily: "var(--font-display)" }}><Users size={18} /> Pengguna & peran</h2>
      <p className="mt-1 text-sm text-[var(--ink-2)]">3 pendiri plus admin. Akun nonaktif tidak bisa login dan kehilangan semua akses, tetapi riwayatnya tetap tercatat.</p>
      <ul className="mt-3 divide-y divide-[var(--line)]">{users.map((u) => <Row key={u.id} u={u} roles={roles} me={me} />)}</ul>

      <form action={(fd) => { setHide(false); act(fd); }} className="mt-4 rounded-2xl border border-dashed border-[var(--line)] p-3">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><UserPlus size={16} /> Tambah akun</h3>
        <div className="grid gap-2 md:grid-cols-[1fr_1.2fr_1fr_1fr_auto]">
          <input name="username" className="field !h-10" placeholder="username (huruf kecil)" pattern="[a-z0-9._\-]{3,32}" required aria-label="Username" />
          <input name="full_name" className="field !h-10" placeholder="Nama lengkap" required aria-label="Nama lengkap" />
          <select name="role" className="field !h-10" defaultValue="manager" aria-label="Peran">
            {roles.filter((r) => r.value !== "pimpinan").map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <input name="title" className="field !h-10" placeholder="Jabatan" aria-label="Jabatan" />
          <button className="btn btn-primary" disabled={busy}>{busy && <Loader2 size={15} className="animate-spin" />} Buat akun</button>
        </div>
        <div className="mt-2 space-y-2">
          {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
          {state?.ok && <p className="text-sm text-emerald-700 dark:text-emerald-400">{state.ok}</p>}
          <AnimatePresence>{state?.password && !hide && <Secret pw={state.password} onClose={() => setHide(true)} />}</AnimatePresence>
        </div>
        <ul className="mt-3 grid gap-1 text-xs text-[var(--ink-2)] md:grid-cols-3">
          {roles.filter((r) => ["manager", "admin_akademik", "admin_keuangan"].includes(r.value)).map((r) => <li key={r.value}><b>{r.label}:</b> {r.description}</li>)}
        </ul>
      </form>
    </motion.section>
  );
}
