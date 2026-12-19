"use client";
import { Printer } from "lucide-react";

export function PrintButton() {
  return <button type="button" className="btn btn-sm" onClick={() => window.print()}><Printer size={14} /> Cetak / simpan PDF</button>;
}
