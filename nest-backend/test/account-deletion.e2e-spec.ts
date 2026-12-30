import {
  BadRequestException,
  ConflictException,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import * as bcrypt from 'bcryptjs';
import { UserModule } from '../src/user/user.module';
import { UserService } from '../src/user/user.service';
import { UploadService } from '../src/upload/upload.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { PrismaModule } from '../src/prisma/prisma.module';
import { AuthModule } from '../src/auth/auth.module';
import { MailModule } from '../src/mail/mail.module';
import { MailService } from '../src/mail/mail.service';
import { SmsModule } from '../src/sms/sms.module';
import { SmsService } from '../src/sms/sms.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';
import { VerificationService } from '../src/verification/verification.service';
import { hashIdentityNumber } from '../src/verification/kyc.helpers';
import { asUser, createTestApp } from './helpers/create-test-app';

const CONFIRMATION = 'DELETE MY ACCOUNT';

/** Route, validation and response shape of DELETE /user/account. */
describe('DELETE /user/account routes (e2e)', () => {
  let app: INestApplication;
  const userService = { deleteAccount: jest.fn() };

  beforeAll(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    app = await createTestApp(
      Test.createTestingModule({ imports: [UserModule] })
        .overrideProvider(UserService)
        .useValue(userService)
        .overrideProvider(UploadService)
        .useValue({})
        .overrideProvider(PrismaService)
        .useValue({}),
    );
  });
  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());
  const api = () => request(app.getHttpServer());

  it('requires a login', async () => {
    await api()
      .delete('/api/v1/user/account')
      .send({ password: 'x', confirmation: CONFIRMATION })
      .expect(401);
    expect(userService.deleteAccount).not.toHaveBeenCalled();
  });

  it('rejects a wrong confirmation phrase, a missing password and extra fields', async () => {
    const wrongPhrase = await api()
      .delete('/api/v1/user/account')
      .set(asUser())
      .send({ password: 'x', confirmation: 'delete my account' })
      .expect(400);
    expect(wrongPhrase.body.message).toEqual([
      'confirmation must be exactly "DELETE MY ACCOUNT"',
    ]);

    await api()
      .delete('/api/v1/user/account')
      .set(asUser())
      .send({ confirmation: CONFIRMATION })
      .expect(400);

    // A user id in the body is never accepted: the account is always the caller's.
    await api()
      .delete('/api/v1/user/account')
      .set(asUser())
      .send({
        password: 'x',
        confirmation: CONFIRMATION,
        user_id: 'someone-else',
      })
      .expect(400);

    expect(userService.deleteAccount).not.toHaveBeenCalled();
  });

  it("deletes the caller's account and returns the standard envelope", async () => {
    userService.deleteAccount.mockResolvedValue({
      message: 'Account deleted successfully',
    });

    const res = await api()
      .delete('/api/v1/user/account')
      .set(asUser('user-42'))
      .set('User-Agent', 'e2e-agent')
      .send({ password: 'CurrentPassword123!', confirmation: CONFIRMATION })
      .expect(200);

    expect(res.body).toEqual({
      success: true,
      data: { message: 'Account deleted successfully' },
    });
    expect(userService.deleteAccount).toHaveBeenCalledWith(
      'user-42',
      { password: 'CurrentPassword123!', confirmation: CONFIRMATION },
      expect.objectContaining({ user_agent: 'e2e-agent', session_id: null }),
    );
  });

  it('returns blockers as a list and an already-deleted account as 409', async () => {
    userService.deleteAccount.mockRejectedValueOnce(
      new BadRequestException({
        message: ['Your wallet has a balance. Withdraw it first.'],
      }),
    );
    const blocked = await api()
      .delete('/api/v1/user/account')
      .set(asUser())
      .send({ password: 'x', confirmation: CONFIRMATION })
      .expect(400);
    expect(blocked.body).toMatchObject({
      success: false,
      statusCode: 400,
      message: ['Your wallet has a balance. Withdraw it first.'],
    });

    userService.deleteAccount.mockRejectedValueOnce(
      new ConflictException('Account is already deleted'),
    );
    await api()
      .delete('/api/v1/user/account')
      .set(asUser())
      .send({ password: 'x', confirmation: CONFIRMATION })
      .expect(409);
  });
});

// ── Full flow against a real database ──────────────────────
// Runs the real auth + user modules, JWT strategy and Prisma. Enable with
// RUN_DB_E2E=true and DATABASE_URL pointing at a migrated, disposable database.
const dbSuite = process.env.RUN_DB_E2E === 'true' ? describe : describe.skip;

