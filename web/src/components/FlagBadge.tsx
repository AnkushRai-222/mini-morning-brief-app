import { BriefFlag, FlagLevel } from '@/lib/types';

const LEVEL_STYLES: Record<
  FlagLevel,
  { badge: string; dot: string; label: string }
> = {
  CRITICAL: {
    badge:
      'border-rose-300/60 bg-rose-500/10 text-rose-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]',
    dot: 'bg-rose-500 shadow-[0_0_0_3px_rgba(244,63,94,0.18)]',
    label: 'Critical',
  },
  CAUTION: {
    badge:
      'border-amber-300/70 bg-amber-500/[0.12] text-amber-800 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]',
    dot: 'bg-amber-500 shadow-[0_0_0_3px_rgba(245,158,11,0.18)]',
    label: 'Caution',
  },
  INFO: {
    badge:
      'border-sky-300/65 bg-sky-500/10 text-sky-700 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]',
    dot: 'bg-sky-500 shadow-[0_0_0_3px_rgba(14,165,233,0.18)]',
    label: 'Info',
  },
};

export function FlagBadge({ flag }: { flag: BriefFlag }) {
  const style = LEVEL_STYLES[flag.level];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium backdrop-blur-md ${style.badge}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${style.dot}`}
        aria-hidden="true"
      />
      <span>{flag.label}</span>
      <span className="sr-only">({style.label})</span>
    </span>
  );
}
