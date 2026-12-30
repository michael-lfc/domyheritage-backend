import {
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { APP_GUARD } from '@nestjs/core';
import request from 'supertest';
import { OAuth2Client } from 'google-auth-library';
import * as bcrypt from 'bcryptjs';

import { AppModule } from '../src/app.module';
import { MailService } from '../src/mail/mail.service';
import { PrismaService } from '../src/prisma/prisma.service';

jest.setTimeout(60000);

describe('Auth Flow (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const testUser = {
    first_name: 'E2E',
    last_name: 'TestUser',
    email: `e2e-${Date.now()}@example.com`,
    phone: `+234801234${Math.floor(
      1000 + Math.random() * 9000,
    )}`,
    password: 'Password123!',
    terms_accepted: true,
    role: 'tenant',
  };

  let otp: string;
  let accessToken: string;
  let refreshToken: string;

  const mockMailService = {
    sendOtp: jest.fn().mockResolvedValue(undefined),
    sendWelcome: jest.fn().mockResolvedValue(undefined),
    sendForgotPasswordOtp: jest.fn().mockResolvedValue(undefined),
  };

  /**
   * The application registers ThrottlerGuard globally.
   * We keep the mock here, although the Google endpoint may
   * also have route-level throttling.
   */
  const mockGlobalGuard = {
    canActivate: jest.fn().mockReturnValue(true),
  };

  /**
   * Wait helper used to allow the application's
   * 1-second throttling window to reset between
   * Google authentication tests.
   */
  const wait = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(MailService)
        .useValue(mockMailService)
        .overrideProvider(APP_GUARD)
        .useValue(mockGlobalGuard)
        .compile();

    app = moduleFixture.createNestApplication();

    app.setGlobalPrefix('api/v1');

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: false,
      }),
    );

    await app.init();

    prisma = moduleFixture.get<PrismaService>(PrismaService);
  }, 60000);

  afterAll(async () => {
    try {
      if (testUser.email && prisma) {
        const user = await prisma.user.findUnique({
          where: {
            email: testUser.email,
          },
        });

        if (user) {
          await prisma.refreshToken.deleteMany({
            where: {
              user_id: user.id,
            },
          });

          await prisma.user.delete({
            where: {
              id: user.id,
            },
          });
        }
      }
    } catch (error) {
      console.error('Cleanup error:', error);
    }

    if (app) {
      await app.close();
    }
  }, 60000);

  // ============================================================
  // REGISTER
  // ============================================================

  it('should register a new user', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/user/signup')
      .send(testUser);

    expect(response.status).toBe(201);

    expect(response.body.message).toBe(
      'Registration successful. Check your email for the OTP.',
    );

    expect(response.body.email).toBe(testUser.email);

    expect(response.body.user).toBeDefined();
    expect(response.body.user.email).toBe(testUser.email);
    expect(response.body.user.role).toBe('tenant');

    expect(mockMailService.sendOtp).toHaveBeenCalled();

    const calls = mockMailService.sendOtp.mock.calls;

    otp = calls[calls.length - 1][2];

    expect(otp).toBeDefined();
    expect(typeof otp).toBe('string');
    expect(otp).toHaveLength(6);
  });

  // ============================================================
  // DUPLICATE EMAIL
  // ============================================================

  it('should reject duplicate email registration', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/user/signup')
      .send(testUser);

    expect(response.status).toBe(409);
  });

  // ============================================================
  // ADMIN ROLE IS NOT ALLOWED ON PUBLIC SIGNUP
  // ============================================================

  it('should reject signup with the admin role', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/user/signup')
      .send({ ...testUser, email: 'admin-attempt@example.com', role: 'admin' });

    expect(response.status).toBe(400);
  });

  it('should reject signup with no role', async () => {
    const { role, ...withoutRole } = testUser as any;
    const response = await request(app.getHttpServer())
      .post('/api/v1/user/signup')
      .send({ ...withoutRole, email: 'no-role@example.com' });

    expect(response.status).toBe(400);
  });

  // ============================================================
  // INVALID REGISTRATION PAYLOAD
  // ============================================================

  it('should reject invalid registration payload', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/user/signup')
      .send({
        first_name: '',
        last_name: '',
        email: 'invalid-email',
        password: '123',
        terms_accepted: false,
      });

    expect(response.status).toBe(400);
  });

  // ============================================================
  // LOGIN BEFORE VERIFICATION
  // ============================================================

  it('should reject login before email verification', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/user/login')
      .send({
        email: testUser.email,
        password: testUser.password,
      });

    expect(response.status).toBe(401);
  });

  // ============================================================
  // WRONG PASSWORD
  // ============================================================

  it('should reject login with wrong password', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/user/login')
      .send({
        email: testUser.email,
        password: 'WrongPassword123!',
      });

    expect(response.status).toBe(401);
  });

  // ============================================================
  // VERIFY EMAIL → LOGIN
  // ============================================================

  it('should verify email and login successfully', async () => {
    const verifyResponse = await request(app.getHttpServer())
      .patch('/api/v1/user/verify')
      .send({
        email: testUser.email,
        userOtp: otp,
      });

    expect(verifyResponse.status).toBe(200);

    expect(verifyResponse.body.message).toBe(
      'Email verified successfully. You can now log in.',
    );

    const loginResponse = await request(app.getHttpServer())
      .post('/api/v1/user/login')
      .send({
        email: testUser.email,
        password: testUser.password,
      });

    expect(loginResponse.status).toBe(200);

    expect(loginResponse.body.message).toBe('Login successful');

    expect(loginResponse.body.user).toBeDefined();
    expect(loginResponse.body.user.email).toBe(testUser.email);

    expect(loginResponse.body.access_token).toBeDefined();
    expect(loginResponse.body.refresh_token).toBeDefined();

    accessToken = loginResponse.body.access_token;
    refreshToken = loginResponse.body.refresh_token;
  });

  // ============================================================
  // REFRESH TOKEN
  // ============================================================

  it('should refresh access token', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/user/refresh-token')
      .send({
        refresh_token: refreshToken,
      });

    expect(response.status).toBe(200);

    expect(response.body.message).toBe('Tokens refreshed');

    expect(response.body.access_token).toBeDefined();
    expect(response.body.refresh_token).toBeDefined();

    accessToken = response.body.access_token;
    refreshToken = response.body.refresh_token;
  });

  // ============================================================
  // LOGOUT
  // ============================================================

  it('should logout successfully', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/user/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        refresh_token: refreshToken,
      });

    expect(response.status).toBe(200);

    expect(response.body.message).toBe('Logged out successfully');
  });

  // ============================================================
  // GOOGLE LOGIN
  // ============================================================

  describe('Google Login', () => {
    let verifyIdTokenSpy: jest.SpiedFunction<
      OAuth2Client['verifyIdToken']
    >;

    const buildGooglePayload = (
      overrides: Partial<{
        sub: string;
        email: string;
        email_verified: boolean;
        given_name: string;
        family_name: string;
        name: string;
        picture: string;
      }> = {},
    ) => ({
      getPayload: () => ({
        sub: `google-${Date.now()}`,
        email: `google-${Date.now()}@example.com`,
        email_verified: true,
        given_name: 'Google',
        family_name: 'Tester',
        name: 'Google Tester',
        picture: 'https://example.com/avatar.jpg',
        ...overrides,
      }),
    });

    beforeEach(async () => {
      /**
       * The application's short throttler allows
       * 3 requests per 1 second.
       *
       * Wait 2 seconds before every Google test so
       * the throttling window has completely reset.
       */
      await wait(2000);

      verifyIdTokenSpy = jest
        .spyOn(OAuth2Client.prototype, 'verifyIdToken')
        .mockResolvedValue(
          buildGooglePayload() as Awaited<
            ReturnType<OAuth2Client['verifyIdToken']>
          >,
        );
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    // ----------------------------------------------------------
    // CREATE NEW GOOGLE USER
    // ----------------------------------------------------------

    it('should create a new user from a valid Google token', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/v1/user/google')
        .send({
          id_token: 'valid-google-token',
        });

      expect(response.status).toBe(200);

      expect(response.body.message).toBe('Login successful');
      expect(response.body.user).toBeDefined();
      expect(response.body.user.email).toContain('@example.com');
      expect(response.body.user.first_name).toBe('Google');

      expect(response.body.access_token).toBeDefined();
      expect(response.body.refresh_token).toBeDefined();

      expect(verifyIdTokenSpy).toHaveBeenCalledTimes(1);

      const createdUser = await prisma.user.findUnique({
        where: {
          email: response.body.user.email,
        },
      });

      expect(createdUser).toBeDefined();
      expect(createdUser?.google_id).toBeDefined();
      expect(createdUser?.is_verified).toBe(true);

      if (createdUser) {
        await prisma.refreshToken.deleteMany({
          where: {
            user_id: createdUser.id,
          },
        });

        await prisma.user.delete({
          where: {
            id: createdUser.id,
          },
        });
      }
    });

    // ----------------------------------------------------------
    // LINK GOOGLE TO EXISTING EMAIL ACCOUNT
    // ----------------------------------------------------------

    it('should link Google to an existing account with the same email', async () => {
      const email =
        `existing-google-${Date.now()}@example.com`;

      const passwordHash = await bcrypt.hash(
        'Password123!',
        12,
      );

      const existingUser = await prisma.user.create({
        data: {
          first_name: 'Existing',
          last_name: 'User',
          email,
          password_hash: passwordHash,
          is_verified: true,
          status: 'active',
          terms_accepted: true,
        },
      });

      verifyIdTokenSpy.mockResolvedValue(
        buildGooglePayload({
          sub: `google-existing-${Date.now()}`,
          email,
          given_name: 'Google',
          family_name: 'User',
          name: 'Google User',
          picture: 'https://example.com/google-avatar.jpg',
        }) as Awaited<
          ReturnType<OAuth2Client['verifyIdToken']>
        >,
      );

      const response = await request(app.getHttpServer())
        .post('/api/v1/user/google')
        .send({
          id_token: 'valid-google-token',
        });

      expect(response.status).toBe(200);

      expect(response.body.message).toBe('Login successful');
      expect(response.body.user.email).toBe(email);

      const updatedUser = await prisma.user.findUnique({
        where: {
          id: existingUser.id,
        },
      });

      expect(updatedUser?.google_id).toBeDefined();
      expect(updatedUser?.is_verified).toBe(true);

      await prisma.refreshToken.deleteMany({
        where: {
          user_id: existingUser.id,
        },
      });

      await prisma.user.delete({
        where: {
          id: existingUser.id,
        },
      });
    });

    // ----------------------------------------------------------
    // LOGIN EXISTING GOOGLE USER
    // ----------------------------------------------------------

    it('should login an existing Google user', async () => {
      const email =
        `existing-google-user-${Date.now()}@example.com`;

      const googleId =
        `google-existing-user-${Date.now()}`;

      const passwordHash = await bcrypt.hash(
        'Password123!',
        12,
      );

      const existingUser = await prisma.user.create({
        data: {
          first_name: 'Google',
          last_name: 'Existing',
          email,
          password_hash: passwordHash,
          google_id: googleId,
          is_verified: true,
          status: 'active',
          terms_accepted: true,
        },
      });

      verifyIdTokenSpy.mockResolvedValue(
        buildGooglePayload({
          sub: googleId,
          email,
          given_name: 'Google',
          family_name: 'Existing',
          name: 'Google Existing',
          picture: 'https://example.com/avatar.jpg',
        }) as Awaited<
          ReturnType<OAuth2Client['verifyIdToken']>
        >,
      );

      const response = await request(app.getHttpServer())
        .post('/api/v1/user/google')
        .send({
          id_token: 'valid-google-token',
        });

      expect(response.status).toBe(200);

      expect(response.body.message).toBe('Login successful');
      expect(response.body.user.email).toBe(email);
      expect(response.body.access_token).toBeDefined();
      expect(response.body.refresh_token).toBeDefined();

      await prisma.refreshToken.deleteMany({
        where: {
          user_id: existingUser.id,
        },
      });

      await prisma.user.delete({
        where: {
          id: existingUser.id,
        },
      });
    });

    // ----------------------------------------------------------
    // INVALID GOOGLE TOKEN
    // ----------------------------------------------------------

    it('should reject an invalid Google token', async () => {
      verifyIdTokenSpy.mockRejectedValue(
        new Error('Invalid Google token'),
      );

      const response = await request(app.getHttpServer())
        .post('/api/v1/user/google')
        .send({
          id_token: 'invalid-google-token',
        });

      expect(response.status).toBe(401);

      expect(response.body.message).toBe(
        'Invalid Google token',
      );
    });

    // ----------------------------------------------------------
    // UNVERIFIED GOOGLE EMAIL
    // ----------------------------------------------------------

    it('should reject a Google account with an unverified email', async () => {
      verifyIdTokenSpy.mockResolvedValue(
        buildGooglePayload({
          sub: `google-unverified-${Date.now()}`,
          email: `unverified-${Date.now()}@example.com`,
          email_verified: false,
          given_name: 'Unverified',
          family_name: 'Google',
          name: 'Unverified Google',
        }) as Awaited<
          ReturnType<OAuth2Client['verifyIdToken']>
        >,
      );

      const response = await request(app.getHttpServer())
        .post('/api/v1/user/google')
        .send({
          id_token: 'unverified-google-token',
        });

      expect(response.status).toBe(401);

      expect(response.body.message).toBe(
        'Google email is not verified',
      );
    });

    // ----------------------------------------------------------
    // SUSPENDED GOOGLE USER
    // ----------------------------------------------------------

    it('should reject a suspended Google user', async () => {
      const email =
        `suspended-google-${Date.now()}@example.com`;

      const googleId = `google-suspended-${Date.now()}`;

      const passwordHash = await bcrypt.hash(
        'Password123!',
        12,
      );

      const suspendedUser = await prisma.user.create({
        data: {
          first_name: 'Suspended',
          last_name: 'Google',
          email,
          password_hash: passwordHash,
          google_id: googleId,
          is_verified: true,
          status: 'suspended',
          terms_accepted: true,
        },
      });

      verifyIdTokenSpy.mockResolvedValue(
        buildGooglePayload({
          sub: googleId,
          email,
          given_name: 'Suspended',
          family_name: 'Google',
          name: 'Suspended Google',
        }) as Awaited<
          ReturnType<OAuth2Client['verifyIdToken']>
        >,
      );

      const response = await request(app.getHttpServer())
        .post('/api/v1/user/google')
        .send({
          id_token: 'suspended-google-token',
        });

      expect(response.status).toBe(401);

      expect(response.body.message).toBe(
        'Your account has been suspended',
      );

      await prisma.refreshToken.deleteMany({
        where: {
          user_id: suspendedUser.id,
        },
      });

      await prisma.user.delete({
        where: {
          id: suspendedUser.id,
        },
      });
    });
  });
});