dbSuite('Self-service account deletion against the database (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const stamp = Date.now();
  const email = `delete-me-${stamp}@example.com`;
  const phone = `+23480${String(stamp).slice(-8)}`;
  const password = 'CurrentPassword123!';
  const kycSecret = 'e2e-kyc-hash-secret-at-least-32-characters';
  const bvn = `2${String(stamp).slice(-10)}`;
  const bvnHash = hashIdentityNumber(bvn, kycSecret);
  let userId: string;
  let newUserId: string | undefined;

  beforeAll(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const moduleFixture = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              jwt: {
                secret: 'e2e-access-secret',
                refreshSecret: 'e2e-refresh-secret',
                expiresIn: '15m',
                refreshExpiresIn: '7d',
              },
              otp: { emailProvider: 'smtp' },
              KYC_HASH_SECRET: kycSecret,
            }),
          ],
        }),
        PrismaModule,
        MailModule,
        SmsModule,
        AuthModule,
        UserModule,
      ],
    })
      .overrideProvider(MailService)
      .useValue({ sendOtp: jest.fn(), sendWelcome: jest.fn() })
      .overrideProvider(SmsService)
      .useValue({ sendOtp: jest.fn(), checkOtp: jest.fn() })
      .overrideProvider(UploadService)
      .useValue({})
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.init();
    prisma = app.get(PrismaService);

    const user = await prisma.user.create({
      data: {
        first_name: 'Delete',
        last_name: 'Me',
        email,
        phone,
        password_hash: await bcrypt.hash(password, 10),
        is_verified: true,
        status: 'active',
        terms_accepted: true,
        bvn_hash: bvnHash,
        bvn_last4: bvn.slice(-4),
        address: '1 Test Street',
      },
    });
    userId = user.id;
  });

  afterAll(async () => {
    const ids = [userId, newUserId].filter((id): id is string => !!id);
    if (prisma && ids.length) {
      const where = { user_id: { in: ids } };
      await prisma.retainedIdentity.deleteMany({ where });
      await prisma.auditLog.deleteMany({ where });
      await prisma.verificationDocument.deleteMany({ where });
      await prisma.securityActivity.deleteMany({ where });
      await prisma.transaction.deleteMany({ where });
      await prisma.digitalWallet.deleteMany({ where });
      await prisma.deletedEmail.deleteMany({ where });
      await prisma.refreshToken.deleteMany({ where });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    await app?.close();
  });

  const api = () => request(app.getHttpServer());
  const login = () =>
    api().post('/api/v1/user/login').send({ email, password });

  it('deletes the account and locks it out everywhere', async () => {
    // Two sessions, to prove every refresh token is revoked, not just one.
    // JWTs only carry second precision: two logins in the same second get the
    // same refresh token and collide on token_hash, so space them out.
    const first = (await login().expect(200)).body.data;
    await new Promise((resolve) => setTimeout(resolve, 1100));
    const second = (await login().expect(200)).body.data;
    expect(
      await prisma.refreshToken.count({ where: { user_id: userId } }),
    ).toBe(2);

    // Blocked while the wallet holds money.
    const wallet = await prisma.digitalWallet.create({
      data: { user_id: userId, balance: 500, currency: 'NGN' },
    });
    const blocked = await api()
      .delete('/api/v1/user/account')
      .set('Authorization', `Bearer ${first.access_token}`)
      .send({ password, confirmation: CONFIRMATION })
      .expect(400);
    expect(blocked.body.message).toEqual([
      'Your wallet has a balance. Withdraw it first.',
    ]);
    await prisma.digitalWallet.update({
      where: { id: wallet.id },
      data: { balance: 0 },
    });

    // A finished payment: history that must survive the deletion.
    const payment = await prisma.transaction.create({
      data: {
        reference: `acct-del-${stamp}`,
        amount: 25000,
        type: 'rent_payment',
        status: 'completed',
        user_id: userId,
      },
    });

    // Wrong password changes nothing.
    await api()
      .delete('/api/v1/user/account')
      .set('Authorization', `Bearer ${first.access_token}`)
      .send({ password: 'wrong-password', confirmation: CONFIRMATION })
      .expect(400);
    expect(
      (await prisma.user.findUnique({ where: { id: userId } }))?.is_deleted,
    ).toBe(false);

    const res = await api()
      .delete('/api/v1/user/account')
      .set('Authorization', `Bearer ${first.access_token}`)
      .set('User-Agent', 'e2e-agent')
      .send({ password, confirmation: CONFIRMATION })
      .expect(200);
    expect(res.body).toEqual({
      success: true,
      data: { message: 'Account deleted successfully' },
    });

    const deleted = await prisma.user.findUnique({ where: { id: userId } });
    expect(deleted).toMatchObject({
      is_deleted: true,
      status: 'suspended',
      original_email: email,
      email: `deleted-${userId}@domyheritage.local`,
      phone: null,
      bvn_hash: null,
      bvn_last4: null,
      address: null,
    });
    expect(deleted?.deleted_at).toBeInstanceOf(Date);

    // The BVN fingerprint moved to restricted compliance storage.
    expect(
      await prisma.retainedIdentity.findMany({ where: { user_id: userId } }),
    ).toEqual([
      expect.objectContaining({
        kind: 'bvn',
        identity_hash: bvnHash,
        last4: bvn.slice(-4),
      }),
    ]);

    // Admin-facing audit row, with no admin because the user acted.
    expect(
      await prisma.auditLog.findFirst({
        where: { user_id: userId, action: 'DELETE_ACCOUNT' },
      }),
    ).toMatchObject({
      admin_id: null,
      type: 'soft',
      details: { initiated_by: 'user' },
    });

    // Financial history is kept and still linked to the (anonymised) user.
    expect(
      await prisma.transaction.findUnique({ where: { id: payment.id } }),
    ).toMatchObject({
      user_id: userId,
      reference: `acct-del-${stamp}`,
      status: 'completed',
    });
    expect(
      await prisma.digitalWallet.findUnique({ where: { id: wallet.id } }),
    ).toMatchObject({ user_id: userId });
    expect(
      await prisma.refreshToken.count({ where: { user_id: userId } }),
    ).toBe(0);
    expect(
      await prisma.deletedEmail.findFirst({ where: { email } }),
    ).toMatchObject({ user_id: userId, deleted_by: 'user' });
    expect(
      await prisma.securityActivity.findFirst({
        where: { user_id: userId, event_type: 'ACCOUNT_DELETED' },
      }),
    ).toMatchObject({
      status: 'SUCCESS',
      description: 'User completed self-service account deletion',
      user_agent: 'e2e-agent',
    });

    // The access token that was already issued stops working at once.
    await api()
      .delete('/api/v1/user/account')
      .set('Authorization', `Bearer ${first.access_token}`)
      .send({ password, confirmation: CONFIRMATION })
      .expect(401);
    await api()
      .get('/api/v1/user/fetch-user')
      .set('Authorization', `Bearer ${second.access_token}`)
      .expect(401);

    // Neither session can refresh, and the old credentials no longer log in.
    for (const session of [first, second]) {
      await api()
        .post('/api/v1/user/refresh-token')
        .send({ refresh_token: session.refresh_token })
        .expect(401);
    }
    await login().expect(401);

    // ── Re-enrolment: the same person signs up again as a new account ──
    const newPhone = `+23481${String(stamp).slice(-8)}`;
    await api()
      .post('/api/v1/user/signup')
      .send({
        first_name: 'Delete',
        last_name: 'Me',
        email,
        phone: newPhone,
        password,
        terms_accepted: true,
        role: 'user',
      })
      .expect(201);
    const newUser = await prisma.user.findUnique({ where: { email } });
    newUserId = newUser?.id;
    expect(newUserId).toBeDefined();
    expect(newUserId).not.toBe(userId);
    // Stand-in for the OTP step, which is outside this test.
    await prisma.user.update({
      where: { id: newUserId },
      data: { is_verified: true, status: 'active' },
    });

    // Nothing from the old account carries over.
    expect(
      await prisma.transaction.count({ where: { user_id: newUserId } }),
    ).toBe(0);
    expect(
      await prisma.digitalWallet.count({ where: { user_id: newUserId } }),
    ).toBe(0);

    // KYC with the same BVN succeeds on the new account and is flagged.
    const verification = new VerificationService(
      prisma,
      app.get(ConfigService),
      {
        lookup: jest
          .fn()
          .mockResolvedValue({ first_name: 'Delete', last_name: 'Me' }),
      } as any,
      {} as any,
      {} as any,
      {} as any,
    );
    await expect(
      verification.verifyBvn(newUserId!, { bvn }),
    ).resolves.toMatchObject({ message: 'BVN verified successfully' });
    expect(
      (await prisma.user.findUnique({ where: { id: newUserId } }))?.bvn_hash,
    ).toBe(bvnHash);
    expect(
      await prisma.auditLog.findFirst({
        where: { user_id: newUserId, action: 'KYC_MATCHED_DELETED_ACCOUNT' },
      }),
    ).toMatchObject({
      admin_id: null,
      details: expect.objectContaining({
        kind: 'bvn',
        deleted_user_id: userId,
      }),
    });

    // The returning user can delete again: both deletions stay on record.
    const relogin = (await login().expect(200)).body.data;
    await api()
      .delete('/api/v1/user/account')
      .set('Authorization', `Bearer ${relogin.access_token}`)
      .send({ password, confirmation: CONFIRMATION })
      .expect(200);
    expect(await prisma.deletedEmail.count({ where: { email } })).toBe(2);
    expect(
      await prisma.retainedIdentity.count({
        where: { identity_hash: bvnHash },
      }),
    ).toBe(2);
  });
});
