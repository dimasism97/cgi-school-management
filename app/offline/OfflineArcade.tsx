"use client";
import { useEffect, useState } from "react";
import { RotateCw, Wifi } from "lucide-react";
import { GameGrid, GameStage } from "@/components/games/Arcade";

/** Reload the page the user wanted. Opened at /offline itself there is nothing to reload, so go home. */
const leave = () => { if (location.pathname === "/offline") location.replace("/dashboard"); else location.reload(); };

/** Retry button + the ten games. Everything is bundled with this page, so the service worker has it without a connection. */
export function OfflineArcade() {
  const [busy, setBusy] = useState(false), [play, setPlay] = useState<string | null>(null), [online, setOnline] = useState(false);
  useEffect(() => {
    const up = () => setOnline(true), down = () => setOnline(false);
    window.addEventListener("online", up); window.addEventListener("offline", down);
    return () => { window.removeEventListener("online", up); window.removeEventListener("offline", down); };
  }, []);
  // back online: open the wanted page by itself, but never in the middle of a game
  useEffect(() => { if (online && !play) { setBusy(true); const t = setTimeout(leave, 600); return () => clearTimeout(t); } }, [online, play]);
  return (
    <>
      <button type="button" className="btn btn-primary mt-5 h-12 w-full" disabled={busy} onClick={() => { setBusy(true); leave(); }}>
        {online ? <Wifi size={16} /> : <RotateCw size={16} className={busy ? "animate-spin" : ""} />} {online ? "Koneksi kembali, membuka halaman" : "Coba lagi"}
      </button>
      <h2 className="mt-8 text-lg font-extrabold text-[var(--ink)]" style={{ fontFamily: "var(--font-display)" }}>Main sambil menunggu</h2>
      <p className="mt-1 mb-4 text-[14px] text-[var(--ink-2)]">Sepuluh game ini jalan tanpa internet. Rekor tersimpan di perangkat ini.</p>
      <GameGrid onPlay={setPlay} refresh={play} />
      {play && <GameStage id={play} onClose={() => setPlay(null)} online={online} onLeave={leave} />}
    </>
  );
}
