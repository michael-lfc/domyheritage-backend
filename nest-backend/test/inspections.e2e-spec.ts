import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import * as bcrypt from 'bcryptjs';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { MailService } from '../src/mail/mail.service';
import { GeocodingService } from '../src/geocoding/geocoding.service';
import { InspectionStorageClient } from '../src/inspections/storage/inspection-storage.client';

jest.setTimeout(120000);

/**
 * Virtual inspections (e2e).
 *
 * Cloudinary is replaced by a mock, so nothing is uploaded and nothing costs
 * money. Real here: the HTTP layer, validation, JWT login, the role and
 * ownership checks, Prisma and the database (including the foreign keys
 * and the status history written in transactions).
 *
 * The two tests under "existing code protection" check the small edits to
 * PropertyService.deleteProperty. They fail until you apply
 * docs/INSPECTIONS-EXISTING-CODE-EDITS.md.
 */
describe('Inspections (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const stamp = Date.now();
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const propertyIds: string[] = [];

  let inspectionId: string;
  let firstMediaId: string;
  let secondMediaId: string;

  // ── Cloudinary mock ─────────────────────────────────────
  const storage = {
    cloudName: 'demo',
    apiKey: 'test-api-key',
    signUpload: jest.fn().mockReturnValue('test-signature'),
    getAsset: jest.fn(),
    deleteAsset: jest.fn().mockResolvedValue(undefined),
    createTemporaryUrl: jest.fn().mockReturnValue({
      url: 'https://signed.example/file',
      expires_at: new Date(Date.now() + 600_000),
    }),
  };

  const assetOk = (format = 'jpg') => ({
    public_id: 'x',
    resource_type: 'image',
    type: 'authenticated',
    format,
    bytes: 1_500_000,
    created_at: new Date().toISOString(),
  });

  const mockMail = {
    sendOtp: jest.fn().mockResolvedValue(undefined),
    sendWelcome: jest.fn().mockResolvedValue(undefined),
    sendForgotPasswordOtp: jest.fn().mockResolvedValue(undefined),
  };

  const mockGeocoding = {
    isEnabled: jest.fn().mockReturnValue(true),
    searchNearbyPlaces: jest.fn().mockResolvedValue([]),
    geocodeAddress: jest.fn().mockResolvedValue(null),
    autocomplete: jest.fn().mockResolvedValue([]),
  };

  const unwrap = (res: any) => res.body?.data ?? res.body;
  const auth = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });
  const http = () => request(app.getHttpServer());

  const newFileId = () =>
    `domyheritage/inspections/${inspectionId}/${Math.random().toString(16).slice(2)}-${Date.now()}`;

  const mediaBody = (overrides: Record<string, unknown> = {}) => ({
    public_id: newFileId(),
    media_type: 'photo',
    latitude: 6.4475,
    longitude: 3.4737,
    captured_at: new Date(Date.now() - 60_000).toISOString(),
    ...overrides,
  });

  async function makeUser(key: string, role: string) {
    const user = await prisma.user.create({
      data: {
        first_name: key,
        last_name: 'E2E',
        email: `e2e-insp-${key}-${stamp}@example.com`,
        password_hash: await bcrypt.hash('Password123!', 12),
        role: role as any,
        is_verified: true,
        status: 'active',
        terms_accepted: true,
      },
    });
    ids[key] = user.id;
    tokens[key] = app
      .get(JwtService)
      .sign({ sub: user.id, email: user.email, role: user.role });
  }

  const propertyData = (title: string, withCoords = true) => ({
    user_id: ids.owner,
    property_title: title,
    property_type: 'Duplex',
    price: 50000000,
    address: '12 Lekki Close',
    city: 'Lagos',
    state: 'Lagos',
    property_description: 'Property used by the inspections e2e tests.',
    status: 'approved' as const,
    ...(withCoords ? { latitude: 6.4474, longitude: 3.4736 } : {}),
  });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailService)
      .useValue(mockMail)
      .overrideProvider(GeocodingService)
      .useValue(mockGeocoding)
      .overrideProvider(InspectionStorageClient)
      .useValue(storage)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }),
    );
    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);

    await makeUser('admin', 'admin');
    await makeUser('owner', 'landlord');
    await makeUser('inspector', 'agent');
    await makeUser('otheragent', 'agent');
    await makeUser('stranger', 'user');

    const property = await prisma.property.create({ data: propertyData('Inspection E2E Bungalow') });
    propertyIds.push(property.id);
    ids.property = property.id;
  });

  afterAll(async () => {
    try {
      // Inspections first: the property foreign key is RESTRICT on purpose.
      await prisma.inspection.deleteMany({ where: { property_id: { in: propertyIds } } });
      await prisma.property.deleteMany({ where: { id: { in: propertyIds } } });
      const userIds = ['admin', 'owner', 'inspector', 'otheragent', 'stranger']
        .map((key) => ids[key])
        .filter(Boolean);
      await prisma.refreshToken.deleteMany({ where: { user_id: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    } catch (error) {
      console.error('Cleanup error:', error);
    }
    if (app) await app.close();
  }, 60000);

  // ───────────────────────────────────────────────────────────
  // AUTHENTICATION
  // ───────────────────────────────────────────────────────────
  describe('authentication', () => {
    it('rejects requests without a token', async () => {
      await http().get('/api/v1/inspections').expect(401);
      await http().post('/api/v1/inspections').send({ property_id: ids.property }).expect(401);
    });
  });

  // ───────────────────────────────────────────────────────────
  // REQUEST
  // ───────────────────────────────────────────────────────────
  describe('requesting an inspection', () => {
    it('rejects an invalid body with 400', async () => {
      await http().post('/api/v1/inspections').set(auth('owner')).send({ property_id: 'abc' }).expect(400);
    });

    it('refuses a user who does not own the property', async () => {
      await http().post('/api/v1/inspections').set(auth('stranger')).send({ property_id: ids.property }).expect(403);
    });

    it('answers 404 for an unknown property', async () => {
      await http()
        .post('/api/v1/inspections')
        .set(auth('owner'))
        .send({ property_id: '00000000-0000-4000-8000-000000000000' })
        .expect(404);
    });

    it('lets the owner request one', async () => {
      const res = await http()
        .post('/api/v1/inspections')
        .set(auth('owner'))
        .send({ property_id: ids.property, notes: 'Gate code is 4521.' })
        .expect(201);

      const data = unwrap(res);
      inspectionId = data.id;

      expect(data.status).toBe('requested');
      expect(data.viewer_roles).toEqual(['owner']);
      expect(data.allowed_actions).toEqual(['cancel']);
      expect(data.request_notes).toBe('Gate code is 4521.');
      expect(data.history).toHaveLength(1);
      expect(data.history[0]).toEqual(
        expect.objectContaining({ from_status: null, to_status: 'requested' }),
      );
    });

    it('refuses a second open inspection for the same property', async () => {
      await http().post('/api/v1/inspections').set(auth('owner')).send({ property_id: ids.property }).expect(409);
    });
  });

  // ───────────────────────────────────────────────────────────
  // ACCESS CONTROL
  // ───────────────────────────────────────────────────────────
  describe('who can see it', () => {
    it('hides it from a stranger with 404 (not 403)', async () => {
      await http().get(`/api/v1/inspections/${inspectionId}`).set(auth('stranger')).expect(404);
    });

    it('hides it from an agent who is not assigned', async () => {
      await http().get(`/api/v1/inspections/${inspectionId}`).set(auth('otheragent')).expect(404);
    });

    it('rejects an id that is not a UUID with 400', async () => {
      await http().get('/api/v1/inspections/not-a-uuid').set(auth('admin')).expect(400);
    });

    it('shows it to the admin with the admin actions', async () => {
      const res = await http().get(`/api/v1/inspections/${inspectionId}`).set(auth('admin')).expect(200);

      expect(unwrap(res).viewer_roles).toEqual(['admin']);
      expect(unwrap(res).allowed_actions).toEqual(['assign', 'cancel']);
    });
  });

  // ───────────────────────────────────────────────────────────
  // ASSIGN
  // ───────────────────────────────────────────────────────────
  describe('assigning an inspector', () => {
    it('refuses the owner (admin only)', async () => {
      await http()
        .patch(`/api/v1/inspections/${inspectionId}/assign`)
        .set(auth('owner'))
        .send({ inspector_id: ids.inspector })
        .expect(403);
    });

    it('answers 404 to an agent who is not assigned yet', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/check-in`)
        .set(auth('inspector'))
        .send({ latitude: 6.4474, longitude: 3.4736 })
        .expect(404);
    });

    it('refuses a user who is not an agent or admin with 422', async () => {
      await http()
        .patch(`/api/v1/inspections/${inspectionId}/assign`)
        .set(auth('admin'))
        .send({ inspector_id: ids.stranger })
        .expect(422);
    });

    it('lets the admin assign an agent', async () => {
      const res = await http()
        .patch(`/api/v1/inspections/${inspectionId}/assign`)
        .set(auth('admin'))
        .send({ inspector_id: ids.inspector })
        .expect(200);

      expect(unwrap(res).status).toBe('assigned');
      expect(unwrap(res).inspector.id).toBe(ids.inspector);
    });

    it('lets the assigned inspector see it, but not another agent', async () => {
      await http().get(`/api/v1/inspections/${inspectionId}`).set(auth('inspector')).expect(200);
      await http().get(`/api/v1/inspections/${inspectionId}`).set(auth('otheragent')).expect(404);
    });

    it('refuses media upload before check-in', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/media/upload-signature`)
        .set(auth('inspector'))
        .send({ media_type: 'photo' })
        .expect(409);
    });

    it('refuses to review something that is not submitted', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/review`)
        .set(auth('admin'))
        .send({ decision: 'approve' })
        .expect(409);
    });
  });

  // ───────────────────────────────────────────────────────────
  // CHECK IN
  // ───────────────────────────────────────────────────────────
  describe('checking in', () => {
    it('refuses an admin who is not the inspector', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/check-in`)
        .set(auth('admin'))
        .send({ latitude: 6.4474, longitude: 3.4736 })
        .expect(403);
    });

    it('rejects coordinates out of range with 400', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/check-in`)
        .set(auth('inspector'))
        .send({ latitude: 123, longitude: 3.4736 })
        .expect(400);
    });

    it('starts the inspection and verifies the position on the server', async () => {
      const res = await http()
        .post(`/api/v1/inspections/${inspectionId}/check-in`)
        .set(auth('inspector'))
        .send({ latitude: 6.4475, longitude: 3.4737 })
        .expect(200);

      const data = unwrap(res);
      expect(data.status).toBe('in_progress');
      expect(data.check_in_location_ok).toBe(true);
      expect(data.check_in_distance_m).toBeLessThan(50);
      expect(data.started_at).toEqual(expect.any(String));
      expect(data.allowed_actions).toEqual(['upload_media', 'submit', 'delete_media']);
    });

    it('refuses to check in twice', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/check-in`)
        .set(auth('inspector'))
        .send({ latitude: 6.4475, longitude: 3.4737 })
        .expect(409);
    });
  });

  // ───────────────────────────────────────────────────────────
  // MEDIA
  // ───────────────────────────────────────────────────────────
  describe('uploading media', () => {
    it('refuses to submit with no media', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/submit`)
        .set(auth('inspector'))
        .send({ summary: 'A complete report with enough detail.', condition_rating: 4 })
        .expect(422);
    });

    it('gives a signed pass only to the assigned inspector', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/media/upload-signature`)
        .set(auth('owner'))
        .send({ media_type: 'photo' })
        .expect(403);

      const res = await http()
        .post(`/api/v1/inspections/${inspectionId}/media/upload-signature`)
        .set(auth('inspector'))
        .send({ media_type: 'photo' })
        .expect(200);

      const data = unwrap(res);
      expect(data.upload_url).toBe('https://api.cloudinary.com/v1_1/demo/image/upload');
      expect(data.fields.type).toBe('authenticated');
      expect(data.fields.public_id.startsWith(`domyheritage/inspections/${inspectionId}/`)).toBe(true);
      expect(data.fields.signature).toBe('test-signature');
      expect(data.max_file_bytes).toBeGreaterThan(0);
    });

    it('rejects an unknown media type with 400', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/media/upload-signature`)
        .set(auth('inspector'))
        .send({ media_type: 'audio' })
        .expect(400);
    });

    it('rejects a file from another inspection\'s folder', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/media`)
        .set(auth('inspector'))
        .send(mediaBody({ public_id: 'domyheritage/inspections/someone-else/abc' }))
        .expect(400);
    });

    it('rejects a file that Cloudinary does not have', async () => {
      storage.getAsset.mockResolvedValueOnce(null);

      await http()
        .post(`/api/v1/inspections/${inspectionId}/media`)
        .set(auth('inspector'))
        .send(mediaBody())
        .expect(400);
    });

    it('rejects and deletes a file in the wrong format', async () => {
      storage.getAsset.mockResolvedValueOnce(assetOk('gif'));
      storage.deleteAsset.mockClear();

      await http()
        .post(`/api/v1/inspections/${inspectionId}/media`)
        .set(auth('inspector'))
        .send(mediaBody())
        .expect(400);

      expect(storage.deleteAsset).toHaveBeenCalledTimes(1);
    });

    it('registers a photo taken on site', async () => {
      storage.getAsset.mockResolvedValueOnce(assetOk());

      const res = await http()
        .post(`/api/v1/inspections/${inspectionId}/media`)
        .set(auth('inspector'))
        .send(mediaBody({ caption: 'Front elevation' }))
        .expect(201);

      const data = unwrap(res);
      firstMediaId = data.id;

      expect(data.location_verified).toBe(true);
      expect(data.distance_from_property_m).toBeLessThan(50);
      expect(data.url).toBe('https://signed.example/file');
      expect(data.caption).toBe('Front elevation');
      expect(JSON.stringify(data)).not.toContain('storage_object_id');
    });

    it('refuses to register the same upload twice', async () => {
      const body = mediaBody();
      storage.getAsset.mockResolvedValue(assetOk());

      await http().post(`/api/v1/inspections/${inspectionId}/media`).set(auth('inspector')).send(body).expect(201);
      await http().post(`/api/v1/inspections/${inspectionId}/media`).set(auth('inspector')).send(body).expect(409);

      storage.getAsset.mockReset();
    });

    it('saves but flags a photo taken far from the property', async () => {
      storage.getAsset.mockResolvedValueOnce(assetOk());

      const res = await http()
        .post(`/api/v1/inspections/${inspectionId}/media`)
        .set(auth('inspector'))
        .send(mediaBody({ latitude: 6.5244, longitude: 3.3792 }))
        .expect(201);

      secondMediaId = unwrap(res).id;
      expect(unwrap(res).location_verified).toBe(false);
      expect(unwrap(res).distance_from_property_m).toBeGreaterThan(1000);
    });

    it('rejects a capture time in the future', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/media`)
        .set(auth('inspector'))
        .send(mediaBody({ captured_at: new Date(Date.now() + 3600_000).toISOString() }))
        .expect(400);
    });

    it('keeps the draft hidden from the owner', async () => {
      const res = await http().get(`/api/v1/inspections/${inspectionId}`).set(auth('owner')).expect(200);

      expect(unwrap(res).report_visible).toBe(false);
      expect(unwrap(res).media).toEqual([]);
      expect(unwrap(res).summary).toBeNull();

      await http()
        .get(`/api/v1/inspections/${inspectionId}/media/${firstMediaId}/url`)
        .set(auth('owner'))
        .expect(403);
    });

    it('shows the inspector all their media', async () => {
      const res = await http().get(`/api/v1/inspections/${inspectionId}`).set(auth('inspector')).expect(200);

      expect(unwrap(res).media).toHaveLength(3);
    });

    it('lets the inspector delete a media file and notes it in the history', async () => {
      const res = await http()
        .delete(`/api/v1/inspections/${inspectionId}/media/${secondMediaId}`)
        .set(auth('inspector'))
        .expect(200);

      expect(unwrap(res)).toEqual({ deleted: true, media_id: secondMediaId });

      const report = await http().get(`/api/v1/inspections/${inspectionId}`).set(auth('inspector')).expect(200);
      expect(unwrap(report).media).toHaveLength(2);
      expect(unwrap(report).history.some((h: any) => /Media removed/.test(h.note ?? ''))).toBe(true);
    });

    it('never lets the owner delete media', async () => {
      await http()
        .delete(`/api/v1/inspections/${inspectionId}/media/${firstMediaId}`)
        .set(auth('owner'))
        .expect(403);
    });
  });

  // ───────────────────────────────────────────────────────────
  // SUBMIT AND REVIEW
  // ───────────────────────────────────────────────────────────
  describe('submitting and reviewing', () => {
    const report = {
      summary: 'Two-storey duplex in good condition. Minor damp on the kitchen wall.',
      condition_rating: 4,
    };

    it('rejects an invalid report with 400', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/submit`)
        .set(auth('inspector'))
        .send({ summary: 'short', condition_rating: 9 })
        .expect(400);
    });

    it('refuses anyone but the inspector', async () => {
      await http().post(`/api/v1/inspections/${inspectionId}/submit`).set(auth('admin')).send(report).expect(403);
    });

    it('submits the report', async () => {
      const res = await http()
        .post(`/api/v1/inspections/${inspectionId}/submit`)
        .set(auth('inspector'))
        .send(report)
        .expect(200);

      expect(unwrap(res).status).toBe('submitted');
      expect(unwrap(res).submitted_at).toEqual(expect.any(String));
    });

    it('refuses to submit twice', async () => {
      await http().post(`/api/v1/inspections/${inspectionId}/submit`).set(auth('inspector')).send(report).expect(409);
    });

    it('now shows the report to the owner', async () => {
      const res = await http().get(`/api/v1/inspections/${inspectionId}`).set(auth('owner')).expect(200);

      expect(unwrap(res).report_visible).toBe(true);
      expect(unwrap(res).summary).toBe(report.summary);
      expect(unwrap(res).condition_rating).toBe(4);
      expect(unwrap(res).media).toHaveLength(2);
      expect(unwrap(res).allowed_actions).toEqual([]);

      await http()
        .get(`/api/v1/inspections/${inspectionId}/media/${firstMediaId}/url`)
        .set(auth('owner'))
        .expect(200);
    });

    it('refuses review by a non-admin', async () => {
      await http().post(`/api/v1/inspections/${inspectionId}/review`).set(auth('owner')).send({ decision: 'approve' }).expect(403);
      await http().post(`/api/v1/inspections/${inspectionId}/review`).set(auth('inspector')).send({ decision: 'approve' }).expect(403);
    });

    it('refuses to cancel a submitted inspection', async () => {
      await http().post(`/api/v1/inspections/${inspectionId}/cancel`).set(auth('admin')).send({ reason: 'changed mind' }).expect(409);
    });

    it('needs a note to request changes', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/review`)
        .set(auth('admin'))
        .send({ decision: 'request_revision' })
        .expect(400);
    });

    it('sends it back for changes', async () => {
      const res = await http()
        .post(`/api/v1/inspections/${inspectionId}/review`)
        .set(auth('admin'))
        .send({ decision: 'request_revision', note: 'Please add photos of the roof.' })
        .expect(200);

      expect(unwrap(res).status).toBe('revision_requested');
      expect(unwrap(res).revision_count).toBe(1);
    });

    it('hides the report from the owner again while it is being revised', async () => {
      const res = await http().get(`/api/v1/inspections/${inspectionId}`).set(auth('owner')).expect(200);

      expect(unwrap(res).report_visible).toBe(false);
    });

    it('lets the inspector resume, resubmit and the admin approve', async () => {
      await http()
        .post(`/api/v1/inspections/${inspectionId}/check-in`)
        .set(auth('inspector'))
        .send({ latitude: 6.4475, longitude: 3.4737 })
        .expect(200);

      await http().post(`/api/v1/inspections/${inspectionId}/submit`).set(auth('inspector')).send(report).expect(200);

      const res = await http()
        .post(`/api/v1/inspections/${inspectionId}/review`)
        .set(auth('admin'))
        .send({ decision: 'approve', note: 'Approved. Thank you.' })
        .expect(200);

      expect(unwrap(res).status).toBe('approved');
      expect(unwrap(res).allowed_actions).toEqual([]);
    });

    it('records the whole journey in the history, in order', async () => {
      const res = await http().get(`/api/v1/inspections/${inspectionId}`).set(auth('admin')).expect(200);

      const steps = unwrap(res)
        .history.filter((h: any) => h.from_status !== h.to_status)
        .map((h: any) => `${h.from_status}>${h.to_status}`);

      expect(steps).toEqual([
        'null>requested',
        'requested>assigned',
        'assigned>in_progress',
        'in_progress>submitted',
        'submitted>revision_requested',
        'revision_requested>in_progress',
        'in_progress>submitted',
        'submitted>approved',
      ]);
    });

    it('treats an approved inspection as final', async () => {
      await http().post(`/api/v1/inspections/${inspectionId}/cancel`).set(auth('admin')).send({ reason: 'too late' }).expect(409);
      await http().post(`/api/v1/inspections/${inspectionId}/review`).set(auth('admin')).send({ decision: 'approve' }).expect(409);
      await http()
        .delete(`/api/v1/inspections/${inspectionId}/media/${firstMediaId}`)
        .set(auth('admin'))
        .expect(403);
    });
  });

  // ───────────────────────────────────────────────────────────
  // LIST
  // ───────────────────────────────────────────────────────────
  describe('listing', () => {
    it('gives the admin a page with paging details', async () => {
      const res = await http().get('/api/v1/inspections?limit=5').set(auth('admin')).expect(200);

      expect(unwrap(res).meta).toEqual(expect.objectContaining({ page: 1, limit: 5 }));
      expect(unwrap(res).items.some((i: any) => i.id === inspectionId)).toBe(true);
    });

    it('limits the owner and the inspector to their own', async () => {
      for (const who of ['owner', 'inspector']) {
        const res = await http().get('/api/v1/inspections').set(auth(who)).expect(200);
        expect(unwrap(res).items.map((i: any) => i.id)).toContain(inspectionId);
      }
    });

    it('shows a stranger and an unassigned agent nothing', async () => {
      for (const who of ['stranger', 'otheragent']) {
        const res = await http().get('/api/v1/inspections').set(auth(who)).expect(200);
        expect(unwrap(res).items).toEqual([]);
        expect(unwrap(res).meta.total).toBe(0);
      }
    });

    it('filters by status and property', async () => {
      const approved = await http().get('/api/v1/inspections?status=approved').set(auth('owner')).expect(200);
      expect(unwrap(approved).items.every((i: any) => i.status === 'approved')).toBe(true);

      const requested = await http().get('/api/v1/inspections?status=requested').set(auth('owner')).expect(200);
      expect(unwrap(requested).items).toEqual([]);

      const byProperty = await http().get(`/api/v1/inspections?property_id=${ids.property}`).set(auth('admin')).expect(200);
      expect(unwrap(byProperty).items.length).toBeGreaterThan(0);
    });

    it('rejects bad query values with 400', async () => {
      await http().get('/api/v1/inspections?limit=500').set(auth('admin')).expect(400);
      await http().get('/api/v1/inspections?status=done').set(auth('admin')).expect(400);
    });
  });

  // ───────────────────────────────────────────────────────────
  // CANCEL AND REASSIGN (fresh inspection on a second property)
  // ───────────────────────────────────────────────────────────
  describe('cancelling and reassigning', () => {
    let secondId: string;

    beforeAll(async () => {
      const property = await prisma.property.create({ data: propertyData('Inspection E2E Second Property') });
      propertyIds.push(property.id);

      const res = await http()
        .post('/api/v1/inspections')
        .set(auth('admin'))
        .send({ property_id: property.id })
        .expect(201);
      secondId = unwrap(res).id;
    });

    it('lets the admin reassign while still assigned', async () => {
      await http().patch(`/api/v1/inspections/${secondId}/assign`).set(auth('admin')).send({ inspector_id: ids.inspector }).expect(200);

      const res = await http()
        .patch(`/api/v1/inspections/${secondId}/assign`)
        .set(auth('admin'))
        .send({ inspector_id: ids.otheragent })
        .expect(200);

      expect(unwrap(res).inspector.id).toBe(ids.otheragent);
    });

    it('lets the owner cancel before work starts, but needs a reason', async () => {
      await http().post(`/api/v1/inspections/${secondId}/cancel`).set(auth('owner')).send({ reason: 'x' }).expect(400);

      const res = await http()
        .post(`/api/v1/inspections/${secondId}/cancel`)
        .set(auth('owner'))
        .send({ reason: 'Property sold.' })
        .expect(200);

      expect(unwrap(res).status).toBe('cancelled');
    });

    it('allows a new request once the old one is cancelled', async () => {
      const propertyId = unwrap(
        await http().get(`/api/v1/inspections/${secondId}`).set(auth('admin')).expect(200),
      ).property.id;

      await http().post('/api/v1/inspections').set(auth('admin')).send({ property_id: propertyId }).expect(201);
    });
  });

  // ───────────────────────────────────────────────────────────
  // SIMULTANEOUS REQUESTS
  // ───────────────────────────────────────────────────────────
  describe('simultaneous requests for one property', () => {
    it('lets exactly one of three identical requests create an inspection', async () => {
      const property = await prisma.property.create({ data: propertyData('Inspection E2E Race') });
      propertyIds.push(property.id);

      const results = await Promise.all(
        [1, 2, 3].map(() =>
          http()
            .post('/api/v1/inspections')
            .set(auth('admin'))
            .send({ property_id: property.id }),
        ),
      );

      expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
      expect(await prisma.inspection.count({ where: { property_id: property.id } })).toBe(1);
    });
  });

  // ───────────────────────────────────────────────────────────
  // EVIDENCE PROTECTION
  // ───────────────────────────────────────────────────────────
  describe('evidence protection', () => {
    it('the database refuses to delete a property that has inspections', async () => {
      await expect(prisma.property.delete({ where: { id: ids.property } })).rejects.toBeDefined();

      const stillThere = await prisma.inspection.findUnique({ where: { id: inspectionId } });
      expect(stillThere).not.toBeNull();
    });

    it('keeps the inspection when its requester account is removed', async () => {
      // Uses a throwaway requester so the main fixtures stay intact.
      const temp = await prisma.user.create({
        data: {
          first_name: 'Temp',
          last_name: 'Requester',
          email: `e2e-insp-temp-${stamp}@example.com`,
          password_hash: 'x',
          is_verified: true,
          status: 'active',
          terms_accepted: true,
        },
      });
      const property = await prisma.property.create({
        data: { ...propertyData('Inspection E2E Temp Property'), user_id: ids.owner },
      });
      propertyIds.push(property.id);
      const inspection = await prisma.inspection.create({
        data: { property_id: property.id, requested_by: temp.id },
      });

      await prisma.user.delete({ where: { id: temp.id } });

      const after = await prisma.inspection.findUnique({ where: { id: inspection.id } });
      expect(after).not.toBeNull();
      expect(after!.requested_by).toBeNull();
    });
  });

  // ───────────────────────────────────────────────────────────
  // PROPERTY DELETION
  // ───────────────────────────────────────────────────────────
  describe('property deletion', () => {
    it('rejects permanent deletion by the owner', async () => {
      await http()
        .delete(`/api/v1/property/${ids.property}`)
        .set(auth('owner'))
        .expect(403);
    });

    it('allows an admin to permanently delete a property with inspections', async () => {
      const property = await prisma.property.create({ data: propertyData('Inspection E2E Deletable') });
      const inspection = await prisma.inspection.create({ data: { property_id: property.id, requested_by: ids.owner } });

      await http().delete(`/api/v1/property/${property.id}`).set(auth('admin')).expect(200);

      expect(await prisma.property.findUnique({ where: { id: property.id } })).toBeNull();
      expect(await prisma.inspection.findUnique({ where: { id: inspection.id } })).toBeNull();
    });
  });
});
