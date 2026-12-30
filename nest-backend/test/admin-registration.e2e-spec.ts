import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import request from 'supertest';
import * as bcrypt from 'bcryptjs';

import { AppModule } from '../src/app.module';
import { MailService } from '../src/mail/mail.service';
import { PrismaService } from '../src/prisma/prisma.service';

jest.setTimeout(60000);

const SECRET = 'e2e-admin-registration-secret-0123456789abcdef';
const EMAIL_PREFIX = 'e2e-admin-reg-';
const ADMIN_PASSWORD = 'Str0ng-Admin-Passphrase!';

const mockMailService = {
  sendOtp: jest.fn().mockResolvedValue(undefined),
  sendWelcome: jest.fn().mockResolvedValue(undefined),
  sendForgotPasswordOtp: jest.fn().mockResolvedValue(undefined),
};

// ThrottlerGuard is registered globally; bypass it so repeated calls in
// one test run don't hit rate limits.
const mockGlobalGuard = { canActivate: jest.fn().mockReturnValue(true) };

async function createApp() {
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(MailService)
    .useValue(mockMailService)
    .overrideProvider(APP_GUARD)
    .useValue(mockGlobalGuard)
    .compile();

  const app: INestApplication = moduleFixture.createNestApplication();
  app.setGlobalPrefix('api/v1');
  app.getHttpAdapter().getInstance().set('trust proxy', true);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );
  await app.init();

  const prisma = moduleFixture.get<PrismaService>(PrismaService);
  return { app, prisma };
}

async function cleanup(prisma: PrismaService) {
  const users = await prisma.user.findMany({
    where: { email: { startsWith: EMAIL_PREFIX } },
    select: { id: true },
  });
  const ids = users.map((u) => u.id);

  await prisma.refreshToken.deleteMany({ where: { user_id: { in: ids } } });
  await prisma.user.deleteMany({ where: { id: { in: ids } } });
}

// The registration route is limited to 5 requests/minute per client IP.
// Each test uses its own fake IP (via X-Forwarded-For + trust proxy) so they
// don't eat each other's quota. The rate-limit test below uses one fixed IP.
let ipCounter = 0;
const nextIp = () => `10.20.30.${++ipCounter}`;

const uniqueEmail = (label: string) =>
  `${EMAIL_PREFIX}${label}-${Date.now()}@example.com`;

const tokenFrom = (res: request.Response): string =>
  res.body.data?.access_token ?? res.body.access_token;

