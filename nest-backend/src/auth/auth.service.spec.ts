import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';

import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { SmsService } from '../sms/sms.service';
import { OtpDeliveryMethod } from './dto/otp-delivery-method.enum';
import { SignupRole } from './dto/signup-role.enum';

describe('AuthService - Unit Tests', () => {
  let authService: AuthService;

  let prisma: {
    user: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    refreshToken: {
      create: jest.Mock;
      findFirst: jest.Mock;
      delete: jest.Mock;
      deleteMany: jest.Mock;
    };
  };

  let jwtService: {
    signAsync: jest.Mock;
    verifyAsync: jest.Mock;
  };

  let configService: {
    get: jest.Mock;
  };

  let mailService: {
    sendOtp: jest.Mock;
    sendWelcome: jest.Mock;
    sendForgotPasswordOtp: jest.Mock;
  };

  let smsService: {
    sendOtp: jest.Mock;
    checkOtp: jest.Mock;
  };

  const mockUser = {
    id: 'user-123',
    first_name: 'Michael',
    last_name: 'Agwogie',
    email: 'michael@example.com',
    phone: '+2348012345678',
    password_hash: '',
    role: 'user',
    avatar: null,
    google_id: null,
    is_verified: true,
    phone_verified: false,
    status: 'active',
    terms_accepted: true,
    user_otp: null,
    otp_expires: null,
  };

  const hashOtp = (otp: string): string =>
    crypto.createHash('sha256').update(otp).digest('hex');

  const mockConfigValues: Record<string, string> = {
    'google.clientId': 'test-google-client-id',
    'jwt.secret': 'test-access-secret',
    'jwt.refreshSecret': 'test-refresh-secret',
    'jwt.expiresIn': '15m',
    'jwt.refreshExpiresIn': '7d',
    // Tests exercise the SMTP path so the code is validated against
    // the hash stored on the user record (rather than delegated to
    // Twilio, which the mock SMS service wouldn't reflect anyway).
    'otp.emailProvider': 'smtp',
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      refreshToken: {
        create: jest.fn(),
        findFirst: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
    };

    jwtService = {
      signAsync: jest.fn(),
      verifyAsync: jest.fn(),
    };

    configService = {
      get: jest.fn((key: string) => mockConfigValues[key]),
    };

    mailService = {
      sendOtp: jest.fn().mockResolvedValue(undefined),
      sendWelcome: jest.fn().mockResolvedValue(undefined),
      sendForgotPasswordOtp: jest.fn().mockResolvedValue(undefined),
    };

    smsService = {
      sendOtp: jest.fn().mockResolvedValue(undefined),
      checkOtp: jest.fn().mockResolvedValue(true),
    };

    prisma.refreshToken.create.mockResolvedValue({
      id: 'refresh-123',
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: JwtService,
          useValue: jwtService,
        },
        {
          provide: ConfigService,
          useValue: configService,
        },
        {
          provide: MailService,
          useValue: mailService,
        },
        {
          provide: SmsService,
          useValue: smsService,
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);

    jest.clearAllMocks();

    // Re-establish the refresh-token create mock after clearAllMocks,
    // because the mock reset happens after module compilation.
    prisma.refreshToken.create.mockResolvedValue({
      id: 'refresh-123',
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ============================================================
  // BASIC SETUP
  // ============================================================

  describe('service creation', () => {
    it('should be defined', () => {
      expect(authService).toBeDefined();
    });
  });

  // ============================================================
  // REGISTER
  // ============================================================

  describe('register()', () => {
    const registerDto = {
      first_name: 'Michael',
      last_name: 'Agwogie',
      email: 'Michael@Example.com',
      phone: '+2348012345678',
      password: 'Password123!',
      terms_accepted: true,
      role: SignupRole.LANDLORD,
    };

    it('should register a new user and send an email OTP', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      prisma.user.create.mockImplementation(async ({ data }) => ({
        ...mockUser,
        ...data,
        id: 'new-user-123',
        is_verified: false,
      }));

      const result = await authService.register(registerDto);

      expect(prisma.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ role: 'landlord' }),
      });

      expect(prisma.user.findUnique).toHaveBeenCalledTimes(2);

      expect(prisma.user.create).toHaveBeenCalledTimes(1);
      expect(mailService.sendOtp).toHaveBeenCalledTimes(1);

      expect(result.message).toBe(
        'Registration successful. Check your email for the OTP.',
      );

      expect(result.email).toBe('michael@example.com');

      expect(result.user.first_name).toBe('Michael');
      expect(result.user.last_name).toBe('Agwogie');
      expect(result.user.role).toBe('landlord');
    });

    it('should reject registration when terms are not accepted', async () => {
      await expect(
        authService.register({
          ...registerDto,
          terms_accepted: false,
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'You must accept the terms and conditions',
        ),
      );

      expect(prisma.user.findUnique).not.toHaveBeenCalled();
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('should reject duplicate email', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(mockUser);

      await expect(
        authService.register(registerDto),
      ).rejects.toThrow(
        new ConflictException('Email already in use'),
      );

      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(mailService.sendOtp).not.toHaveBeenCalled();
    });

    it('should reject duplicate phone number', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(mockUser);

      await expect(
        authService.register(registerDto),
      ).rejects.toThrow(
        new ConflictException('Phone number already in use'),
      );

      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('should use SMS when delivery_method is SMS', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      prisma.user.create.mockImplementation(async ({ data }) => ({
        ...mockUser,
        ...data,
        id: 'sms-user-123',
        role: 'user',
        is_verified: false,
      }));

      const result = await authService.register({
        ...registerDto,
        delivery_method: OtpDeliveryMethod.SMS,
      });

      // The service passes the channel ('sms') as a second argument so
      // the SMS service knows which template/flow to use.
      expect(smsService.sendOtp).toHaveBeenCalledWith(
        '+2348012345678',
        'sms',
      );

      expect(mailService.sendOtp).not.toHaveBeenCalled();

      expect(result.message).toBe(
        'Registration successful. Check your phone for the OTP.',
      );
    });
  });

  // ============================================================
  // VERIFY EMAIL
  // ============================================================

  describe('verifyEmail()', () => {
    it('should verify a valid email OTP', async () => {
      const rawOtp = '123456';
      const otpHash = hashOtp(rawOtp);

      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        is_verified: false,
        user_otp: otpHash,
        otp_expires: new Date(Date.now() + 10 * 60 * 1000),
      });

      prisma.user.update.mockResolvedValue({
        ...mockUser,
        is_verified: true,
      });

      const result = await authService.verifyEmail({
        email: 'Michael@Example.com',
        userOtp: rawOtp,
      });

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockUser.id },
          data: expect.objectContaining({
            is_verified: true,
            status: 'active',
            user_otp: null,
            otp_expires: null,
          }),
        }),
      );

      expect(mailService.sendWelcome).toHaveBeenCalledWith(
        mockUser.email,
        mockUser.first_name,
      );

      expect(result).toEqual({
        message: 'Email verified successfully. You can now log in.',
      });
    });

    it('should reject an invalid OTP', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        is_verified: false,
        user_otp: 'some-other-hash',
        otp_expires: new Date(Date.now() + 10 * 60 * 1000),
      });

      await expect(
        authService.verifyEmail({
          email: mockUser.email,
          userOtp: '123456',
        }),
      ).rejects.toThrow(new BadRequestException('Invalid OTP'));

      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('should reject an expired OTP', async () => {
      const rawOtp = '123456';
      const otpHash = hashOtp(rawOtp);

      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        is_verified: false,
        user_otp: otpHash,
        otp_expires: new Date(Date.now() - 1000),
      });

      await expect(
        authService.verifyEmail({
          email: mockUser.email,
          userOtp: rawOtp,
        }),
      ).rejects.toThrow(
        new BadRequestException('OTP has expired'),
      );
    });
  });

  // ============================================================
  // LOGIN
  // ============================================================

  describe('login()', () => {
    it('should login a verified user and return tokens', async () => {
      const passwordHash = await bcrypt.hash('Password123!', 12);

      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        password_hash: passwordHash,
        is_verified: true,
        status: 'active',
      });

      jwtService.signAsync
        .mockResolvedValueOnce('access-token')
        .mockResolvedValueOnce('refresh-token');

      const result = await authService.login({
        email: 'Michael@Example.com',
        password: 'Password123!',
      });

      expect(result.message).toBe('Login successful');
      expect(result.user.email).toBe(mockUser.email);
      expect(result.access_token).toBe('access-token');
      expect(result.refresh_token).toBe('refresh-token');

      expect(jwtService.signAsync).toHaveBeenCalledTimes(2);
      expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
    });

    it('should reject an unknown email', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        authService.login({
          email: 'unknown@example.com',
          password: 'Password123!',
        }),
      ).rejects.toThrow(
        new UnauthorizedException('Invalid credentials'),
      );
    });

    it('should reject an incorrect password', async () => {
      const passwordHash = await bcrypt.hash(
        'CorrectPassword123!',
        12,
      );

      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        password_hash: passwordHash,
      });

      await expect(
        authService.login({
          email: mockUser.email,
          password: 'WrongPassword123!',
        }),
      ).rejects.toThrow(
        new UnauthorizedException('Invalid credentials'),
      );

      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });

    it('should reject an unverified user', async () => {
      const passwordHash = await bcrypt.hash('Password123!', 12);

      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        password_hash: passwordHash,
        is_verified: false,
        phone_verified: false,
      });

      await expect(
        authService.login({
          email: mockUser.email,
          password: 'Password123!',
        }),
      ).rejects.toThrow(
        new UnauthorizedException(
          'Please verify your email or phone number before logging in',
        ),
      );
    });

    it('should reject a suspended user', async () => {
      const passwordHash = await bcrypt.hash('Password123!', 12);

      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        password_hash: passwordHash,
        is_verified: true,
        status: 'suspended',
      });

      await expect(
        authService.login({
          email: mockUser.email,
          password: 'Password123!',
        }),
      ).rejects.toThrow(
        new UnauthorizedException(
          'Your account has been suspended',
        ),
      );
    });

    it('should reject a deleted user', async () => {
      const passwordHash = await bcrypt.hash('Password123!', 12);

      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        password_hash: passwordHash,
        is_verified: true,
        status: 'active',
        is_deleted: true,
      });

      await expect(
        authService.login({
          email: mockUser.email,
          password: 'Password123!',
        }),
      ).rejects.toThrow(new UnauthorizedException('Invalid credentials'));

      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // GOOGLE LOGIN
  // ============================================================

  describe('googleLogin()', () => {
    const googlePayload = {
      sub: 'google-user-123',
      email: 'GoogleUser@Example.com',
      email_verified: true,
      given_name: 'Google',
      family_name: 'User',
      name: 'Google User',
      picture: 'https://example.com/avatar.jpg',
    };

    let verifyIdTokenSpy: jest.SpyInstance;

    beforeEach(() => {
      verifyIdTokenSpy = jest
        .spyOn(OAuth2Client.prototype, 'verifyIdToken')
        .mockResolvedValue({
          getPayload: () => googlePayload,
        } as Awaited<ReturnType<OAuth2Client['verifyIdToken']>>);
    });

    it('should create a new user when Google account does not exist', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null);

      prisma.user.create.mockImplementation(async ({ data }) => ({
        ...mockUser,
        ...data,
        id: 'google-new-user',
        role: 'user',
        status: 'active',
        is_verified: true,
      }));

      jwtService.signAsync
        .mockResolvedValueOnce('google-access-token')
        .mockResolvedValueOnce('google-refresh-token');

      const result = await authService.googleLogin({
        id_token: 'fake-google-id-token',
      });

      expect(verifyIdTokenSpy).toHaveBeenCalledWith({
        idToken: 'fake-google-id-token',
        audience: 'test-google-client-id',
      });

      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'googleuser@example.com',
            google_id: 'google-user-123',
            first_name: 'Google',
            last_name: 'User',
            is_verified: true,
            status: 'active',
            terms_accepted: true,
          }),
        }),
      );

      expect(result.message).toBe('Login successful');
      expect(result.user.email).toBe('googleuser@example.com');

      expect(result.access_token).toBe('google-access-token');
      expect(result.refresh_token).toBe('google-refresh-token');
    });

    it('should login an existing Google user', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        ...mockUser,
        google_id: 'google-user-123',
        email: 'googleuser@example.com',
      });

      jwtService.signAsync
        .mockResolvedValueOnce('access-token')
        .mockResolvedValueOnce('refresh-token');

      const result = await authService.googleLogin({
        id_token: 'valid-google-token',
      });

      expect(prisma.user.findUnique).toHaveBeenCalledTimes(1);

      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();

      expect(result.message).toBe('Login successful');
      expect(result.user.email).toBe('googleuser@example.com');
    });

    it('should link Google to an existing email account', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          ...mockUser,
          email: 'googleuser@example.com',
          google_id: null,
          avatar: null,
        });

      prisma.user.update.mockResolvedValue({
        ...mockUser,
        email: 'googleuser@example.com',
        google_id: 'google-user-123',
        is_verified: true,
        avatar: 'https://example.com/avatar.jpg',
      });

      jwtService.signAsync
        .mockResolvedValueOnce('access-token')
        .mockResolvedValueOnce('refresh-token');

      const result = await authService.googleLogin({
        id_token: 'valid-google-token',
      });

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            google_id: 'google-user-123',
            is_verified: true,
            avatar: 'https://example.com/avatar.jpg',
          }),
        }),
      );

      expect(prisma.user.create).not.toHaveBeenCalled();
      expect(result.message).toBe('Login successful');
    });

    it('should reject an invalid Google token', async () => {
      verifyIdTokenSpy.mockRejectedValue(new Error('Invalid token'));

      await expect(
        authService.googleLogin({
          id_token: 'invalid-token',
        }),
      ).rejects.toThrow(
        new UnauthorizedException('Invalid Google token'),
      );

      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('should reject an unverified Google email', async () => {
      verifyIdTokenSpy.mockResolvedValue({
        getPayload: () => ({
          ...googlePayload,
          email_verified: false,
        }),
      } as Awaited<ReturnType<OAuth2Client['verifyIdToken']>>);

      await expect(
        authService.googleLogin({
          id_token: 'valid-token',
        }),
      ).rejects.toThrow(
        new UnauthorizedException('Google email is not verified'),
      );

      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('should reject a Google token without sub or email', async () => {
      verifyIdTokenSpy.mockResolvedValue({
        getPayload: () => ({
          sub: 'google-user-123',
          email: undefined,
          email_verified: true,
        }),
      } as Awaited<ReturnType<OAuth2Client['verifyIdToken']>>);

      await expect(
        authService.googleLogin({
          id_token: 'valid-token',
        }),
      ).rejects.toThrow(
        new UnauthorizedException('Invalid Google token'),
      );
    });

    it('should reject a suspended Google account', async () => {
      prisma.user.findUnique.mockResolvedValueOnce({
        ...mockUser,
        google_id: 'google-user-123',
        status: 'suspended',
      });

      await expect(
        authService.googleLogin({
          id_token: 'valid-token',
        }),
      ).rejects.toThrow(
        new UnauthorizedException(
          'Your account has been suspended',
        ),
      );

      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });

    it('should return service unavailable when Google login is not configured', async () => {
      configService.get.mockImplementation((key: string) => {
        if (key === 'google.clientId') {
          return undefined;
        }

        return mockConfigValues[key];
      });

      await expect(
        authService.googleLogin({
          id_token: 'some-token',
        }),
      ).rejects.toThrow(
        new ServiceUnavailableException(
          'Google login is not configured',
        ),
      );
    });
  });

  // ============================================================
  // RESEND OTP
  // ============================================================

  describe('resendOtp()', () => {
    it('should resend email OTP', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        is_verified: false,
      });

      prisma.user.update.mockResolvedValue(mockUser);

      const result = await authService.resendOtp({
        email: mockUser.email,
      });

      expect(prisma.user.update).toHaveBeenCalledTimes(1);
      expect(mailService.sendOtp).toHaveBeenCalledTimes(1);

      expect(result.message).toBe(
        'OTP resent successfully. Check your email.',
      );
    });

    it('should resend SMS OTP', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        is_verified: false,
      });

      const result = await authService.resendOtp({
        email: mockUser.email,
        delivery_method: OtpDeliveryMethod.SMS,
      });

      // Same as register(): the channel is passed as the second arg.
      expect(smsService.sendOtp).toHaveBeenCalledWith(
        mockUser.phone,
        'sms',
      );

      expect(mailService.sendOtp).not.toHaveBeenCalled();

      expect(result.message).toBe(
        'OTP resent successfully. Check your phone.',
      );
    });

    it('should reject resend when user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        authService.resendOtp({
          email: mockUser.email,
        }),
      ).rejects.toThrow(new NotFoundException('User not found'));
    });

    it('should reject resend for an already verified user', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        is_verified: true,
      });

      await expect(
        authService.resendOtp({
          email: mockUser.email,
        }),
      ).rejects.toThrow(
        new BadRequestException('Email already verified'),
      );
    });
  });

  // ============================================================
  // FORGOT PASSWORD
  // ============================================================

  describe('forgotPassword()', () => {
    it('should send password-reset email OTP for an existing user', async () => {
      prisma.user.findUnique.mockResolvedValue(mockUser);
      prisma.user.update.mockResolvedValue(mockUser);

      const result = await authService.forgotPassword({
        email: mockUser.email,
      });

      expect(prisma.user.update).toHaveBeenCalledTimes(1);
      expect(mailService.sendForgotPasswordOtp).toHaveBeenCalledTimes(1);

      expect(result).toEqual({
        message: 'If that email exists, an OTP has been sent.',
      });
    });

    it('should return the generic response when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const result = await authService.forgotPassword({
        email: 'doesnotexist@example.com',
      });

      expect(result).toEqual({
        message: 'If that email exists, an OTP has been sent.',
      });

      expect(mailService.sendForgotPasswordOtp).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // VERIFY USER OTP
  // ============================================================

  describe('verifyUserOtp()', () => {
    it('should verify a valid password-reset OTP', async () => {
      const rawOtp = '123456';
      const otpHash = hashOtp(rawOtp);

      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        user_otp: otpHash,
        otp_expires: new Date(Date.now() + 10 * 60 * 1000),
      });

      const result = await authService.verifyUserOtp({
        email: mockUser.email,
        userOtp: rawOtp,
      });

      expect(result).toEqual({
        message: 'OTP verified. You may now reset your password.',
      });
    });

    it('should reject an invalid password-reset OTP', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        user_otp: 'wrong-hash',
        otp_expires: new Date(Date.now() + 10 * 60 * 1000),
      });

      await expect(
        authService.verifyUserOtp({
          email: mockUser.email,
          userOtp: '123456',
        }),
      ).rejects.toThrow(new BadRequestException('Invalid OTP'));
    });

    it('should reject an expired password-reset OTP', async () => {
      const rawOtp = '123456';
      const otpHash = hashOtp(rawOtp);

      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        user_otp: otpHash,
        otp_expires: new Date(Date.now() - 1000),
      });

      await expect(
        authService.verifyUserOtp({
          email: mockUser.email,
          userOtp: rawOtp,
        }),
      ).rejects.toThrow(
        new BadRequestException('OTP has expired'),
      );
    });
  });

  // ============================================================
  // RESET PASSWORD
  // ============================================================

  describe('resetPassword()', () => {
    it('should reset password with a valid OTP', async () => {
      const rawOtp = '123456';
      const otpHash = hashOtp(rawOtp);

      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        user_otp: otpHash,
        otp_expires: new Date(Date.now() + 10 * 60 * 1000),
      });

      prisma.user.update.mockResolvedValue(mockUser);

      const result = await authService.resetPassword({
        email: mockUser.email,
        userOtp: rawOtp,
        password: 'NewPassword123!',
      });

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockUser.id },
          data: expect.objectContaining({
            user_otp: null,
            otp_expires: null,
          }),
        }),
      );

      expect(result).toEqual({
        message: 'Password reset successfully. You can now log in.',
      });
    });

    it('should reject password reset with an invalid OTP', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        user_otp: 'wrong-hash',
        otp_expires: new Date(Date.now() + 10 * 60 * 1000),
      });

      await expect(
        authService.resetPassword({
          email: mockUser.email,
          userOtp: '123456',
          password: 'NewPassword123!',
        }),
      ).rejects.toThrow(new BadRequestException('Invalid OTP'));

      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('should reject password reset with an expired OTP', async () => {
      const rawOtp = '123456';
      const otpHash = hashOtp(rawOtp);

      prisma.user.findUnique.mockResolvedValue({
        ...mockUser,
        user_otp: otpHash,
        otp_expires: new Date(Date.now() - 1000),
      });

      await expect(
        authService.resetPassword({
          email: mockUser.email,
          userOtp: rawOtp,
          password: 'NewPassword123!',
        }),
      ).rejects.toThrow(
        new BadRequestException('OTP has expired'),
      );

      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // PHONE OTP
  // ============================================================

  describe('verifyPhoneOtp()', () => {
    it('should verify a valid phone OTP', async () => {
      prisma.user.findFirst.mockResolvedValue({
        ...mockUser,
        phone_verified: false,
      });

      prisma.user.update.mockResolvedValue({
        ...mockUser,
        phone_verified: true,
      });

      smsService.checkOtp.mockResolvedValue(true);

      const result = await authService.verifyPhoneOtp({
        phone: mockUser.phone,
        code: '123456',
      });

      expect(smsService.checkOtp).toHaveBeenCalledWith(
        mockUser.phone,
        '123456',
      );

      // The service sets status: 'active' alongside phone_verified.
      // Nesting objectContaining inside data lets the extra field
      // through without failing the match.
      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: mockUser.id },
          data: expect.objectContaining({
            phone_verified: true,
          }),
        }),
      );

      expect(result).toEqual({
        message: 'Phone verified successfully. You can now log in.',
      });
    });

    it('should reject an invalid phone OTP', async () => {
      prisma.user.findFirst.mockResolvedValue({
        ...mockUser,
        phone_verified: false,
      });

      smsService.checkOtp.mockResolvedValue(false);

      await expect(
        authService.verifyPhoneOtp({
          phone: mockUser.phone,
          code: 'wrong-code',
        }),
      ).rejects.toThrow(
        new BadRequestException('Invalid or expired OTP'),
      );

      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('sendPhoneVerificationOtp()', () => {
    it('should send a phone OTP for an unverified phone', async () => {
      prisma.user.findUnique.mockResolvedValue({
        phone: mockUser.phone,
        phone_verified: false,
      });

      const result = await authService.sendPhoneVerificationOtp(mockUser.id);

      expect(smsService.sendOtp).toHaveBeenCalledWith(mockUser.phone, 'sms');
      expect(result).toEqual({
        message: 'Phone verification OTP sent successfully. Check your phone.',
      });
    });

    it('should reject sending when the phone is already verified', async () => {
      prisma.user.findUnique.mockResolvedValue({
        phone: mockUser.phone,
        phone_verified: true,
      });

      await expect(
        authService.sendPhoneVerificationOtp(mockUser.id),
      ).rejects.toThrow(new BadRequestException('Phone already verified'));

      expect(smsService.sendOtp).not.toHaveBeenCalled();
    });

    it('should reject sending when no phone is set', async () => {
      prisma.user.findUnique.mockResolvedValue({
        phone: null,
        phone_verified: false,
      });

      await expect(
        authService.sendPhoneVerificationOtp(mockUser.id),
      ).rejects.toThrow(
        new BadRequestException('No phone number is set on this account.'),
      );

      expect(smsService.sendOtp).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // RESET PASSWORD VIA PHONE
  // ============================================================

  describe('resetPasswordPhone()', () => {
    it('should reset password using a valid phone OTP', async () => {
      prisma.user.findFirst.mockResolvedValue(mockUser);
      smsService.checkOtp.mockResolvedValue(true);
      prisma.user.update.mockResolvedValue(mockUser);

      const result = await authService.resetPasswordPhone({
        phone: mockUser.phone,
        code: '123456',
        password: 'NewPassword123!',
      });

      expect(smsService.checkOtp).toHaveBeenCalledWith(
        mockUser.phone,
        '123456',
      );

      expect(prisma.user.update).toHaveBeenCalledTimes(1);

      expect(result).toEqual({
        message: 'Password reset successfully. You can now log in.',
      });
    });

    it('should reject password reset using an invalid phone OTP', async () => {
      prisma.user.findFirst.mockResolvedValue(mockUser);
      smsService.checkOtp.mockResolvedValue(false);

      await expect(
        authService.resetPasswordPhone({
          phone: mockUser.phone,
          code: 'wrong-code',
          password: 'NewPassword123!',
        }),
      ).rejects.toThrow(
        new BadRequestException('Invalid or expired OTP'),
      );

      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // REFRESH TOKEN
  // ============================================================

  describe('refreshToken()', () => {
    it('should refresh valid tokens', async () => {
      jwtService.verifyAsync.mockResolvedValue({
        sub: mockUser.id,
      });

      prisma.refreshToken.findFirst.mockResolvedValue({
        id: 'stored-refresh-token',
        user_id: mockUser.id,
        token_hash: 'hash',
        expires_at: new Date(Date.now() + 10 * 60 * 1000),
        user: mockUser,
      });

      prisma.refreshToken.delete.mockResolvedValue({});

      jwtService.signAsync
        .mockResolvedValueOnce('new-access-token')
        .mockResolvedValueOnce('new-refresh-token');

      const result = await authService.refreshToken('old-refresh-token');

      expect(jwtService.verifyAsync).toHaveBeenCalledWith(
        'old-refresh-token',
        {
          secret: 'test-refresh-secret',
        },
      );

      expect(prisma.refreshToken.findFirst).toHaveBeenCalledTimes(1);

      expect(prisma.refreshToken.delete).toHaveBeenCalledWith({
        where: {
          id: 'stored-refresh-token',
        },
      });

      expect(result).toEqual({
        message: 'Tokens refreshed',
        access_token: 'new-access-token',
        refresh_token: 'new-refresh-token',
      });
    });

    it('should reject a refresh token belonging to a deleted user', async () => {
      jwtService.verifyAsync.mockResolvedValue({ sub: mockUser.id });

      prisma.refreshToken.findFirst.mockResolvedValue({
        id: 'stored-refresh-token',
        user_id: mockUser.id,
        token_hash: 'hash',
        expires_at: new Date(Date.now() + 10 * 60 * 1000),
        user: { ...mockUser, is_deleted: true, status: 'suspended' },
      });

      await expect(
        authService.refreshToken('old-refresh-token'),
      ).rejects.toThrow(new UnauthorizedException('Invalid refresh token'));

      expect(prisma.refreshToken.delete).not.toHaveBeenCalled();
      expect(jwtService.signAsync).not.toHaveBeenCalled();
    });

    it('should reject an invalid refresh token', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('Invalid JWT'));

      await expect(
        authService.refreshToken('invalid-refresh-token'),
      ).rejects.toThrow(
        new UnauthorizedException('Invalid refresh token'),
      );

      expect(prisma.refreshToken.findFirst).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // LOGOUT
  // ============================================================

  describe('logout()', () => {
    it('should delete the stored refresh token', async () => {
      prisma.refreshToken.deleteMany.mockResolvedValue({
        count: 1,
      });

      const result = await authService.logout(
        mockUser.id,
        'refresh-token',
      );

      expect(prisma.refreshToken.deleteMany).toHaveBeenCalledTimes(1);

      expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            user_id: mockUser.id,
          }),
        }),
      );

      expect(result).toEqual({
        message: 'Logged out successfully',
      });
    });
  });
});
