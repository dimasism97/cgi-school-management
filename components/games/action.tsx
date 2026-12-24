"use client";
// Real-time games drawn on a canvas: Ular, Lompat Buku, Pecah Balok, Tangkap Bintang.
import { useEffect, useRef } from "react";
import { haptic } from "@/lib/prefs";
import { C, isDark, rand, rr, star, useDirs, useStage, type Dir, type GameProps } from "./kit";

const CANVAS = "block h-full w-full touch-none rounded-[26px] select-none";
const ink = () => (isDark() ? "#f1f5f9" : C.navy);
function hint(c: CanvasRenderingContext2D, w: number, h: number, t: string) {
  c.fillStyle = ink(); c.textAlign = "center"; c.font = "700 16px Montserrat, sans-serif"; c.fillText(t, w / 2, h / 2);
}

/** Snake that wraps around the edges; it gets faster with every star. */
export function Ular({ score, end }: GameProps) {
  const N = 15;
  const g = useRef({ s: [[7, 7], [6, 7], [5, 7]] as number[][], d: "r" as Dir, q: [] as Dir[], food: [11, 7], t: 0, on: false, over: false, n: 0 });
  const turn = (d: Dir) => {
    const x = g.current, last = x.q.at(-1) ?? x.d, opp: Record<Dir, Dir> = { u: "d", d: "u", l: "r", r: "l" };
    if (!x.on) { x.on = true; if (d === "l") return; }
    if (d !== last && d !== opp[last] && x.q.length < 2) x.q.push(d);
  };
  const ref = useStage((c, w, h, dt) => {
    const x = g.current, k = Math.floor(Math.min(w, h) / N), ox = (w - k * N) / 2, oy = (h - k * N) / 2;
    x.t += dt;
    const step = Math.max(0.075, 0.17 - x.n * 0.004);
    if (x.on && !x.over && x.t >= step) {
      x.t = 0; x.d = x.q.shift() ?? x.d;
      const [hx, hy] = x.s[0], v = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }[x.d];
      const n = [(hx + v[0] + N) % N, (hy + v[1] + N) % N];
      const eat = n[0] === x.food[0] && n[1] === x.food[1];
      if (x.s.slice(0, eat ? undefined : -1).some((p) => p[0] === n[0] && p[1] === n[1])) { x.over = true; haptic(30); setTimeout(() => end({ score: x.n, title: "Ularnya menggigit ekor sendiri" }), 350); }
      else {
        x.s.unshift(n);
        if (eat) { x.n++; score(x.n); haptic(8); do x.food = [rand(N), rand(N)]; while (x.s.some((p) => p[0] === x.food[0] && p[1] === x.food[1])); }
        else x.s.pop();
      }
    }
    c.clearRect(0, 0, w, h);
    c.fillStyle = isDark() ? "rgba(255,255,255,.05)" : "rgba(21,59,89,.05)";
    for (let i = 0; i < N; i++) for (let j = i % 2; j < N; j += 2) c.fillRect(ox + i * k, oy + j * k, k, k);
    c.fillStyle = C.gold; star(c, ox + (x.food[0] + 0.5) * k, oy + (x.food[1] + 0.5) * k, k * 0.48);
    x.s.forEach((p, i) => { c.fillStyle = i ? (isDark() ? C.blue : C.navy2) : isDark() ? "#fff" : C.navy; rr(c, ox + p[0] * k + 1, oy + p[1] * k + 1, k - 2, k - 2, k * (i ? 0.28 : 0.42)); });
    if (!x.on) hint(c, w, h * 0.7, "Geser jari atau tekan panah untuk mulai");
  });
  useDirs(ref, turn, true);
  return <canvas ref={ref} className={CANVAS} aria-label="Papan ular" />;
}

