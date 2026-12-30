import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterAdminDto } from './dto/register-admin.dto';

@Injectable()
export class AdminRegistrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  // Constant-time comparison. Both sides are hashed first so the buffers
  // are always the same length (timingSafeEqual throws otherwise).
  private secretMatches(provided: string, expected: string): boolean {
    const a = crypto.createHash('sha256').update(provided).digest();
    const b = crypto.createHash('sha256').update(expected).digest();
    return crypto.timingSafeEqual(a, b);
  }

  async register(dto: RegisterAdminDto, providedSecret?: string) {
    const expected = this.config.get<string>('admin.registrationSecret');

    // Route is disabled unless ADMIN_REGISTRATION_SECRET is configured.
    // Respond as if it does not exist.
    if (!expected) {
      throw new NotFoundException('Cannot POST /api/v1/admin/registration');
    }

    if (!providedSecret || !this.secretMatches(providedSecret, expected)) {
      throw new UnauthorizedException('Invalid admin registration secret');
    }

    const email = dto.email.toLowerCase();

    if (await this.prisma.user.findUnique({ where: { email } })) {
      throw new ConflictException('Email already in use');
    }

    if (
      dto.phone &&
      (await this.prisma.user.findUnique({ where: { phone: dto.phone } }))
    ) {
      throw new ConflictException('Phone number already in use');
    }

    const password_hash = await bcrypt.hash(dto.password, 12);

    let admin;
    try {
      admin = await this.prisma.user.create({
        data: {
          first_name: dto.first_name,
          last_name: dto.last_name,
          email,
          phone: dto.phone,
          password_hash,
          role: 'admin',
          // The secret is the proof of trust, so no OTP step: the admin
          // can log in straight away via POST /user/login.
          is_verified: true,
          status: 'active',
          terms_accepted: true,
        },
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException(
          error.meta?.target?.includes('phone')
            ? 'Phone number already in use'
            : 'Email already in use',
        );
      }
      throw error;
    }

    return {
      message: 'Admin registered successfully. You can now log in.',
      user: {
        id: admin.id,
        first_name: admin.first_name,
        last_name: admin.last_name,
        email: admin.email,
        role: admin.role,
      },
    };
  }
}