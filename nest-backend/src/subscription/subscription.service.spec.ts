import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionService } from './subscription.service';

describe('SubscriptionService', () => {
  let service: SubscriptionService;
  const prisma = {
    plan: {
      findUnique: jest.fn(),
    },
    subscription: {
      findUnique: jest.fn(),
      delete: jest.fn(),
      upsert: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [SubscriptionService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(SubscriptionService);
  });

  it('rejects new subscriptions to inactive plans', async () => {
    prisma.plan.findUnique.mockResolvedValue({ id: 'plan-1', duration: '30', is_active: false });

    await expect(
      service.subscribeToPlan('user-1', { plan_id: 'plan-1', reference: 'ref-1' } as any),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.subscription.upsert).not.toHaveBeenCalled();
  });

  it('allows new subscriptions to active plans', async () => {
    prisma.plan.findUnique.mockResolvedValue({ id: 'plan-1', duration: '30', is_active: true });
    prisma.subscription.upsert.mockResolvedValue({ id: 'sub-1' });

    await service.subscribeToPlan('user-1', { plan_id: 'plan-1', reference: 'ref-1' } as any);
    expect(prisma.subscription.upsert).toHaveBeenCalled();
  });

  it('deletes only the authenticated user subscription', async () => {
    const subscription = { id: 'sub-1', user_id: 'user-1', is_active: true };
    prisma.subscription.findUnique.mockResolvedValue(subscription);
    prisma.subscription.delete.mockResolvedValue(subscription);

    await expect(service.deleteSubscription('user-1')).resolves.toEqual({
      message: 'Subscription deleted successfully',
      subscription,
    });
    expect(prisma.subscription.findUnique).toHaveBeenCalledWith({ where: { user_id: 'user-1' } });
    expect(prisma.subscription.delete).toHaveBeenCalledWith({ where: { user_id: 'user-1' } });
  });

  it('returns not found when the authenticated user has no subscription', async () => {
    prisma.subscription.findUnique.mockResolvedValue(null);

    await expect(service.deleteSubscription('user-1')).rejects.toThrow(NotFoundException);
    expect(prisma.subscription.delete).not.toHaveBeenCalled();
  });
});
