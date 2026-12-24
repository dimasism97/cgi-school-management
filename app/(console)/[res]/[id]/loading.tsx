// Record skeleton: title, chips, two field cards
export default function Loading() {
  const bar = "rounded-xl bg-[var(--color-navy)]/[0.07] dark:bg-white/[0.07]";
  return (
    <div className="mx-auto max-w-6xl animate-pulse" aria-busy="true" aria-label="Memuat data">
      <div className="mb-[var(--sp-top)] flex items-center gap-3.5">
        <div className="glass h-12 w-12 rounded-2xl" />
        <div className="space-y-2"><div className={`${bar} h-7 w-64`} /><div className={`${bar} h-3.5 w-36`} /></div>
      </div>
      <div className="mb-[var(--sp-bar)] flex gap-2"><div className={`${bar} h-6 w-16 !rounded-full`} /><div className={`${bar} h-6 w-24 !rounded-full`} /></div>
      <div className="sp-cols lg:grid-cols-2">
        {[0, 1].map((c) => (
          <div key={c} className="sec">
            <div className={`${bar} mb-[var(--sp-head)] h-6 w-36`} />
            <div className="sec-body glass sp-fields sm:grid-cols-2">
              {Array.from({ length: 6 }, (_, i) => <div key={i} className="space-y-1.5"><div className={`${bar} h-2.5 w-20`} /><div className={`${bar} h-4 w-4/5`} /></div>)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
