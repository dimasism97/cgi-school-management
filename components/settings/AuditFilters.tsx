"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

type O = { value: string; label: string };
export function AuditFilters({ tables, people }: { tables: O[]; people: O[] }) {
  const sp = useSearchParams(); const router = useRouter(); const path = usePathname();
  const [pending, start] = useTransition();
  const set = (k: string, v: string) => { const p = new URLSearchParams(sp.toString()); if (v) p.set(k, v); else p.delete(k); p.delete("page"); start(() => router.replace(`${path}?${p}`)); };
  return (
    <div className={`mb-4 flex flex-wrap gap-2 ${pending ? "opacity-60" : ""}`}>
      <select className="field !h-10 !w-56" value={sp.get("t") ?? ""} onChange={(e) => set("t", e.target.value)} aria-label="Modul">
        <option value="">Semua modul</option>{tables.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </select>
      <select className="field !h-10 !w-56" value={sp.get("a") ?? ""} onChange={(e) => set("a", e.target.value)} aria-label="Pengguna">
        <option value="">Semua pengguna</option>{people.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </select>
      <input type="date" className="field !h-10 !w-44" value={sp.get("d") ?? ""} onChange={(e) => set("d", e.target.value)} aria-label="Tanggal" />
    </div>
  );
}
