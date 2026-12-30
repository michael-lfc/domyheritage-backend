import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ConflictException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { UserService } from './user.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException } from '../common/exceptions/not-found.exception';
import { findSelfDeletionBlockers } from './account-deletion.policy';

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

// Every model the blocker check counts; each returns 0 unless a test says otherwise.
const BLOCKER_MODELS = [
  'escrow',
  'transaction',
  'walletTransaction',
  'digitalWallet',
  'investment',
  'tenantProfile',
  'rentPayment',
  'rentalApplication',
  'booking',
  'offer',
  'propertyNegotiation',
  'property',
  'subscription',
  'maintenanceTicket',
  'workOrder',
] as const;

describe('Self-service account deletion', () => {
  let service: UserService;
  let prisma: any;

  const userId = 'user-1';
  const activeUser = {
    id: userId,
    email: 'ada@example.com',
    password_hash: 'hashed',
    role: 'user',
    status: 'active',
    is_deleted: false,
    google_id: null,
  };
  const dto = {
    password: 'CurrentPassword123!',
    confirmation: 'DELETE MY ACCOUNT',
  };
  const context = {
    ip_address: '192.0.2.10',
    user_agent: 'jest',
    session_id: null,
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      kycCheck: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn(),
      },
      retainedIdentity: { createMany: jest.fn() },
      auditLog: { create: jest.fn() },
      deletedEmail: { create: jest.fn() },
      refreshToken: { deleteMany: jest.fn().mockResolvedValue({ count: 3 }) },
      newsletter: { deleteMany: jest.fn() },
      securityActivity: { create: jest.fn() },
      $transaction: jest.fn((fn: (tx: any) => unknown) => fn(prisma)),
    };
    for (const model of BLOCKER_MODELS) {
      prisma[model] = { count: jest.fn().mockResolvedValue(0) };
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [UserService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(UserService);

    prisma.user.findUnique.mockImplementation(({ select }: any) =>
      select
        ? {
            bvn_hash: 'bvn-hash',
            bvn_last4: '8901',
            nin_hash: null,
            nin_last4: null,
          }
        : activeUser,
    );
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
  });

  afterEach(() => jest.clearAllMocks());

  describe('deleteAccount()', () => {
    it('soft-deletes the user, revokes every refresh token and records the event', async () => {
      const result = await service.deleteAccount(userId, dto, context);

      expect(result).toEqual({ message: 'Account deleted successfully' });

      expect(prisma.deletedEmail.create).toHaveBeenCalledWith({
        data: {
          email: 'ada@example.com',
          user_id: userId,
          deleted_by: 'user',
          reason: 'Self-service account deletion',
        },
      });

      const update = prisma.user.updateMany.mock.calls[0][0];
      // Conditional on not-yet-deleted: the guard against double deletion.
      expect(update.where).toEqual({ id: userId, is_deleted: false });
      expect(update.data).toMatchObject({
        status: 'suspended',
        is_deleted: true,
        original_email: 'ada@example.com',
        email: `deleted-${userId}@domyheritage.local`,
        google_id: null,
        phone: null,
        bvn: null,
        nin: null,
        bvn_hash: null,
        nin_hash: null,
        bank_account_number: null,
      });
      expect(update.data.deleted_at).toBeInstanceOf(Date);
      expect(update.data.password_hash).not.toBe('hashed');

      expect(prisma.refreshToken.deleteMany).toHaveBeenCalledWith({
        where: { user_id: userId },
      });
      expect(update.data).toMatchObject({
        bank_branch: null,
        bank_address: null,
        swift_code: null,
        iban: null,
      });
      expect(prisma.newsletter.deleteMany).toHaveBeenCalledWith({
        where: { OR: [{ user_id: userId }, { email: 'ada@example.com' }] },
      });

      expect(prisma.retainedIdentity.createMany).toHaveBeenCalledWith({
        data: [
          {
            user_id: userId,
            kind: 'bvn',
            identity_hash: 'bvn-hash',
            last4: '8901',
          },
        ],
      });

      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: {
          user_id: userId,
          action: 'DELETE_ACCOUNT',
          type: 'soft',
          reason: 'Self-service account deletion',
          details: { initiated_by: 'user' },
        },
      });

      expect(prisma.securityActivity.create).toHaveBeenCalledWith({
        data: {
          user_id: userId,
          event_type: 'ACCOUNT_DELETED',
          status: 'SUCCESS',
          description: 'User completed self-service account deletion',
          ip_address: '192.0.2.10',
          user_agent: 'jest',
          session_id: null,
        },
      });
    });

    it('rejects an incorrect password without changing anything', async () => {
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.deleteAccount(userId, dto)).rejects.toThrow(
        new BadRequestException('Password is incorrect'),
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.refreshToken.deleteMany).not.toHaveBeenCalled();
    });

    it('points Google users to "Forgot password" when the password is wrong', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        google_id: 'g-1',
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(service.deleteAccount(userId, dto)).rejects.toThrow(
        /Forgot password/,
      );
    });

    it('returns 404 when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.deleteAccount(userId, dto)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('returns 409 for an account that is already deleted', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        is_deleted: true,
      });

      await expect(service.deleteAccount(userId, dto)).rejects.toThrow(
        new ConflictException('Account is already deleted'),
      );
      expect(bcrypt.compare).not.toHaveBeenCalled();
    });

    it('returns 409 when another request deleted the account first', async () => {
      prisma.user.updateMany.mockResolvedValue({ count: 0 });

      await expect(service.deleteAccount(userId, dto)).rejects.toThrow(
        new ConflictException('Account is already deleted'),
      );
      expect(prisma.retainedIdentity.createMany).not.toHaveBeenCalled();
      expect(prisma.deletedEmail.create).not.toHaveBeenCalled();
      expect(prisma.auditLog.create).not.toHaveBeenCalled();
    });

    it('moves KYC identity hashes to retained storage and clears them', async () => {
      prisma.kycCheck.findMany.mockResolvedValue([
        { id: 'check-1', identity_hash: 'foreign-hash' },
      ]);

      await service.deleteAccount(userId, dto, context);

      expect(prisma.retainedIdentity.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          {
            user_id: userId,
            kind: 'foreign_id',
            identity_hash: 'foreign-hash',
            kyc_check_id: 'check-1',
          },
        ]),
      });
      expect(prisma.kycCheck.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['check-1'] } },
        data: { identity_hash: null },
      });
    });

    it('refuses to delete an admin account', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...activeUser,
        role: 'admin',
      });

      await expect(service.deleteAccount(userId, dto)).rejects.toThrow(
        /Admin accounts cannot be deleted here/,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('lists every blocker and deletes nothing', async () => {
      prisma.escrow.count.mockResolvedValue(1);
      prisma.tenantProfile.count.mockResolvedValue(2);

      const error = await service.deleteAccount(userId, dto).catch((e) => e);

      expect(error).toBeInstanceOf(BadRequestException);
      expect(error.getResponse().message).toEqual([
        expect.stringMatching(/escrow/),
        expect.stringMatching(/active tenancy/),
      ]);
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.refreshToken.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('findSelfDeletionBlockers()', () => {
    it('returns no blockers for a user with nothing open', async () => {
      await expect(findSelfDeletionBlockers(prisma, userId)).resolves.toEqual(
        [],
      );
    });

    it.each(BLOCKER_MODELS)(
      'blocks deletion when %s has open records',
      async (model) => {
        prisma[model].count.mockResolvedValue(1);

        const blockers = await findSelfDeletionBlockers(prisma, userId);

        expect(blockers).toHaveLength(1);
      },
    );

    it('checks escrow from both the buyer and the property-owner side', async () => {
      await findSelfDeletionBlockers(prisma, userId);

      expect(prisma.escrow.count).toHaveBeenCalledWith({
        where: {
          status: {
            in: ['held', 'disputed', 'releasing', 'refunding', 'payout_failed'],
          },
          transaction: {
            OR: [{ user_id: userId }, { property: { user_id: userId } }],
          },
        },
      });
    });

    it('checks tenancies as tenant and as landlord', async () => {
      await findSelfDeletionBlockers(prisma, userId);

      expect(prisma.tenantProfile.count).toHaveBeenCalledWith({
        where: {
          is_active: true,
          OR: [{ tenant_id: userId }, { landlord_id: userId }],
        },
      });
    });
  });
});
