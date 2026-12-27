'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { href: '/', label: 'Brief' },
  { href: '/watchlist', label: 'Watchlist' },
];

export function Header() {
  const pathname = usePathname();

  return (
    <header className="glass-header sticky top-0 z-20">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-semibold tracking-tight text-slate-900"
          >
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-800 text-xs font-bold text-white shadow-[0_4px_12px_rgba(30,41,59,0.28),inset_0_1px_0_rgba(255,255,255,0.25)]"
            >
              MB
            </span>
            <span className="truncate text-sm sm:text-base">
              Mini Morning Brief
            </span>
          </Link>
          <span className="glass-pill hidden px-2.5 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Facts only
          </span>
        </div>

        <nav
          aria-label="Primary"
          className="flex items-center gap-1 rounded-xl border border-white/80 bg-slate-900/[0.045] p-1 backdrop-blur-md"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-all duration-150 ${
                  active
                    ? 'bg-white/95 text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:bg-white/40 hover:text-slate-900'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