/** Endless runner: a pupil jumps over stacks of books. Hold longer to jump higher. */
export function Lompat({ score, end }: GameProps) {
  const g = useRef({ y: 0, v: 0, on: false, over: false, hold: false, t: 0, dist: 0, obs: [] as { x: number; w: number; h: number; c: string }[], next: 1.2, leg: 0 });
  const jump = (dn: boolean) => { const x = g.current; x.hold = dn; if (!dn) return; if (!x.on) { x.on = true; return; } if (x.y <= 0.5 && !x.over) { x.v = 620; haptic(6); } };
  const ref = useStage((c, w, h, dt) => {
    const x = g.current, floor = h * 0.74, px = w * 0.16, sp = Math.min(560, 250 + x.dist * 1.4);
    if (x.on && !x.over) {
      x.dist += dt * 10; score(Math.floor(x.dist)); x.leg += dt * sp * 0.05;
      x.v -= (x.hold && x.v > 0 ? 1500 : 2500) * dt; x.y = Math.max(0, x.y + x.v * dt); if (!x.y) x.v = Math.max(0, x.v);
      x.next -= dt;
      if (x.next <= 0) { const n = 1 + rand(x.dist > 40 ? 3 : 2); x.obs.push({ x: w + 20, w: 26 + rand(16), h: n * 15, c: [C.gold, C.blue, C.red, C.green][rand(4)] }); x.next = 0.85 + Math.random() * 0.9 - Math.min(0.3, x.dist / 900); }
      x.obs.forEach((o) => { o.x -= sp * dt; }); x.obs = x.obs.filter((o) => o.x > -60);
      if (x.obs.some((o) => o.x < px + 13 && o.x + o.w > px - 9 && x.y < o.h - 4)) { x.over = true; haptic(30); setTimeout(() => end({ score: Math.floor(x.dist), title: "Tersandung tumpukan buku" }), 400); }
    }
    c.clearRect(0, 0, w, h);
    c.fillStyle = isDark() ? "rgba(109,145,172,.25)" : "rgba(109,145,172,.28)";
    for (let i = 0; i < 4; i++) { const bx = ((i * w * 0.4 - x.dist * 6) % (w * 1.6) + w * 1.6) % (w * 1.6) - w * 0.3; c.beginPath(); c.ellipse(bx, floor, w * 0.22, h * 0.16, 0, Math.PI, 0); c.fill(); }
    c.fillStyle = ink(); rr(c, 14, floor, w - 28, 3, 2);
    for (const o of x.obs) for (let y = 0; y < o.h; y += 15) { c.fillStyle = o.c; rr(c, o.x + ((y / 15) % 2) * 4, floor - y - 14, o.w, 13, 3); c.fillStyle = "rgba(255,255,255,.75)"; c.fillRect(o.x + ((y / 15) % 2) * 4 + 4, floor - y - 11, 3, 7); }
    const y = floor - x.y, s = x.y ? 0.9 : Math.sin(x.leg);
    c.strokeStyle = ink(); c.lineWidth = 5; c.lineCap = "round";
    c.beginPath(); c.moveTo(px, y - 16); c.lineTo(px + s * 9, y - 2); c.moveTo(px, y - 16); c.lineTo(px - s * 9, y - 2); c.moveTo(px, y - 28); c.lineTo(px + 11, y - (x.y ? 38 : 24)); c.stroke();
    c.fillStyle = C.gold; rr(c, px - 13, y - 34, 8, 16, 3); c.fillStyle = ink(); rr(c, px - 6, y - 36, 12, 22, 5); c.beginPath(); c.arc(px + 1, y - 44, 8, 0, 7); c.fill();
    if (!x.on) hint(c, w, h * 0.6, "Ketuk atau tekan spasi untuk lari");
  });
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === " " || e.key === "ArrowUp") { e.preventDefault(); if (!e.repeat) jump(e.type === "keydown"); } };
    window.addEventListener("keydown", k); window.addEventListener("keyup", k);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("keyup", k); };
  }, []);
  return <canvas ref={ref} className={CANVAS} aria-label="Lintasan lari" onPointerDown={() => jump(true)} onPointerUp={() => jump(false)} onPointerCancel={() => jump(false)} />;
}

