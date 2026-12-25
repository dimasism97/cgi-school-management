// Record skeleton: title, tab bar, one card of fields
export default function Loading() {
  const bar = "rounded-xl bg-[var(--color-navy)]/[0.07] dark:bg-white/[0.07]";
  return (
    <div className="mx-auto max-w-6xl animate-pulse" aria-busy="true" aria-label="Memuat data">
      <div className="mb-[var(--sp-part)] flex items-center gap-3.5">
        <div className="glass h-12 w-12 rounded-2xl" />
        <div className="space-y-2"><div className={`${bar} h-7 w-64`} /><div className={`${bar} h-3.5 w-36`} /></div>
      </div>
      <div className={`${bar} mb-[var(--sp-head)] h-12 w-full !rounded-[18px]`} />
      <div className="glass sp-fields rounded-[24px] p-[var(--sp-card)] sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 9 }, (_, i) => <div key={i} className="space-y-1.5"><div className={`${bar} h-2.5 w-20`} /><div className={`${bar} h-4 w-4/5`} /></div>)}
      </div>
    </div>
  );
}
