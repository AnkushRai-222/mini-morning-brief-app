const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const intFormatter = new Intl.NumberFormat('en-IN');

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatInr(value: number): string {
  return `₹${inrFormatter.format(value)}`;
}

export function formatSignedPct(value: number): string {
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  if (Math.abs(rounded) === 0) return '0.00%';
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(2)}%`;
}

export function formatVolumeRatio(value: number | null): string {
  if (value === null) return '—';
  return `${value.toFixed(2)}×`;
}

export function formatVolume(value: number): string {
  return intFormatter.format(Math.round(value));
}

/** Formats YYYY-MM-DD as "17 Dec 2026" without timezone conversion. */
export function formatDateLabel(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return isoDate;
  }
  const [year, month, day] = parts;
  const monthLabel = MONTHS[month - 1] ?? '';
  return `${day} ${monthLabel} ${year}`;
}
