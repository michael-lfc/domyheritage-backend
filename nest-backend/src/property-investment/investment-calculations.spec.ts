import { annualisedAppreciation, coveredDays, daysInclusive, percent, roundMetric } from './investment-calculations';

describe('investment calculation helpers', () => {
  it('counts inclusive days in a period', () => {
    expect(daysInclusive(new Date('2026-01-01Z'), new Date('2026-01-31Z'))).toBe(31);
  });

  it('counts overlapping occupancy intervals only once', () => {
    const days = coveredDays([
      { start: new Date('2026-01-01Z'), end: new Date('2026-01-10Z') },
      { start: new Date('2026-01-08Z'), end: new Date('2026-01-15Z') },
    ], new Date('2026-01-01Z'), new Date('2026-01-31Z'));
    expect(days).toBe(15);
  });

  it('clips intervals to the requested period', () => {
    expect(coveredDays([
      { start: new Date('2025-12-20Z'), end: new Date('2026-01-10Z') },
    ], new Date('2026-01-01Z'), new Date('2026-01-05Z'))).toBe(5);
  });

  it('returns null when a percentage denominator is invalid', () => {
    expect(percent(3, 0)).toBeNull();
  });

  it('annualises only valuation changes at least 90 days apart', () => {
    expect(annualisedAppreciation(100, 110, 30)).toBeNull();
    expect(annualisedAppreciation(100, 125, 365)).toBeCloseTo(25, 0);
  });

  it('rounds finite metrics and preserves null', () => {
    expect(roundMetric(12.345)).toBe(12.35);
    expect(roundMetric(null)).toBeNull();
  });
});