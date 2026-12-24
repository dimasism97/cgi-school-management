"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { BookCopy, Brain, ChevronLeft, Grid3x3, LayoutGrid, Puzzle, RotateCcw, Sparkle, SpellCheck2, Wifi, Worm, type LucideIcon, Bomb, Timer } from "lucide-react";
import { useFocusTrap } from "@/lib/focus";
import { useMediaNow } from "@/lib/prefs";
import { syncStatusBar } from "@/lib/native";
import { BottomSheet } from "@/components/shell/BottomSheet";
import { readBests, Result, saveBest, type Bests, type GameProps } from "./kit";
import { Balok, Bintang, Lompat, Ular } from "./action";
import { Angka, Hitung, Kata, Pasangan, Ranjau, Susun } from "./puzzle";

type Game = { id: string; name: string; how: string; icon: LucideIcon; unit: string; low?: boolean; C: React.ComponentType<GameProps>; /** canvas games: width / height of the playing field on phones and on wide screens */ ratio?: [number, number] };
export const GAMES: Game[] = [
  { id: "ular", name: "Ular", how: "Kumpulkan bintang", icon: Worm, unit: "bintang", C: Ular, ratio: [1, 1] },
  { id: "2048", name: "2048", how: "Gabungkan angka", icon: LayoutGrid, unit: "poin", C: Angka },
  { id: "kata", name: "Tebak Kata", how: "Kata lima huruf", icon: SpellCheck2, unit: "kata beruntun", C: Kata },
  { id: "pasangan", name: "Cari Pasangan", how: "Uji ingatan", icon: Brain, unit: "langkah", low: true, C: Pasangan },
  { id: "lompat", name: "Lompat Buku", how: "Lari sejauh mungkin", icon: BookCopy, unit: "meter", C: Lompat, ratio: [0.8, 1.7] },
  { id: "hitung", name: "Hitung Kilat", how: "60 detik", icon: Timer, unit: "jawaban benar", C: Hitung },
  { id: "balok", name: "Pecah Balok", how: "Jaga bolanya", icon: Grid3x3, unit: "balok", C: Balok, ratio: [0.62, 1] },
  { id: "ranjau", name: "Sapu Ranjau", how: "10 ranjau", icon: Bomb, unit: "detik", low: true, C: Ranjau },
  { id: "bintang", name: "Tangkap Bintang", how: "Cepat dan teliti", icon: Sparkle, unit: "bintang", C: Bintang, ratio: [0.6, 1.2] },
  { id: "susun", name: "Susun Angka", how: "Urutkan 1–15", icon: Puzzle, unit: "langkah", low: true, C: Susun },
];
export const COUNT = GAMES.length;

