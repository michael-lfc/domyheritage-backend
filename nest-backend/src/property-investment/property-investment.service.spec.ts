import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PropertyInvestmentService } from './property-investment.service';

const property = {
  id: 'property-1', user_id: 'owner-1', landlord_id: null, currency: 'NGN', price: 50_000_000,
  property_category: 'buy', is_shortlet: false, is_fractional: false, total_shares: null,
  property_title: 'Test Property',
};

describe('PropertyInvestmentService authorization and record validation', () => {
  let service: PropertyInvestmentService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      property: { findUnique: jest.fn().mockResolvedValue(property) },
      investment: { findFirst: jest.fn().mockResolvedValue(null), findMany: jest.fn().mockResolvedValue([]) },
      propertyValuation: { create: jest.fn().mockResolvedValue({ id: 'v-1' }), findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0), findFirst: jest.fn().mockResolvedValue(null), delete: jest.fn() },
      propertyExpense: { create: jest.fn().mockResolvedValue({ id: 'e-1' }), findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0), findFirst: jest.fn().mockResolvedValue(null), delete: jest.fn() },
      propertyIncome: { create: jest.fn().mockResolvedValue({ id: 'i-1' }), findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0), findFirst: jest.fn().mockResolvedValue(null), delete: jest.fn() },
      booking: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new PropertyInvestmentService(prisma);
  });

  it('returns 404 when the property does not exist', async () => {
    prisma.property.findUnique.mockResolvedValue(null);
    await expect(service.listIncome('missing', { id: 'owner-1', role: 'landlord' }, {} as any)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('forbids an unrelated user from creating income', async () => {
    await expect(service.createIncome('property-1', { id: 'stranger', role: 'user' }, {
      amount: '100', currency: 'NGN', received_on: '2026-10-01', period_start: '2026-10-01', period_end: '2026-10-31',
    })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.propertyIncome.create).not.toHaveBeenCalled();
  });

  it('allows the owner to create valid income and records the caller as recorder', async () => {
    await service.createIncome('property-1', { id: 'owner-1', role: 'landlord' }, {
      amount: '250000.00', currency: 'NGN', received_on: '2026-10-01', period_start: '2026-10-01', period_end: '2026-10-31', tenant_name: 'Tenant',
    });
    expect(prisma.propertyIncome.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ property_id: 'property-1', recorded_by: 'owner-1', amount: '250000.00' }),
    }));
  });

  it('rejects zero or negative amounts', async () => {
    await expect(service.createExpense('property-1', { id: 'owner-1', role: 'landlord' }, {
      amount: '0', currency: 'NGN', category: 'other' as any, incurred_on: '2026-10-01',
    })).rejects.toThrow('amount must be greater than zero');
  });

  it('rejects a rental period whose end precedes its start', async () => {
    await expect(service.createIncome('property-1', { id: 'owner-1', role: 'landlord' }, {
      amount: '100', received_on: '2026-10-01', period_start: '2026-10-31', period_end: '2026-10-01',
    } as any)).rejects.toThrow('period_start must be on or before period_end');
  });

  it('calculates income, expenses, and appreciation from recorded data', async () => {
    prisma.propertyValuation.findMany.mockResolvedValue([
      { value: '40000000.00', currency: 'NGN', valued_on: new Date('2025-10-25T00:00:00.000Z'), source: 'owner_estimate', created_at: new Date('2025-10-25T00:00:00.000Z') },
      { value: '50000000.00', currency: 'NGN', valued_on: new Date('2026-10-25T00:00:00.000Z'), source: 'professional_valuation', created_at: new Date('2026-10-25T00:00:00.000Z') },
    ]);
    prisma.propertyIncome.findMany.mockResolvedValue([
      { amount: '3000000.00', currency: 'NGN', received_on: new Date('2026-05-01T00:00:00.000Z'), period_start: new Date('2025-10-25T00:00:00.000Z'), period_end: new Date('2026-09-24T00:00:00.000Z') },
    ]);
    prisma.propertyExpense.findMany.mockResolvedValue([
      { amount: '600000.00', currency: 'NGN', incurred_on: new Date('2026-06-01T00:00:00.000Z') },
    ]);
    const metrics = await service.getMetrics('property-1', { id: 'owner-1', role: 'landlord' }, { from: '2025-10-25', to: '2026-10-25', page: 1, limit: 20 });
    expect(metrics.income.total_income).toBe(3000000);
    expect(metrics.expenses).toBe(600000);
    expect(metrics.net_income).toBe(2400000);
    expect(metrics.appreciation?.percentage).toBe(25);
    expect(metrics.gross_yield_percent).not.toBeNull();
    expect(metrics.net_yield_percent).not.toBeNull();
  });
});