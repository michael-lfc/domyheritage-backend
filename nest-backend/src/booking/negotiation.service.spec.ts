import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NegotiationService } from './negotiation.service';

describe('NegotiationService', () => {
  let service: NegotiationService;
  const prisma: any = {
    property: { findUnique: jest.fn() },
    propertyNegotiation: { findUnique: jest.fn(), create: jest.fn(), findMany: jest.fn(), updateMany: jest.fn() },
    offer: { findFirst: jest.fn(), create: jest.fn(), updateMany: jest.fn() },
    negotiationMessage: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  const txOfferFindFirst = jest.fn().mockResolvedValue(null);
  const txOfferUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
  const txOfferCreate = jest.fn().mockResolvedValue({ id: 'offer-1', amount: '4500000.00', status: 'pending' });
  const txNegotiationUpdateMany = jest.fn().mockResolvedValue({ count: 1 });

  const negotiation = {
    id: 'neg-1',
    property_id: 'property-1',
    tenant_id: 'tenant-1',
    landlord_id: 'landlord-1',
    status: 'open',
    currency: 'NGN',
  };
  const txNegotiationCreate = jest.fn().mockResolvedValue(negotiation);

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [NegotiationService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(NegotiationService);
    prisma.property.findUnique.mockResolvedValue({
      id: 'property-1',
      user_id: 'landlord-1',
      landlord_id: null,
      property_category: 'rent',
      price: { toString: () => '5000000.00' },
      currency: 'NGN',
      status: 'approved',
      availability_status: 'available',
    });
    prisma.propertyNegotiation.findUnique.mockResolvedValue(null);
    prisma.propertyNegotiation.create.mockResolvedValue(negotiation);
    prisma.offer.findFirst.mockResolvedValue(null);
    txOfferFindFirst.mockClear().mockResolvedValue(null);
    txOfferUpdateMany.mockClear().mockResolvedValue({ count: 1 });
    txOfferCreate.mockClear().mockResolvedValue({ id: 'offer-1', amount: '4500000.00', status: 'pending' });
    txNegotiationUpdateMany.mockClear().mockResolvedValue({ count: 1 });
    txNegotiationCreate.mockClear().mockResolvedValue(negotiation);
    prisma.$transaction.mockImplementation(async (callback: (tx: any) => unknown) => callback({
      offer: { findFirst: txOfferFindFirst, updateMany: txOfferUpdateMany, create: txOfferCreate },
      negotiationMessage: { create: jest.fn() },
      property: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      propertyNegotiation: { updateMany: txNegotiationUpdateMany, create: txNegotiationCreate },
    }));
  });

  it('creates a thread for a rentable property and tenant', async () => {
    const result = await service.startForProperty('tenant-1', 'property-1');
    expect(txNegotiationCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ property_id: 'property-1', tenant_id: 'tenant-1', landlord_id: 'landlord-1' }),
    }));
    expect(result.negotiation).toEqual(negotiation);
  });

  it('does not allow a landlord to negotiate their own property', async () => {
    await expect(service.startForProperty('landlord-1', 'property-1')).rejects.toThrow(BadRequestException);
  });

  it("creates an initial offer in the property's currency", async () => {
    prisma.propertyNegotiation.findUnique.mockResolvedValue(negotiation);
    const result = await service.makeOffer('neg-1', 'tenant-1', { amount: 4500000 });
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(txNegotiationUpdateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'neg-1', status: 'open' },
      data: expect.objectContaining({ updated_at: expect.any(Date) }),
    }));
    expect(result.message).toBe('Offer submitted.');
  });

  it('requires the other party to answer a pending offer before another offer', async () => {
    prisma.propertyNegotiation.findUnique.mockResolvedValue(negotiation);
    txOfferFindFirst.mockResolvedValue({ id: 'offer-1', user_id: 'tenant-1', status: 'pending' });
    await expect(service.makeOffer('neg-1', 'tenant-1', { amount: 4400000 })).rejects.toThrow(BadRequestException);
  });

  it('allows the other party to counter an offer', async () => {
    prisma.propertyNegotiation.findUnique.mockResolvedValue(negotiation);
    txOfferFindFirst.mockResolvedValue({ id: 'offer-1', user_id: 'tenant-1', status: 'pending' });
    await service.makeOffer('neg-1', 'landlord-1', { amount: 4800000 });
    expect(txOfferUpdateMany).toHaveBeenCalledWith({
      where: { id: 'offer-1', status: 'pending' },
      data: { status: 'countered' },
    });
    expect(txOfferCreate).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ parent_offer_id: 'offer-1', status: 'pending' }),
    }));
  });

  it('prevents a non-participant from reading a negotiation', async () => {
    prisma.propertyNegotiation.findUnique.mockResolvedValue(negotiation);
    await expect(service.getOne('neg-1', 'intruder')).rejects.toThrow(ForbiddenException);
  });

  it('allows an admin to read a negotiation outside their own participation', async () => {
    prisma.propertyNegotiation.findUnique.mockResolvedValue(negotiation);
    await expect(service.getOne('neg-1', 'admin-1', 'admin')).resolves.toBe(negotiation);
  });

  it('lists every negotiation for an admin property view', async () => {
    prisma.propertyNegotiation.findMany.mockResolvedValue([]);
    await service.listForProperty('admin-1', 'property-1', 'admin');
    expect(prisma.propertyNegotiation.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { property_id: 'property-1' },
    }));
  });

  it('records the agreed amount when the other party accepts an offer', async () => {
    prisma.propertyNegotiation.findUnique.mockResolvedValue(negotiation);
    prisma.offer.findFirst.mockResolvedValue({
      id: 'offer-1',
      negotiation_id: 'neg-1',
      user_id: 'tenant-1',
      amount: { toString: () => '4800000.00' },
      currency: 'NGN',
      status: 'pending',
    });

    await service.decideOffer('neg-1', 'offer-1', 'landlord-1', { decision: 'accepted' });

    expect(txOfferUpdateMany).toHaveBeenCalledWith({
      where: { id: 'offer-1', negotiation_id: 'neg-1', status: 'pending' },
      data: { status: 'accepted' },
    });
    expect(txNegotiationUpdateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'neg-1', status: 'open' },
      data: expect.objectContaining({ status: 'agreed', agreed_amount: { toString: expect.any(Function) }, currency: 'NGN' }),
    }));
  });
});
