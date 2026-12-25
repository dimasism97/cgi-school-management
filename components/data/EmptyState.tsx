"use client";
import Link from "next/link";
import clsx from "clsx";
import { ChevronRight, Loader2 } from "lucide-react";
import { Icon } from "@/components/glass/Icon";
import type { EmptyAction, EmptyInfo } from "@/lib/empty";

/** runs an action that isn't a link: a function, or a window event another component listens to */
const run = (a: EmptyAction) => { if (a.onClick) a.onClick(); else if (a.event) window.dispatchEvent(new Event(a.event)); };

function Button({ a, primary, small }: { a: EmptyAction; primary?: boolean; small?: boolean }) {
  const cls = clsx("btn", primary && "btn-primary", small && "btn-sm");
  const body = <>{a.busy ? <Loader2 size={16} className="animate-spin" /> : a.icon && <Icon name={a.icon} size={small ? 15 : 16} />} {a.label}</>;
  return a.href ? <Link href={a.href} className={cls}>{body}</Link> : <button type="button" disabled={a.busy} className={cls} onClick={() => run(a)}>{body}</button>;
}

/**
 * An empty page: why it is empty, ONE button that fills it, then up to a few other ways to start.
 * Texts per module live in lib/empty.ts. Inside a small card use EmptyLine instead.
 */
export function EmptyState({ icon, title, text, primary, more, moreTitle = "Cara lain untuk mulai", bare, level = 2, className }: EmptyInfo & { moreTitle?: string; /** the parent already is a card */ bare?: boolean; level?: 2 | 3; className?: string }) {
  const H = level === 2 ? "h2" : "h3";
  return (
    <div data-empty className={clsx("px-[var(--sp-card)] py-[var(--sp-sec)]", !bare && "glass rounded-[24px]", className)}>
      <div className="mx-auto max-w-md">
        <div className="text-center">
          {icon && <Icon name={icon} size={30} strokeWidth={1.6} className="mx-auto mb-[var(--sp-head)] text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" aria-hidden />}
          <H className="text-[18px] leading-snug font-bold text-balance" style={{ fontFamily: "var(--font-display)" }}>{title}</H>
          <p className="mt-[var(--sp-item)] text-sm leading-relaxed text-pretty text-[var(--ink-2)]">{text}</p>
          {primary && <div className="mt-[var(--sp-part)] flex justify-center"><Button a={primary} primary /></div>}
        </div>
        {!!more?.length && (
          <div className="mt-[var(--sp-sec)]">
            <p className="text-[13px] font-semibold text-[var(--ink-2)]">{moreTitle}</p>
            <ul className="mt-[var(--sp-item)] divide-y divide-[var(--line)] border-y border-[var(--line)]">
              {more.map((a) => <li key={a.label}><Suggestion a={a} /></li>)}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

/** one suggestion: icon, what it does, why you'd want it */
export function Suggestion({ a, end }: { a: EmptyAction; end?: React.ReactNode }) {
  const cls = "group -mx-2 flex w-[calc(100%+16px)] min-h-14 items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-[var(--ink)]/5 disabled:opacity-60";
  const body = (
    <>
      {a.icon && <Icon name={a.icon} size={18} className="shrink-0 text-[var(--color-academic)]" aria-hidden />}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{a.label}</span>
        {a.hint && <span className="block text-[13px] leading-snug text-[var(--ink-2)]">{a.hint}</span>}
      </span>
      {a.busy ? <Loader2 size={16} className="shrink-0 animate-spin" /> : end ?? <ChevronRight size={16} className="shrink-0 text-[var(--ink-2)]" aria-hidden />}
    </>
  );
  return a.href ? <Link href={a.href} className={cls}>{body}</Link> : <button type="button" disabled={a.busy} className={cls} onClick={() => run(a)}>{body}</button>;
}

/** The small version, inside a card: one sentence and the button that fills it, on the card's own left edge. */
export function EmptyLine({ text, action, second, className }: { text: React.ReactNode; action?: EmptyAction | null; second?: EmptyAction | null; className?: string }) {
  return (
    <div data-empty className={clsx("flex flex-col items-start gap-[var(--sp-head)]", className)}>
      <p className="text-sm text-pretty text-[var(--ink-2)]">{text}</p>
      {(action || second) && <div className="flex flex-wrap gap-[var(--sp-item)]">{action && <Button a={action} small primary />}{second && <Button a={second} small />}</div>}
    </div>
  );
}
