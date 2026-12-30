export type DateInterval = { start: Date; end: Date };

export function utcDay(value: Date | string): Date {
  const date = value instanceof Date ? value : new Date(`${value}T00:00:00.000Z`);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function daysInclusive(from: Date, to: Date): number {
  return Math.max(0, Math.floor((utcDay(to).getTime() - utcDay(from).getTime()) / 86_400_000) + 1);
}

/** Counts the union of date intervals within an inclusive period; overlaps count once. */
export function coveredDays(intervals: DateInterval[], from: Date, to: Date): number {
  const lower = utcDay(from).getTime();
  const upper = utcDay(to).getTime();
  const clipped = intervals
    .map(({ start, end }) => ({
      start: Math.max(lower, utcDay(start).getTime()),
      end: Math.min(upper, utcDay(end).getTime()),
    }))
    .filter((x) => x.start <= x.end)
    .sort((a, b) => a.start - b.start);

  let total = 0;
  let start: number | null = null;
  let end: number | null = null;
  for (const interval of clipped) {
    if (start === null || end === null) {
      start = interval.start;
      end = interval.end;
    } else if (interval.start <= end + 86_400_000) {
      end = Math.max(end, interval.end);
    } else {
      total += Math.floor((end - start) / 86_400_000) + 1;
      start = interval.start;
      end = interval.end;
    }
  }
  if (start !== null && end !== null) total += Math.floor((end - start) / 86_400_000) + 1;
  return total;
}

export function percent(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) return null;
  return (numerator / denominator) * 100;
}

export function annualisedAppreciation(startValue: number, endValue: number, daysApart: number): number | null {
  if (startValue <= 0 || endValue < 0 || daysApart < 90) return null;
  return (Math.pow(endValue / startValue, 365.25 / daysApart) - 1) * 100;
}

export function roundMetric(value: number | null, places = 2): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}