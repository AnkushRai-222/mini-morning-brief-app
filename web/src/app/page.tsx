'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { BriefCard } from '@/components/BriefCard';
import { SectorSummary } from '@/components/SectorSummary';
import { fetchBrief } from '@/lib/api';
import { formatDateLabel } from '@/lib/format';
import { BriefItem, BriefResponse } from '@/lib/types';

type FilterKey = 'ALL' | 'CRITICAL' | 'CAUTION' | 'INFO' | 'LIMITED';

function BriefLoadingSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading brief">
      <div className="glass-panel h-20 animate-pulse" />
      <div className="glass-panel h-40 animate-pulse" />
      <div className="glass-panel h-40 animate-pulse" />
      <div className="glass-panel h-40 animate-pulse" />
    </div>
  );
}

function matchesFilter(item: BriefItem, filter: FilterKey): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'LIMITED') {
    return item.status === 'INSUFFICIENT_HISTORY' || item.status === 'NO_DATA_FOR_DATE';
  }
  return item.flags.some((flag) => flag.level === filter);
}

function BriefPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlDate = searchParams.get('date') || undefined;

  const [brief, setBrief] = useState<BriefResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterKey>('ALL');

  const loadBrief = useCallback(async (date?: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBrief(date);
      setBrief(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load the morning brief.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBrief(urlDate);
  }, [urlDate, loadBrief]);

  function handleDateChange(nextDate: string) {
    setFilter('ALL');
    if (!nextDate || nextDate === brief?.latestDate) {
      router.push('/');
    } else {
      router.push(`/?date=${encodeURIComponent(nextDate)}`);
    }
  }

  const currentIdx = brief ? brief.availableDates.indexOf(brief.dataDate) : -1;
  // availableDates is sorted newest-first
  const olderDate =
    brief && currentIdx >= 0 && currentIdx < brief.availableDates.length - 1
      ? brief.availableDates[currentIdx + 1]
      : null;
  const newerDate =
    brief && currentIdx > 0 ? brief.availableDates[currentIdx - 1] : null;

  const visibleItems = useMemo(() => {
    if (!brief) return [];
    return brief.items.filter((item) => matchesFilter(item, filter));
  }, [brief, filter]);

  const filterChips = useMemo(() => {
    if (!brief) return [];
    const criticalCount = brief.items.filter((i) =>
      i.flags.some((f) => f.level === 'CRITICAL'),
    ).length;
    const cautionCount = brief.items.filter((i) =>
      i.flags.some((f) => f.level === 'CAUTION'),
    ).length;
    const infoCount = brief.items.filter((i) =>
      i.flags.some((f) => f.level === 'INFO'),
    ).length;
    const limitedCount =
      brief.summary.insufficientHistory + brief.summary.noDataForDate;

    const chips: {
      key: FilterKey;
      label: string;
      count: number;
      dot?: string;
      activeClass: string;
      idleClass: string;
    }[] = [
      {
        key: 'ALL',
        label: 'All',
        count: brief.summary.total,
        activeClass:
          'border-slate-900 bg-slate-900 text-white shadow-[0_4px_12px_rgba(15,23,42,0.22)]',
        idleClass:
          'border-white/80 bg-white/60 text-slate-700 hover:bg-white/85',
      },
    ];

    if (criticalCount > 0) {
      chips.push({
        key: 'CRITICAL',
        label: 'Critical',
        count: criticalCount,
        dot: 'bg-rose-500',
        activeClass:
          'border-rose-500 bg-rose-600 text-white shadow-[0_4px_12px_rgba(225,29,72,0.25)]',
        idleClass:
          'border-rose-200/80 bg-rose-50/80 text-rose-700 hover:bg-rose-100/80',
      });
    }
    if (cautionCount > 0) {
      chips.push({
        key: 'CAUTION',
        label: 'Caution',
        count: cautionCount,
        dot: 'bg-amber-500',
        activeClass:
          'border-amber-500 bg-amber-600 text-white shadow-[0_4px_12px_rgba(217,119,6,0.25)]',
        idleClass:
          'border-amber-200/80 bg-amber-50/80 text-amber-800 hover:bg-amber-100/80',
      });
    }
    if (infoCount > 0) {
      chips.push({
        key: 'INFO',
        label: 'Info',
        count: infoCount,
        dot: 'bg-sky-500',
        activeClass:
          'border-sky-500 bg-sky-600 text-white shadow-[0_4px_12px_rgba(2,132,199,0.25)]',
        idleClass:
          'border-sky-200/80 bg-sky-50/80 text-sky-700 hover:bg-sky-100/80',
      });
    }
    if (limitedCount > 0) {
      chips.push({
        key: 'LIMITED',
        label: 'Limited history',
        count: limitedCount,
        activeClass:
          'border-slate-600 bg-slate-700 text-white shadow-[0_4px_12px_rgba(51,65,85,0.22)]',
        idleClass:
          'border-white/80 bg-slate-100/75 text-slate-600 hover:bg-white/85',
      });
    }
    return chips;
  }, [brief]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Morning Brief
          </h1>
          <p className="mt-1.5 flex items-center gap-2 text-sm text-slate-600">
            {brief ? (
              <>
                <span
                  className="inline-block h-2 w-2 rounded-full bg-indigo-500 shadow-[0_0_0_4px_rgba(99,102,241,0.16)]"
                  aria-hidden="true"
                />
                <span>
                  Data as of{' '}
                  <span className="font-semibold text-slate-900">
                    {formatDateLabel(brief.dataDate)}
                  </span>
                </span>
              </>
            ) : (
              'End-of-day facts and written rule flags'
            )}
          </p>
        </div>

        {brief && brief.availableDates.length > 0 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!olderDate}
              onClick={() => olderDate && handleDateChange(olderDate)}
              aria-label="Previous trading day"
              className="glass-control flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                <path
                  fillRule="evenodd"
                  d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z"
                  clipRule="evenodd"
                />
              </svg>
            </button>

            <label htmlFor="brief-date" className="sr-only">
              Brief date
            </label>
            <select
              id="brief-date"
              name="brief-date"
              value={brief.dataDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="glass-control h-9 px-3 text-sm font-medium"
            >
              {brief.availableDates.map((d) => (
                <option key={d} value={d}>
                  {formatDateLabel(d)}
                  {d === brief.latestDate ? ' (Latest)' : ''}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={!newerDate}
              onClick={() => newerDate && handleDateChange(newerDate)}
              aria-label="Next trading day"
              className="glass-control flex h-9 w-9 items-center justify-center text-slate-700 hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                <path
                  fillRule="evenodd"
                  d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200/80 bg-rose-50/80 p-4 text-sm text-rose-800 backdrop-blur-xl shadow-[0_6px_24px_rgba(225,29,72,0.08)]"
        >
          <p className="font-semibold">Could not load brief</p>
          <p className="mt-1 text-rose-700">{error}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => loadBrief(urlDate)}
              className="rounded-lg border border-rose-300/80 bg-white/90 px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-white"
            >
              Retry
            </button>
            {urlDate && (
              <button
                type="button"
                onClick={() => router.push('/')}
                className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-800"
              >
                Jump to latest date
              </button>
            )}
          </div>
        </div>
      )}

      {loading && <BriefLoadingSkeleton />}

      {!loading && !error && brief && (
        <>
          {brief.items.length === 0 ? (
            <div className="glass-panel px-6 py-14 text-center">
              <h2 className="text-base font-semibold text-slate-900">
                Your watchlist is empty
              </h2>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500">
                Add stocks to see their calculated price changes, volume ratio,
                20-day range, and triggered flags.
              </p>
              <Link
                href="/watchlist"
                className="mt-5 inline-flex items-center rounded-xl bg-gradient-to-r from-slate-900 to-indigo-800 px-4 py-2.5 text-sm font-medium text-white shadow-[0_6px_18px_rgba(30,41,59,0.25)] transition hover:opacity-95"
              >
                Manage watchlist
              </Link>
            </div>
          ) : (
            <>
              <div
                role="tablist"
                aria-label="Filter stocks by flag level"
                className="flex flex-wrap items-center gap-2 text-xs"
              >
                {filterChips.map((chip) => {
                  const active = filter === chip.key;
                  return (
                    <button
                      key={chip.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(chip.key)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium backdrop-blur-md transition-all duration-150 ${
                        active ? chip.activeClass : chip.idleClass
                      }`}
                    >
                      {chip.dot && !active && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${chip.dot}`}
                          aria-hidden="true"
                        />
                      )}
                      <span>{chip.label}</span>
                      <span
                        className={`tabular-nums ${
                          active ? 'opacity-90' : 'opacity-70'
                        }`}
                      >
                        {chip.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <SectorSummary sectors={brief.sectors} />

              <section aria-label="Stock briefs" className="space-y-3.5">
                {visibleItems.length === 0 ? (
                  <div className="glass-panel p-8 text-center text-sm text-slate-500">
                    No stocks match this filter on{' '}
                    {formatDateLabel(brief.dataDate)}.
                  </div>
                ) : (
                  visibleItems.map((item, idx) => (
                    <BriefCard key={item.symbol} item={item} index={idx} />
                  ))
                )}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function BriefPage() {
  return (
    <Suspense fallback={<BriefLoadingSkeleton />}>
      <BriefPageContent />
    </Suspense>
  );
}
