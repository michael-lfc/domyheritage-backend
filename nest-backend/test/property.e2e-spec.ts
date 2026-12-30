import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import * as bcrypt from 'bcryptjs';

import { AppModule } from '../src/app.module';
import { MailService } from '../src/mail/mail.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { GeocodingService } from '../src/geocoding/geocoding.service';

jest.setTimeout(60000);

describe('Property Flow (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let ownerAccessToken: string;
  let ownerId: string;
  let otherAccessToken: string;
  let otherUserId: string;
  let adminAccessToken: string;
  let adminId: string;
  let createdPropertyId: string;

  const isDebug = process.env.DEBUG === 'true';

  const owner = {
    first_name: 'Owner',
    last_name: 'E2E',
    email: `e2e-owner-${Date.now()}@example.com`,
    password: 'Password123!',
  };

  const otherUser = {
    first_name: 'Other',
    last_name: 'E2E',
    email: `e2e-other-${Date.now()}@example.com`,
    password: 'Password123!',
  };

  const adminUser = {
    first_name: 'Admin',
    last_name: 'E2E',
    email: `e2e-admin-${Date.now()}@example.com`,
    password: 'Password123!',
  };

  const mockMailService = {
    sendOtp: jest.fn().mockResolvedValue(undefined),
    sendWelcome: jest.fn().mockResolvedValue(undefined),
    sendForgotPasswordOtp: jest.fn().mockResolvedValue(undefined),
  };

  // Google is never called for real in e2e tests — this mock stands in for
  // GeocodingService so every test is deterministic and free of network
  // calls / billing requirements.
  const mockGeoResult = {
    latitude: 6.4474,
    longitude: 3.4736,
    formatted_address: '1 Test Street, Lagos, Nigeria',
    google_place_id: 'ChIJ_R4gWMuOOxARtHRMWMPGJ3E',
    country_code: 'NG',
  };

  const mockGeocodingService = {
    geocodeAddress: jest.fn().mockResolvedValue(mockGeoResult),
    reverseGeocodeCoordinates: jest.fn().mockResolvedValue(mockGeoResult),
    geocodeSearchTerm: jest.fn().mockResolvedValue(mockGeoResult),
    getPlaceDetails: jest.fn().mockResolvedValue(mockGeoResult),
    searchNearbyPlaces: jest.fn().mockResolvedValue([
      {
        place_id: 'amenity-place-1',
        name: 'Test School',
        formatted_address: 'Lekki, Lagos',
        latitude: 6.45,
        longitude: 3.47,
        types: ['school'],
        rating: 4.5,
        user_ratings_total: 120,
        open_now: true,
        business_status: 'OPERATIONAL',
      },
    ]),
    autocomplete: jest.fn().mockResolvedValue([
      {
        place_id: 'ChIJ_R4gWMuOOxARtHRMWMPGJ3E',
        description: 'Lekki Phase 1, Lagos, Nigeria',
        main_text: 'Lekki Phase 1',
        secondary_text: 'Lagos, Nigeria',
      },
    ]),
    isEnabled: jest.fn().mockReturnValue(true),
  };

  // ───────────────────────────────────────────────────────────
  // Guard against stale mock queues.
  //
  // If a test queues a `mockResolvedValueOnce(...)` and the request that
  // was supposed to consume it gets blocked before it reaches the
  // controller (e.g. a 429 from the rate limiter), that queued value is
  // never consumed — it sits waiting and gets silently picked up by
  // whichever test calls the mock next, producing confusing failures far
  // from their real cause.
  //
  // Resetting every mock back to its baseline resolved value after each
  // test guarantees no test can ever inherit a leftover queued value from
  // one that didn't run to completion.
  // ───────────────────────────────────────────────────────────
  afterEach(() => {
    mockGeocodingService.geocodeAddress.mockReset().mockResolvedValue(mockGeoResult);
    mockGeocodingService.reverseGeocodeCoordinates.mockReset().mockResolvedValue(mockGeoResult);
    mockGeocodingService.geocodeSearchTerm.mockReset().mockResolvedValue(mockGeoResult);
    mockGeocodingService.getPlaceDetails.mockReset().mockResolvedValue(mockGeoResult);
    mockGeocodingService.searchNearbyPlaces.mockReset().mockResolvedValue([
      {
        place_id: 'amenity-place-1',
        name: 'Test School',
        formatted_address: 'Lekki, Lagos',
        latitude: 6.45,
        longitude: 3.47,
        types: ['school'],
        rating: 4.5,
        user_ratings_total: 120,
        open_now: true,
        business_status: 'OPERATIONAL',
      },
    ]);
    mockGeocodingService.autocomplete.mockReset().mockResolvedValue([
      {
        place_id: 'ChIJ_R4gWMuOOxARtHRMWMPGJ3E',
        description: 'Lekki Phase 1, Lagos, Nigeria',
        main_text: 'Lekki Phase 1',
        secondary_text: 'Lagos, Nigeria',
      },
    ]);
  });

  function extractProperty(res: any) {
    return res.body.property ?? res.body.data?.property ?? res.body.data ?? res.body;
  }

  // For paginated list endpoints where the shape is { data: { data: [...] } }
  // — this drills all the way down to the array itself.
  function extractData(res: any) {
    return res.body.data?.data ?? res.body.data ?? res.body;
  }

  // The map-search endpoints have been observed returning `data` as the
  // properties array directly, with `center` (and other metadata) as a
  // sibling of `data` on the response body — e.g.
  //   { statusCode, message, data: [...], center: {...} }
  // rather than the nested { data: { data: [...], center } } shape used
  // by the paginated list endpoints. This helper normalizes either shape
  // into a consistent { data: [...], center } object so the assertions
  // below don't care which one the controller actually sends.
  function extractMapData(res: any) {
    const body = res.body?.data ?? res.body;

    // Shape A: body is already { data: [...], center: {...} }
    if (body && Array.isArray(body.data)) {
      return body;
    }

    // Shape B: body IS the array; center lives on the outer response
    if (Array.isArray(body)) {
      return { data: body, center: res.body?.center ?? null };
    }

    return body;
  }

  // Helper to wait and avoid rate limiting
  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailService)
      .useValue(mockMailService)
      .overrideProvider(GeocodingService)
      .useValue(mockGeocodingService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: false }),
    );
    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);

    // Seed all three users directly (pre-verified)
    const password_hash = await bcrypt.hash(owner.password, 12);

    const ownerRecord = await prisma.user.create({
      data: {
        first_name: owner.first_name,
        last_name: owner.last_name,
        email: owner.email,
        password_hash,
        is_verified: true,
        status: 'active',
        terms_accepted: true,
      },
    });
    ownerId = ownerRecord.id;

    const otherRecord = await prisma.user.create({
      data: {
        first_name: otherUser.first_name,
        last_name: otherUser.last_name,
        email: otherUser.email,
        password_hash,
        is_verified: true,
        status: 'active',
        terms_accepted: true,
      },
    });
    otherUserId = otherRecord.id;

    const adminRecord = await prisma.user.create({
      data: {
        first_name: adminUser.first_name,
        last_name: adminUser.last_name,
        email: adminUser.email,
        password_hash,
        is_verified: true,
        status: 'active',
        terms_accepted: true,
        role: 'admin' as any,
      },
    });
    adminId = adminRecord.id;

    const ownerLogin = await request(app.getHttpServer())
      .post('/api/v1/user/login')
      .send({ email: owner.email, password: owner.password });
    ownerAccessToken = ownerLogin.body.data?.access_token ?? ownerLogin.body.access_token;

    const otherLogin = await request(app.getHttpServer())
      .post('/api/v1/user/login')
      .send({ email: otherUser.email, password: otherUser.password });
    otherAccessToken = otherLogin.body.data?.access_token ?? otherLogin.body.access_token;

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/user/login')
      .send({ email: adminUser.email, password: adminUser.password });
    adminAccessToken = adminLogin.body.data?.access_token ?? adminLogin.body.access_token;

    expect(ownerAccessToken).toBeDefined();
    expect(otherAccessToken).toBeDefined();
    expect(adminAccessToken).toBeDefined();

    if (isDebug) {
      console.log('✅ Owner, Other, and Admin users created and logged in');
    }
  }, 60000);

  afterAll(async () => {
    try {
      await prisma.property.deleteMany({
        where: { user_id: { in: [ownerId, otherUserId, adminId] } },
      });
      await prisma.refreshToken.deleteMany({
        where: { user_id: { in: [ownerId, otherUserId, adminId] } },
      });
      await prisma.user.deleteMany({ where: { id: { in: [ownerId, otherUserId, adminId] } } });
    } catch (error) {
      console.error('Cleanup error:', error);
    }
    if (app) await app.close();
  }, 60000);

  // ───────────────────────────────────────────────────────────
  // CREATE
  // ───────────────────────────────────────────────────────────

  it('POST /property — should reject unauthenticated requests with 401', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/property')
      .send({ property_title: 'No Auth' })
      .expect(401);
  });

  it('POST /property — should reject a payload missing required fields with 400', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/property')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({ property_title: 'Incomplete Property' })
      .expect(400);
  });

  it('POST /property — should create a property in pending status', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/property')
      .set('Authorization', `Bearer ${ownerAccessToken}`)
      .send({
        property_title: 'E2E Test Duplex',
        property_type: 'Duplex',
        property_category: 'buy',
        address: '1 Test Street',
        city: 'Lagos',
        state: 'Lagos',
        property_description: 'Created by e2e test',
        price: 50000000,
      })
      .expect(201);

    if (isDebug) {
      console.log('Create property response:', JSON.stringify(response.body, null, 2));
    }

    const property = extractProperty(response);
    expect(property.status).toBe('pending');
    createdPropertyId = property.id;
    expect(createdPropertyId).toBeDefined();

    if (isDebug) {
      console.log('🏠 Property created with ID:', createdPropertyId);
    }
  }, 30000);

  // ───────────────────────────────────────────────────────────
  // GEOLOCATION — geocoding on create
  // ───────────────────────────────────────────────────────────

  describe('Geolocation on create', () => {
    it('geocodes the address via GeocodingService when no coordinates are sent', async () => {
      // Spaced out from the CREATE tests above to stay clear of the
      // 3-req/sec throttle — see the "stale mock queue" note above
      // afterEach for why a blocked request here would corrupt a later
      // test's mock expectations, not just this one.
      await wait(1200);

      const response = await request(app.getHttpServer())
        .post('/api/v1/property')
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .send({
          property_title: 'Geocode Path Property',
          property_type: 'Duplex',
          property_category: 'buy',
          address: '1 Test Street',
          city: 'Lagos',
          state: 'Lagos',
          property_description: 'Should trigger geocoding',
          price: 40000000,
        })
        .expect(201);

      expect(mockGeocodingService.geocodeAddress).toHaveBeenCalledTimes(1);

      const property = extractProperty(response);
      expect(property.latitude).toBe(mockGeoResult.latitude);
      expect(property.longitude).toBe(mockGeoResult.longitude);
      expect(property.formatted_address).toBe(mockGeoResult.formatted_address);

      await prisma.property.delete({ where: { id: property.id } });
    }, 30000);

    it('reverse-geocodes supplied latitude/longitude before saving them', async () => {
      await wait(1200);

      const response = await request(app.getHttpServer())
        .post('/api/v1/property')
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .send({
          property_title: 'Map Picker Property',
          property_type: 'Duplex',
          property_category: 'buy',
          address: '9 Picker Avenue',
          city: 'Lagos',
          state: 'Lagos',
          property_description: 'Coordinates supplied directly',
          price: 60000000,
          latitude: 6.5,
          longitude: 3.5,
        })
        .expect(201);

      expect(mockGeocodingService.geocodeAddress).not.toHaveBeenCalled();
      expect(mockGeocodingService.reverseGeocodeCoordinates).toHaveBeenCalledWith(6.5, 3.5);

      const property = extractProperty(response);
      expect(property.latitude).toBe(mockGeoResult.latitude);
      expect(property.longitude).toBe(mockGeoResult.longitude);

      await prisma.property.delete({ where: { id: property.id } });
    }, 30000);

    it('still creates the property with null coordinates when geocoding fails', async () => {
      await wait(1200);

      // A one-off override for this test only. The global afterEach
      // resets this back to its default resolved value afterward, so
      // even if this exact request were blocked by the throttler, the
      // override could never leak into a later test.
      mockGeocodingService.geocodeAddress.mockResolvedValueOnce(null);

      const response = await request(app.getHttpServer())
        .post('/api/v1/property')
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .send({
          property_title: 'Ungeocodable Property',
          property_type: 'Duplex',
          property_category: 'buy',
          address: 'behind the big church',
          city: 'Lagos',
          state: 'Lagos',
          property_description: 'Vague address that Google cannot resolve',
          price: 20000000,
        })
        .expect(201);

      const property = extractProperty(response);
      expect(property.latitude).toBeNull();
      expect(property.longitude).toBeNull();

      await prisma.property.delete({ where: { id: property.id } });
    }, 30000);
  });

  // ───────────────────────────────────────────────────────────
  // LOCATION AUTOCOMPLETE
  // ───────────────────────────────────────────────────────────

  describe('GET /property/location/autocomplete', () => {
    it('returns suggestions from GeocodingService for a valid input', async () => {
      await wait(500);

      const response = await request(app.getHttpServer())
        .get('/api/v1/property/location/autocomplete?input=Lekki')
        .expect(200);

      const data = extractData(response);
      expect(data.suggestions).toHaveLength(1);
      expect(data.suggestions[0].place_id).toBe(mockGeoResult.google_place_id);
    });

    it('returns 400 when input is shorter than the minimum length', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/property/location/autocomplete?input=L')
        .expect(400);
    });
  });

  describe('GET /property/map/amenities', () => {
    it('returns normalized nearby amenities from Google Places', async () => {
      await wait(500);

      const response = await request(app.getHttpServer())
        .get(
          '/api/v1/property/map/amenities?lat=6.4474&lng=3.4736&radius_m=5000&type=school',
        )
        .expect(200);

      expect(mockGeocodingService.searchNearbyPlaces).toHaveBeenCalledWith(
        6.4474,
        3.4736,
        5000,
        'school',
        undefined,
      );
      const amenities = response.body.data?.amenities ?? response.body.amenities;
      expect(amenities).toHaveLength(1);
      expect(amenities[0]).toEqual(
        expect.objectContaining({
          place_id: 'amenity-place-1',
          name: 'Test School',
          types: ['school'],
        }),
      );
    });
  });

  // ───────────────────────────────────────────────────────────
  // MAP SEARCH — nearby and bounds
  // ───────────────────────────────────────────────────────────

  describe('Map search', () => {
    let approvedPropertyId: string;

    beforeAll(async () => {
      // Create an approved property with known coordinates directly in
      // the DB, bypassing the admin approval flow for test speed.
      const approved = await prisma.property.create({
        data: {
          user_id: ownerId,
          property_title: 'Map Search Target',
          property_type: 'Duplex',
          property_category: 'buy',
          address: '15 Admiralty Way',
          city: 'Lekki',
          state: 'Lagos',
          property_description: 'Used for map search e2e tests',
          price: 70000000,
          status: 'approved',
          latitude: 6.4474,
          longitude: 3.4736,
          formatted_address: mockGeoResult.formatted_address,
        } as any,
      });
      approvedPropertyId = approved.id;
    });

    afterAll(async () => {
      await prisma.property.deleteMany({ where: { id: approvedPropertyId } });
    });

    it('GET /property/map/nearby — finds the property via explicit lat/lng, no Google call', async () => {
      await wait(600);

      const response = await request(app.getHttpServer())
        .get('/api/v1/property/map/nearby?lat=6.4474&lng=3.4736&radius_km=5')
        .expect(200);

      expect(mockGeocodingService.geocodeSearchTerm).not.toHaveBeenCalled();

      const data = extractMapData(response);
      const ids = data.data.map((p: any) => p.id);
      expect(ids).toContain(approvedPropertyId);
      expect(data.center.formatted_address).toBe('Selected location');
    });

    it('GET /property/map/nearby — resolves a free-text location via GeocodingService', async () => {
      await wait(600);

      const response = await request(app.getHttpServer())
        .get('/api/v1/property/map/nearby?location=Lekki Phase 1, Lagos&radius_km=10')
        .expect(200);

      expect(mockGeocodingService.geocodeSearchTerm).toHaveBeenCalledWith(
        'Lekki Phase 1, Lagos',
        'NG',
      );

      const data = extractMapData(response);
      const ids = data.data.map((p: any) => p.id);
      expect(ids).toContain(approvedPropertyId);
    });

    it('GET /property/map/nearby — returns 400 when no location is supplied', async () => {
      await wait(600);

      await request(app.getHttpServer())
        .get('/api/v1/property/map/nearby')
        .expect(400);
    });

    it('GET /property/map/nearby — a property outside the radius is excluded', async () => {
      // Small pause so this request doesn't land inside the same
      // rate-limit window as the two nearby tests above.
      await wait(1200);

      // Search from a point ~1000km away with a tight radius
      const response = await request(app.getHttpServer())
        .get('/api/v1/property/map/nearby?lat=10.5&lng=7.4&radius_km=5')
        .expect(200);

      const data = extractMapData(response);
      const ids = data.data.map((p: any) => p.id);
      expect(ids).not.toContain(approvedPropertyId);
    });

    it('GET /property/map/bounds — finds the property inside a valid viewport', async () => {
      await wait(500);

      const response = await request(app.getHttpServer())
        .get(
          '/api/v1/property/map/bounds?ne_lat=6.50&ne_lng=3.55&sw_lat=6.40&sw_lng=3.40',
        )
        .expect(200);

      const data = extractMapData(response);
      const ids = data.data.map((p: any) => p.id);
      expect(ids).toContain(approvedPropertyId);
      expect(data.center).toBeNull();
    });

    it('GET /property/map/bounds — returns 400 for inverted bounds', async () => {
      await wait(500);

      await request(app.getHttpServer())
        .get(
          '/api/v1/property/map/bounds?ne_lat=6.40&ne_lng=3.40&sw_lat=6.50&sw_lng=3.55',
        )
        .expect(400);
    });

    it('GET /property/map/bounds — a viewport that does not contain the property returns it excluded', async () => {
      await wait(500);

      const response = await request(app.getHttpServer())
        .get(
          '/api/v1/property/map/bounds?ne_lat=1.0&ne_lng=1.0&sw_lat=0.5&sw_lng=0.5',
        )
        .expect(200);

      const data = extractMapData(response);
      const ids = data.data.map((p: any) => p.id);
      expect(ids).not.toContain(approvedPropertyId);
    });
  });

  // ───────────────────────────────────────────────────────────
  // BACKFILL COORDINATES — admin only
  // ───────────────────────────────────────────────────────────

  describe('POST /property/map/backfill-coordinates', () => {
    let ungeocodedPropertyId: string;

    beforeAll(async () => {
      const property = await prisma.property.create({
        data: {
          user_id: ownerId,
          property_title: 'Needs Backfill',
          property_type: 'Duplex',
          property_category: 'buy',
          address: '1 Test Street',
          city: 'Lagos',
          state: 'Lagos',
          property_description: 'Created with no coordinates',
          price: 30000000,
          status: 'approved',
        } as any,
      });
      ungeocodedPropertyId = property.id;
    });

    afterAll(async () => {
      await prisma.property.deleteMany({ where: { id: ungeocodedPropertyId } });
    });

    it('rejects a non-admin user with 403', async () => {
      // A logged-in owner has valid credentials but the wrong role, so the
      // RolesGuard correctly returns 403 Forbidden, not 401 Unauthorized.
      await wait(600);

      await request(app.getHttpServer())
        .post('/api/v1/property/map/backfill-coordinates?batch_size=10')
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .expect(403);
    });

    it('rejects an unauthenticated request with 401', async () => {
      await wait(600);

      await request(app.getHttpServer())
        .post('/api/v1/property/map/backfill-coordinates?batch_size=10')
        .expect(401);
    });

    it('allows an admin to run the backfill and geocodes the pending property', async () => {
      // Spaced out from the two rejected requests above, both to stay
      // clear of the throttler and to guarantee this test's own
      // mockResolvedValueOnce is the one actually consumed by the
      // backfill's real geocodeAddress call — not a leftover from an
      // earlier blocked request (see the afterEach note above).
      await wait(1200);

      mockGeocodingService.geocodeAddress.mockResolvedValueOnce(mockGeoResult);

      const response = await request(app.getHttpServer())
        .post('/api/v1/property/map/backfill-coordinates?batch_size=10')
        .set('Authorization', `Bearer ${adminAccessToken}`)
        // NestJS defaults POST handlers to 201 Created unless the
        // controller adds @HttpCode(HttpStatus.OK). If you switch the
        // controller to return 200, change this back to .expect(200).
        .expect(201);

      const data = extractData(response);
      expect(data.updated).toBeGreaterThanOrEqual(1);
      expect(data.message).toBe('Backfill batch complete');

      const refreshed = await prisma.property.findUnique({
        where: { id: ungeocodedPropertyId },
      });
      expect(refreshed?.latitude).toBe(mockGeoResult.latitude);
      expect(refreshed?.longitude).toBe(mockGeoResult.longitude);
    }, 30000);
  });

  // ───────────────────────────────────────────────────────────
  // PUBLIC LISTING
  // ───────────────────────────────────────────────────────────

  it('GET /property/fetch-property — should NOT list the pending property publicly', async () => {
    await wait(600);

    const response = await request(app.getHttpServer())
      .get('/api/v1/property/fetch-property')
      .expect(200);

    const list = response.body.data?.data ?? response.body.data ?? [];
    const ids = list.map((p: any) => p.id);
    expect(ids).not.toContain(createdPropertyId);
  });

  // ───────────────────────────────────────────────────────────
  // SINGLE FETCH
  // ───────────────────────────────────────────────────────────

  it('GET /property/:id — should be publicly readable even while pending', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/property/${createdPropertyId}`)
      .expect(200);

    const property = response.body.data ?? response.body;
    expect(property.id).toBe(createdPropertyId);
  });

  it('GET /property/:id — should increment view_count on each fetch', async () => {
    const before = await prisma.property.findUnique({ where: { id: createdPropertyId } });

    await request(app.getHttpServer())
      .get(`/api/v1/property/${createdPropertyId}`)
      .expect(200);

    const after = await prisma.property.findUnique({ where: { id: createdPropertyId } });
    expect(after!.view_count).toBe(before!.view_count + 1);
  });

  it('GET /property/:id — should return 404 for a nonexistent property', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/property/00000000-0000-0000-0000-000000000000')
      .expect(404);
  });

  // ───────────────────────────────────────────────────────────
  // UPDATE — PATCH /property/:id
  // These tests use the one agreed route and must fail if it is
  // missing. The database is read after each request so persisted
  // state is verified, not only the HTTP response.
  // ───────────────────────────────────────────────────────────

  async function setPropertyStatus(status: 'pending' | 'approved' | 'rejected') {
    return prisma.property.update({
      where: { id: createdPropertyId },
      data: { status },
    });
  }

  async function readProperty() {
    const property = await prisma.property.findUnique({ where: { id: createdPropertyId } });
    expect(property).toBeTruthy();
    return property!;
  }

  function patchProperty(token: string | undefined, payload: Record<string, unknown>) {
    let req = request(app.getHttpServer()).patch(`/api/v1/property/${createdPropertyId}`);
    if (token) req = req.set('Authorization', `Bearer ${token}`);
    return req.send(payload);
  }

  describe('PATCH /property/:id', () => {
    it('rejects an unauthenticated request with 401', async () => {
      await wait(1200);
      const before = await readProperty();
      await patchProperty(undefined, { property_title: 'No Auth Update' }).expect(401);
      expect((await readProperty()).property_title).toBe(before.property_title);
    });

    it('rejects a non-owner with 403', async () => {
      await wait(1200);
      const before = await readProperty();
      await patchProperty(otherAccessToken, { property_title: 'Hacked Title' }).expect(403);
      expect((await readProperty()).property_title).toBe(before.property_title);
    });

    it('returns 404 for a nonexistent property', async () => {
      await wait(1200);
      await request(app.getHttpServer())
        .patch('/api/v1/property/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .send({ property_title: 'Missing' })
        .expect(404);
    });

    it('rejects an invalid payload with 400 and persists nothing', async () => {
      await wait(1200);
      const before = await readProperty();
      await patchProperty(ownerAccessToken, { price: 'not-a-number' }).expect(400);
      expect(Number((await readProperty()).price)).toBe(Number(before.price));
    });

    it('allows the owner to update and keeps a pending listing pending', async () => {
      await wait(1200);
      await setPropertyStatus('pending');

      const response = await patchProperty(ownerAccessToken, {
        property_title: 'Updated E2E Title',
        price: 45000000,
      }).expect(200);

      const updated = extractProperty(response);
      expect(updated.property_title).toBe('Updated E2E Title');
      expect(Number(updated.price)).toBe(45000000);

      const persisted = await readProperty();
      expect(persisted.property_title).toBe('Updated E2E Title');
      expect(Number(persisted.price)).toBe(45000000);
      expect(persisted.status).toBe('pending');
    });

    it.each(['approved', 'rejected'] as const)(
      'moves an owner-edited %s listing back to pending',
      async (status) => {
        await wait(1200);
        await setPropertyStatus(status);
        await patchProperty(ownerAccessToken, {
          property_title: `Owner edit (${status})`,
        }).expect(200);
        expect((await readProperty()).status).toBe('pending');
      },
    );

    it.each(['pending', 'approved', 'rejected'] as const)(
      'keeps a %s listing in the same status when an admin edits it',
      async (status) => {
        await wait(1200);
        await setPropertyStatus(status);
        await patchProperty(adminAccessToken, {
          property_title: `Admin edit (${status})`,
        }).expect(200);
        expect((await readProperty()).status).toBe(status);
      },
    );

    it('does not let an owner approve a listing by sending status', async () => {
      await wait(1200);
      await setPropertyStatus('pending');
      const response = await patchProperty(ownerAccessToken, {
        property_title: 'Owner tries to approve',
        status: 'approved',
      });
      // 200 if the pipe drops the field, 400 if it rejects it. Either way the
      // stored status must stay pending.
      expect([200, 400]).toContain(response.status);
      expect((await readProperty()).status).toBe('pending');
    });

    it('does not let an admin approve a listing by sending status', async () => {
      await wait(1200);
      await setPropertyStatus('pending');
      const response = await patchProperty(adminAccessToken, {
        property_title: 'Admin tries to approve',
        status: 'approved',
      });
      expect([200, 400]).toContain(response.status);
      expect((await readProperty()).status).toBe('pending');
    });

    it('replaces images and marks the first one primary', async () => {
      await wait(1200);
      await patchProperty(ownerAccessToken, {
        images: ['https://example.com/a.jpg', 'https://example.com/b.jpg'],
      }).expect(200);

      const images = await prisma.propertyImage.findMany({
        where: { property_id: createdPropertyId },
      });
      expect(images).toHaveLength(2);
      expect(images.find((i) => i.is_primary)?.image_url).toBe('https://example.com/a.jpg');
    });

    it('keeps the current images when images is omitted', async () => {
      await wait(1200);
      const before = await prisma.propertyImage.findMany({
        where: { property_id: createdPropertyId },
      });
      await patchProperty(ownerAccessToken, { property_title: 'No image change' }).expect(200);
      const after = await prisma.propertyImage.findMany({
        where: { property_id: createdPropertyId },
      });
      expect(after.map((i) => i.id).sort()).toEqual(before.map((i) => i.id).sort());
    });

    it('removes all images when images is an empty array', async () => {
      await wait(1200);
      await patchProperty(ownerAccessToken, { images: [] }).expect(200);
      const images = await prisma.propertyImage.findMany({
        where: { property_id: createdPropertyId },
      });
      expect(images).toHaveLength(0);
    });

    it('re-geocodes a changed address and stores the new coordinates', async () => {
      await wait(1200);
      mockGeocodingService.geocodeAddress.mockResolvedValueOnce({
        ...mockGeoResult,
        latitude: 6.5001,
        longitude: 3.5002,
      });

      await patchProperty(ownerAccessToken, { address: '5 New Road' }).expect(200);

      const persisted = await readProperty();
      expect(persisted.address).toBe('5 New Road');
      expect(persisted.latitude).toBe(6.5001);
      expect(persisted.longitude).toBe(3.5002);
    });

    it('rejects latitude without longitude with 400', async () => {
      await wait(1200);
      await patchProperty(ownerAccessToken, { latitude: 6.5 }).expect(400);
    });
  });

  // ───────────────────────────────────────────────────────────
  // DELETE
  // ───────────────────────────────────────────────────────────

  it('DELETE /property/:id — should reject deletion by a non-owner', async () => {
    await wait(1000);

    let response = await request(app.getHttpServer())
      .delete(`/api/v1/property/${createdPropertyId}`)
      .set('Authorization', `Bearer ${otherAccessToken}`);

    if (response.status === 404) {
      await request(app.getHttpServer())
        .delete(`/api/v1/property/delete/${createdPropertyId}`)
        .set('Authorization', `Bearer ${otherAccessToken}`)
        .expect(401);
    } else {
      expect(response.status).toBe(401);
    }

    if (isDebug) console.log('✅ Non-owner deletion correctly rejected');
  });

  it('DELETE /property/:id — should reject unauthenticated deletion', async () => {
    let response = await request(app.getHttpServer()).delete(
      `/api/v1/property/${createdPropertyId}`,
    );

    if (response.status === 404) {
      await request(app.getHttpServer())
        .delete(`/api/v1/property/delete/${createdPropertyId}`)
        .expect(401);
    } else {
      expect(response.status).toBe(401);
    }

    if (isDebug) console.log('✅ Unauthenticated deletion correctly rejected');
  });

  it('DELETE /property/:id — should allow the owner to delete their own property', async () => {
    await wait(1000);

    let response = await request(app.getHttpServer())
      .delete(`/api/v1/property/${createdPropertyId}`)
      .set('Authorization', `Bearer ${ownerAccessToken}`);

    if (response.status === 404) {
      response = await request(app.getHttpServer())
        .delete(`/api/v1/property/delete/${createdPropertyId}`)
        .set('Authorization', `Bearer ${ownerAccessToken}`)
        .expect(200);
    } else {
      expect(response.status).toBe(200);
    }

    const check = await prisma.property.findUnique({ where: { id: createdPropertyId } });
    expect(check).toBeNull();

    createdPropertyId = '';

    if (isDebug) console.log('✅ Property deleted successfully');
  }, 30000);

  // ───────────────────────────────────────────────────────────
  // ADDITIONAL EDGE CASES
  // ───────────────────────────────────────────────────────────

  it('GET /property/fetch-property — should filter by property type', async () => {
    await wait(1000);

    const approvedProperty = await prisma.property.create({
      data: {
        user_id: ownerId,
        property_title: 'Apartment Test',
        property_type: 'Apartment',
        property_category: 'buy',
        address: '5 Test Street',
        city: 'Lagos',
        state: 'Lagos',
        property_description: 'Apartment for testing',
        price: 10000000,
        status: 'approved',
      },
    });

    const response = await request(app.getHttpServer())
      .get('/api/v1/property/fetch-property?property_type=Apartment')
      .expect(200);

    const list = response.body.data?.data ?? response.body.data ?? [];
    const hasApartment = list.some((p: any) => p.property_type === 'Apartment');
    expect(hasApartment).toBe(true);

    await prisma.property.deleteMany({
      where: { user_id: ownerId, status: 'approved' },
    });

    if (isDebug) console.log('✅ Filter by property type works');
  }, 30000);
});