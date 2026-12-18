"use client";
import { motion } from "motion/react";
import { Icon } from "@/components/glass/Icon";

export function PageHeader({ title, subtitle, icon, children }: { title: string; subtitle?: string; icon?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1], delay: 0.05 }} className="flex min-w-0 items-center gap-3.5">
        {icon && (
          <span className="glass flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]">
            <Icon name={icon} size={22} />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-extrabold tracking-tight text-[var(--color-navy)] sm:text-[28px] dark:text-white" style={{ fontFamily: "var(--font-display)" }}>{title}</h1>
          {subtitle && <p className="mt-0.5 truncate text-sm text-[var(--ink-2)]">{subtitle}</p>}
        </div>
      </motion.div>
      {children && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.32, 0.72, 0, 1], delay: 0.1 }} className="flex flex-wrap items-center gap-2">{children}</motion.div>}
    </div>
  );
}
