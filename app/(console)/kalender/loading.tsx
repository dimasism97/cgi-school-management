// Calendar skeleton: week strip / grid
export default function Loading() {
  const bar = "rounded-xl bg-[var(--color-navy)]/[0.07] dark:bg-white/[0.07]";
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Memuat kalender">
      <div className="mb-[var(--sp-part)] flex items-center gap-3.5">
        <div className="glass h-12 w-12 rounded-2xl" />
        <div className="space-y-2"><div className={`${bar} h-6 w-40`} /><div className={`${bar} h-3.5 w-52`} /></div>
      </div>
      <div className="mb-[var(--sp-part)] flex gap-2 md:mb-[var(--sp-part)]">{[0, 1, 2].map((i) => <div key={i} className={`${bar} h-10 flex-1 sm:max-w-64`} />)}</div>
      <div className="glass mb-[var(--sp-part)] grid grid-cols-7 gap-1 rounded-[24px] p-2 md:hidden">{Array.from({ length: 7 }, (_, i) => <div key={i} className={`${bar} h-14`} />)}</div>
      <div className="glass h-[60vh] rounded-[24px] p-[var(--sp-card)]">
        <div className="hidden h-full grid-cols-7 gap-2 md:grid">{Array.from({ length: 7 }, (_, i) => <div key={i} className="space-y-2"><div className={`${bar} mx-auto h-8 w-12`} /><div className={`${bar} h-16`} style={{ marginTop: `${(i * 37) % 120}px` }} /></div>)}</div>
        <div className="space-y-[var(--sp-item)] md:hidden">{[0, 1, 2].map((i) => <div key={i} className={`${bar} h-20`} />)}</div>
      </div>
    </div>
  );
}
