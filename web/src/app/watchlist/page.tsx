'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addToWatchlist,
  fetchInstruments,
  removeFromWatchlist,
} from '@/lib/api';
import { formatDateLabel, formatInr } from '@/lib/format';
import { InstrumentListItem } from '@/lib/types';

function InstrumentRow({
  item,
  busy,
  onToggle,
}: {
  item: InstrumentListItem;
  busy: boolean;
  onToggle: (item: InstrumentListItem) => void;
}) {
  const shortHistory = item.tradingDays < 21;

  return (
    <div className="flex flex-col gap-3 p-4 transition-colors duration-150 hover:bg-white/50 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold tracking-tight text-slate-900 sm:text-[15px]">
            {item.symbol}
          </span>
          <span className="rounded-lg border border-white/80 bg-slate-900/[0.045] px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {item.sector}
          </span>
          {item.inWatchlist && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/60 bg-emerald-500/[0.12] px-2 py-0.5 text-[11px] font-medium text-emerald-700">
              <span
                className="h-1.5 w-1.5 rounded-full bg-emerald-500"
                aria-hidden="true"
              />
              Watching
            </span>
          )}
          {shortHistory && (
            <span className="rounded-full border border-slate-300/60 bg-slate-500/10 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              Short history
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate text-sm text-slate-500">{item.name}</p>
        <p className="mt-1 text-xs text-slate-500/90 tabular-nums">
          {item.latestClose !== null
            ? `Last close ${formatInr(item.latestClose)}`
            : 'No prices'}
          {item.latestDate ? ` · ${formatDateLabel(item.latestDate)}` : ''}
          {` · ${item.tradingDays} trading days`}
        </p>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => onToggle(item)}
        className={`shrink-0 rounded-xl px-4 py-2 text-sm font-medium transition-all duration-150 disabled:opacity-50 ${
          item.inWatchlist
            ? 'border border-white/85 bg-white/75 text-slate-700 shadow-[0_2px_8px_rgba(15,23,42,0.05)] hover:border-rose-300/80 hover:bg-rose-50/90 hover:text-rose-700'
            : 'bg-gradient-to-r from-slate-900 to-indigo-800 text-white shadow-[0_4px_14px_rgba(30,41,59,0.22)] hover:opacity-95'
        }`}
      >
        {busy ? 'Saving...' : item.inWatchlist ? 'Remove' : '+ Add'}
      </button>
    </div>
  );
}

export default function WatchlistPage() {
  const [instruments, setInstruments] = useState<InstrumentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingSymbol, setPendingSymbol] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const loadInstruments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchInstruments();
      setInstruments(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load available stocks.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInstruments();
  }, [loadInstruments]);

  async function handleToggle(item: InstrumentListItem) {
    setPendingSymbol(item.symbol);
    setActionError(null);
    try {
      if (item.inWatchlist) {
        await removeFromWatchlist(item.symbol);
      } else {
        await addToWatchlist(item.symbol);
      }
      setInstruments((prev) =>
        prev.map((row) =>
          row.symbol === item.symbol
            ? { ...row, inWatchlist: !row.inWatchlist }
            : row,
        ),
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not update watchlist.',
      );
    } finally {
      setPendingSymbol(null);
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return instruments;
    return instruments.filter(
      (item) =>
        item.symbol.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.sector.toLowerCase().includes(q),
    );
  }, [instruments, query]);

  const watchingItems = useMemo(
    () => filtered.filter((item) => item.inWatchlist),
    [filtered],
  );
  const availableItems = useMemo(
    () => filtered.filter((item) => !item.inWatchlist),
    [filtered],
  );

  const watchingCount = instruments.filter((i) => i.inWatchlist).length;
  const hasSearch = query.trim().length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Watchlist
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {loading
              ? 'Choose stocks to include in your morning brief'
              : `${watchingCount} of ${instruments.length} stocks on your brief`}
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex w-fit items-center rounded-xl bg-gradient-to-r from-slate-900 to-indigo-800 px-4 py-2 text-sm font-medium text-white shadow-[0_6px_18px_rgba(30,41,59,0.22)] transition hover:opacity-95"
        >
          View brief →
        </Link>
      </div>

      <div className="relative">
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-slate-400"
        >
          <path
            fillRule="evenodd"
            d="M9 3.5a5.5 5.5 0 1 0 3.473 9.766l3.63 3.63a.75.75 0 1 0 1.06-1.06l-3.63-3.63A5.5 5.5 0 0 0 9 3.5ZM5 9a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z"
            clipRule="evenodd"
          />
        </svg>
        <input
          id="watchlist-search"
          name="watchlist-search"
          type="text"
          role="searchbox"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by symbol, name, or sector..."
          aria-label="Filter instruments"
          className="glass-control w-full py-2.5 pl-10 pr-10 text-sm placeholder:text-slate-400"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear filter"
            className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-900/5 hover:text-slate-700"
          >
            <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
            </svg>
          </button>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200/80 bg-rose-50/80 px-4 py-3 text-sm text-rose-700 backdrop-blur-lg"
        >
          {actionError}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200/80 bg-rose-50/80 p-4 text-sm text-rose-800 backdrop-blur-xl"
        >
          <p className="font-semibold">Could not load instruments</p>
          <p className="mt-1 text-rose-700">{error}</p>
          <button
            type="button"
            onClick={loadInstruments}
            className="mt-3 rounded-lg border border-rose-300 bg-white/90 px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-white"
          >
            Retry
          </button>
        </div>
      )}

      {loading && (
        <div className="space-y-3" aria-label="Loading stocks">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-panel h-20 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && !error && hasSearch && filtered.length === 0 && (
        <div className="glass-panel px-4 py-12 text-center text-sm text-slate-500">
          No stocks match &ldquo;{query}&rdquo;.
        </div>
      )}

      {!loading && !error && (!hasSearch || filtered.length > 0) && (
        <div className="space-y-6">
          <section aria-label="Your Watchlist" className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
                Your Watchlist
              </h2>
              <span className="glass-pill px-2.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                {watchingItems.length}
              </span>
            </div>

            <div className="glass-panel overflow-hidden divide-y divide-slate-900/[0.06]">
              {watchingItems.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-slate-500">
                  {hasSearch
                    ? 'No matching stocks in your watchlist.'
                    : 'Your watchlist is empty. Add stocks from Available to Add below.'}
                </p>
              ) : (
                watchingItems.map((item) => (
                  <InstrumentRow
                    key={item.symbol}
                    item={item}
                    busy={pendingSymbol === item.symbol}
                    onToggle={handleToggle}
                  />
                ))
              )}
            </div>
          </section>

          <section aria-label="Available to Add" className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
                Available to Add
              </h2>
              <span className="glass-pill px-2.5 py-0.5 text-[11px] font-medium text-slate-600 tabular-nums">
                {availableItems.length}
              </span>
            </div>

            <div className="glass-panel overflow-hidden divide-y divide-slate-900/[0.06]">
              {availableItems.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-slate-500">
                  {hasSearch
                    ? 'No matching stocks available to add.'
                    : 'All available stocks are already on your watchlist.'}
                </p>
              ) : (
                availableItems.map((item) => (
                  <InstrumentRow
                    key={item.symbol}
                    item={item}
                    busy={pendingSymbol === item.symbol}
                    onToggle={handleToggle}
                  />
                ))
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
