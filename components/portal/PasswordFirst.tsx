"use client";
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, Loader2, LogOut } from "lucide-react";
import { changePassword } from "@/app/(console)/actions";

/** First sign-in: portal users set their own password before they see anything else. */
export function PasswordFirst({ name, onDone }: { name: string; onDone?: () => void }) {
  const [state, action, pending] = useActionState(changePassword, null);
  const [show, setShow] = useState(false);
  const router = useRouter();
  useEffect(() => { if (state?.ok) { onDone?.(); router.refresh(); } }, [state, router, onDone]);
  const err = state?.error ?? null;
  return (
    <main className="flex min-h-[80dvh] items-center justify-center">
      <form action={action} className="glass w-full max-w-sm rounded-[28px] p-7">
        <img src="/brand/logo_lockup.png" alt="CGI Homeschool" className="mx-auto h-14 w-auto dark:hidden" />
        <img src="/brand/lockup_white.png" alt="CGI Homeschool" className="mx-auto hidden h-14 w-auto dark:block" />
        <div className="mx-auto mt-5 grid h-11 w-11 place-items-center rounded-2xl bg-[var(--color-gold)]/15 text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]"><KeyRound size={20} /></div>
        <h1 className="mt-3 text-center text-lg font-extrabold text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>Halo, {name}</h1>
        <p className="mt-1 text-center text-sm text-[var(--ink-2)]">Demi keamanan, buat password baru Anda dulu (min. 10 karakter, huruf + angka).</p>
        <label className="label mt-5" htmlFor="p1">Password baru</label>
        <div className="relative">
          <input id="p1" name="p1" type={show ? "text" : "password"} required minLength={10} autoComplete="new-password" className="field w-full pr-10" />
          <button type="button" onClick={() => setShow(!show)} className="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-[var(--ink-2)]" aria-label={show ? "Sembunyikan" : "Tampilkan"}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        </div>
        <label className="label mt-3" htmlFor="p2">Ulangi password</label>
        <input id="p2" name="p2" type={show ? "text" : "password"} required minLength={10} autoComplete="new-password" className="field w-full" />
        {err && <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300" role="alert">{err}</p>}
        <button className="btn btn-primary mt-5 w-full" disabled={pending}>{pending && <Loader2 size={15} className="animate-spin" />} Simpan & lanjut</button>
        <a href="/api/logout" className="mt-3 flex items-center justify-center gap-1.5 text-[13px] text-[var(--ink-2)] hover:text-[var(--ink)]"><LogOut size={14} /> Keluar</a>
      </form>
    </main>
  );
}
