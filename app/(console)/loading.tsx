// Shown instantly while a page's data loads, so navigation never feels stuck.
export default function Loading() {
  const bar = "rounded-xl bg-[var(--color-navy)]/[0.07] dark:bg-white/[0.07]";
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Memuat">
      <div className="mb-[var(--sp-part)] flex items-center gap-3.5">
        <div className="glass h-12 w-12 rounded-2xl" />
        <div className="space-y-2"><div className={`${bar} h-6 w-56`} /><div className={`${bar} h-3.5 w-40`} /></div>
      </div>
      <div className="sp-cards grid-cols-2 md:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="glass h-28 rounded-[24px]" />)}
      </div>
      <div className={`${bar} mt-[var(--sp-sec)] mb-[var(--sp-head)] h-6 w-44`} />
      <div className="glass space-y-[var(--sp-row)] rounded-[24px] p-[var(--sp-card)]">
        {[0, 1, 2, 3].map((i) => <div key={i} className={`${bar} h-9 w-full`} />)}
      </div>
    </div>
  );
}
