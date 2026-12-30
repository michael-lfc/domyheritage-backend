import { BadRequestException } from '@nestjs/common';
import { MarketAnalyticsService } from './market-analytics.service';
import { YieldHeatmapQueryDto } from './dto/yield-heatmap-query.dto';

describe('MarketAnalyticsService', () => {
  let service: MarketAnalyticsService;
  let prisma: { property: { findMany: jest.Mock } };

  const property = (overrides: Record<string, unknown> = {}) => ({
    id: 'property-id',
    city: 'Ikeja',
    state: 'Lagos',
    country: 'Nigeria',
    country_code: 'NG',
    latitude: 6.6018,
    longitude: 3.3515,
    price: '100000000',
    shortlet_price_per_night: '50000',
    currency: 'NGN',
    property_category: 'buy',
    property_valuations: [{ value: '90000000', currency: 'NGN', valued_on: new Date('2026-01-01T00:00:00.000Z') }],
    property_income: [{ amount: '1200000', currency: 'NGN', received_on: new Date('2026-06-01T00:00:00.000Z') }],
    property_expenses: [{ amount: '120000', currency: 'NGN', incurred_on: new Date('2026-06-01T00:00:00.000Z') }],
    ...overrides,
  });

  beforeEach(() => {
    prisma = { property: { findMany: jest.fn() } };
    service = new MarketAnalyticsService(prisma as never);
  });

  it('aggregates approved listings into a map-ready area with price and yield summaries', async () => {
    prisma.property.findMany.mockResolvedValue([
      property(), property({ id: 'property-2', price: '120000000' }), property({ id: 'property-3', price: '80000000' }),
    ]);

    const result = await service.getYieldHeatmap({ from: '2025-10-26', to: '2026-10-25' } as YieldHeatmapQueryDto);

    expect(result.data).toHaveLength(1);
    expect(result.data[0].propertyCount).toBe(3);
    expect(result.data[0].askingPrice.median).toBe(100000000);
    expect(result.data[0].recordedValuation.median).toBe(90000000);
    expect(result.data[0].rentalYield.medianGrossAnnualPercent).not.toBeNull();
    expect(result.data[0].coordinates).toEqual({ latitude: 6.6018, longitude: 3.3515 });
    expect(result.meta.currencyConversionApplied).toBe(false);
  });

  it('suppresses areas below the configured minimum sample size', async () => {
    prisma.property.findMany.mockResolvedValue([property(), property({ id: 'property-2' })]);
    const result = await service.getYieldHeatmap({ from: '2025-10-26', to: '2026-10-25', minSampleSize: 3 } as YieldHeatmapQueryDto);
    expect(result.data).toHaveLength(0);
    expect(result.meta.suppressedAreaCount).toBe(1);
  });

  it('does not calculate net yield without expense records', async () => {
    prisma.property.findMany.mockResolvedValue([
      property({ property_expenses: [] }),
      property({ id: 'property-2', property_expenses: [] }),
      property({ id: 'property-3', property_expenses: [] }),
    ]);
    const result = await service.getYieldHeatmap({ from: '2025-10-26', to: '2026-10-25' } as YieldHeatmapQueryDto);
    expect(result.data[0].rentalYield.medianNetAnnualPercent).toBeNull();
    expect(result.data[0].rentalYield.netSampleSize).toBe(0);
  });

  it('rejects invalid date ranges', async () => {
    await expect(service.getYieldHeatmap({ from: '2026-12-01', to: '2026-01-01' } as YieldHeatmapQueryDto))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.property.findMany).not.toHaveBeenCalled();
  });

  it('keeps listing categories and currencies in separate aggregate groups', async () => {
    prisma.property.findMany.mockResolvedValue([
      property(), property({ id: 'property-2' }), property({ id: 'property-3' }),
      property({ id: 'property-4', currency: 'USD', property_valuations: [], property_income: [], property_expenses: [] }),
      property({ id: 'property-5', currency: 'USD', property_valuations: [], property_income: [], property_expenses: [] }),
      property({ id: 'property-6', currency: 'USD', property_valuations: [], property_income: [], property_expenses: [] }),
    ]);
    const result = await service.getYieldHeatmap({ from: '2025-10-26', to: '2026-10-25' } as YieldHeatmapQueryDto);
    expect(result.data).toHaveLength(2);
    expect(result.data.map((area) => area.currency).sort()).toEqual(['NGN', 'USD']);
  });
});