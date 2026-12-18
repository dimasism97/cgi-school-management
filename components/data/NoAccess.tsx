import { Lock } from "lucide-react";
export function NoAccess({ title }: { title: string }) {
  return (
    <div className="glass mx-auto mt-10 flex max-w-md flex-col items-center gap-3 rounded-[28px] p-10 text-center">
      <Lock size={28} className="text-[var(--color-gold-dk)]" />
      <h1 className="text-lg font-bold" style={{ fontFamily: "var(--font-display)" }}>{title}</h1>
      <p className="text-sm text-[var(--ink-2)]">Modul ini tidak termasuk hak akses peran Anda. Hubungi Pimpinan bila perlu akses.</p>
    </div>
  );
}
