"use client";
import { useEffect } from "react";
import { Printer, ArrowLeft } from "lucide-react";
import { trackPrint } from "@/lib/track";
import { periodFromParams } from "@/lib/summary";

export function PrintBar() {
  useEffect(() => {
    const log = () => trackPrint(location.pathname.startsWith("/cetak/ringkasan") ? periodFromParams(Object.fromEntries(new URLSearchParams(location.search))).label : undefined);
    window.addEventListener("beforeprint", log);
    return () => window.removeEventListener("beforeprint", log);
  }, []);
  return (
    <div className="no-print mx-auto mb-4 flex w-[210mm] max-w-full justify-between px-2">
      <button className="btn btn-sm" onClick={() => (history.length > 1 ? history.back() : window.close())}><ArrowLeft size={14} /> Kembali</button>
      <button className="btn btn-sm btn-primary" onClick={() => window.print()}><Printer size={14} /> Cetak / Simpan PDF</button>
    </div>
  );
}

export function Sheet({ children }: { children: React.ReactNode }) {
  return (
    <article className="print-sheet mx-auto w-[210mm] max-w-full bg-white p-[16mm] text-[13px] leading-relaxed text-[#1b2733] shadow-[0_20px_50px_-24px_rgba(21,59,89,.45)]" style={{ fontFamily: "var(--font-sans)" }}>
      {children}
    </article>
  );
}

export function Kop({ doc, no }: { doc: string; no?: string | null }) {
  return (
    <header className="mb-6 flex items-end justify-between gap-6 border-b-2 border-[#153B59] pb-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo_lockup.png" alt="CGI Homeschool" className="h-14 w-auto" />
      <div className="text-right">
        <p className="text-[22px] font-extrabold tracking-wide text-[#153B59]" style={{ fontFamily: "var(--font-display)" }}>{doc}</p>
        {no && <p className="text-xs text-[#6D91AC]">{no}</p>}
        <p className="mt-1 text-[10px] text-[#5b6b7a]">Yayasan Cendekia Global Intrapersona · Jakarta · Melayani seluruh Indonesia</p>
      </div>
    </header>
  );
}

export function Sign({ left, right }: { left?: { role: string; name: string }; right: { role: string; name: string } }) {
  return (
    <div className="mt-12 flex justify-between gap-10 text-center text-xs">
      {left ? <div className="w-56"><p>{left.role}</p><div className="h-16" /><p className="border-t border-[#153B59] pt-1 font-semibold">{left.name}</p></div> : <span />}
      <div className="w-56"><p>{right.role}</p><div className="h-16" /><p className="border-t border-[#153B59] pt-1 font-semibold">{right.name}</p></div>
    </div>
  );
}