/** Breakout: three balls, a new wall every time the last one is cleared. */
export function Balok({ score, end }: GameProps) {
  const g = useRef({ px: 0.5, b: null as null | { x: number; y: number; vx: number; vy: number }, bricks: [] as { r: number; c: number }[], n: 0, lives: 3, lvl: 0, over: false, key: 0 });
  const wall = () => { const x = g.current; x.lvl++; x.bricks = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) x.bricks.push({ r, c }); };
  if (!g.current.lvl) wall();
  const launch = () => { const x = g.current; if (!x.b && !x.over) x.b = { x: x.px, y: 0.86, vx: (Math.random() - 0.5) * 0.5, vy: -(0.62 + x.lvl * 0.07) }; };
  const ref = useStage((c, w, h, dt) => {
    const x = g.current, pw = 0.24, py = 0.9, top = 0.08, bh = 0.045, bw = 1 / 7, R = Math.min(w, h) * 0.019;
    if (x.key) x.px = Math.min(1 - pw / 2, Math.max(pw / 2, x.px + x.key * dt * 1.1));
    const b = x.b;
    if (b && !x.over) {
      b.x += b.vx * dt; b.y += b.vy * dt; const rx = R / w, ry = R / h;
      if (b.x < rx || b.x > 1 - rx) { b.vx *= -1; b.x = Math.min(1 - rx, Math.max(rx, b.x)); }
      if (b.y < ry) { b.vy = Math.abs(b.vy); }
      if (b.vy > 0 && b.y > py - ry && b.y < py + 0.03 && Math.abs(b.x - x.px) < pw / 2 + rx) { b.vy = -Math.abs(b.vy); b.vx = ((b.x - x.px) / (pw / 2)) * 0.75; haptic(4); }
      const i = x.bricks.findIndex((k) => b.x > k.c * bw && b.x < (k.c + 1) * bw && b.y - ry < top + (k.r + 1) * bh && b.y + ry > top + k.r * bh);
      if (i >= 0) { x.bricks.splice(i, 1); b.vy *= -1; x.n += 1; score(x.n); if (!x.bricks.length) { wall(); x.b = null; haptic(20); } }
      if (b.y > 1.04) { x.b = null; x.lives--; haptic(24); if (!x.lives) { x.over = true; setTimeout(() => end({ score: x.n, title: "Bola habis", note: x.lvl > 1 ? `Anda sampai dinding ke-${x.lvl}.` : undefined }), 300); } }
    }
    c.clearRect(0, 0, w, h);
    const col = [C.gold, C.goldLt, C.blue, isDark() ? "#8fb3cf" : C.navy2, isDark() ? "#b9d0e2" : C.navy];
    for (const k of x.bricks) { c.fillStyle = col[k.r]; rr(c, k.c * bw * w + 2, (top + k.r * bh) * h + 2, bw * w - 4, bh * h - 4, 5); }
    c.fillStyle = ink(); rr(c, (x.px - pw / 2) * w, py * h, pw * w, 11, 6);
    const q = b ?? { x: x.px, y: py - (R + 2) / h }; c.fillStyle = C.gold; c.beginPath(); c.arc(q.x * w, q.y * h, R, 0, 7); c.fill();
    c.fillStyle = C.red; for (let i = 0; i < x.lives; i++) { c.beginPath(); c.arc(16 + i * 15, 15, 5, 0, 7); c.fill(); }
    if (!b && !x.over) hint(c, w, h * 1.2, "Ketuk untuk melempar bola");
  });
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const on = e.type === "keydown"; if (e.key === "ArrowLeft") g.current.key = on ? -1 : 0; else if (e.key === "ArrowRight") g.current.key = on ? 1 : 0; else if (e.key === " " && on) launch(); else return; e.preventDefault(); };
    window.addEventListener("keydown", k); window.addEventListener("keyup", k);
    return () => { window.removeEventListener("keydown", k); window.removeEventListener("keyup", k); };
  }, []);
  const at = (e: React.PointerEvent) => { const r = e.currentTarget.getBoundingClientRect(); g.current.px = Math.min(0.88, Math.max(0.12, (e.clientX - r.left) / r.width)); };
  return <canvas ref={ref} className={CANVAS} aria-label="Papan pecah balok" onPointerMove={at} onPointerDown={(e) => { at(e); launch(); }} />;
}

