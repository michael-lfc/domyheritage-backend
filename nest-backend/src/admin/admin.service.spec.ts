import { Test, TestingModule } from '@nestjs/testing';
import { AdminService } from './admin.service';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { NotFoundException } from '../common/exceptions/not-found.exception';

describe('AdminService', () => {
  let service: AdminService;
  let prisma: {
    user: {
      findMany: jest.Mock;
      count: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
    property: {
      findMany: jest.Mock;
      count: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let mailService: {
    sendAccountDeletionNotification: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      property: {
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };

    mailService = {
      sendAccountDeletionNotification: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: PrismaService, useValue: prisma },
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    service = module.get<AdminService>(AdminService);

    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ────────────────────────────────────────────────────────────
  // getAllAdmins()
  // ────────────────────────────────────────────────────────────
  describe('getAllAdmins', () => {
    it('returns only users with the admin role', async () => {
      const admins = [{ id: 'admin-1', email: 'admin@example.com' }];
      prisma.user.findMany.mockResolvedValue(admins);

      const result = await service.getAllAdmins();

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { role: 'admin' } }),
      );
      expect(result).toEqual(admins);
    });
  });

  // ────────────────────────────────────────────────────────────
  // getAllCustomers()
  // ────────────────────────────────────────────────────────────
  describe('getAllCustomers', () => {
    it('returns paginated users and agents with correct meta', async () => {
      const users = [{ id: 'user-1' }, { id: 'user-2' }];
      prisma.user.findMany.mockResolvedValue(users);
      prisma.user.count.mockResolvedValue(25);

      const result = await service.getAllCustomers({ page: 2, limit: 10 } as any);

      expect(prisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            role: { in: ['user', 'agent'] },
            is_deleted: false,
          }),
          skip: 10,
          take: 10,
        }),
      );
      expect(result).toEqual({
        data: users,
        meta: { total: 25, page: 2, limit: 10, total_pages: 3 },
      });
    });

    it('applies a case-insensitive search across name and email fields', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(0);

      await service.getAllCustomers({ search: 'lovelace' } as any);

      const callArgs = prisma.user.findMany.mock.calls[0][0];
      expect(callArgs.where.OR).toEqual(
        expect.arrayContaining([
          { first_name: { contains: 'lovelace', mode: 'insensitive' } },
          { last_name: { contains: 'lovelace', mode: 'insensitive' } },
          { email: { contains: 'lovelace', mode: 'insensitive' } },
        ]),
      );
    });

    it('defaults to page 1, limit 10 when not provided', async () => {
      prisma.user.findMany.mockResolvedValue([]);
      prisma.user.count.mockResolvedValue(0);

      const result = await service.getAllCustomers({} as any);

      const callArgs = prisma.user.findMany.mock.calls[0][0];
      expect(callArgs.skip).toBe(0);
      expect(callArgs.take).toBe(10);
      expect(result.meta).toEqual({
        total: 0,
        page: 1,
        limit: 10,
        total_pages: 0,
      });
    });
  });

  // ────────────────────────────────────────────────────────────
  // getUserMetrics()
  // ────────────────────────────────────────────────────────────
  describe('getUserMetrics', () => {
    it('aggregates all six user counts into a single metrics object', async () => {
      prisma.user.count
        .mockResolvedValueOnce(500) // total_users (role: user)
        .mockResolvedValueOnce(50) // total_agents
        .mockResolvedValueOnce(480) // active_users
        .mockResolvedValueOnce(20) // suspended_users
        .mockResolvedValueOnce(450) // verified_users
        .mockResolvedValueOnce(30); // new_users_this_month

      const result = await service.getUserMetrics();

      expect(result).toEqual({
        total_users: 500,
        total_agents: 50,
        active_users: 480,
        suspended_users: 20,
        verified_users: 450,
        new_users_this_month: 30,
      });
    });

    it('queries new users using the first day of the current month as the cutoff', async () => {
      prisma.user.count.mockResolvedValue(0);

      await service.getUserMetrics();

      // The 6th call (index 5) is the "new users this month" query
      const newUsersCallArgs = prisma.user.count.mock.calls[5][0];
      const cutoff: Date = newUsersCallArgs.where.created_at.gte;
      const now = new Date();

      expect(cutoff.getFullYear()).toBe(now.getFullYear());
      expect(cutoff.getMonth()).toBe(now.getMonth());
      expect(cutoff.getDate()).toBe(1);
    });
  });

  // ────────────────────────────────────────────────────────────
  // getPendingProperties()
  // ────────────────────────────────────────────────────────────
  describe('getPendingProperties', () => {
    it('returns paginated properties with status "pending", including owner and images', async () => {
      const properties = [{ id: 'prop-1', status: 'pending' }];
      prisma.property.findMany.mockResolvedValue(properties);
      prisma.property.count.mockResolvedValue(1);

      const result = await service.getPendingProperties({ page: 1, limit: 10 } as any);

      expect(prisma.property.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'pending' },
          skip: 0,
          take: 10,
        }),
      );
      expect(prisma.property.count).toHaveBeenCalledWith({
        where: { status: 'pending' },
      });
      expect(result).toEqual({
        data: properties,
        meta: { total: 1, page: 1, limit: 10, total_pages: 1 },
      });
    });

    it('returns an empty result set when there are no pending properties', async () => {
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      const result = await service.getPendingProperties({} as any);

      expect(result.data).toEqual([]);
      expect(result.meta.total_pages).toBe(0);
    });
  });

  // ────────────────────────────────────────────────────────────
  // updateUserStatus()
  // ────────────────────────────────────────────────────────────
  describe('updateUserStatus', () => {
    it('suspends a user and returns a "suspended" message', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });
      const updated = { id: 'user-1', status: 'suspended' };
      prisma.user.update.mockResolvedValue(updated);

      const result = await service.updateUserStatus({
        id: 'user-1',
        status: 'suspended',
      } as any);

      expect(prisma.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-1' },
          data: { status: 'suspended' },
        }),
      );
      expect(result).toEqual({
        message: 'User suspended successfully',
        user: updated,
      });
    });

    it('activates a user and returns an "activated" message for any non-suspended status', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });
      const updated = { id: 'user-1', status: 'active' };
      prisma.user.update.mockResolvedValue(updated);

      const result = await service.updateUserStatus({
        id: 'user-1',
        status: 'active',
      } as any);

      expect(result.message).toBe('User activated successfully');
    });

    it('throws NotFoundException when the user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.updateUserStatus({ id: 'missing', status: 'active' } as any),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  // ────────────────────────────────────────────────────────────
  // updatePropertyStatus()
  // ────────────────────────────────────────────────────────────
  describe('updatePropertyStatus', () => {
    it('approves a property and returns a matching message', async () => {
      prisma.property.findUnique.mockResolvedValue({ id: 'prop-1' });
      const updated = { id: 'prop-1', status: 'approved' };
      prisma.property.update.mockResolvedValue(updated);

      const result = await service.updatePropertyStatus({
        id: 'prop-1',
        status: 'approved',
      } as any);

      expect(prisma.property.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'prop-1' },
          data: { status: 'approved', is_verified: true },
        }),
      );
      expect(result).toEqual({
        message: 'Property approved successfully',
        property: updated,
      });
    });

    it('rejects a property and returns a matching message', async () => {
      prisma.property.findUnique.mockResolvedValue({ id: 'prop-1' });
      prisma.property.update.mockResolvedValue({
        id: 'prop-1',
        status: 'rejected',
      });

      const result = await service.updatePropertyStatus({
        id: 'prop-1',
        status: 'rejected',
      } as any);

      expect(result.message).toBe('Property rejected successfully');
    });

    it('throws NotFoundException when the property does not exist', async () => {
      prisma.property.findUnique.mockResolvedValue(null);

      await expect(
        service.updatePropertyStatus({ id: 'missing', status: 'approved' } as any),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.property.update).not.toHaveBeenCalled();
    });
  });
});
