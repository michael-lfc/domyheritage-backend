import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import * as bcrypt from 'bcryptjs';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { MailService } from '../src/mail/mail.service';
import { GeocodingService } from '../src/geocoding/geocoding.service';
import { GoogleRoutesClient } from '../src/maps/google/google-routes.client';

jest.setTimeout(60000);

/**
 * Maps endpoints (e2e): routes, commute time and distance matrix.
 *
 * Google is never called. GoogleRoutesClient is replaced by a mock, so the
 * tests are deterministic and free. What IS real here: the HTTP layer, the
 * validation pipe, route matching next to PropertyController, Prisma, and
 * the Redis-backed cache.
 */
describe('Maps (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let userId: string;
  let approvedId: string;
  let noCoordsId: string;
  let pendingId: string;

  const email = `e2e-maps-${Date.now()}@example.com`;

  // Destinations use coordinates unique to this run so a cache entry left
  // by an earlier run can never satisfy these requests.
  const salt = (Date.now() % 1000) / 100000; // 0.00000 – 0.00999
  const destLat = 6.4281 + salt;
  const destLng = 3.4219 + salt;

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const unwrap = (res: any) => res.body?.data ?? res.body;

  const mockRoute = {
    distance_meters: 12430,
    duration_seconds: 2280,
    static_duration_seconds: 1620,
    polyline: 'a~l~Fjk~uOwHJ',
  };

  const mockRoutes = {
    isEnabled: jest.fn().mockReturnValue(true),
    computeRoute: jest.fn(),
    computeMatrix: jest.fn(),
  };

  const mockGeocoding = {
    isEnabled: jest.fn().mockReturnValue(true),
    searchNearbyPlaces: jest.fn().mockResolvedValue([]),
    geocodeAddress: jest.fn().mockResolvedValue(null),
    autocomplete: jest.fn().mockResolvedValue([]),
  };

  const mockMail = {
    sendOtp: jest.fn().mockResolvedValue(undefined),
    sendWelcome: jest.fn().mockResolvedValue(undefined),
    sendForgotPasswordOtp: jest.fn().mockResolvedValue(undefined),
  };

  const baseProperty = () => ({
    user_id: userId,
    property_title: 'E2E Maps Bungalow',
    property_type: 'Duplex',
    price: 50000000,
    address: '12 Lekki Close',
    city: 'Lagos',
    state: 'Lagos',
    property_description: 'Property used by the maps e2e tests.',
  });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailService)
      .useValue(mockMail)
      .overrideProvider(GeocodingService)
      .useValue(mockGeocoding)
      .overrideProvider(GoogleRoutesClient)
      .useValue(mockRoutes)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);

    const user = await prisma.user.create({
      data: {
        first_name: 'Maps',
        last_name: 'E2E',
        email,
        password_hash: await bcrypt.hash('Password123!', 12),
        is_verified: true,
        status: 'active',
        terms_accepted: true,
      },
    });
    userId = user.id;

    const approved = await prisma.property.create({
      data: {
        ...baseProperty(),
        status: 'approved',
        latitude: 6.4474,
        longitude: 3.4736,
      },
    });
    approvedId = approved.id;

    const noCoords = await prisma.property.create({
      data: { ...baseProperty(), status: 'approved' },
    });
    noCoordsId = noCoords.id;

    const pending = await prisma.property.create({
      data: {
        ...baseProperty(),
        status: 'pending',
        latitude: 6.45,
        longitude: 3.48,
      },
    });
    pendingId = pending.id;
  });

  afterAll(async () => {
    try {
      await prisma.property.deleteMany({ where: { user_id: userId } });
      await prisma.refreshToken.deleteMany({ where: { user_id: userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    } catch (error) {
      console.error('Cleanup error:', error);
    }
    if (app) await app.close();
  }, 60000);

  beforeEach(() => {
    mockRoutes.computeRoute.mockReset().mockResolvedValue(mockRoute);
    mockRoutes.computeMatrix.mockReset().mockResolvedValue([]);
  });

  // ───────────────────────────────────────────────────────────
  // ROUTE
  // ───────────────────────────────────────────────────────────
  describe('GET /property/:id/map/route', () => {
    it('returns the route with display text and polyline', async () => {
      const res = await request(app.getHttpServer())
        .get(
          `/api/v1/property/${approvedId}/map/route?destination_lat=${destLat}&destination_lng=${destLng}`,
        )
        .expect(200);

      const data = unwrap(res);
      expect(data).toEqual(
        expect.objectContaining({
          travel_mode: 'DRIVE',
          traffic_aware: false,
          distance_text: '12.4 km',
          duration_text: '38 min',
          polyline: 'a~l~Fjk~uOwHJ',
        }),
      );
      expect(data.property.id).toBe(approvedId);
    });

    it('answers a repeated request from the cache', async () => {
      const url = `/api/v1/property/${approvedId}/map/route?destination_lat=${destLat}&destination_lng=${destLng}&mode=WALK`;

      await request(app.getHttpServer()).get(url).expect(200);
      await request(app.getHttpServer()).get(url).expect(200);

      expect(mockRoutes.computeRoute).toHaveBeenCalledTimes(1);
    });

    it('rejects an id that is not a UUID with 400', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/property/not-a-uuid/map/route?destination_lat=6.4&destination_lng=3.4')
        .expect(400);
    });

    it('rejects out-of-range coordinates with 400', async () => {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/property/${approvedId}/map/route?destination_lat=99&destination_lng=3.4`)
        .expect(400);

      expect(JSON.stringify(res.body)).toContain('destination_lat');
    });

    it('rejects an unknown travel mode with 400', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/property/${approvedId}/map/route?destination_lat=6.4&destination_lng=3.4&mode=FLY`)
        .expect(400);
    });

    it('answers 404 for a property that is not approved', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/property/${pendingId}/map/route?destination_lat=6.4&destination_lng=3.4`)
        .expect(404);
    });

    it('answers 404 for a property that does not exist', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/property/00000000-0000-4000-8000-000000000000/map/route?destination_lat=6.4&destination_lng=3.4')
        .expect(404);
    });

    it('answers 422 when the property has no coordinates', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/property/${noCoordsId}/map/route?destination_lat=6.4&destination_lng=3.4`)
        .expect(422);
    });

    it('answers 404 when Google has no route for the mode', async () => {
      mockRoutes.computeRoute.mockResolvedValue(null);

      await request(app.getHttpServer())
        .get(`/api/v1/property/${approvedId}/map/route?destination_lat=${destLat + 0.01}&destination_lng=${destLng}&mode=TRANSIT`)
        .expect(404);
    });
  });

  // ───────────────────────────────────────────────────────────
  // COMMUTE
  // ───────────────────────────────────────────────────────────
  describe('GET /property/:id/map/commute', () => {
    it('reports the traffic delay when driving', async () => {
      const res = await request(app.getHttpServer())
        .get(
          `/api/v1/property/${approvedId}/map/commute?destination_lat=${destLat + 0.02}&destination_lng=${destLng}`,
        )
        .expect(200);

      expect(unwrap(res)).toEqual(
        expect.objectContaining({
          traffic_aware: true,
          traffic_delay_seconds: 660,
          departure_time: null,
        }),
      );
    });

    it('accepts a future departure time', async () => {
      const departure = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();

      const res = await request(app.getHttpServer())
        .get(
          `/api/v1/property/${approvedId}/map/commute?destination_lat=${destLat + 0.03}&destination_lng=${destLng}&departure_time=${encodeURIComponent(departure)}`,
        )
        .expect(200);

      expect(unwrap(res).departure_time).toBe(departure);
    });

    it('rejects a departure time in the past with 400', async () => {
      const past = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

      await request(app.getHttpServer())
        .get(
          `/api/v1/property/${approvedId}/map/commute?destination_lat=6.4&destination_lng=3.4&departure_time=${encodeURIComponent(past)}`,
        )
        .expect(400);
    });

    it('rejects a departure time that is not a date with 400', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/property/${approvedId}/map/commute?destination_lat=6.4&destination_lng=3.4&departure_time=Monday`)
        .expect(400);
    });
  });

  // ───────────────────────────────────────────────────────────
  // DISTANCE MATRIX
  // (limited to 2 requests/second per IP, so these tests pause between calls)
  // ───────────────────────────────────────────────────────────
  describe('POST /property/map/distance-matrix', () => {
    const destinations = () => [
      { latitude: destLat, longitude: destLng, label: 'Office' },
    ];

    it('returns results and lists skipped properties', async () => {
      await wait(600);
      mockRoutes.computeMatrix.mockResolvedValue([
        {
          origin_index: 0,
          destination_index: 0,
          route_found: true,
          distance_meters: 5000,
          duration_seconds: 600,
          static_duration_seconds: 540,
        },
      ]);

      const res = await request(app.getHttpServer())
        .post('/api/v1/property/map/distance-matrix')
        .send({
          property_ids: [approvedId, noCoordsId, pendingId],
          destinations: destinations(),
        })
        .expect(200);

      const data = unwrap(res);
      expect(data.results).toEqual([
        expect.objectContaining({
          property_id: approvedId,
          destination_label: 'Office',
          duration_text: '10 min',
          route_found: true,
        }),
      ]);
      expect(data.skipped_properties).toEqual([
        { property_id: noCoordsId, reason: 'NO_COORDINATES' },
        { property_id: pendingId, reason: 'NOT_FOUND' },
      ]);
    });

    it('skips Google entirely when no property can be measured', async () => {
      await wait(600);

      const res = await request(app.getHttpServer())
        .post('/api/v1/property/map/distance-matrix')
        .send({ property_ids: [pendingId], destinations: destinations() })
        .expect(200);

      expect(unwrap(res).results).toEqual([]);
      expect(mockRoutes.computeMatrix).not.toHaveBeenCalled();
    });

    it('rejects an empty property list with 400', async () => {
      await wait(600);

      await request(app.getHttpServer())
        .post('/api/v1/property/map/distance-matrix')
        .send({ property_ids: [], destinations: destinations() })
        .expect(400);
    });

    it('rejects unknown fields with 400', async () => {
      await wait(600);

      await request(app.getHttpServer())
        .post('/api/v1/property/map/distance-matrix')
        .send({
          property_ids: [approvedId],
          destinations: destinations(),
          hack: true,
        })
        .expect(400);
    });
  });

  // ───────────────────────────────────────────────────────────
  // REGRESSION: the new routes must not break PropertyController
  // ───────────────────────────────────────────────────────────
  describe('existing property routes still resolve', () => {
    it('GET /property/:id still returns the property', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/property/${approvedId}`)
        .expect(200);
    });

    it('GET /property/map/amenities still reaches the amenities handler', async () => {
      await wait(600);

      await request(app.getHttpServer())
        .get('/api/v1/property/map/amenities?lat=6.4474&lng=3.4736')
        .expect(200);

      expect(mockGeocoding.searchNearbyPlaces).toHaveBeenCalled();
    });

    it('GET /property/map/bounds still reaches the bounds handler', async () => {
      await wait(600);

      await request(app.getHttpServer())
        .get('/api/v1/property/map/bounds?ne_lat=6.5&ne_lng=3.5&sw_lat=6.4&sw_lng=3.4')
        .expect(200);
    });
  });
});