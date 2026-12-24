"use client";
// Turn-based games: 2048, Cari Pasangan, Tebak Kata, Hitung Kilat, Sapu Ranjau, Susun Angka.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BookOpen, Calculator, Compass, Delete, Flag, FlaskConical, Globe2, GraduationCap, Microscope, Music, Palette, Pickaxe, Sparkles } from "lucide-react";
import clsx from "clsx";
import { haptic } from "@/lib/prefs";
import { rand, shuffle, TimeBar, useCountdown, useDirs, type Dir, type GameProps } from "./kit";
import { WORDS } from "./words";

const mid = "flex h-full w-full flex-col items-center justify-center gap-4";
const square = "w-full max-w-[min(100%,58dvh)]";
const F = { fontFamily: "var(--font-display)" };

/* ───────────── 2048 ───────────── */
type Tile = { id: number; r: number; c: number; v: number; gone?: boolean };
let uid = 1;
const spawn = (t: Tile[]): Tile[] => {
  const free: [number, number][] = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!t.some((x) => !x.gone && x.r === r && x.c === c)) free.push([r, c]);
  if (!free.length) return t;
  const [r, c] = free[rand(free.length)];
  return [...t, { id: uid++, r, c, v: Math.random() < 0.9 ? 2 : 4 }];
};
const TILE: Record<number, string> = { 2: "#eef2f5", 4: "#dbe5ed", 8: "#b9cddd", 16: "#8fb0c8", 32: "#6d91ac", 64: "#4a7596", 128: "#2c5577", 256: "#153b59", 512: "#e3bd76", 1024: "#cf9d46", 2048: "#b5832c" };
export function Angka({ score, end }: GameProps) {
  const [t, setT] = useState<Tile[]>(() => spawn(spawn([])));
  const pts = useRef(0), won = useRef(false), over = useRef(false), box = useRef<HTMLDivElement>(null);
  const go = (d: Dir) => {
    if (over.current) return;
    const live = t.filter((x) => !x.gone).map((x) => ({ ...x })), out: Tile[] = [];
    let moved = false;
    const row = d === "l" || d === "r", rev = d === "r" || d === "d";
    for (let k = 0; k < 4; k++) {
      const line = live.filter((x) => (row ? x.r : x.c) === k).sort((a, b) => ((row ? a.c - b.c : a.r - b.r) * (rev ? -1 : 1)));
      let at = 0, prev: Tile | null = null;
      for (const x of line) {
        const put = (n: number) => { const p = rev ? 3 - n : n; if ((row ? x.c : x.r) !== p) moved = true; if (row) x.c = p; else x.r = p; };
        if (prev && prev.v === x.v) { put(at - 1); out.push({ ...x, gone: true }); prev.v *= 2; pts.current += prev.v; if (prev.v >= 16) haptic(6); prev = null; }
        else { put(at++); out.push(x); prev = x; }
      }
    }
    if (!moved) return;
    score(pts.current);
    const next = spawn(out); setT(next);
    const now = next.filter((x) => !x.gone);
    if (!won.current && now.some((x) => x.v === 2048)) { won.current = true; haptic(30); }
    if (now.length === 16 && !now.some((a) => now.some((b) => a.v === b.v && Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1))) {
      over.current = true; const top = Math.max(...now.map((x) => x.v));
      setTimeout(() => end({ score: pts.current, title: won.current ? "Anda mencapai 2048" : "Papan penuh", note: `Angka terbesar: ${top}`, won: won.current }), 500);
    }
  };
  useDirs(box, go);
  return (
    <div className={mid}>
      <div ref={box} className={clsx(square, "relative aspect-square touch-none rounded-[26px] bg-[var(--ink)]/8 p-1.5 select-none")} role="img" aria-label="Papan 2048">
        <div className="grid h-full grid-cols-4 grid-rows-4">{Array.from({ length: 16 }, (_, i) => <div key={i} className="p-1"><div className="h-full rounded-2xl bg-[var(--ink)]/6" /></div>)}</div>
        <div className="absolute inset-1.5">
          {[...t].sort((a, b) => a.id - b.id).map((x) => (
            <motion.div key={x.id} className="absolute h-1/4 w-1/4 p-1" initial={{ scale: 0.4, opacity: 0, left: `${x.c * 25}%`, top: `${x.r * 25}%` }} animate={{ scale: 1, opacity: x.gone ? 0 : 1, left: `${x.c * 25}%`, top: `${x.r * 25}%` }} transition={{ duration: 0.13, opacity: { duration: 0.1, delay: x.gone ? 0.08 : 0 } }} style={{ zIndex: x.gone ? 0 : 1 }}>
              <div className="flex h-full items-center justify-center rounded-2xl font-extrabold tabular-nums shadow-[0_6px_14px_-10px_rgba(10,30,50,.7)]" style={{ ...F, background: TILE[x.v] ?? "#7d5716", color: x.v <= 16 || x.v === 512 ? "#14263a" : "#fff", fontSize: x.v > 999 ? "clamp(16px,6vw,26px)" : "clamp(20px,8vw,34px)" }}>{x.v}</div>
            </motion.div>
          ))}
        </div>
      </div>
      <p className="text-center text-[13px] text-[var(--ink-2)]">Geser jari atau tekan panah. Dua angka yang sama akan bergabung.</p>
    </div>
  );
}

