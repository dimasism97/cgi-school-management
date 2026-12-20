"use client";
import { useActionState, useEffect, useState } from "react";
import { motion } from "motion/react";
import { Lock, User, ArrowRight, Eye, EyeOff } from "lucide-react";
import { login } from "./actions";
import { Ribbons } from "@/components/brand/Ribbons";
import { Lockup } from "@/components/brand/Lockup";
import { syncStatusBar } from "@/lib/native";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, null as null | { error?: string });
  const [show, setShow] = useState(false);
  // navy header: light status-bar icons in the app (and back to the theme when leaving)
  useEffect(() => { syncStatusBar(); return () => { setTimeout(syncStatusBar, 0); }; }, []);
  return (
    <div className="login-page">
      <Ribbons id="lr" />
      <Lockup className="login-lock lock-pos" />
      <main className="login-main">
        <div className="login-head">
          <h1 className="login-title">Selamat datang</h1>
          <p className="login-sub">Masuk untuk mengelola sekolah</p>
        </div>
        <div className="login-sheet">
          <svg className="login-wave" viewBox="0 0 390 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40V26C80 30 160 22 240 12S350 0 390 4V40Z" /></svg>
          <form action={action} className="space-y-4">
            <label className="block">
              <span className="label">Username</span>
              <span className="relative block">
                <User size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--ink-2)]" />
                <input name="username" autoComplete="username" autoCapitalize="none" required className="field pl-10" placeholder="mis. dimas" />
              </span>
            </label>
            <label className="block">
              <span className="label">Password</span>
              <span className="relative block">
                <Lock size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--ink-2)]" />
                <input name="password" type={show ? "text" : "password"} autoComplete="current-password" required className="field pr-11 pl-10" />
                <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Sembunyikan password" : "Tampilkan password"}
                  className="absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-[var(--ink-2)] hover:text-[var(--ink)]">
                  {show ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </span>
            </label>
            {state?.error && <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{state.error}</motion.p>}
            <motion.button whileTap={{ scale: 0.96 }} disabled={pending} className="btn btn-primary h-12 w-full text-[15px]">
              {pending ? "Masuk…" : <>Masuk <ArrowRight size={16} /></>}
            </motion.button>
          </form>
          <p className="login-tag text-center text-xs text-[var(--ink-2)]">Discover Yourself. Develop Your World.</p>
        </div>
      </main>
    </div>
  );
}