describe('Admin Registration (e2e) — secret configured', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const adminEmail = uniqueEmail('boss');

  const adminPayload = {
    first_name: 'Boss',
    last_name: 'Admin',
    email: adminEmail,
    password: ADMIN_PASSWORD,
  };

  const previousSecret = process.env.ADMIN_REGISTRATION_SECRET;

  beforeAll(async () => {
    // Must be set BEFORE the app is compiled so ConfigService picks it up.
    process.env.ADMIN_REGISTRATION_SECRET = SECRET;
    ({ app, prisma } = await createApp());
    await cleanup(prisma);
  }, 60000);

  afterAll(async () => {
    try {
      await cleanup(prisma);
    } catch (error) {
      console.error('Cleanup error:', error);
    }
    await app.close();

    if (previousSecret === undefined) {
      delete process.env.ADMIN_REGISTRATION_SECRET;
    } else {
      process.env.ADMIN_REGISTRATION_SECRET = previousSecret;
    }
  });

  // ── Secret checks ──────────────────────────────────────────

  it('rejects a request with no secret header (401)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/registration')
      .set('X-Forwarded-For', nextIp())
      .send(adminPayload);

    expect(res.status).toBe(401);
    expect(
      await prisma.user.findUnique({ where: { email: adminEmail } }),
    ).toBeNull();
  });

  it('rejects a wrong secret (401)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/registration')
      .set('X-Forwarded-For', nextIp())
      .set('x-admin-registration-secret', 'definitely-the-wrong-secret')
      .send(adminPayload);

    expect(res.status).toBe(401);
    expect(
      await prisma.user.findUnique({ where: { email: adminEmail } }),
    ).toBeNull();
  });

  // ── Body validation ────────────────────────────────────────

  it('rejects a password shorter than 12 characters (400)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/registration')
      .set('X-Forwarded-For', nextIp())
      .set('x-admin-registration-secret', SECRET)
      .send({ ...adminPayload, password: 'short' });

    expect(res.status).toBe(400);
  });

  it('rejects an invalid email (400)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/registration')
      .set('X-Forwarded-For', nextIp())
      .set('x-admin-registration-secret', SECRET)
      .send({ ...adminPayload, email: 'not-an-email' });

    expect(res.status).toBe(400);
  });

  // ── Happy path ─────────────────────────────────────────────

  it('creates an admin with the correct secret (201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/registration')
      .set('X-Forwarded-For', nextIp())
      .set('x-admin-registration-secret', SECRET)
      .send({ ...adminPayload, email: adminEmail.toUpperCase() });

    expect(res.status).toBe(201);

    const body = res.body.data ?? res.body;
    expect(body.user.role).toBe('admin');
    expect(body.user.email).toBe(adminEmail.toLowerCase());
    expect(body.user.password_hash).toBeUndefined();

    const saved = await prisma.user.findUnique({
      where: { email: adminEmail.toLowerCase() },
    });

    expect(saved).not.toBeNull();
    expect(saved!.role).toBe('admin');
    expect(saved!.is_verified).toBe(true);
    expect(saved!.status).toBe('active');
    // Password must be stored hashed, never as plain text
    expect(saved!.password_hash).not.toBe(ADMIN_PASSWORD);
    expect(await bcrypt.compare(ADMIN_PASSWORD, saved!.password_hash)).toBe(
      true,
    );
  });

  it('rejects a duplicate email (409)', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/registration')
      .set('X-Forwarded-For', nextIp())
      .set('x-admin-registration-secret', SECRET)
      .send(adminPayload);

    expect(res.status).toBe(409);
  });

  // ── The new admin can actually use the admin area ──────────

  it('lets the new admin log in and reach /admin', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/user/login')
      .send({ email: adminEmail, password: ADMIN_PASSWORD });

    expect(login.status).toBe(200);
    const user = login.body.data?.user ?? login.body.user;
    expect(user.role).toBe('admin');

    const adminToken = tokenFrom(login);
    expect(adminToken).toBeDefined();

    const adminArea = await request(app.getHttpServer())
      .get('/api/v1/admin')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminArea.status).toBe(200);
  });

  it('blocks /admin without a token (401)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/admin');
    expect(res.status).toBe(401);
  });

  it('blocks /admin for a normal (non-admin) user (403)', async () => {
    const email = uniqueEmail('tenant');
    const password_hash = await bcrypt.hash('Password123!', 10);

    await prisma.user.create({
      data: {
        first_name: 'Normal',
        last_name: 'Tenant',
        email,
        password_hash,
        is_verified: true,
        status: 'active',
        terms_accepted: true,
        role: 'tenant' as any,
      },
    });

    const login = await request(app.getHttpServer())
      .post('/api/v1/user/login')
      .send({ email, password: 'Password123!' });

    expect(login.status).toBe(200);

    const res = await request(app.getHttpServer())
      .get('/api/v1/admin')
      .set('Authorization', `Bearer ${tokenFrom(login)}`);

    expect(res.status).toBe(403);
  });
});

describe('Admin Registration (e2e) — rate limiting', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const previousSecret = process.env.ADMIN_REGISTRATION_SECRET;

  beforeAll(async () => {
    process.env.ADMIN_REGISTRATION_SECRET = SECRET;
    ({ app, prisma } = await createApp());
  }, 60000);

  afterAll(async () => {
    await app.close();

    if (previousSecret === undefined) {
      delete process.env.ADMIN_REGISTRATION_SECRET;
    } else {
      process.env.ADMIN_REGISTRATION_SECRET = previousSecret;
    }
  });

  it('blocks guessing: the 6th attempt from one IP in a minute gets 429', async () => {
    const attemptFromSameIp = () =>
      request(app.getHttpServer())
        .post('/api/v1/admin/registration')
        .set('X-Forwarded-For', '10.99.99.99')
        .set('x-admin-registration-secret', 'wrong-guess')
        .send({
          first_name: 'Guess',
          last_name: 'Attempt',
          email: uniqueEmail('guess'),
          password: ADMIN_PASSWORD,
        });

    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await attemptFromSameIp()).status);
    }

    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses[5]).toBe(429);
  });
});

describe('Admin Registration (e2e) — secret NOT configured', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const previousSecret = process.env.ADMIN_REGISTRATION_SECRET;
  const email = uniqueEmail('disabled');

  beforeAll(async () => {
    delete process.env.ADMIN_REGISTRATION_SECRET;
    ({ app, prisma } = await createApp());
  }, 60000);

  afterAll(async () => {
    try {
      await cleanup(prisma);
    } catch (error) {
      console.error('Cleanup error:', error);
    }
    await app.close();

    if (previousSecret !== undefined) {
      process.env.ADMIN_REGISTRATION_SECRET = previousSecret;
    }
  });

  it('is disabled (404) even when a secret header is sent', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/admin/registration')
      .set('X-Forwarded-For', nextIp())
      .set('x-admin-registration-secret', SECRET)
      .send({
        first_name: 'Nope',
        last_name: 'Admin',
        email,
        password: ADMIN_PASSWORD,
      });

    expect(res.status).toBe(404);
    expect(await prisma.user.findUnique({ where: { email } })).toBeNull();
  });
});