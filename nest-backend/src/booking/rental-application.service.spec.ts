import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RentalApplicationService } from './rental-application.service';

describe('RentalApplicationService', () => {
  let service: RentalApplicationService;
  const prisma: any = {
    property: { findUnique: jest.fn(), updateMany: jest.fn() },
    rentalApplication: { findFirst: jest.fn(), create: jest.fn(), findUnique: jest.fn(), updateMany: jest.fn(), findMany: jest.fn() },
    propertyNegotiation: { findUnique: jest.fn(), updateMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const property = {
    id: 'property-1',
    user_id: 'landlord-1',
    landlord_id: null,
    property_title: 'Flat',
    property_category: 'rent',
    price: { toString: () => '5000000.00' },
    currency: 'NGN',
    status: 'approved',
    availability_status: 'available',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [RentalApplicationService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = module.get(RentalApplicationService);
    prisma.property.findUnique.mockResolvedValue(property);
    prisma.property.updateMany.mockResolvedValue({ count: 1 });
    prisma.$transaction.mockImplementation((callback: (tx: any) => unknown) => callback(prisma));
    prisma.rentalApplication.findFirst.mockResolvedValue(null);
    prisma.rentalApplication.create.mockResolvedValue({ id: 'app-1', listed_price: '5000000.00' });
  });

  it('snapshots the advertised price for a direct rental application', async () => {
    await service.create('tenant-1', { property_id: 'property-1' });
    expect(prisma.rentalApplication.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ listed_price: '5000000.00', negotiation_id: null, currency: 'NGN' }),
    }));
  });

  it('snapshots the accepted negotiated amount instead of the listing price', async () => {
    prisma.propertyNegotiation.findUnique.mockResolvedValue({
      id: 'neg-1',
      property_id: 'property-1',
      tenant_id: 'tenant-1',
      landlord_id: 'landlord-1',
      status: 'agreed',
      agreed_amount: { toString: () => '4800000.00' },
      currency: 'NGN',
    });
    await service.create('tenant-1', { property_id: 'property-1', negotiation_id: 'neg-1' });
    expect(prisma.rentalApplication.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ listed_price: '4800000.00', negotiation_id: 'neg-1' }),
    }));
  });

  it('rejects an application linked to a negotiation that is not agreed', async () => {
    prisma.propertyNegotiation.findUnique.mockResolvedValue({
      id: 'neg-1', property_id: 'property-1', tenant_id: 'tenant-1',
      landlord_id: 'landlord-1', status: 'open', agreed_amount: null, currency: 'NGN',
    });
    await expect(service.create('tenant-1', {
      property_id: 'property-1', negotiation_id: 'neg-1',
    })).rejects.toThrow(BadRequestException);
  });

  it('rejects a duplicate active application', async () => {
    prisma.rentalApplication.findFirst.mockResolvedValue({ id: 'existing' });
    await expect(service.create('tenant-1', { property_id: 'property-1' })).rejects.toThrow(BadRequestException);
  });

  it('does not require the current advertised price to equal an accepted negotiated snapshot during approval', async () => {
    prisma.rentalApplication.findUnique.mockResolvedValue({
      id: 'app-1',
      property_id: 'property-1',
      landlord_id: 'landlord-1',
      status: 'pending',
      listed_price: { toString: () => '4800000.00' },
      currency: 'NGN',
      negotiation_id: 'neg-1',
      property: { status: 'approved', availability_status: 'available' },
      negotiation: {
        id: 'neg-1', status: 'agreed',
        agreed_amount: { toString: () => '4800000.00' }, currency: 'NGN',
      },
    });
    prisma.rentalApplication.updateMany.mockResolvedValue({ count: 1 });
    prisma.rentalApplication.findUnique.mockResolvedValueOnce({
      id: 'app-1',
      property_id: 'property-1',
      landlord_id: 'landlord-1',
      status: 'pending',
      listed_price: { toString: () => '4800000.00' },
      currency: 'NGN',
      negotiation_id: 'neg-1',
      property: { status: 'approved', availability_status: 'available' },
      negotiation: {
        id: 'neg-1', status: 'agreed',
        agreed_amount: { toString: () => '4800000.00' }, currency: 'NGN',
      },
    }).mockResolvedValueOnce({ id: 'app-1', status: 'approved' });
    await service.decide('app-1', 'landlord-1', 'user', { decision: 'approved' });
    expect(prisma.property.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'property-1', status: 'approved', availability_status: 'available' },
    }));
    expect(prisma.rentalApplication.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'app-1', status: 'pending' },
    }));
  });

  it('reopens the negotiation thread when a landlord rejects a negotiated rental application', async () => {
    prisma.rentalApplication.findUnique.mockResolvedValue({
      id: 'app-1',
      landlord_id: 'landlord-1',
      status: 'pending',
      negotiation_id: 'neg-1',
      property: { status: 'approved', availability_status: 'available' },
      negotiation: { id: 'neg-1', status: 'agreed' },
    });
    prisma.rentalApplication.updateMany.mockResolvedValue({ count: 1 });
    prisma.rentalApplication.findUnique
      .mockResolvedValueOnce({
        id: 'app-1',
        landlord_id: 'landlord-1',
        status: 'pending',
        negotiation_id: 'neg-1',
        property: { status: 'approved', availability_status: 'available' },
        negotiation: { id: 'neg-1', status: 'agreed' },
      })
      .mockResolvedValueOnce({ id: 'app-1', status: 'rejected' });

    await service.decide('app-1', 'landlord-1', 'user', {
      decision: 'rejected',
      rejection_reason: 'Please submit a revised offer.',
    });

    expect(prisma.propertyNegotiation.updateMany).toHaveBeenCalledWith({
      where: { id: 'neg-1', status: 'agreed' },
      data: { status: 'open', agreed_amount: null, agreed_at: null },
    });
  });

});