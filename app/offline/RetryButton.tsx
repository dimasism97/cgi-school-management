"use client";
import { useEffect, useState } from "react";
import { RotateCw } from "lucide-react";

/** Reloads the page the user wanted; reloads by itself once the connection returns. */
export function RetryButton() {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const up = () => location.reload();
    window.addEventListener("online", up);
    return () => window.removeEventListener("online", up);
  }, []);
  return (
    <button type="button" className="btn btn-primary mt-6 h-12 w-full" disabled={busy}
      onClick={() => { setBusy(true); location.reload(); }}>
      <RotateCw size={16} className={busy ? "animate-spin" : ""} /> Coba lagi
    </button>
  );
}
