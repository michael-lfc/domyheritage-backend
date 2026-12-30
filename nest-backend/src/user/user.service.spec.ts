import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { UserService } from './user.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException } from '../common/exceptions/not-found.exception';

// ── Mock bcryptjs so we control hash/compare per test ──────────
jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('UserService', () => {
  let service: UserService;
  let prisma: {
    user: { findUnique: jest.Mock; update: jest.Mock };
    property: { findMany: jest.Mock };
    transaction: { findMany: jest.Mock };
    favorite: { findMany: jest.Mock };
    notification: { findMany: jest.Mock; findFirst: jest.Mock; update: jest.Mock };
    digitalWallet: { findUnique: jest.Mock; create: jest.Mock };
    subscription: { findUnique: jest.Mock };
  };

  const userId = 'user-1';

  const fullUser = {
    id: userId,
    first_name: 'Ada',
    last_name: 'Lovelace',
    email: 'ada@example.com',
    password_hash: 'old-hashed-password',
    role: 'buyer',
    status: 'active',
    is_verified: true,
    kyc_status: 'pending',
    avatar: null,
    phone: null,
    date_of_birth: null,
    gender: null,
    nationality: null,
    state_of_origin: null,
    address: null,
    city: null,
    state: null,
    country: null,
    bio: null,
    agency_name: null,
    agency_address: null,
    years_experience: null,
    license_number: null,
    created_at: new Date(),
    updated_at: new Date(),
  };

  beforeEach(async () => {
    prisma = {
      user: { findUnique: jest.fn(), update: jest.fn() },
      property: { findMany: jest.fn() },
      transaction: { findMany: jest.fn() },
      favorite: { findMany: jest.fn() },
      notification: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      digitalWallet: { findUnique: jest.fn(), create: jest.fn() },
      subscription: { findUnique: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [UserService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<UserService>(UserService);

    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ────────────────────────────────────────────────────────────
  // getMe()
  // ────────────────────────────────────────────────────────────
  describe('getMe', () => {
    it('returns the user profile when found', async () => {
      prisma.user.findUnique.mockResolvedValue(fullUser);

      const result = await service.getMe(userId);

      expect(prisma.user.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: userId } }),
      );
      expect(result).toEqual(fullUser);
    });

    it('throws NotFoundException when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.getMe(userId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ────────────────────────────────────────────────────────────
  // updateMe()
  // ────────────────────────────────────────────────────────────
  describe('updateMe', () => {
    it('updates profile fields and returns the updated user', async () => {
      const dto = { first_name: 'Grace', bio: 'Software pioneer' };
      const updatedUser = { ...fullUser, ...dto };
      prisma.user.findUnique.mockResolvedValue({ phone: fullUser.phone });
      prisma.user.update.mockResolvedValue(updatedUser);

      const result = await service.updateMe(userId, dto as any);

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: userId },
          data: dto,
        }),
      );
      expect(result).toEqual({
        message: 'Profile updated successfully',
        user: updatedUser,
      });
    });

    it('resets phone verification when the phone number changes', async () => {
      const dto = { phone: '+2348099999999' };
      const updatedUser = { ...fullUser, ...dto };
      prisma.user.findUnique.mockResolvedValue({ phone: fullUser.phone });
      prisma.user.update.mockResolvedValue(updatedUser);

      await service.updateMe(userId, dto as any);

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { phone: dto.phone, phone_verified: false },
        }),
      );
    });

    it('returns a conflict when the phone number is already used by another account', async () => {
      const dto = { phone: '+2348012345678' };
      prisma.user.findUnique.mockResolvedValue({ phone: '+2348099999999' });
      prisma.user.update.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError(
          'Unique constraint failed on the fields: (`phone`)',
          { code: 'P2002', clientVersion: '6.19.3', meta: { target: ['phone'] } },
        ),
      );

      await expect(service.updateMe(userId, dto as any)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  // ────────────────────────────────────────────────────────────
  // updateAvatar()
  // ────────────────────────────────────────────────────────────
  describe('updateAvatar', () => {
    it('updates the avatar URL and returns the updated user', async () => {
      const avatarUrl = 'https://cdn.example.com/avatar.png';
      const updatedUser = {
        id: userId,
        first_name: fullUser.first_name,
        last_name: fullUser.last_name,
        avatar: avatarUrl,
      };
      prisma.user.update.mockResolvedValue(updatedUser);

      const result = await service.updateAvatar(userId, avatarUrl);

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: userId },
          data: { avatar: avatarUrl },
        }),
      );
      expect(result).toEqual({
        message: 'Avatar updated successfully',
        user: updatedUser,
      });
    });
  });

  // ────────────────────────────────────────────────────────────
  // changePassword()
  // ────────────────────────────────────────────────────────────
  describe('changePassword', () => {
    const dto = {
      current_password: 'old-plaintext-pw',
      new_password: 'new-plaintext-pw',
    };

    it('verifies the current password and updates to the new hash', async () => {
      prisma.user.findUnique.mockResolvedValue(fullUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (bcrypt.hash as jest.Mock).mockResolvedValue('new-hashed-password');
      prisma.user.update.mockResolvedValue(undefined);

      const result = await service.changePassword(userId, dto as any);

      expect(bcrypt.compare).toHaveBeenCalledWith(
        'old-plaintext-pw',
        fullUser.password_hash,
      );
      expect(bcrypt.hash).toHaveBeenCalledWith('new-plaintext-pw', 12);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: userId },
        data: { password_hash: 'new-hashed-password' },
      });
      expect(result).toEqual({ message: 'Password changed successfully' });
    });

    it('throws NotFoundException when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.changePassword(userId, dto as any),
      ).rejects.toThrow(NotFoundException);
      expect(bcrypt.compare).not.toHaveBeenCalled();
    });

    it('throws BadRequestException when the current password is incorrect', async () => {
      prisma.user.findUnique.mockResolvedValue(fullUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.changePassword(userId, dto as any),
      ).rejects.toThrow(BadRequestException);
      expect(bcrypt.hash).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  // ────────────────────────────────────────────────────────────
  // getMyProperties()
  // ────────────────────────────────────────────────────────────
  describe('getMyProperties', () => {
    it("returns the user's properties ordered by newest first, with images included", async () => {
      const properties = [{ id: 'prop-1', images: [] }];
      prisma.property.findMany.mockResolvedValue(properties);

      const result = await service.getMyProperties(userId);

      expect(prisma.property.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: userId },
          include: { images: true },
          orderBy: { created_at: 'desc' },
        }),
      );
      expect(result).toEqual(properties);
    });

    it('returns an empty array when the user has no properties', async () => {
      prisma.property.findMany.mockResolvedValue([]);

      const result = await service.getMyProperties(userId);

      expect(result).toEqual([]);
    });
  });

  // ────────────────────────────────────────────────────────────
  // getMyTransactions()
  // ────────────────────────────────────────────────────────────
  describe('getMyTransactions', () => {
    it("returns the user's transactions with property and escrow included", async () => {
      const transactions = [{ id: 'txn-1', property: {}, escrow: {} }];
      prisma.transaction.findMany.mockResolvedValue(transactions);

      const result = await service.getMyTransactions(userId);

      expect(prisma.transaction.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: userId },
          orderBy: { created_at: 'desc' },
        }),
      );
      expect(result).toEqual(transactions);
    });
  });

  // ────────────────────────────────────────────────────────────
  // getMyFavorites()
  // ────────────────────────────────────────────────────────────
  describe('getMyFavorites', () => {
    it("returns the user's favorites with nested property images", async () => {
      const favorites = [{ id: 'fav-1', property: { images: [] } }];
      prisma.favorite.findMany.mockResolvedValue(favorites);

      const result = await service.getMyFavorites(userId);

      expect(prisma.favorite.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: userId },
          orderBy: { created_at: 'desc' },
        }),
      );
      expect(result).toEqual(favorites);
    });
  });

  // ────────────────────────────────────────────────────────────
  // getMyNotifications()
  // ────────────────────────────────────────────────────────────
  describe('getMyNotifications', () => {
    it("returns the user's notifications ordered by newest first", async () => {
      const notifications = [{ id: 'notif-1', is_read: false }];
      prisma.notification.findMany.mockResolvedValue(notifications);

      const result = await service.getMyNotifications(userId);

      expect(prisma.notification.findMany).toHaveBeenCalledWith({
        where: { user_id: userId },
        orderBy: { created_at: 'desc' },
      });
      expect(result).toEqual(notifications);
    });
  });

  // ────────────────────────────────────────────────────────────
  // markNotificationRead()
  // ────────────────────────────────────────────────────────────
  describe('markNotificationRead', () => {
    const notificationId = 'notif-1';

    it('marks a notification belonging to the user as read', async () => {
      prisma.notification.findFirst.mockResolvedValue({
        id: notificationId,
        user_id: userId,
        is_read: false,
      });
      prisma.notification.update.mockResolvedValue(undefined);

      const result = await service.markNotificationRead(
        userId,
        notificationId,
      );

      expect(prisma.notification.findFirst).toHaveBeenCalledWith({
        where: { id: notificationId, user_id: userId },
      });
      expect(prisma.notification.update).toHaveBeenCalledWith({
        where: { id: notificationId },
        data: { is_read: true },
      });
      expect(result).toEqual({ message: 'Notification marked as read' });
    });

    it('throws NotFoundException when the notification does not exist or belongs to another user', async () => {
      prisma.notification.findFirst.mockResolvedValue(null);

      await expect(
        service.markNotificationRead(userId, notificationId),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.notification.update).not.toHaveBeenCalled();
    });
  });

  // ────────────────────────────────────────────────────────────
  // getMyWallet()
  // ────────────────────────────────────────────────────────────
  describe('getMyWallet', () => {
    it('returns the existing wallet without creating a new one', async () => {
      const wallet = { id: 'wallet-1', user_id: userId, balance: 5000 };
      prisma.digitalWallet.findUnique.mockResolvedValue(wallet);

      const result = await service.getMyWallet(userId);

      expect(prisma.digitalWallet.create).not.toHaveBeenCalled();
      expect(result).toEqual(wallet);
    });

    it("creates a wallet on first access if one doesn't exist yet", async () => {
      const newWallet = { id: 'wallet-2', user_id: userId, balance: 0 };
      prisma.digitalWallet.findUnique.mockResolvedValue(null);
      prisma.digitalWallet.create.mockResolvedValue(newWallet);

      const result = await service.getMyWallet(userId);

      expect(prisma.digitalWallet.create).toHaveBeenCalledWith({
        data: { user_id: userId, currency: 'NGN' },
      });
      expect(result).toEqual(newWallet);
    });
  });

  // ────────────────────────────────────────────────────────────
  // getMySubscription()
  // ────────────────────────────────────────────────────────────
  describe('getMySubscription', () => {
    it('returns the subscription with its plan included when it exists', async () => {
      const subscription = { id: 'sub-1', user_id: userId, plan: { name: 'Pro' } };
      prisma.subscription.findUnique.mockResolvedValue(subscription);

      const result = await service.getMySubscription(userId);

      expect(prisma.subscription.findUnique).toHaveBeenCalledWith({
        where: { user_id: userId },
        include: { plan: true },
      });
      expect(result).toEqual(subscription);
    });

    it('returns null when the user has no subscription (not an error case)', async () => {
      prisma.subscription.findUnique.mockResolvedValue(null);

      const result = await service.getMySubscription(userId);

      expect(result).toBeNull();
    });
  });
});