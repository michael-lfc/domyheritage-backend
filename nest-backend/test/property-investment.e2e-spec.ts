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

describe('Property investment data (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const stamp = Date.now();
  const ids: Record<string, string> = {};
  const tokens: Record<string, string> = {};
  const auth = (key: string) => ({ Authorization: `Bearer ${tokens[key]}` });
  const http = () => request(app.getHttpServer());

  const mockMail = {
    sendOtp: jest.fn().mockResolvedValue(undefined),
    sendWelcome: jest.fn().mockResolvedValue(undefined),
    sendForgotPasswordOtp: jest.fn().mockResolvedValue(undefined),
  };
  const mockGeocoding = {
    isEnabled: jest.fn().mockReturnValue(true), searchNearbyPlaces: jest.fn().mockResolvedValue([]),
    geocodeAddress: jest.fn().mockResolvedValue(null), autocomplete: jest.fn().mockResolvedValue([]),
  };
  const mockInspectionStorage = {
    cloudName: 'test', apiKey: 'test', signUpload: jest.fn().mockReturnValue('signature'),
    getAsset: jest.fn(), deleteAsset: jest.fn().mockResolvedValue(undefined),
    createTemporaryUrl: jest.fn().mockReturnValue({ url: 'https://signed.example/file', expires_at: new Date(Date.now() + 300000) }),
  };

  async function makeUser(key: string, role: string) {
    const user = await prisma.user.create({
      data: {
        first_name: key, last_name: 'InvestmentE2E', email: `e2e-invest-${key}-${stamp}@example.com`,
        password_hash: await bcrypt.hash('Password123!', 4), role: role as any,
        is_verified: true, status: 'active', terms_accepted: true,
      },
    });
    ids[key] = user.id;
    tokens[key] = app.get(JwtService).sign({ sub: user.id, email: user.email, role: user.role });
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailService).useValue(mockMail)
      .overrideProvider(GeocodingService).useValue(mockGeocoding)
      .overrideProvider(InspectionStorageClient).useValue(mockInspectionStorage)
      .compile();
    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true }));
    await app.init();
    prisma = moduleFixture.get<PrismaService>(PrismaService);

    await makeUser('owner', 'landlord');
    await makeUser('stranger', 'user');
    const property = await prisma.property.create({
      data: {
        user_id: ids.owner, property_title: 'Investment Metrics E2E Property', property_type: 'Apartment',
        price: 50000000, currency: 'NGN', address: '12 Test Street', city: 'Lagos', state: 'Lagos',
        property_description: 'Property created for investment metrics E2E tests.', status: 'approved',
      },
    });
    ids.property = property.id;
  });

  afterAll(async () => {
    try {
      if (ids.property) {
        await prisma.propertyIncome.deleteMany({ where: { property_id: ids.property } });
        await prisma.propertyExpense.deleteMany({ where: { property_id: ids.property } });
        await prisma.propertyValuation.deleteMany({ where: { property_id: ids.property } });
        await prisma.investment.deleteMany({ where: { property_id: ids.property } });
        await prisma.booking.deleteMany({ where: { property_id: ids.property } });
        await prisma.property.deleteMany({ where: { id: ids.property } });
      }
      const userIds = [ids.owner, ids.stranger].filter(Boolean);
      await prisma.refreshToken.deleteMany({ where: { user_id: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    } catch (error) {
      console.error('Property investment E2E cleanup error:', error);
    }
    if (app) await app.close();
  }, 60000);

  it('requires authentication for investment records', async () => {
    await http().post(`/api/v1/property/${ids.property}/income`).send({}).expect(401);
    await http().get(`/api/v1/property/${ids.property}/investment-metrics`).expect(401);
  });

  it('allows the owner to create and list an income record', async () => {
    await http().post(`/api/v1/property/${ids.property}/income`).set(auth('owner')).send({
      amount: '250000.00', currency: 'NGN', received_on: '2026-10-01',
      period_start: '2026-10-01', period_end: '2026-10-31', tenant_name: 'E2E tenant',
    }).expect(201);

    const response = await http().get(`/api/v1/property/${ids.property}/income?from=2026-10-01&to=2026-10-31`)
      .set(auth('owner')).expect(200);
    const body = response.body?.data ?? response.body;
    expect(body.data ?? body).toBeDefined();
  });

  it('prevents an unrelated user from writing financial records', async () => {
    await http().post(`/api/v1/property/${ids.property}/expenses`).set(auth('stranger')).send({
      amount: '1000.00', currency: 'NGN', category: 'other', incurred_on: '2026-10-05',
    }).expect(403);
  });

  it('allows the owner to record valuation and expense data', async () => {
    await http().post(`/api/v1/property/${ids.property}/valuations`).set(auth('owner')).send({
      value: '50000000.00', currency: 'NGN', valued_on: '2026-01-01', source: 'owner_estimate',
    }).expect(201);
    await http().post(`/api/v1/property/${ids.property}/expenses`).set(auth('owner')).send({
      amount: '600000.00', currency: 'NGN', category: 'maintenance', incurred_on: '2026-10-10',
    }).expect(201);
  });

  it('returns aggregate metrics to the owner without exposing record lists', async () => {
    const response = await http().get(`/api/v1/property/${ids.property}/investment-metrics?from=2026-01-01&to=2026-10-31`)
      .set(auth('owner')).expect(200);
    const body = response.body?.data ?? response.body;
    expect(body).toHaveProperty('period');
    expect(body).toHaveProperty('data_quality');
    expect(body).not.toHaveProperty('income_records');
    expect(body).not.toHaveProperty('expense_records');
  });

  it('does not allow an unrelated user to read metrics', async () => {
    await http().get(`/api/v1/property/${ids.property}/investment-metrics`).set(auth('stranger')).expect(403);
  });
});