import { Test, TestingModule } from '@nestjs/testing';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { PropertyService } from './property.service';
import { PrismaService } from '../prisma/prisma.service';
import { GeocodingService } from '../geocoding/geocoding.service';
import { NotFoundException } from '../common/exceptions/not-found.exception';

describe('PropertyService - drafts', () => {
  let service: PropertyService;
  let prisma: any;

  const dto = {
    property_title: 'Cozy Bungalow', property_type: 'bungalow', property_category: 'rent',
    address: '12 Lekki Close', city: 'Lagos', state: 'Lagos', property_description: 'Nice.', price: 5000000,
  };

  beforeEach(async () => {
    prisma = {
      property: {
        create: jest.fn().mockImplementation(async ({ data }: any) => ({ id: 'p1', ...data })),
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({ id: 'p1', images: [] }),
      },
    };
    const geocoding = {
      geocodeAddress: jest.fn().mockResolvedValue(null),
      reverseGeocodeCoordinates: jest.fn(),
      getPlaceDetails: jest.fn(),
      isEnabled: jest.fn().mockReturnValue(false),
    };
    const cache = { get: jest.fn().mockResolvedValue(1), set: jest.fn(), del: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PropertyService,
        { provide: PrismaService, useValue: prisma },
        { provide: GeocodingService, useValue: geocoding },
        { provide: CACHE_MANAGER, useValue: cache },
      ],
    }).compile();
    service = module.get(PropertyService);
    jest.spyOn(service['logger'], 'log').mockImplementation(() => undefined);
    jest.spyOn(service['logger'], 'warn').mockImplementation(() => undefined);
  });

  it('creates a private draft when save_as_draft is true', async () => {
    await service.createProperty('owner-1', { ...dto, save_as_draft: true } as any);
    expect(prisma.property.create.mock.calls[0][0].data.status).toBe('draft');
  });

  it('submits straight for review when save_as_draft is not set', async () => {
    await service.createProperty('owner-1', dto as any);
    expect(prisma.property.create.mock.calls[0][0].data.status).toBe('pending');
  });

  it('keeps a draft a draft while the owner edits it', async () => {
    prisma.property.findUnique.mockResolvedValue({ id: 'p1', user_id: 'owner-1', status: 'draft', images: [] });
    await service.updateProperty('p1', 'owner-1', 'user', { property_title: 'New title' } as any);
    expect(prisma.property.update.mock.calls[0][0].data.status).toBeUndefined();
  });

  it('sends an approved listing back to review when the owner edits it', async () => {
    prisma.property.findUnique.mockResolvedValue({ id: 'p1', user_id: 'owner-1', status: 'approved', images: [] });
    await service.updateProperty('p1', 'owner-1', 'user', { property_title: 'New title' } as any);
    expect(prisma.property.update.mock.calls[0][0].data.status).toBe('pending');
  });

  it('never writes the save_as_draft flag to the database on edits', async () => {
    prisma.property.findUnique.mockResolvedValue({ id: 'p1', user_id: 'owner-1', status: 'draft', images: [] });
    await service.updateProperty('p1', 'owner-1', 'user', { save_as_draft: true } as any);
    expect(prisma.property.update.mock.calls[0][0].data).not.toHaveProperty('save_as_draft');
  });

  it('hides drafts from the public detail page', async () => {
    prisma.property.findUnique.mockResolvedValue({ id: 'p1', status: 'draft', reviews: [], images: [] });
    await expect(service.fetchPropertyById('p1')).rejects.toThrow(NotFoundException);
    expect(prisma.property.update).not.toHaveBeenCalled(); // no view counted
  });
});