/* ───────────── Cari Pasangan ───────────── */
const PICS = [BookOpen, Calculator, Compass, FlaskConical, Globe2, GraduationCap, Microscope, Music, Palette, Sparkles];
const PICN = ["buku", "kalkulator", "kompas", "tabung", "bola dunia", "toga", "mikroskop", "musik", "palet", "bintang"];
export function Pasangan({ score, end }: GameProps) {
  const deck = useMemo(() => shuffle([...Array(10).keys(), ...Array(10).keys()]), []);
  const [open, setOpen] = useState<number[]>([]), [done, setDone] = useState<number[]>([]), [n, setN] = useState(0);
  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || done.includes(deck[i])) return;
    haptic(5); const o = [...open, i]; setOpen(o);
    if (o.length < 2) return;
    const m = n + 1; setN(m); score(m);
    if (deck[o[0]] === deck[o[1]]) { const d = [...done, deck[i]]; setTimeout(() => { setDone(d); setOpen([]); haptic(12); if (d.length === 10) end({ score: m, title: "Semua pasangan ketemu", won: true }); }, 380); }
    else setTimeout(() => setOpen([]), 850);
  };
  return (
    <div className={mid}>
      <div className="grid w-full max-w-[min(100%,46dvh)] grid-cols-4 gap-2 [perspective:900px]">
        {deck.map((p, i) => {
          const up = open.includes(i) || done.includes(p), I = PICS[p];
          return (
            <button key={i} type="button" onClick={() => flip(i)} aria-label={up ? PICN[p] : `Kartu ${i + 1}`} className="aspect-square">
              <motion.span className="relative block h-full w-full [transform-style:preserve-3d]" animate={{ rotateY: up ? 180 : 0 }} transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}>
                <span className="absolute inset-0 grid place-items-center rounded-[20px] bg-[linear-gradient(165deg,#2f5a7e,#153b59)] [backface-visibility:hidden]"><span className="h-3 w-3 rotate-45 rounded-[3px] bg-[var(--color-gold)]" /></span>
                <span className={clsx("absolute inset-0 grid [transform:rotateY(180deg)] place-items-center rounded-[20px] text-[#153b59] [backface-visibility:hidden]", done.includes(p) ? "bg-[#f0cd8c]" : "bg-white")}><I size={30} strokeWidth={1.9} /></span>
              </motion.span>
            </button>
          );
        })}
      </div>
      <p className="text-center text-[13px] text-[var(--ink-2)]">Buka dua kartu sekaligus dan temukan 10 pasang.</p>
    </div>
  );
}

