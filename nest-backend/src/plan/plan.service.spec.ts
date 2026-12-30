import { NotFoundException } from '@nestjs/common';
import { PlanService } from './plan.service';

describe('PlanService', () => {
  let service: PlanService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      plan: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      subscription: { count: jest.fn() },
    };
    service = new PlanService(prisma);
  });

  it('lists only active plans for new subscriptions', async () => {
    prisma.plan.findMany.mockResolvedValue([]);
    await service.getAllPlans();
    expect(prisma.plan.findMany).toHaveBeenCalledWith({
      where: { is_active: true },
      orderBy: { price: 'asc' },
    });
  });

  it('lists inactive plans for administrator history views', async () => {
    prisma.plan.findMany.mockResolvedValue([]);
    await service.getAllPlans(true);
    expect(prisma.plan.findMany).toHaveBeenCalledWith({ orderBy: { price: 'asc' } });
  });

  it('permanently deletes an unused plan', async () => {
    prisma.plan.findUnique.mockResolvedValue({ id: 'plan-1' });
    prisma.subscription.count.mockResolvedValue(0);
    prisma.plan.delete.mockResolvedValue({ id: 'plan-1' });

    await expect(service.deletePlan('plan-1')).resolves.toEqual({
      message: 'Subscription plan deleted successfully',
    });
    expect(prisma.plan.delete).toHaveBeenCalledWith({ where: { id: 'plan-1' } });
    expect(prisma.plan.update).not.toHaveBeenCalled();
  });

  it('deactivates a plan with subscribers without deleting history', async () => {
    prisma.plan.findUnique.mockResolvedValue({ id: 'plan-1' });
    prisma.subscription.count.mockResolvedValue(2);
    prisma.plan.update.mockResolvedValue({ id: 'plan-1', is_active: false });

    await expect(service.deletePlan('plan-1')).resolves.toEqual({
      message: 'Subscription plan successfully deactivated',
      data: { id: 'plan-1', is_active: false },
    });
    expect(prisma.plan.update).toHaveBeenCalledWith({
      where: { id: 'plan-1' },
      data: { is_active: false, deleted_at: expect.any(Date) },
    });
    expect(prisma.plan.delete).not.toHaveBeenCalled();
  });

  it('falls back to deactivation when a subscription races with deletion', async () => {
    prisma.plan.findUnique.mockResolvedValue({ id: 'plan-1' });
    prisma.subscription.count.mockResolvedValue(0);
    prisma.plan.delete.mockRejectedValue({
      name: 'PrismaClientUnknownRequestError',
      message: 'PostgresError code 23001 subscriptions_plan_id_fkey',
    });
    prisma.plan.update.mockResolvedValue({ id: 'plan-1', is_active: false });

    await expect(service.deletePlan('plan-1')).resolves.toMatchObject({
      message: 'Subscription plan successfully deactivated',
      data: { is_active: false },
    });
    expect(prisma.plan.update).toHaveBeenCalledWith({
      where: { id: 'plan-1' },
      data: { is_active: false, deleted_at: expect.any(Date) },
    });
  });

  it('does not deactivate for an unrelated foreign-key failure', async () => {
    prisma.plan.findUnique.mockResolvedValue({ id: 'plan-1' });
    prisma.subscription.count.mockResolvedValueOnce(0).mockResolvedValueOnce(0);
    const error = { code: 'P2003', message: 'Foreign key constraint on an unrelated relation' };
    prisma.plan.delete.mockRejectedValue(error);

    await expect(service.deletePlan('plan-1')).rejects.toBe(error);
    expect(prisma.plan.update).not.toHaveBeenCalled();
    expect(prisma.subscription.count).toHaveBeenCalledTimes(2);
  });

  it('deactivates when an ambiguous foreign-key failure is confirmed by a subscriber', async () => {
    prisma.plan.findUnique.mockResolvedValue({ id: 'plan-1' });
    prisma.subscription.count.mockResolvedValueOnce(0).mockResolvedValueOnce(1);
    prisma.plan.delete.mockRejectedValue({ code: '23503', message: 'Foreign key violation' });
    prisma.plan.update.mockResolvedValue({ id: 'plan-1', is_active: false });

    await expect(service.deletePlan('plan-1')).resolves.toMatchObject({
      message: 'Subscription plan successfully deactivated',
      data: { id: 'plan-1', is_active: false },
    });
  });

  it('returns not found for an unknown plan', async () => {
    prisma.plan.findUnique.mockResolvedValue(null);
    await expect(service.deletePlan('missing')).rejects.toThrow(NotFoundException);
    expect(prisma.subscription.count).not.toHaveBeenCalled();
  });
});