export function GameGrid({ onPlay, refresh }: { onPlay: (id: string) => void; refresh?: unknown }) {
  const [best, setBest] = useState<Bests>({});
  useEffect(() => setBest(readBests()), [refresh]);
  return (
    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
      {GAMES.map((g) => (
        <li key={g.id}>
          <button type="button" data-gaze onClick={() => onPlay(g.id)} className="lift pane flex h-full w-full flex-col items-start gap-2 rounded-[22px] p-3.5 text-left">
            <g.icon size={24} strokeWidth={1.9} className="text-[var(--color-gold-dk)] dark:text-[var(--color-gold)]" />
            <span className="text-[14.5px] leading-tight font-bold text-[var(--ink)]" style={{ fontFamily: "var(--font-display)" }}>{g.name}</span>
            <span className="text-[12.5px] leading-snug text-[var(--ink-2)]">{best[g.id] !== undefined ? <>Rekor {best[g.id].toLocaleString("id-ID")} {g.unit}</> : g.how}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Full-screen stage for one game. `online` shows a way back once the connection returns, without cutting the game off. */
export function GameStage({ id, onClose, online, onLeave }: { id: string; onClose: () => void; online?: boolean; onLeave?: () => void }) {
  const g = GAMES.find((x) => x.id === id)!;
  const [n, setN] = useState(0), [run, setRun] = useState(0), [best, setBest] = useState<number | null>(null);
  const [res, setRes] = useState<{ score: number; title: string; note?: string; record: boolean } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useFocusTrap(box, true);
  useEffect(() => { setBest(readBests()[id] ?? null); }, [id, run]);
  useEffect(() => { syncStatusBar(); return () => { setTimeout(syncStatusBar, 0); }; }, []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); onClose(); } };
    window.addEventListener("keydown", k); const o = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = o; };
  }, [onClose]);
  const end = useCallback<GameProps["end"]>((r) => {
    // "fewer is better" games only count when they were finished
    const counts = g.low ? !!r.won : r.score > 0;
    setRes({ ...r, record: counts && saveBest(id, r.score, g.low) });
  }, [g.low, id]);
  const again = () => { setRes(null); setN(0); setRun((x) => x + 1); };
  const C = g.C;
  const wide = useMediaNow("(min-width: 640px)"), q = g.ratio?.[wide ? 1 : 0];
  return createPortal(
    <motion.div ref={box} role="dialog" aria-modal="true" aria-label={g.name} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.22 }}
      className="stage fixed inset-0 z-[120] flex flex-col px-3 pt-[calc(var(--sat)+10px)] pb-[max(14px,env(safe-area-inset-bottom))] text-[var(--ink)]">
      <header className="mx-auto flex w-full max-w-2xl shrink-0 items-center gap-2 pb-3">
        <button type="button" onClick={onClose} className="btn btn-icon" aria-label="Kembali ke daftar game"><ChevronLeft size={19} /></button>
        <div className="min-w-0 flex-1 pl-1">
          <h2 className="truncate text-[17px] leading-tight font-extrabold" style={{ fontFamily: "var(--font-display)" }}>{g.name}</h2>
          <p className="truncate text-[12.5px] text-[var(--ink-2)]">{best !== null ? `Rekor ${best.toLocaleString("id-ID")} ${g.unit}` : "Belum ada rekor"}</p>
        </div>
        <p className="text-right" aria-live="off"><span className="block text-[22px] leading-none font-extrabold tabular-nums" style={{ fontFamily: "var(--font-display)" }}>{n.toLocaleString("id-ID")}</span><span className="text-[12px] text-[var(--ink-2)]">{g.unit}</span></p>
        <button type="button" onClick={again} className="btn btn-icon" aria-label="Mulai ulang"><RotateCcw size={17} /></button>
      </header>
      {online && onLeave && (
        <button type="button" onClick={onLeave} className="mx-auto mb-3 flex min-h-11 w-full max-w-2xl shrink-0 items-center justify-center gap-2 rounded-full bg-[#1d7a4e] px-4 text-[13.5px] font-bold text-white"><Wifi size={16} /> Koneksi kembali. Lanjutkan ke halaman tadi</button>
      )}
      <div className="relative mx-auto flex min-h-0 w-full max-w-2xl flex-1 items-center justify-center">
        {q
          ? <div className="max-h-full rounded-[26px] bg-white/60 dark:bg-white/8" style={{ aspectRatio: q, width: `min(100%, calc((100dvh - var(--sat) - 96px) * ${q}))` }}><C key={run} score={setN} end={end} best={best} /></div>
          : <C key={run} score={setN} end={end} best={best} />}
        {res && <Result title={res.title} note={res.note} score={res.score < 0 ? "–" : res.score.toLocaleString("id-ID")} unit={g.unit} record={res.record} onAgain={again} onBack={onClose} />}
      </div>
    </motion.div>,
    document.body,
  );
}

/** Game picker + stage as a sheet over the app (offline banner, very slow loads). */
export default function Arcade({ open, onClose, online }: { open: boolean; onClose: () => void; online?: boolean }) {
  const [play, setPlay] = useState<string | null>(null);
  return (
    <>
      <BottomSheet open={open} onClose={onClose} title="Main sebentar" className="sm:!max-w-3xl">
        <p className="pb-3 text-[13.5px] text-[var(--ink-2)]">Semua game tersimpan di perangkat ini, jadi tetap jalan tanpa internet.</p>
        <GameGrid onPlay={setPlay} refresh={play} />
      </BottomSheet>
      {play && <GameStage id={play} onClose={() => setPlay(null)} online={online} onLeave={() => { setPlay(null); onClose(); }} />}
    </>
  );
}