/* ───────────── Tebak Kata ───────────── */
const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"];
type Mark = "ok" | "ada" | "no";
const judge = (g: string, w: string): Mark[] => {
  const m: Mark[] = Array(5).fill("no"), rest: Record<string, number> = {};
  for (let i = 0; i < 5; i++) if (g[i] === w[i]) m[i] = "ok"; else rest[w[i]] = (rest[w[i]] ?? 0) + 1;
  for (let i = 0; i < 5; i++) if (m[i] !== "ok" && rest[g[i]]) { m[i] = "ada"; rest[g[i]]--; }
  return m;
};
const MARK: Record<Mark, string> = { ok: "bg-[#2a8a5c] text-white", ada: "bg-[#cf9d46] text-[#1b2a38]", no: "bg-[var(--ink)]/45 text-white dark:bg-white/15 dark:text-white/80" };
/** Runs until a word is missed; every solved word adds to the streak. */
export function Kata({ score, end }: GameProps) {
  const bag = useRef<string[]>([]);
  const draw = () => { if (!bag.current.length) bag.current = shuffle(WORDS); return bag.current.pop()!; };
  const [word, setWord] = useState(draw), [rows, setRows] = useState<string[]>([]), [cur, setCur] = useState(""), [msg, setMsg] = useState(""), [n, setN] = useState(0);
  const lock = useRef(false);
  const press = useCallback((k: string) => {
    if (lock.current) return;
    if (k === "DEL") { setCur((c) => c.slice(0, -1)); return; }
    if (k !== "OK") { setCur((c) => (c.length < 5 ? c + k : c)); return; }
    if (cur.length < 5) { setMsg("Isi lima huruf dulu"); return; }
    const r = [...rows, cur]; setRows(r); setCur(""); setMsg("");
    if (cur === word) {
      const m = n + 1; setN(m); score(m); haptic(18); lock.current = true; setMsg("Tepat! Kata berikutnya…");
      setTimeout(() => { setRows([]); setWord(draw()); setMsg(""); lock.current = false; }, 1500);
    } else if (r.length === 6) { lock.current = true; setTimeout(() => end({ score: n, title: `Jawabannya ${word}` }), 900); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, rows, word, n]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.ctrlKey || e.metaKey) return; if (e.key === "Enter") { e.preventDefault(); press("OK"); } else if (e.key === "Backspace") press("DEL"); else if (/^[a-z]$/i.test(e.key)) press(e.key.toUpperCase()); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [press]);
  const used: Record<string, Mark> = {};
  rows.forEach((g) => judge(g, word).forEach((m, i) => { const o = used[g[i]]; if (o !== "ok" && !(o === "ada" && m === "no")) used[g[i]] = m; }));
  const key = "flex h-12 min-w-0 flex-1 items-center justify-center rounded-xl text-[15px] font-bold active:scale-95";
  return (
    <div className="flex h-full w-full flex-col items-center justify-between gap-3">
      <div className="grid min-h-0 w-full max-w-[270px] flex-1 content-center gap-1.5">
        {Array.from({ length: 6 }, (_, r) => {
          const g = rows[r] ?? (r === rows.length ? cur : ""), m = rows[r] ? judge(rows[r], word) : null;
          return <div key={r} className="grid grid-cols-5 gap-1.5">{Array.from({ length: 5 }, (_, i) => (
            <motion.div key={i} animate={m ? { rotateX: [0, 90, 0] } : { rotateX: 0 }} transition={{ duration: 0.4, delay: m ? i * 0.12 : 0 }}
              className={clsx("flex aspect-square max-h-[8.2dvh] w-full items-center justify-center rounded-xl text-xl font-extrabold", m ? MARK[m[i]] : g[i] ? "bg-white ring-2 ring-[var(--color-academic)] dark:bg-white/15" : "bg-[var(--ink)]/6 ring-1 ring-[var(--line)]")} style={F}>{g[i]}</motion.div>
          ))}</div>;
        })}
      </div>
      <p role="status" className="h-5 text-[13px] font-semibold text-[var(--ink-2)]">{msg || (rows.length || n ? "" : "Tebak kata lima huruf, enam kesempatan")}</p>
      <div className="w-full max-w-lg space-y-1.5" aria-label="Papan ketik">
        {ROWS.map((r, i) => (
          <div key={r} className={clsx("flex gap-1", i === 1 && "px-[5%]")}>
            {i === 2 && <button type="button" onClick={() => press("OK")} className={clsx(key, "!flex-[1.7] bg-[var(--color-navy)] text-[13px] text-white dark:bg-white dark:text-[#0b1724]")}>Cek</button>}
            {[...r].map((l) => <button key={l} type="button" onClick={() => press(l)} className={clsx(key, used[l] ? MARK[used[l]] : "bg-white/85 shadow-[0_1px_2px_rgba(10,30,50,.2)] dark:bg-white/20")}>{l}</button>)}
            {i === 2 && <button type="button" aria-label="Hapus huruf" onClick={() => press("DEL")} className={clsx(key, "!flex-[1.7] bg-[var(--ink)]/12")}><Delete size={19} /></button>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────────── Hitung Kilat ───────────── */
const sum = (lv: number) => {
  const o = lv < 4 ? rand(2) : rand(4), a = 2 + rand(8 + lv * 3), b = 2 + rand(8 + lv * 2);
  const x = 2 + rand(Math.min(10, 3 + lv)), y = 2 + rand(9);
  const [q, v] = o === 0 ? [`${a} + ${b}`, a + b] : o === 1 ? [`${a + b} − ${b}`, a] : o === 2 ? [`${x} × ${y}`, x * y] : [`${x * y} ÷ ${x}`, y];
  const s = new Set([v]); while (s.size < 4) { const w = v + (rand(2) ? 1 : -1) * (1 + rand(Math.max(4, Math.round(v * 0.2)))); if (w >= 0) s.add(w); }
  return { q, v, opts: shuffle([...s]) };
};
export function Hitung({ score, end }: GameProps) {
  const [on, setOn] = useState(false), [p, setP] = useState(() => sum(0)), [n, setN] = useState(0), [bad, setBad] = useState<number | null>(null);
  const { left, add } = useCountdown(60, on, () => end({ score: n, title: "Waktu habis" }));
  const pick = (v: number) => {
    if (left <= 0 || bad !== null) return; if (!on) setOn(true);
    if (v === p.v) { haptic(6); const m = n + 1; setN(m); score(m); setP(sum(m / 3)); }
    else { haptic(24); setBad(v); add(-3); setTimeout(() => { setBad(null); setP(sum(n / 3)); }, 550); }
  };
  useEffect(() => { const k = (e: KeyboardEvent) => { const i = Number(e.key) - 1; if (i >= 0 && i < 4) pick(p.opts[i]); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); });
  return (
    <div className={mid}>
      <div className="w-full max-w-sm"><TimeBar left={left} of={60} /></div>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.p key={p.q + n} initial={{ y: 26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -26, opacity: 0 }} transition={{ duration: 0.18 }} className="py-6 text-[clamp(44px,15vw,72px)] leading-none font-extrabold tabular-nums" style={F}>{p.q}</motion.p>
      </AnimatePresence>
      <div className="grid w-full max-w-sm grid-cols-2 gap-3">
        {p.opts.map((v, i) => <button key={i} type="button" onClick={() => pick(v)} className={clsx("pane h-20 rounded-[22px] text-[28px] font-extrabold tabular-nums active:scale-95", bad !== null && v === p.v && "!bg-[#2a8a5c] ![background-image:none] !text-white", bad === v && "!bg-red-600 ![background-image:none] !text-white")} style={F}>{v}</button>)}
      </div>
      <p className="text-center text-[13px] text-[var(--ink-2)]">{on ? "Salah = potong 3 detik" : "Waktu 60 detik jalan setelah jawaban pertama. Keyboard: 1–4."}</p>
    </div>
  );
}

/* ───────────── Sapu Ranjau ───────────── */
const MC = 9, MN = 10, NUMC = ["", "#2c6fa8", "#2a8a5c", "#c0392b", "#5a45a8", "#9a6f24", "#1d7f8c", "#14263a", "#44566a"];
const around = (i: number) => { const r = Math.floor(i / MC), c = i % MC, o: number[] = []; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) if ((x || y) && r + y >= 0 && r + y < MC && c + x >= 0 && c + x < MC) o.push((r + y) * MC + c + x); return o; };
export function Ranjau({ score, end }: GameProps) {
  const [mines, setMines] = useState<Set<number> | null>(null), [open, setOpen] = useState<Set<number>>(new Set()), [flags, setFlags] = useState<Set<number>>(new Set()), [mode, setMode] = useState<"buka" | "tandai">("buka"), [dead, setDead] = useState<number | null>(null);
  const t0 = useRef(0), over = useRef(false), hold = useRef(0), held = useRef(false);
  useEffect(() => { const t = setInterval(() => { if (t0.current && !over.current) score(Math.floor((Date.now() - t0.current) / 1000)); }, 500); return () => clearInterval(t); }, [score]);
  const flag = (i: number) => { if (over.current || open.has(i)) return; haptic(12); setFlags((f) => { const n = new Set(f); if (!n.delete(i)) n.add(i); return n; }); };
  const reveal = (i: number) => {
    if (over.current || flags.has(i)) return;
    let m = mines;
    if (!m) { const safe = new Set([i, ...around(i)]); m = new Set(shuffle([...Array(MC * MC).keys()].filter((x) => !safe.has(x))).slice(0, MN)); setMines(m); t0.current = Date.now(); }
    // tapping an open number whose flags are all placed opens the rest around it
    const start = open.has(i) ? (around(i).filter((x) => flags.has(x)).length === around(i).filter((x) => m!.has(x)).length ? around(i).filter((x) => !flags.has(x)) : []) : [i];
    const hit = start.find((x) => m!.has(x));
    if (hit !== undefined) { over.current = true; setDead(hit); haptic(40); setTimeout(() => end({ score: -1, title: "Kena ranjau", note: `Terbuka ${open.size} dari ${MC * MC - MN} petak.` }), 1100); return; }
    const o = new Set(open), todo = [...start];
    while (todo.length) { const x = todo.pop()!; if (o.has(x) || flags.has(x)) continue; o.add(x); if (!around(x).some((y) => m!.has(y))) todo.push(...around(x)); }
    setOpen(o); haptic(4);
    if (o.size === MC * MC - MN) { over.current = true; const s = Math.max(1, Math.floor((Date.now() - t0.current) / 1000)); setTimeout(() => end({ score: s, title: "Semua ranjau aman", won: true }), 500); }
  };
  return (
    <div className={mid}>
      <div className={clsx(square, "grid aspect-square touch-manipulation grid-cols-9 grid-rows-9 gap-[3px] select-none")} onContextMenu={(e) => e.preventDefault()}>
        {Array.from({ length: MC * MC }, (_, i) => {
          const o = open.has(i), m = mines?.has(i), n = o && mines ? around(i).filter((x) => mines.has(x)).length : 0, show = dead !== null && m;
          return (
            <button key={i} type="button" aria-label={`Baris ${Math.floor(i / MC) + 1} kolom ${(i % MC) + 1}${o ? `, ${n}` : flags.has(i) ? ", ditandai" : ""}`}
              onPointerDown={(e) => { held.current = false; if (e.button === 2) { flag(i); held.current = true; return; } hold.current = window.setTimeout(() => { held.current = true; flag(i); }, 380); }}
              onPointerUp={() => clearTimeout(hold.current)} onPointerLeave={() => clearTimeout(hold.current)}
              onClick={() => { if (held.current) { held.current = false; return; } if (mode === "tandai" && !o) flag(i); else reveal(i); }}
              className={clsx("grid place-items-center rounded-lg text-[clamp(13px,4.2vw,19px)] font-extrabold", show ? (dead === i ? "bg-red-600 text-white" : "bg-red-500/30") : o ? "bg-[var(--ink)]/6" : "bg-[linear-gradient(165deg,#4a7596,#2c5577)] text-white active:brightness-110")} style={F}>
              {show ? <span className="h-[45%] w-[45%] rounded-full bg-current" /> : flags.has(i) && !o ? <Flag size={15} className="fill-[#f0cd8c] text-[#f0cd8c]" /> : n ? <span className="dark:brightness-[1.7]" style={{ color: NUMC[n] }}>{n}</span> : null}
            </button>
          );
        })}
      </div>
      <div className="flex w-full max-w-sm items-center gap-2" role="radiogroup" aria-label="Ketukan">
        {(["buka", "tandai"] as const).map((k) => <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => setMode(k)} className={clsx("btn flex-1", mode === k && "btn-primary")}>{k === "buka" ? <Pickaxe size={16} /> : <Flag size={16} />}{k === "buka" ? "Buka" : "Tandai"}</button>)}
        <span className="min-w-14 text-right text-[13px] font-bold tabular-nums text-[var(--ink-2)]">{flags.size}/{MN}</span>
      </div>
      <p className="text-center text-[13px] text-[var(--ink-2)]">Angka = jumlah ranjau di sekitarnya. Tahan petak untuk menandai.</p>
    </div>
  );
}

/* ───────────── Susun Angka ───────────── */
const near = (e: number) => [e % 4 > 0 && e - 1, e % 4 < 3 && e + 1, e > 3 && e - 4, e < 12 && e + 4].filter((x): x is number => x !== false);
export function Susun({ score, end }: GameProps) {
  // mixed by real moves, so it can always be solved
  const [b, setB] = useState(() => { const a = [...Array(15).keys()].map((x) => x + 1).concat(0); let e = 15, last = -1; for (let i = 0; i < 160; i++) { const o = near(e).filter((x) => x !== last), n = o[rand(o.length)]; a[e] = a[n]; a[n] = 0; last = e; e = n; } return a; });
  const n = useRef(0), over = useRef(false), box = useRef<HTMLDivElement>(null);
  const slide = (i: number) => {
    const e = b.indexOf(0); if (over.current || i === e) return;
    const same = Math.floor(i / 4) === Math.floor(e / 4) ? (i > e ? 1 : -1) : i % 4 === e % 4 ? (i > e ? 4 : -4) : 0; if (!same) return;
    const a = [...b]; let k = e; while (k !== i) { a[k] = a[k + same]; k += same; n.current++; } a[i] = 0;
    setB(a); score(n.current); haptic(5);
    if (a.every((v, j) => v === (j + 1) % 16)) { over.current = true; setTimeout(() => end({ score: n.current, title: "Tersusun rapi", won: true }), 450); }
  };
  useDirs(box, (d) => { const e = b.indexOf(0), t = { l: e % 4 < 3 ? e + 1 : -1, r: e % 4 > 0 ? e - 1 : -1, u: e < 12 ? e + 4 : -1, d: e > 3 ? e - 4 : -1 }[d]; if (t >= 0) slide(t); });
  return (
    <div className={mid}>
      <div ref={box} className={clsx(square, "relative aspect-square touch-none rounded-[26px] bg-[var(--ink)]/8 p-1.5 select-none")}>
        <div className="relative h-full w-full">
          {b.map((v, i) => v > 0 && (
            <motion.button key={v} type="button" onClick={() => slide(i)} initial={false} animate={{ left: `${(i % 4) * 25}%`, top: `${Math.floor(i / 4) * 25}%` }} transition={{ duration: 0.13 }} className="absolute h-1/4 w-1/4 p-1" aria-label={`Angka ${v}`}>
              <span className={clsx("flex h-full items-center justify-center rounded-2xl text-[clamp(20px,7vw,30px)] font-extrabold shadow-[0_6px_14px_-10px_rgba(10,30,50,.7)]", v === i + 1 ? "bg-[#f0cd8c] text-[#14263a]" : "bg-[linear-gradient(165deg,#2f5a7e,#153b59)] text-white")} style={F}>{v}</span>
            </motion.button>
          ))}
        </div>
      </div>
      <p className="text-center text-[13px] text-[var(--ink-2)]">Ketuk angka di sebelah petak kosong. Urutkan 1 sampai 15.</p>
    </div>
  );
}
