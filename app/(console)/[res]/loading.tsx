// List skeleton: header, search bar, rows (cards on phones, table on desktop)
export default function Loading() {
  const bar = "rounded-xl bg-[var(--color-navy)]/[0.07] dark:bg-white/[0.07]";
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Memuat daftar">
      <div className="mb-5 flex items-center gap-3.5">
        <div className="glass h-12 w-12 rounded-2xl" />
        <div className="space-y-2"><div className={`${bar} h-6 w-48`} /><div className={`${bar} h-3.5 w-24`} /></div>
      </div>
      <div className="glass overflow-hidden rounded-[26px]">
        <div className="flex gap-2 border-b border-[var(--line)] p-3"><div className={`${bar} h-10 flex-1 !rounded-full`} /><div className={`${bar} hidden h-10 w-32 !rounded-full md:block`} /><div className={`${bar} h-10 w-20 !rounded-full`} /></div>
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3.5 last:border-0">
            <div className="flex-1 space-y-1.5"><div className={`${bar} h-4`} style={{ width: `${55 + ((i * 17) % 35)}%` }} /><div className={`${bar} h-3 w-1/3 md:hidden`} /></div>
            <div className={`${bar} hidden h-4 w-24 md:block`} /><div className={`${bar} hidden h-4 w-20 md:block`} /><div className={`${bar} h-6 w-16 !rounded-full`} />
          </div>
        ))}
      </div>
    </div>
  );
}
