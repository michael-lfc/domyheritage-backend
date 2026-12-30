import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { MarketAnalyticsModule } from '../src/market-analytics/market-analytics.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Market Analytics (e2e)', () => {
  let app: INestApplication;
  const prismaMock = { property: { findMany: jest.fn() } };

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
    property_valuations: [
      { value: '90000000', currency: 'NGN', valued_on: new Date('2026-01-01T00:00:00.000Z') },
    ],
    property_income: [
      { amount: '1200000', currency: 'NGN', received_on: new Date('2026-06-01T00:00:00.000Z') },
    ],
    property_expenses: [
      { amount: '120000', currency: 'NGN', incurred_on: new Date('2026-06-01T00:00:00.000Z') },
    ],
    ...overrides,
  });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [MarketAnalyticsModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }));
    await app.init();
  });

  beforeEach(() => {
    prismaMock.property.findMany.mockReset().mockResolvedValue([
      property(),
      property({ id: 'property-2', price: '120000000' }),
      property({ id: 'property-3', price: '80000000' }),
    ]);
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('returns map-ready aggregated analytics for a valid request', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/market-analytics/yield-heatmap?countryCode=NG&currency=NGN&minSampleSize=3&from=2025-10-26&to=2026-10-25')
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toEqual(expect.objectContaining({
      propertyCount: 3,
      currency: 'NGN',
      propertyCategory: 'buy',
      coordinates: { latitude: 6.6018, longitude: 3.3515 },
    }));
    expect(response.body.meta.currencyConversionApplied).toBe(false);
    expect(prismaMock.property.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        status: 'approved',
        country_code: 'NG',
        currency: 'NGN',
      }),
    }));
  });

  it('rejects an invalid property category with HTTP 400', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/market-analytics/yield-heatmap?propertyCategory=castle')
      .expect(400);

    expect(prismaMock.property.findMany).not.toHaveBeenCalled();
  });

  it('rejects a reversed date range with HTTP 400', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/market-analytics/yield-heatmap?from=2026-12-01&to=2026-01-01')
      .expect(400);

    expect(prismaMock.property.findMany).not.toHaveBeenCalled();
  });

  it('returns an empty data array when no approved properties match', async () => {
    prismaMock.property.findMany.mockResolvedValue([]);

    const response = await request(app.getHttpServer())
      .get('/api/v1/market-analytics/yield-heatmap?city=NoSuchCity&from=2025-10-26&to=2026-10-25')
      .expect(200);

    expect(response.body.data).toEqual([]);
    expect(response.body.meta.areaCount).toBe(0);
  });
});
