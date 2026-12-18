"use client";
import { useActionState } from "react";
import { motion } from "motion/react";
import { Lock, User, ArrowRight } from "lucide-react";
import { login } from "./actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, null as null | { error?: string });
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <motion.div initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.7, ease: [0.32, 0.72, 0, 1] }}
        className="glass glass-refract w-full max-w-[420px] rounded-[32px] p-8 sm:p-10">
        <div className="flex flex-col items-center text-center">
          <img src="/brand/logo_lockup.png" alt="CGI Homeschool" className="h-24 w-auto dark:hidden" />
          <img src="/brand/lockup_white.png" alt="CGI Homeschool" className="hidden h-24 w-auto dark:block" />
          <h1 className="mt-5 text-xl font-extrabold tracking-tight text-[var(--color-navy)] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>CGI School Management System</h1>
          <p className="mt-1 text-sm text-[var(--ink-2)]">Masuk untuk mengelola sekolah</p>
        </div>
        <form action={action} className="mt-8 space-y-4">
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
              <input name="password" type="password" autoComplete="current-password" required className="field pl-10" />
            </span>
          </label>
          {state?.error && <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300">{state.error}</motion.p>}
          <motion.button whileTap={{ scale: 0.96 }} disabled={pending} className="btn btn-primary h-11 w-full text-[15px]">
            {pending ? "Masuk…" : <>Masuk <ArrowRight size={16} /></>}
          </motion.button>
        </form>
        <p className="mt-6 text-center text-xs text-[var(--ink-2)]">Discover Yourself. Develop Your World.</p>
      </motion.div>
    </div>
  );
}
