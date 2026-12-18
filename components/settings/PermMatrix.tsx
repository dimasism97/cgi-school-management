"use client";
import { useState, useTransition } from "react";
import { motion } from "motion/react";
import { ShieldCheck, Lock } from "lucide-react";
import clsx from "clsx";
import { setPermission } from "@/app/(console)/admin-actions";
import { useToast } from "@/components/glass/Toast";

type P = { role: string; module: string; can_read: boolean; can_write: boolean };
type Role = { value: string; label: string };

/** 3-state cell: Tidak ada → Baca → Ubah */
export function PermMatrix({ roles, modules, matrix, editable, myRole }: { roles: Role[]; modules: [string, string][]; matrix: P[]; editable: boolean; myRole: string }) {
  const [m, setM] = useState(matrix);
  const [, start] = useTransition();
  const toast = useToast();
  const get = (r: string, mod: string) => m.find((x) => x.role === r && x.module === mod);
  const shownRoles = editable ? roles : roles.filter((r) => r.value === myRole);

  const cycle = (role: string, mod: string) => {
    const cur = get(role, mod); if (!cur) return;
    const next = !cur.can_read ? { can_read: true, can_write: false } : !cur.can_write ? { can_read: true, can_write: true } : { can_read: false, can_write: false };
    const prev = m;
    setM((s) => s.map((x) => (x.role === role && x.module === mod ? { ...x, ...next } : x)));
    start(async () => {
      const r = await setPermission(role, mod, next.can_read, next.can_write);
      if (r.error) { setM(prev); toast(r.error, "err"); }
    });
  };

  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-[24px] p-5">
      <h2 className="flex items-center gap-2 font-bold" style={{ fontFamily: "var(--font-display)" }}><ShieldCheck size={18} /> {editable ? "Matriks hak akses" : "Hak akses saya"}</h2>
      <p className="mt-1 text-sm text-[var(--ink-2)]">
        {editable ? "Klik sel untuk berganti: — (tidak ada) → Baca → Ubah. Berlaku langsung, dijaga di database. Baris Pimpinan dikunci." : "Diatur oleh Pimpinan."}
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="tbl min-w-[640px] text-sm">
          <thead><tr><th>Modul</th>{shownRoles.map((r) => <th key={r.value} className="text-center">{r.label}</th>)}</tr></thead>
          <tbody>
            {modules.map(([mod, label]) => (
              <tr key={mod}>
                <td>{label}</td>
                {shownRoles.map((r) => {
                  const p = get(r.value, mod);
                  const locked = !editable || r.value === "pimpinan";
                  const state = !p?.can_read ? "none" : p.can_write ? "write" : "read";
                  return (
                    <td key={r.value} className="text-center">
                      <motion.button type="button" disabled={locked} onClick={() => cycle(r.value, mod)} whileTap={locked ? undefined : { scale: 0.88 }}
                        className={clsx("inline-flex h-7 min-w-16 items-center justify-center gap-1 rounded-full px-2.5 text-xs font-semibold transition",
                          state === "write" ? "bg-emerald-500/20 text-emerald-800 dark:text-emerald-300" : state === "read" ? "bg-sky-500/15 text-sky-800 dark:text-sky-300" : "bg-slate-400/15 text-[var(--ink-2)]",
                          !locked && "hover:ring-2 hover:ring-[var(--color-gold)]/60")}>
                        {r.value === "pimpinan" && editable && <Lock size={10} />}
                        {state === "write" ? "Ubah" : state === "read" ? "Baca" : "—"}
                      </motion.button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </motion.section>
  );
}
