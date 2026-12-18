"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { X } from "lucide-react";

type Opt = { id: string; full_name?: string; name?: string };

export function CalFilters({ teachers, students, locations }: { teachers: Opt[]; students: Opt[]; locations: Opt[] }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v); else p.delete(k);
    start(() => router.replace(`${path}?${p.toString()}`));
  };
  const sel = (k: string, label: string, opts: Opt[]) => (
    <label className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-64">
      <span className="sr-only">{label}</span>
      <select value={sp.get(k) ?? ""} onChange={(e) => set(k, e.target.value)} className="field !h-10 w-full">
        <option value="">Semua {label.toLowerCase()}</option>
        {opts.map((o) => <option key={o.id} value={o.id}>{o.full_name ?? o.name}</option>)}
      </select>
    </label>
  );
  const any = ["t", "s", "l"].some((k) => sp.get(k));
  return (
    <div className={`mb-4 flex flex-wrap items-center gap-2 transition-opacity ${pending ? "opacity-60" : ""}`}>
      {sel("t", "Pendidik", teachers)}
      {sel("s", "Siswa", students)}
      {sel("l", "Lokasi", locations)}
      {any && (
        <button type="button" className="btn btn-sm" onClick={() => {
          const p = new URLSearchParams(sp.toString()); ["t", "s", "l"].forEach((k) => p.delete(k));
          start(() => router.replace(`${path}?${p.toString()}`));
        }}><X size={14} /> Reset filter</button>
      )}
    </div>
  );
}