/** Tap the gold stars before they fade. Grey ones cost a life, so do missed gold ones. */
export function Bintang({ score, end }: GameProps) {
  const g = useRef({ on: false, over: false, t: 0, next: 0, n: 0, lives: 3, items: [] as { x: number; y: number; r: number; born: number; life: number; bad: boolean }[], pop: [] as { x: number; y: number; t: number; ok: boolean }[] });
  const lose = () => { const x = g.current; x.lives--; haptic(24); if (x.lives <= 0 && !x.over) { x.over = true; setTimeout(() => end({ score: x.n, title: "Bintangnya lepas" }), 350); } };
  const ref = useStage((c, w, h, dt) => {
    const x = g.current;
    if (x.on && !x.over) {
      x.t += dt; x.next -= dt;
      if (x.next <= 0) {
        const r = Math.max(26, 38 - x.t * 0.12), m = r + 12;
        x.items.push({ x: m + Math.random() * (w - m * 2), y: m + 18 + Math.random() * (h - m * 2 - 18), r, born: x.t, life: Math.max(0.85, 1.9 - x.t * 0.014), bad: Math.random() < Math.min(0.3, x.t * 0.006) });
        x.next = Math.max(0.34, 0.95 - x.t * 0.01);
      }
      for (const i of x.items) if (x.t - i.born > i.life && !i.bad) { x.pop.push({ x: i.x, y: i.y, t: x.t, ok: false }); lose(); }
      x.items = x.items.filter((i) => x.t - i.born <= i.life);
    }
    c.clearRect(0, 0, w, h);
    for (const i of x.items) { const a = (x.t - i.born) / i.life, s = Math.min(1, a * 6) * (a > 0.7 ? 1 - (a - 0.7) * 1.6 : 1); c.fillStyle = i.bad ? (isDark() ? "#51677c" : "#9aa8b5") : C.gold; star(c, i.x, i.y, i.r * Math.max(0, s)); }
    x.pop = x.pop.filter((p) => x.t - p.t < 0.4);
    for (const p of x.pop) { const a = (x.t - p.t) / 0.4; c.strokeStyle = p.ok ? C.gold : C.red; c.globalAlpha = 1 - a; c.lineWidth = 3; c.beginPath(); c.arc(p.x, p.y, 20 + a * 26, 0, 7); c.stroke(); c.globalAlpha = 1; }
    c.fillStyle = C.red; for (let i = 0; i < x.lives; i++) { c.beginPath(); c.arc(16 + i * 15, 15, 5, 0, 7); c.fill(); }
    if (!x.on) hint(c, w, h, "Ketuk untuk mulai");
  });
  const tap = (e: React.PointerEvent) => {
    const x = g.current; if (!x.on) { x.on = true; return; }
    const r = e.currentTarget.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const i = x.items.findIndex((s) => Math.hypot(s.x - px, s.y - py) < s.r + 10); if (i < 0) return;
    const [s] = x.items.splice(i, 1); x.pop.push({ x: s.x, y: s.y, t: x.t, ok: !s.bad });
    if (s.bad) lose(); else { x.n++; score(x.n); haptic(6); }
  };
  return <canvas ref={ref} className={CANVAS} aria-label="Langit berbintang" onPointerDown={tap} />;
}
