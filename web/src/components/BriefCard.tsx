import {
  formatDateLabel,
  formatInr,
  formatSignedPct,
  formatVolume,
  formatVolumeRatio,
} from '@/lib/format';
import { BriefItem, FlagLevel } from '@/lib/types';
import { FlagBadge } from './FlagBadge';

const ACCENT_BAR: Record<FlagLevel, string> = {
  CRITICAL: 'from-rose-500 via-rose-400 to-orange-400',
  CAUTION: 'from-amber-500 via-amber-400 to-yellow-400',
  INFO: 'from-sky-500 via-blue-400 to-indigo-400',
};

function getDayChangeTone(value: number): {
  text: string;
  pill: string;
} {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  if (rounded > 0) {
    return {
      text: 'text-emerald-700',
      pill: 'border-emerald-300/60 bg-emerald-500/[0.12] text-emerald-700',
    };
  }
  if (rounded < 0) {
    return {
      text: 'text-rose-700',
      pill: 'border-rose-300/60 bg-rose-500/[0.12] text-rose-700',
    };
  }
  return {
    text: 'text-slate-600',
    pill: 'border-slate-300/60 bg-slate-500/10 text-slate-600',
  };
}

export function BriefCard({
  item,
  index = 0,
}: {
  item: BriefItem;
  index?: number;
}) {
  const animationDelay = `${Math.min(index * 45, 270)}ms`;

  if (item.status !== 'OK' || !item.facts) {
    const progressPct = Math.min(
      100,
      Math.round((item.historyDays / item.requiredHistoryDays) * 100),
    );

    return (
      <article
        style={{ animationDelay }}
        className="glass-card animate-fade-in-up relative overflow-hidden p-4 sm:p-5"
      >
        <div
          aria-hidden="true"
          className="absolute inset-y-3 left-0 w-1 rounded-r-full bg-slate-300/80"
        />
        <div className="flex flex-wrap items-start justify-between gap-2 pl-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold tracking-tight text-slate-900">
                {item.symbol}
              </h3>
              <span className="rounded-lg border border-white/80 bg-slate-900/[0.045] px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {item.sector}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-slate-500">{item.name}</p>
          </div>
          <span className="inline-flex items-center rounded-full border border-slate-300/60 bg-slate-500/10 px-2.5 py-1 text-xs font-medium text-slate-600 backdrop-blur-md">
            {item.status === 'INSUFFICIENT_HISTORY'
              ? 'Not enough history'
              : 'No data for date'}
          </span>
        </div>

        <p className="mt-3 pl-2 text-sm text-slate-600">
          {item.status === 'INSUFFICIENT_HISTORY'
            ? `Not enough history (${item.historyDays} of ${item.requiredHistoryDays} trading days available). No flags are calculated.`
            : item.lastTradedDate
              ? `No trading data on this date. Last traded ${formatDateLabel(item.lastTradedDate)}.`
              : 'No trading data available for this date.'}
        </p>

        {item.status === 'INSUFFICIENT_HISTORY' && (
          <div className="mt-3.5 pl-2">
            <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
              <span>History collected</span>
              <span className="font-medium text-slate-700">
                {item.historyDays} / {item.requiredHistoryDays} days
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-slate-900/[0.08]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-slate-400 to-indigo-400 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
      </article>
    );
  }

  const { facts } = item;
  const tone = getDayChangeTone(facts.dayChangePct);
  const accentGradient = item.highestFlagLevel
    ? `bg-gradient-to-b ${ACCENT_BAR[item.highestFlagLevel]}`
    : 'bg-slate-300/70';

  return (
    <article
      style={{ animationDelay }}
      className="glass-card animate-fade-in-up relative overflow-hidden p-4 sm:p-5"
    >
      <div
        aria-hidden="true"
        className={`absolute inset-y-3 left-0 w-1 rounded-r-full ${accentGradient}`}
      />

      <div className="pl-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold tracking-tight text-slate-900 sm:text-[17px]">
                {item.symbol}
              </h3>
              <span className="rounded-lg border border-white/80 bg-slate-900/[0.045] px-2 py-0.5 text-[11px] font-medium text-slate-600">
                {item.sector}
              </span>
            </div>
            <p className="mt-0.5 text-sm text-slate-500">{item.name}</p>
          </div>

          <div className="flex flex-col items-end gap-1 tabular-nums">
            <p className="text-xl font-semibold leading-none tracking-tight text-slate-900">
              {formatInr(facts.close)}
            </p>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold backdrop-blur-md ${tone.pill}`}
            >
              {formatSignedPct(facts.dayChangePct)}
            </span>
          </div>
        </div>

        {item.flags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.flags.map((flag) => (
              <FlagBadge key={flag.code} flag={flag} />
            ))}
          </div>
        )}

        <p className="mt-3 text-sm leading-relaxed text-slate-700">
          {item.sentence}
        </p>

        <dl className="mt-4 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
          <div className="glass-metric">
            <dt className="text-[11px] font-medium text-slate-500">Close</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
              {formatInr(facts.close)}
            </dd>
          </div>
          <div className="glass-metric">
            <dt className="text-[11px] font-medium text-slate-500">Day change</dt>
            <dd className={`mt-1 text-sm font-semibold tabular-nums ${tone.text}`}>
              {formatSignedPct(facts.dayChangePct)}
            </dd>
          </div>
          <div className="glass-metric">
            <dt className="text-[11px] font-medium text-slate-500">Volume ratio</dt>
            <dd className="mt-1 text-sm font-semibold text-slate-900 tabular-nums">
              {formatVolumeRatio(facts.volumeRatio)}
              <span className="ml-1 block text-[11px] font-normal text-slate-500 sm:inline">
                ({formatVolume(facts.volume)})
              </span>
            </dd>
          </div>
          <div className="glass-metric">
            <dt className="text-[11px] font-medium text-slate-500">20-day range</dt>
            <dd className="mt-1 text-xs font-semibold leading-5 text-slate-900 tabular-nums sm:text-[13px]">
              {formatInr(facts.low20d)} – {formatInr(facts.high20d)}
            </dd>
          </div>
        </dl>
      </div>
    </article>
  );
}
