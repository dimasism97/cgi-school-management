"use client";
/** The page title that travels into the header while the page scrolls (see components/shell/DockTitle.tsx). */
import { useEffect, type ReactNode, type RefObject } from "react";

export type DockSource = {
  title: HTMLElement; media: HTMLElement | null; sub: HTMLElement | null;
  /** what the header shows once docked; differs from the page title only where that is a greeting */
  label: string;
  /** small second line: which menu a record or form belongs to, the period of a report … */
  context?: string;
  icon?: string; mediaNode?: ReactNode;
};
const stack: DockSource[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
// while two pages cross-fade, the page that came last is the one that counts
export const dockSource = () => stack.at(-1) ?? null;
export const onDock = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };

/** Register the visible page title. Pages without one still get their menu name in the header. */
export function useDockSource(refs: { title: RefObject<HTMLElement | null>; media?: RefObject<HTMLElement | null>; sub?: RefObject<HTMLElement | null> }, s: { label: string; context?: string; icon?: string; mediaNode?: ReactNode }) {
  const { label, context, icon, mediaNode } = s;
  useEffect(() => {
    const title = refs.title.current;
    if (!title || title.closest('[role="dialog"]')) return;
    const src: DockSource = { title, media: refs.media?.current ?? null, sub: refs.sub?.current ?? null, label, context, icon, mediaNode };
    stack.push(src); emit();
    return () => {
      stack.splice(stack.indexOf(src), 1);
      for (const el of [src.title, src.media, src.sub]) el?.style.removeProperty("opacity");
      emit();
    };
    // refs are stable objects, mediaNode is only read when the rest changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [label, context, icon]);
}
