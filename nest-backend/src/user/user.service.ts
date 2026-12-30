import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import {
  findSelfDeletionBlockers,
  softDeleteUser,
} from './account-deletion.policy';
import { NotFoundException } from '../common/exceptions/not-found.exception';
import * as bcrypt from 'bcryptjs';

export interface RequestContext {
  ip_address?: string | null;
  user_agent?: string | null;
  session_id?: string | null;
}

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(private prisma: PrismaService) {}

  // ── GET MY PROFILE ──────────────────────────────────────────
  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        role: true,
        status: true,
        is_verified: true,
        kyc_status: true,
        avatar: true,
        phone: true,
        date_of_birth: true,
        gender: true,
        nationality: true,
        state_of_origin: true,
        address: true,
        city: true,
        state: true,
        country: true,
        bio: true,
        agency_name: true,
        agency_address: true,
        years_experience: true,
        license_number: true,
        created_at: true,
        updated_at: true,
      },
    });

    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  // ── UPDATE MY PROFILE ───────────────────────────────────────
  async updateMe(userId: string, dto: UpdateUserDto) {
    const currentUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { phone: true },
    });

    if (!currentUser) throw new NotFoundException('User not found');

    const phoneChanged =
      dto.phone !== undefined && dto.phone !== currentUser.phone;

    const { date_of_birth, ...profileFields } = dto;
    const parsedDateOfBirth = date_of_birth !== undefined
      ? new Date(date_of_birth)
      : undefined;
    const data: Prisma.UserUpdateInput = {
      ...profileFields,
      ...(parsedDateOfBirth ? { date_of_birth: parsedDateOfBirth } : {}),
      ...(phoneChanged ? { phone_verified: false } : {}),
    };

    if (parsedDateOfBirth && Number.isNaN(parsedDateOfBirth.getTime())) {
      throw new BadRequestException('date_of_birth must be a valid ISO date');
    }

    let user;
    try {
      user = await this.prisma.user.update({
        where: { id: userId },
        data,
        select: {
          id: true,
          first_name: true,
          last_name: true,
          email: true,
          role: true,
          avatar: true,
          phone: true,
          date_of_birth: true,
          gender: true,
          nationality: true,
          state_of_origin: true,
          address: true,
          city: true,
          state: true,
          country: true,
          bio: true,
          agency_name: true,
          agency_address: true,
          years_experience: true,
          license_number: true,
          updated_at: true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('This phone number is already in use');
      }
      throw error;
    }

    return { message: 'Profile updated successfully', user };
  }

  // ── UPDATE AVATAR ───────────────────────────────────────────
  async updateAvatar(userId: string, avatarUrl: string) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { avatar: avatarUrl },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        avatar: true,
      },
    });

    return { message: 'Avatar updated successfully', user };
  }

  // ── CHANGE PASSWORD ─────────────────────────────────────────
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) throw new NotFoundException('User not found');

    const passwordMatch = await bcrypt.compare(
      dto.current_password,
      user.password_hash,
    );
    if (!passwordMatch) {
      throw new BadRequestException('Current password is incorrect');
    }

    const password_hash = await bcrypt.hash(dto.new_password, 12);

    await this.prisma.user.update({
      where: { id: userId },
      data: { password_hash },
    });

    return { message: 'Password changed successfully' };
  }

  // ── DELETE MY ACCOUNT ───────────────────────────────────────
  // Soft delete only: see account-deletion.policy.ts for what is kept and
  // what is cleared.
  async deleteAccount(
    userId: string,
    dto: DeleteAccountDto,
    context: RequestContext = {},
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) throw new NotFoundException('User not found');
    if (user.is_deleted) {
      throw new ConflictException('Account is already deleted');
    }

    const passwordMatch = await bcrypt.compare(
      dto.password,
      user.password_hash,
    );
    if (!passwordMatch) {
      throw new BadRequestException(
        user.google_id
          ? 'Password is incorrect. If you signed up with Google, set a password with "Forgot password" first.'
          : 'Password is incorrect',
      );
    }

    if (user.role === 'admin') {
      throw new BadRequestException(
        'Admin accounts cannot be deleted here. Ask another admin to remove the account.',
      );
    }

    const blockers = await findSelfDeletionBlockers(this.prisma, userId);
    if (blockers.length > 0) {
      throw new BadRequestException({ message: blockers });
    }

    await this.prisma.$transaction(async (tx) => {
      // Conditional update inside: if a simultaneous request already deleted
      // the account, nothing is changed and this one gets a 409.
      const deleted = await softDeleteUser(tx, user, {
        deletedBy: 'user',
        reason: 'Self-service account deletion',
      });
      if (!deleted) {
        throw new ConflictException('Account is already deleted');
      }

      // Admin-facing trail (deletion audit logs and statistics). No admin
      // acted, so admin_id stays empty.
      await tx.auditLog.create({
        data: {
          user_id: userId,
          action: 'DELETE_ACCOUNT',
          type: 'soft',
          reason: 'Self-service account deletion',
          details: { initiated_by: 'user' },
        },
      });

      // User-facing security history. Written in the same transaction (not
      // via SecurityActivityService, which swallows errors) so a deletion is
      // never left unrecorded.
      await tx.securityActivity.create({
        data: {
          user_id: userId,
          event_type: 'ACCOUNT_DELETED',
          status: 'SUCCESS',
          description: 'User completed self-service account deletion',
          ip_address: context.ip_address || null,
          user_agent: context.user_agent || null,
          session_id: context.session_id || null,
        },
      });
    });

    this.logger.log(`User ${userId} deleted their account`);
    return { message: 'Account deleted successfully' };
  }

  // ── GET MY PROPERTIES ───────────────────────────────────────
  async getMyProperties(userId: string) {
    const properties = await this.prisma.property.findMany({
      where: { user_id: userId },
      include: {
        images: true,
      },
      orderBy: { created_at: 'desc' },
    });

    return properties;
  }

  // ── GET MY TRANSACTIONS ─────────────────────────────────────
  async getMyTransactions(userId: string) {
    const transactions = await this.prisma.transaction.findMany({
      where: { user_id: userId },
      include: {
        property: {
          select: {
            id: true,
            property_title: true,
            city: true,
            state: true,
          },
        },
        escrow: true,
      },
      orderBy: { created_at: 'desc' },
    });

    return transactions;
  }

  // ── GET MY FAVORITES ────────────────────────────────────────
  async getMyFavorites(userId: string) {
    const favorites = await this.prisma.favorite.findMany({
      where: { user_id: userId },
      include: {
        property: {
          include: {
            images: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    return favorites;
  }

  // ── GET MY NOTIFICATIONS ────────────────────────────────────
  async getMyNotifications(userId: string) {
    const notifications = await this.prisma.notification.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
    });

    return notifications;
  }

  // ── MARK NOTIFICATION AS READ ───────────────────────────────
  async markNotificationRead(userId: string, notificationId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: { id: notificationId, user_id: userId },
    });

    if (!notification) throw new NotFoundException('Notification not found');

    await this.prisma.notification.update({
      where: { id: notificationId },
      data: { is_read: true },
    });

    return { message: 'Notification marked as read' };
  }

  // ── GET MY WALLET ───────────────────────────────────────────
  async getMyWallet(userId: string) {
    let wallet = await this.prisma.digitalWallet.findUnique({
      where: { user_id_currency: { user_id: userId, currency: 'NGN' } },
    });

    if (!wallet) {
      wallet = await this.prisma.digitalWallet.create({
        data: { user_id: userId, currency: 'NGN' },
      });
    }

    return wallet;
  }

  // ── GET MY SUBSCRIPTION ─────────────────────────────────────
  async getMySubscription(userId: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { user_id: userId },
      include: { plan: true },
    });

    return subscription;
  }

  // ── USER DELETION REMOVED ────────────────────────────────────
  // Users cannot delete their own accounts for safety reasons.
  // Please contact admin or use the account deactivation feature.
  // Admin delete endpoint: DELETE /admin/user/:id (admin only)
}