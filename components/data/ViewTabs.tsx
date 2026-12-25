"use client";
import { askConfirm } from "@/components/glass/Confirm";
import { Switch } from "@/components/glass/Switch";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import clsx from "clsx";
import { BookmarkPlus, Users, X } from "lucide-react";
import { saveView, deleteView, type SavedView } from "@/app/(console)/list-actions";
import { useToast } from "@/components/glass/Toast";

/** normalised "q + f_*" part of a query string, so tabs can tell which view is active */
const norm = (qs: string) => {
  const p = new URLSearchParams(qs);
  return [...p.entries()].filter(([k, v]) => v && (k === "q" || k.startsWith("f_"))).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("&");
};

export function ViewTabs({ resKey, views, canShare }: { resKey: string; views: SavedView[]; canShare: boolean }) {
  const sp = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const [, start] = useTransition();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [shared, setShared] = useState(false);
  const cur = norm(sp.toString());
  const matched = views.find((v) => norm(v.query) === cur);
  if (!views.length && !cur) return null;

  const submit = () => start(async () => {
    const r = await saveView(resKey, name, sp.toString(), shared);
    if (r.error) return toast(r.error, "err");
    toast(r.ok!); setAdding(false); setName(""); router.refresh();
  });
  const remove = async (v: SavedView) => {
    if (!(await askConfirm({ title: `Hapus tampilan “${v.name}”?`, message: v.shared ? "Tampilan ini juga hilang untuk staf lain. Datanya sendiri tidak terhapus." : "Hanya susunan filternya yang hilang. Datanya sendiri tidak terhapus." }))) return;
    start(async () => {
    const r = await deleteView(v.id);
    if (r.error) return toast(r.error, "err");
    toast(r.ok!); if (matched?.id === v.id) router.push(`/${resKey}`); else router.refresh();
    });
  };

  const pill = (active: boolean) => clsx("relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors", active ? "text-white" : "pane hover:bg-white/70 dark:hover:bg-white/10");
  return (
    <div className="no-scrollbar sp-bleed mb-[var(--sp-head)] flex items-center gap-1.5 overflow-x-auto py-0.5" role="tablist" aria-label="Tampilan tersimpan">
      <Link href={`/${resKey}`} role="tab" aria-selected={!cur} className={pill(!cur)}>
        {!cur && <motion.span layoutId={`vt-${resKey}`} className="absolute inset-0 rounded-full bg-[var(--color-navy)]" />}
        <span className="relative">Semua</span>
      </Link>
      {views.map((v) => {
        const on = matched?.id === v.id;
        return (
          <span key={v.id} className="group relative inline-flex shrink-0">
            <Link href={`/${resKey}${v.query ? `?${v.query}` : ""}`} role="tab" aria-selected={on} className={clsx(pill(on), v.mine && "pr-7")}>
              {on && <motion.span layoutId={`vt-${resKey}`} className="absolute inset-0 rounded-full bg-[var(--color-navy)]" />}
              {v.shared && <Users size={12} className="relative opacity-70" aria-label="Dibagikan" />}
              <span className="relative">{v.name}</span>
            </Link>
            {v.mine && (
              <button type="button" onClick={() => remove(v)} aria-label={`Hapus tampilan ${v.name}`}
                className={clsx("absolute top-1/2 right-1.5 grid h-5 w-5 -translate-y-1/2 place-items-center rounded-full opacity-60 hover:opacity-100", on ? "text-white" : "")}>
                <X size={12} />
              </button>
            )}
          </span>
        );
      })}
      {cur && !matched && (
        <AnimatePresence mode="popLayout" initial={false}>
          {adding ? (
            <motion.form key="f" initial={{ opacity: 0, width: 0 }} animate={{ opacity: 1, width: "auto" }} exit={{ opacity: 0 }}
              onSubmit={(e) => { e.preventDefault(); submit(); }} className="pane flex h-9 shrink-0 items-center gap-1.5 rounded-full pr-1 pl-3">
              <input autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setAdding(false)}
                placeholder="Nama tampilan" maxLength={40} className="w-36 bg-transparent text-[13px] outline-none" aria-label="Nama tampilan" />
              {canShare && (
                <label className="flex items-center gap-1.5 text-[11px] text-[var(--ink-2)]" title="Tampil untuk semua staf">
                  <Switch size="sm" checked={shared} onChange={setShared} /> Bagikan
                </label>
              )}
              <button className="btn btn-primary btn-sm !h-7" disabled={!name.trim()}>Simpan</button>
            </motion.form>
          ) : (
            <motion.button key="b" type="button" onClick={() => setAdding(true)} className="btn btn-sm shrink-0 !h-9" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <BookmarkPlus size={14} /> Simpan tampilan
            </motion.button>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
