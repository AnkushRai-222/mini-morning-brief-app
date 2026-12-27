import { SectorSummaryItem } from '@/lib/types';

export function SectorSummary({ sectors }: { sectors: SectorSummaryItem[] }) {
  if (sectors.length === 0) return null;

  return (
    <section aria-label="Sector summary" className="glass-panel p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">
          Sector summary
        </h2>
        <span className="text-[11px] text-slate-400">Up / Down count</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {sectors.map((s) => (
          <div
            key={s.sector}
            className="inline-flex items-center gap-2 rounded-xl border border-white/85 bg-white/55 px-3 py-1.5 text-xs backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]"
          >
            <span className="font-medium text-slate-800">{s.sector}</span>
            <span className="flex items-center gap-1 tabular-nums">
              <span
                className={`rounded-md px-1.5 py-0.5 font-semibold ${
                  s.up > 0
                    ? 'bg-emerald-500/[0.12] text-emerald-700'
                    : 'bg-slate-900/[0.04] text-slate-400'
                }`}
                title={`${s.up} up`}
              >
                ↑{s.up}
              </span>
              <span
                className={`rounded-md px-1.5 py-0.5 font-semibold ${
                  s.down > 0
                    ? 'bg-rose-500/[0.12] text-rose-700'
                    : 'bg-slate-900/[0.04] text-slate-400'
                }`}
                title={`${s.down} down`}
              >
                ↓{s.down}
              </span>
              {s.unchanged > 0 && (
                <span
                  className="rounded-md bg-slate-900/[0.05] px-1.5 py-0.5 font-medium text-slate-600"
                  title={`${s.unchanged} unchanged`}
                >
                  –{s.unchanged}
                </span>
              )}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
