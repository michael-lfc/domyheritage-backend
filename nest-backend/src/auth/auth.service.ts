// src/auth/auth.service.ts
import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  NotFoundException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { SmsService } from '../sms/sms.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ResetPasswordPhoneDto } from './dto/reset-password-phone.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { OtpDeliveryMethod } from './dto/otp-delivery-method.enum';
import { VerifyPhoneOtpDto } from './dto/verify-phone-otp.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';

@Injectable()
export class AuthService {
  private readonly googleClient: OAuth2Client;

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private config: ConfigService,
    private mail: MailService,
    private sms: SmsService,
  ) {
    this.googleClient = new OAuth2Client(
      this.config.get<string>('google.clientId'),
    );
  }

  // ── Generate a 6-digit OTP (used for the SMTP email path) ────
  private generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  // ── Hash a value with SHA-256 (used for refresh tokens) ──
  private hashValue(value: string): string {
    return crypto.createHash('sha256').update(value).digest('hex');
  }

  // ── Parse a jwt-style duration string ('15m', '7d', '1h') into ms ──
  private parseDurationToMs(duration: string, fallbackMs: number): number {
    const match = /^(\d+)\s*(ms|s|m|h|d|w)$/.exec(duration.trim());
    if (!match) {
      return fallbackMs;
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    const unitMs: Record<string, number> = {
      ms: 1,
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
      w: 7 * 24 * 60 * 60 * 1000,
    };

    return value * (unitMs[unit] ?? fallbackMs);
  }

  // ── Sign access + refresh tokens ────────────────────────────
  private async signTokens(
    userId: string,
    email: string,
    role: string,
  ) {
    const accessSecret = this.config.get<string>('jwt.secret') || '';
    const refreshSecret = this.config.get<string>('jwt.refreshSecret') || '';

    const accessExpiresIn = this.config.get<string>('jwt.expiresIn') || '15m';
    const refreshExpiresIn =
      this.config.get<string>('jwt.refreshExpiresIn') || '7d';

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(
        {
          sub: userId,
          email,
          role,
        },
        {
          secret: accessSecret,
          expiresIn: accessExpiresIn as any,
        },
      ),
      this.jwt.signAsync(
        {
          sub: userId,
        },
        {
          secret: refreshSecret,
          expiresIn: refreshExpiresIn as any,
        },
      ),
    ]);

    // Hash and store refresh token
    const tokenHash = this.hashValue(refreshToken);

    // Derive the DB expiry from the same config value used to sign the
    // JWT, instead of a hardcoded 7 days — keeps the stored record in
    // sync with whatever refreshExpiresIn is actually set to.
    const refreshTtlMs = this.parseDurationToMs(
      refreshExpiresIn,
      7 * 24 * 60 * 60 * 1000,
    );
    const expiresAt = new Date(Date.now() + refreshTtlMs);

    await this.prisma.refreshToken.create({
      data: {
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt,
      },
    });

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  }

  // ── Send an email OTP via whichever provider is configured ──
  // Returns the fields to persist on the user record (otp hash +
  // expiry) when using SMTP, or undefined when using Twilio (which
  // holds the code itself — nothing to store locally).
  private async sendEmailOtp(
    email: string,
    firstName: string,
  ): Promise<{ user_otp: string; otp_expires: Date } | undefined> {
    const provider = this.config.get<string>('otp.emailProvider') || 'smtp';

    if (provider === 'twilio') {
      await this.sms.sendOtp(email, 'email');
      return undefined;
    }

    const otp = this.generateOtp();
    const user_otp = this.hashValue(otp);
    const otp_expires = new Date(Date.now() + 10 * 60 * 1000);

    await this.mail.sendOtp(email, firstName, otp);

    return { user_otp, otp_expires };
  }

  // Same as sendEmailOtp, but for the forgot-password email (different
  // template/subject) — same provider branching.
  private async sendForgotPasswordEmailOtp(
    email: string,
    firstName: string,
  ): Promise<{ user_otp: string; otp_expires: Date } | undefined> {
    const provider = this.config.get<string>('otp.emailProvider') || 'smtp';

    if (provider === 'twilio') {
      await this.sms.sendOtp(email, 'email');
      return undefined;
    }

    const otp = this.generateOtp();
    const user_otp = this.hashValue(otp);
    const otp_expires = new Date(Date.now() + 10 * 60 * 1000);

    await this.mail.sendForgotPasswordOtp(email, firstName, otp);

    return { user_otp, otp_expires };
  }

  // ── Check an email OTP against whichever provider is configured ──
  private async checkEmailOtp(
    user: { email: string; user_otp: string | null; otp_expires: Date | null },
    code: string,
  ): Promise<boolean> {
    const provider = this.config.get<string>('otp.emailProvider') || 'smtp';

    if (provider === 'twilio') {
      return this.sms.checkOtp(user.email, code);
    }

    if (!user.user_otp || user.user_otp !== this.hashValue(code)) {
      return false;
    }

    if (!user.otp_expires || user.otp_expires < new Date()) {
      return false;
    }

    return true;
  }

  // ── Validate an SMTP-stored email OTP and throw a precise error ──
  // Distinguishes "wrong code" from "expired code" so the client can
  // give the user a clearer next step. Only used on the SMTP path —
  // Twilio holds and validates codes itself.
  private assertSmtpEmailOtp(
    user: { user_otp: string | null; otp_expires: Date | null },
    code: string,
  ): void {
    if (!user.user_otp || user.user_otp !== this.hashValue(code)) {
      throw new BadRequestException('Invalid OTP');
    }

    if (!user.otp_expires || user.otp_expires < new Date()) {
      throw new BadRequestException('OTP has expired');
    }
  }

  // ── REGISTER ────────────────────────────────────────────────
  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase();

    // Validate terms before touching the database
    if (!dto.terms_accepted) {
      throw new BadRequestException(
        'You must accept the terms and conditions',
      );
    }

    // Check if email already exists
    const existingEmail = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingEmail) {
      throw new ConflictException('Email already in use');
    }

    // Check if phone already exists
    const existingPhone = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });

    if (existingPhone) {
      throw new ConflictException('Phone number already in use');
    }

    // Hash password
    const password_hash = await bcrypt.hash(dto.password, 12);

    const method = dto.delivery_method ?? OtpDeliveryMethod.EMAIL;

    // Create user
    let user;

    try {
      user = await this.prisma.user.create({
        data: {
          first_name: dto.first_name,
          last_name: dto.last_name,
          email,
          phone: dto.phone,
          password_hash,
          terms_accepted: dto.terms_accepted,
          role: dto.role,
        },
      });
    } catch (error: any) {
      // Handle race conditions where another request created the same
      // email or phone simultaneously.
      if (error?.code === 'P2002') {
        if (error.meta?.target?.includes('phone')) {
          throw new ConflictException('Phone number already in use');
        }

        throw new ConflictException('Email already in use');
      }

      throw error;
    }

    // Send OTP via whichever provider is configured for email; SMS
    // always goes through Twilio Verify regardless of that setting.
    try {
      if (method === OtpDeliveryMethod.SMS) {
        await this.sms.sendOtp(user.phone as string, 'sms');
      } else {
        const emailOtpFields = await this.sendEmailOtp(
          user.email,
          user.first_name,
        );

        if (emailOtpFields) {
          await this.prisma.user.update({
            where: { id: user.id },
            data: emailOtpFields,
          });
        }
      }
    } catch (error) {
      console.error(
        `Failed to send registration OTP to ${
          method === OtpDeliveryMethod.SMS ? user.phone : user.email
        }:`,
        error,
      );

      // Remove the newly-created user if OTP delivery fails.
      try {
        await this.prisma.user.delete({
          where: { id: user.id },
        });
      } catch (cleanupError) {
        console.error(
          `Failed to clean up user ${user.id} after OTP failure:`,
          cleanupError,
        );
      }

      throw new ServiceUnavailableException(
        method === OtpDeliveryMethod.SMS
          ? 'Registration could not be completed because the verification SMS could not be sent. Please try again.'
          : 'Registration could not be completed because the verification email could not be sent. Please try again.',
      );
    }

    return {
      message:
        method === OtpDeliveryMethod.SMS
          ? 'Registration successful. Check your phone for the OTP.'
          : 'Registration successful. Check your email for the OTP.',
      email: user.email,
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        role: user.role,
      },
    };
  }

  // ── VERIFY EMAIL ────────────────────────────────────────────
  async verifyEmail(dto: VerifyOtpDto) {
    const user = await this.prisma.user.findUnique({
      where: {
        email: dto.email.toLowerCase(),
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.is_verified) {
      throw new BadRequestException('Email already verified');
    }

    const provider = this.config.get<string>('otp.emailProvider') || 'smtp';

    if (provider === 'twilio') {
      const isValid = await this.sms.checkOtp(user.email, dto.userOtp);
      if (!isValid) {
        throw new BadRequestException('Invalid or expired OTP');
      }
    } else {
      // SMTP: distinguish "wrong code" from "expired code".
      this.assertSmtpEmailOtp(user, dto.userOtp);
    }

    // Verify user (clear any locally-stored OTP fields, harmless no-op
    // when using the Twilio provider since they're never set)
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        is_verified: true,
        status: 'active',
        user_otp: null,
        otp_expires: null,
      },
    });

    // Send welcome email
    await this.mail.sendWelcome(user.email, user.first_name);

    return {
      message: 'Email verified successfully. You can now log in.',
    };
  }

  // ── VERIFY PHONE OTP ────────────────────────────────────────
  // Same pattern as verifyEmail(): the code lives on Twilio's servers
  // (Verify) for both channels, so we ask Twilio directly rather than
  // comparing anything stored locally.
  async verifyPhoneOtp(dto: VerifyPhoneOtpDto) {
    const user = await this.prisma.user.findFirst({
      where: { phone: dto.phone },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.phone_verified) {
      throw new BadRequestException('Phone already verified');
    }

    const isValid = await this.sms.checkOtp(dto.phone, dto.code);

    if (!isValid) {
      throw new BadRequestException('Invalid or expired OTP');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { phone_verified: true, status: 'active' },
    });

    return {
      message: 'Phone verified successfully. You can now log in.',
    };
  }

  // ── SEND PHONE OTP ───────────────────────────────────────────
  // Phone verification uses Twilio Verify: Twilio generates, stores, and
  // delivers the code; this endpoint only starts that verification attempt.
  async sendPhoneVerificationOtp(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true, phone_verified: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (!user.phone) {
      throw new BadRequestException(
        'No phone number is set on this account.',
      );
    }

    if (user.phone_verified) {
      throw new BadRequestException('Phone already verified');
    }

    await this.sms.sendOtp(user.phone, 'sms');

    return {
      message: 'Phone verification OTP sent successfully. Check your phone.',
    };
  }

  // ── RESEND OTP ──────────────────────────────────────────────
  async resendOtp(dto: ResendOtpDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.is_verified) {
      throw new BadRequestException('Email already verified');
    }

    const method = dto.delivery_method ?? OtpDeliveryMethod.EMAIL;

    if (method === OtpDeliveryMethod.SMS && !user.phone) {
      throw new BadRequestException(
        'No phone number on file for this account. Use email delivery instead.',
      );
    }

    // Twilio Verify generates and holds the code itself for SMS —
    // nothing to store locally for that branch.
    if (method === OtpDeliveryMethod.SMS) {
      await this.sms.sendOtp(user.phone as string, 'sms');
      return { message: 'OTP resent successfully. Check your phone.' };
    }

    const emailOtpFields = await this.sendEmailOtp(
      user.email,
      user.first_name,
    );

    if (emailOtpFields) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: emailOtpFields,
      });
    }

    return { message: 'OTP resent successfully. Check your email.' };
  }

  // ── LOGIN ───────────────────────────────────────────────────
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: {
        email: dto.email.toLowerCase(),
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check password
    const passwordMatch = await bcrypt.compare(
      dto.password,
      user.password_hash,
    );

    if (!passwordMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Check account status. A user is considered verified if they've
    // completed either the email OTP flow or the phone/SMS OTP flow —
    // registration only sends one or the other based on delivery_method,
    // so requiring is_verified alone would permanently lock out anyone
    // who registered with delivery_method: sms.
    if (!user.is_verified && !user.phone_verified) {
      throw new UnauthorizedException(
        'Please verify your email or phone number before logging in',
      );
    }

    if (user.is_deleted) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status === 'suspended') {
      throw new UnauthorizedException(
        'Your account has been suspended',
      );
    }

    // Sign tokens
    const tokens = await this.signTokens(
      user.id,
      user.email,
      user.role,
    );

    return {
      message: 'Login successful',
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
      },
      ...tokens,
    };
  }

  // ── GOOGLE LOGIN ─────────────────────────────────────────────
  async googleLogin(dto: GoogleLoginDto) {
    const clientId = this.config.get<string>('google.clientId');

    if (!clientId) {
      throw new ServiceUnavailableException(
        'Google login is not configured',
      );
    }

    let payload: {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      given_name?: string;
      family_name?: string;
      name?: string;
      picture?: string;
    };

    try {
      const ticket = await this.googleClient.verifyIdToken({
        idToken: dto.id_token,
        audience: clientId,
      });

      payload = ticket.getPayload() ?? {};
    } catch {
      throw new UnauthorizedException('Invalid Google token');
    }

    if (!payload.sub || !payload.email) {
      throw new UnauthorizedException('Invalid Google token');
    }

    if (!payload.email_verified) {
      throw new UnauthorizedException('Google email is not verified');
    }

    const email = payload.email.toLowerCase();

    // Look up by google_id first, then fall back to email so an
    // existing password-based account can be linked to Google.
    let user = await this.prisma.user.findUnique({
      where: { google_id: payload.sub },
    });

    if (!user) {
      user = await this.prisma.user.findUnique({ where: { email } });

      if (user) {
        if (user.status === 'suspended') {
          throw new UnauthorizedException('Your account has been suspended');
        }

        // Link this Google account to the existing user.
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: {
            google_id: payload.sub,
            is_verified: true,
            avatar: user.avatar ?? payload.picture ?? null,
          },
        });
      }
    }

    if (!user) {
      // No existing account — create one. Google already verified the
      // email, so the account can go straight to verified/active.
      // There's no password for a Google-only account, so a random
      // hash is stored; it can never be produced by a user typing a
      // password, so the password-login path stays closed for them.
      const randomPassword = crypto.randomBytes(32).toString('hex');
      const password_hash = await bcrypt.hash(randomPassword, 12);

      try {
        user = await this.prisma.user.create({
          data: {
            first_name: payload.given_name || payload.name || 'Google',
            last_name: payload.family_name || 'User',
            email,
            password_hash,
            google_id: payload.sub,
            avatar: payload.picture ?? null,
            is_verified: true,
            status: 'active',
            terms_accepted: true,
            role: dto.role ?? 'user',
          },
        });
      } catch (error: any) {
        if (error?.code === 'P2002') {
          throw new ConflictException('Email already in use');
        }

        throw error;
      }
    }

    if (user.is_deleted) {
      throw new UnauthorizedException('This account has been deleted');
    }

    if (user.status === 'suspended') {
      throw new UnauthorizedException('Your account has been suspended');
    }

    const tokens = await this.signTokens(user.id, user.email, user.role);

    return {
      message: 'Login successful',
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
      },
      ...tokens,
    };
  }

  // ── FORGOT PASSWORD ─────────────────────────────────────────
  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });

    // Always return the same generic message — no account enumeration,
    // whether the account doesn't exist OR exists but has no phone for
    // the requested SMS channel.
    const genericResponse = {
      message: 'If that email exists, an OTP has been sent.',
    };

    if (!user) {
      return genericResponse;
    }

    const method = dto.delivery_method ?? OtpDeliveryMethod.EMAIL;

    if (method === OtpDeliveryMethod.SMS && !user.phone) {
      return genericResponse;
    }

    if (method === OtpDeliveryMethod.SMS) {
      await this.sms.sendOtp(user.phone as string, 'sms');
      return genericResponse;
    }

    const emailOtpFields = await this.sendForgotPasswordEmailOtp(
      user.email,
      user.first_name,
    );

    if (emailOtpFields) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: emailOtpFields,
      });
    }

    return genericResponse;
  }

  // ── VERIFY OTP FOR PASSWORD RESET ───────────────────────────
  // For the SMTP provider this now performs a real OTP check so the
  // client can show a precise error before asking for the new password.
  // For the Twilio provider the check is skipped: Twilio Verify codes
  // are single-use, so validating here would consume the code before
  // resetPassword() gets a chance to use it. The reset endpoint still
  // performs the full check in both cases.
  async verifyUserOtp(dto: VerifyOtpDto) {
    const user = await this.prisma.user.findUnique({
      where: {
        email: dto.email.toLowerCase(),
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const provider = this.config.get<string>('otp.emailProvider') || 'smtp';

    if (provider === 'smtp') {
      this.assertSmtpEmailOtp(user, dto.userOtp);
    }

    return {
      message: 'OTP verified. You may now reset your password.',
    };
  }

  // ── RESET PASSWORD ──────────────────────────────────────────
  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: {
        email: dto.email.toLowerCase(),
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Code and password arrive together and are handled in one call.
    // With the Twilio provider this matters because codes are
    // single-use; with SMTP it's just good practice (no separate
    // "verify" step that isn't actually tied to this request).
    if (!dto.userOtp) {
      throw new BadRequestException('Invalid OTP');
    }

    const provider = this.config.get<string>('otp.emailProvider') || 'smtp';

    if (provider === 'twilio') {
      const isValid = await this.sms.checkOtp(user.email, dto.userOtp);
      if (!isValid) {
        throw new BadRequestException('Invalid or expired OTP');
      }
    } else {
      // SMTP: distinguish "wrong code" from "expired code".
      this.assertSmtpEmailOtp(user, dto.userOtp);
    }

    const password_hash = await bcrypt.hash(dto.password, 12);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        password_hash,
        user_otp: null,
        otp_expires: null,
      },
    });

    return {
      message: 'Password reset successfully. You can now log in.',
    };
  }

  // ── RESET PASSWORD VIA PHONE OTP ────────────────────────────
  // Same single-step pattern as resetPassword() above: Twilio Verify
  // codes are single-use, so code + new password arrive together and
  // sms.checkOtp() is called exactly once.
  async resetPasswordPhone(dto: ResetPasswordPhoneDto) {
    const user = await this.prisma.user.findFirst({
      where: { phone: dto.phone },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isValid = await this.sms.checkOtp(dto.phone, dto.code);

    if (!isValid) {
      throw new BadRequestException('Invalid or expired OTP');
    }

    const password_hash = await bcrypt.hash(dto.password, 12);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { password_hash },
    });

    return {
      message: 'Password reset successfully. You can now log in.',
    };
  }

  // ── REFRESH TOKEN ───────────────────────────────────────────
  async refreshToken(refreshToken: string) {
    try {
      const payload = await this.jwt.verifyAsync(refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });

      const tokenHash = this.hashValue(refreshToken);

      const stored = await this.prisma.refreshToken.findFirst({
        where: {
          user_id: payload.sub,
          token_hash: tokenHash,
        },
        include: {
          user: true,
        },
      });

      if (!stored || stored.expires_at < new Date()) {
        throw new UnauthorizedException(
          'Invalid or expired refresh token',
        );
      }

      // Deleted or suspended accounts cannot mint new tokens, even if a
      // refresh token row somehow survived.
      if (stored.user.is_deleted || stored.user.status === 'suspended') {
        throw new UnauthorizedException('Access denied');
      }

      // Delete old refresh token (rotation)
      await this.prisma.refreshToken.delete({
        where: { id: stored.id },
      });

      // Issue new tokens
      const tokens = await this.signTokens(
        stored.user.id,
        stored.user.email,
        stored.user.role,
      );

      return {
        message: 'Tokens refreshed',
        ...tokens,
      };
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  // ── LOGOUT ──────────────────────────────────────────────────
  async logout(userId: string, refreshToken: string) {
    const tokenHash = this.hashValue(refreshToken);

    await this.prisma.refreshToken.deleteMany({
      where: {
        user_id: userId,
        token_hash: tokenHash,
      },
    });

    return {
      message: 'Logged out successfully',
    };
  }
}
