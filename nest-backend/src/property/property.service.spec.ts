import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { PropertyService } from './property.service';
import { PrismaService } from '../prisma/prisma.service';
import { GeocodingService } from '../geocoding/geocoding.service';
import { MapSortDto } from './dto/map-search.dto';
import { NotFoundException } from '../common/exceptions/not-found.exception';

describe('PropertyService', () => {
  let service: PropertyService;
  let prisma: any;
  let cacheManager: { get: jest.Mock; set: jest.Mock; del: jest.Mock };
  let geocoding: {
    geocodeAddress: jest.Mock;
    reverseGeocodeCoordinates: jest.Mock;
    geocodeSearchTerm: jest.Mock;
    getPlaceDetails: jest.Mock;
    autocomplete: jest.Mock;
    isEnabled: jest.Mock;
  };

  const userId = 'user-1';

  // Minimal valid DTO satisfying validateRequiredFields()
  const validCreateDto = {
    property_title: 'Cozy 3-Bedroom Bungalow',
    property_type: 'bungalow',
    property_category: 'residential',
    address: '12 Lekki Close',
    city: 'Lagos',
    state: 'Lagos',
    property_description: 'A lovely home near the water.',
    price: 50000000,
  };

  // Standard geocode result returned by a successful Google call
  const mockGeoResult = {
    latitude: 6.4474,
    longitude: 3.4736,
    formatted_address: '12 Lekki Close, Lagos, Nigeria',
    google_place_id: 'ChIJ_R4gWMuOOxARtHRMWMPGJ3E',
    country_code: 'NG',
  };

  beforeEach(async () => {
    prisma = {
      property: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      $transaction: jest.fn(),
      transaction: { updateMany: jest.fn() },
      propertyValuation: { updateMany: jest.fn() },
      propertyExpense: { updateMany: jest.fn() },
      propertyIncome: { updateMany: jest.fn() },
      investment: { updateMany: jest.fn() },
      inspection: { deleteMany: jest.fn() },
      viewingSchedule: { deleteMany: jest.fn() },
      offer: { deleteMany: jest.fn() },
      rentalApplication: { deleteMany: jest.fn() },
      booking: { deleteMany: jest.fn() },
      propertyNegotiation: { deleteMany: jest.fn() },
      governanceProposal: { deleteMany: jest.fn() },
      documentVault: { deleteMany: jest.fn() },
      maintenanceTicket: { deleteMany: jest.fn() },
      tenantProfile: { deleteMany: jest.fn() },
      favorite: { deleteMany: jest.fn() },
      review: { deleteMany: jest.fn() },
      propertyImage: { deleteMany: jest.fn() },
      propertyAmenity: { deleteMany: jest.fn() },
      construction: { deleteMany: jest.fn() },
    };

    cacheManager = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
    };

    geocoding = {
      geocodeAddress: jest.fn(),
      reverseGeocodeCoordinates: jest.fn(),
      geocodeSearchTerm: jest.fn(),
      getPlaceDetails: jest.fn(),
      autocomplete: jest.fn(),
      isEnabled: jest.fn().mockReturnValue(true),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PropertyService,
        { provide: PrismaService, useValue: prisma },
        { provide: GeocodingService, useValue: geocoding },
        { provide: CACHE_MANAGER, useValue: cacheManager },
      ],
    }).compile();

    service = module.get<PropertyService>(PropertyService);

    // Silence Logger noise in test output
    jest.spyOn(service['logger'], 'log').mockImplementation(() => undefined);
    jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
    jest.spyOn(service['logger'], 'warn').mockImplementation(() => undefined);

    jest.clearAllMocks();
    prisma.$transaction.mockImplementation(async (callback: (tx: any) => Promise<unknown>) => callback(prisma));
    geocoding.isEnabled.mockReturnValue(true);
    geocoding.reverseGeocodeCoordinates.mockResolvedValue({
      ...mockGeoResult,
      country_code: 'NG',
    });
    jest.spyOn(service['logger'], 'log').mockImplementation(() => undefined);
    jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
    jest.spyOn(service['logger'], 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ────────────────────────────────────────────────────────────
  // createProperty()
  // ────────────────────────────────────────────────────────────
  describe('createProperty', () => {
    it('geocodes the address via Google when no coordinates are provided', async () => {
      cacheManager.get.mockResolvedValue(1);
      geocoding.geocodeAddress.mockResolvedValue(mockGeoResult);
      const createdProperty = { id: 'prop-1', ...validCreateDto, ...mockGeoResult };
      prisma.property.create.mockResolvedValue(createdProperty);

      await service.createProperty(userId, { ...validCreateDto } as any);

      expect(geocoding.geocodeAddress).toHaveBeenCalledWith(
        '12 Lekki Close, Lagos, Lagos, Nigeria',
        'NG',
      );
      expect(prisma.property.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            latitude: mockGeoResult.latitude,
            longitude: mockGeoResult.longitude,
            formatted_address: mockGeoResult.formatted_address,
            google_place_id: mockGeoResult.google_place_id,
          }),
        }),
      );
    });

    it('validates map-picker coordinates through the selected Google place', async () => {
      cacheManager.get.mockResolvedValue(1);
      geocoding.getPlaceDetails.mockResolvedValue({
        ...mockGeoResult,
        country_code: 'NG',
      });
      prisma.property.create.mockResolvedValue({ id: 'prop-1' });

      await service.createProperty(userId, {
        ...validCreateDto,
        latitude: 6.5,
        longitude: 3.5,
        formatted_address: 'Custom Address, Lagos',
        google_place_id: 'custom-place-id',
      } as any);

      expect(geocoding.geocodeAddress).not.toHaveBeenCalled();
      expect(geocoding.getPlaceDetails).toHaveBeenCalledWith('custom-place-id');
      expect(prisma.property.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            latitude: mockGeoResult.latitude,
            longitude: mockGeoResult.longitude,
            formatted_address: 'Custom Address, Lagos',
            google_place_id: mockGeoResult.google_place_id,
          }),
        }),
      );
    });

    it('reverse-geocodes raw coordinates before persisting them', async () => {
      geocoding.reverseGeocodeCoordinates.mockResolvedValue({
        ...mockGeoResult,
        country_code: 'NG',
      });
      prisma.property.create.mockResolvedValue({ id: 'prop-1' });

      await service.createProperty(userId, {
        ...validCreateDto,
        latitude: 6.5,
        longitude: 3.5,
      } as any);

      expect(geocoding.reverseGeocodeCoordinates).toHaveBeenCalledWith(6.5, 3.5);
    });

    it('creates the property with null coordinates when geocoding fails, without throwing', async () => {
      cacheManager.get.mockResolvedValue(1);
      geocoding.geocodeAddress.mockResolvedValue(null);
      prisma.property.create.mockResolvedValue({ id: 'prop-1' });

      const result = await service.createProperty(userId, {
        ...validCreateDto,
      } as any);

      expect(prisma.property.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            latitude: null,
            longitude: null,
            formatted_address: null,
            google_place_id: null,
          }),
        }),
      );
      expect(result.message).toContain('Property submitted successfully');
    });

    it('creates a property with sensible defaults applied and invalidates the cache', async () => {
      cacheManager.get.mockResolvedValue(1);
      geocoding.geocodeAddress.mockResolvedValue(mockGeoResult);
      const createdProperty = { id: 'prop-1', ...validCreateDto };
      prisma.property.create.mockResolvedValue(createdProperty);

      const result = await service.createProperty(userId, {
        ...validCreateDto,
      } as any);

      expect(prisma.property.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            user_id: userId,
            property_title: validCreateDto.property_title,
            currency: 'NGN',
            country: 'Nigeria',
            price_includes_tax: false,
            inspection_approval: false,
            interior_features: [],
          }),
        }),
      );
      expect(cacheManager.set).toHaveBeenCalledWith('properties:cache-version', 2);
      expect(result).toEqual({
        message: 'Property submitted successfully. Pending admin approval.',
        property: createdProperty,
      });
    });

    it('marks the first image as primary when images are provided', async () => {
      cacheManager.get.mockResolvedValue(1);
      geocoding.geocodeAddress.mockResolvedValue(mockGeoResult);
      prisma.property.create.mockResolvedValue({ id: 'prop-1' });

      await service.createProperty(userId, {
        ...validCreateDto,
        images: ['https://cdn.example.com/a.png', 'https://cdn.example.com/b.png'],
      } as any);

      expect(prisma.property.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            images: {
              create: [
                { image_url: 'https://cdn.example.com/a.png', is_primary: true },
                { image_url: 'https://cdn.example.com/b.png', is_primary: false },
              ],
            },
          }),
        }),
      );
    });

    it('throws BadRequestException listing each missing required field, without hitting the DB', async () => {
      cacheManager.get.mockResolvedValue(1);
      const { price, city, ...incomplete } = validCreateDto;

      await expect(
        service.createProperty(userId, incomplete as any),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.property.create).not.toHaveBeenCalled();
      expect(geocoding.geocodeAddress).not.toHaveBeenCalled();
    });

    it('respects an explicitly provided currency and country instead of the defaults', async () => {
      cacheManager.get.mockResolvedValue(1);
      geocoding.geocodeAddress.mockResolvedValue({
        ...mockGeoResult,
        country_code: 'GH',
      });
      prisma.property.create.mockResolvedValue({ id: 'prop-1' });

      await service.createProperty(userId, {
        ...validCreateDto,
        currency: 'USD',
        country: 'Ghana',
      } as any);

      expect(prisma.property.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            currency: 'USD',
            country: 'Ghana',
          }),
        }),
      );
      // The geocoded address string should reflect the overridden country
      expect(geocoding.geocodeAddress).toHaveBeenCalledWith(
        expect.stringContaining('Ghana'),
        'GH',
      );
    });
  });

  // ────────────────────────────────────────────────────────────
  // fetchProperties()
  // ────────────────────────────────────────────────────────────
  describe('fetchProperties', () => {
    it('returns the cached result directly on a cache hit, without querying the DB', async () => {
      const cached = { data: [], meta: { total: 0, page: 1, limit: 10, total_pages: 0 } };
      cacheManager.get
        .mockResolvedValueOnce(1) // cache version lookup
        .mockResolvedValueOnce(cached); // cache key lookup

      const result = await service.fetchProperties({} as any);

      expect(prisma.property.findMany).not.toHaveBeenCalled();
      expect(result).toEqual(cached);
    });

    it('queries the DB, computes avg_rating, and caches the result on a cache miss', async () => {
      cacheManager.get
        .mockResolvedValueOnce(1)
        .mockResolvedValueOnce(null);

      const dbProperties = [
        { id: 'prop-1', reviews: [{ rating: 4 }, { rating: 5 }] },
        { id: 'prop-2', reviews: [] },
      ];
      prisma.property.findMany.mockResolvedValue(dbProperties);
      prisma.property.count.mockResolvedValue(2);

      const result = await service.fetchProperties({ page: 1, limit: 10 } as any);

      expect(prisma.property.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { status: 'approved', country_code: 'NG' },
          skip: 0,
          take: 10,
        }),
      );
      expect(result.data[0]).toMatchObject({ id: 'prop-1', avg_rating: 4.5 });
      expect(result.data[1]).toMatchObject({ id: 'prop-2', avg_rating: 0 });
      expect(result.meta).toEqual({ total: 2, page: 1, limit: 10, total_pages: 1 });
    });

    it('builds a case-insensitive OR search across title, description, city, state, and address', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      await service.fetchProperties({ search: 'lekki' } as any);

      const callArgs = prisma.property.findMany.mock.calls[0][0];
      expect(callArgs.where.OR).toEqual(
        expect.arrayContaining([
          { property_title: { contains: 'lekki', mode: 'insensitive' } },
          { city: { contains: 'lekki', mode: 'insensitive' } },
        ]),
      );
    });

    it('requires every word of a multi-word search to match somewhere (AND of per-word ORs)', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      await service.fetchProperties({ search: 'victoria island, lagos' } as any);

      const callArgs = prisma.property.findMany.mock.calls[0][0];
      expect(callArgs.where.OR).toBeUndefined();
      expect(callArgs.where.AND).toHaveLength(3);
      expect(callArgs.where.AND[0].OR).toEqual(
        expect.arrayContaining([
          { city: { contains: 'victoria', mode: 'insensitive' } },
          { address: { contains: 'victoria', mode: 'insensitive' } },
        ]),
      );
      expect(callArgs.where.AND[2].OR).toEqual(
        expect.arrayContaining([
          { state: { contains: 'lagos', mode: 'insensitive' } },
        ]),
      );
    });

    it('ignores a search made up only of spaces or commas', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      await service.fetchProperties({ search: ' , ' } as any);

      const callArgs = prisma.property.findMany.mock.calls[0][0];
      expect(callArgs.where.OR).toBeUndefined();
      expect(callArgs.where.AND).toBeUndefined();
    });

    it('applies a min/max price range filter using stringified values', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      await service.fetchProperties({ min_price: 1000000, max_price: 5000000 } as any);

      const callArgs = prisma.property.findMany.mock.calls[0][0];
      expect(callArgs.where.price).toEqual({ gte: '1000000', lte: '5000000' });
    });

    it('only returns listings in the requested currency', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      await service.fetchProperties({ currency: 'usd', max_price: 150000 } as any);

      const callArgs = prisma.property.findMany.mock.calls[0][0];
      expect(callArgs.where.currency).toBe('USD');
      expect(callArgs.where.price).toEqual({ lte: '150000' });
    });

    it('drops the default Nigeria restriction for a worldwide search', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      await service.fetchProperties({ worldwide: true } as any);

      const callArgs = prisma.property.findMany.mock.calls[0][0];
      expect(callArgs.where.country_code).toBeUndefined();
    });

    it('filters to an explicit country_code instead of Nigeria', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      await service.fetchProperties({ country_code: 'gh' } as any);

      const callArgs = prisma.property.findMany.mock.calls[0][0];
      expect(callArgs.where.country_code).toBe('GH');
    });

    it('applies availability and comparative bedroom filters', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      await service.fetchProperties({
        availability_status: 'available',
        min_bedrooms: 3,
        max_bedrooms: 5,
      } as any);

      const callArgs = prisma.property.findMany.mock.calls[0][0];
      expect(callArgs.where).toEqual(
        expect.objectContaining({
          availability_status: 'available',
          bedrooms: { gte: 3, lte: 5 },
        }),
      );
    });

    it('sorts by price ascending when sort=price_asc', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      await service.fetchProperties({ sort: 'price_asc' } as any);

      const callArgs = prisma.property.findMany.mock.calls[0][0];
      expect(callArgs.orderBy).toEqual({ price: 'asc' });
    });

    it('defaults to newest-first ordering when no sort is specified', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      await service.fetchProperties({} as any);

      const callArgs = prisma.property.findMany.mock.calls[0][0];
      expect(callArgs.orderBy).toEqual({ created_at: 'desc' });
    });

    it('calculates the correct skip offset for pagination', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      await service.fetchProperties({ page: 3, limit: 20 } as any);

      const callArgs = prisma.property.findMany.mock.calls[0][0];
      expect(callArgs.skip).toBe(40);
      expect(callArgs.take).toBe(20);
    });
  });

  // ────────────────────────────────────────────────────────────
  // fetchApprovedProperties() — thin delegate
  // ────────────────────────────────────────────────────────────
  describe('fetchApprovedProperties', () => {
    it('delegates directly to fetchProperties with the same dto', async () => {
      const dto = { page: 2 } as any;
      const spy = jest
        .spyOn(service, 'fetchProperties')
        .mockResolvedValue({ data: [], meta: {} } as any);

      await service.fetchApprovedProperties(dto);

      expect(spy).toHaveBeenCalledWith({ ...dto });
    });
  });

  // ────────────────────────────────────────────────────────────
  // fetchPropertiesNearby() — radius search
  // ────────────────────────────────────────────────────────────
  describe('fetchPropertiesNearby', () => {
    const nearCandidate = {
      id: 'prop-near',
      price: '1000000',
      created_at: new Date('2026-01-02'),
      latitude: 6.4474,
      longitude: 3.4736,
      reviews: [],
    };

    const farCandidate = {
      id: 'prop-far',
      price: '2000000',
      created_at: new Date('2026-01-01'),
      latitude: 10.0,
      longitude: 10.0,
      reviews: [],
    };

    it('validates default-Nigeria lat/lng coordinates when no country is supplied', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      geocoding.reverseGeocodeCoordinates.mockResolvedValue({
        ...mockGeoResult,
        country_code: 'NG',
      });
      prisma.property.findMany.mockResolvedValue([nearCandidate]);

      const result = await service.fetchPropertiesNearby({
        lat: 6.4474,
        lng: 3.4736,
        radius_km: 5,
      } as any);

      expect(geocoding.geocodeAddress).not.toHaveBeenCalled();
      expect(geocoding.geocodeSearchTerm).not.toHaveBeenCalled();
      expect(geocoding.getPlaceDetails).not.toHaveBeenCalled();
      expect(geocoding.reverseGeocodeCoordinates).toHaveBeenCalledWith(6.4474, 3.4736);
      expect(result.data).toHaveLength(1);
      expect(result.data[0].id).toBe('prop-near');
      expect(result.data[0].distance_km).toBe(0);
      expect(result.center).toEqual(
        expect.objectContaining({ latitude: 6.4474, longitude: 3.4736, radius_km: 5 }),
      );
    });

    it('throws BadRequestException when lat is provided without lng', async () => {
      await expect(
        service.fetchPropertiesNearby({ lat: 6.4474 } as any),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.property.findMany).not.toHaveBeenCalled();
    });

    it('rejects explicit coordinates that reverse-geocode outside the selected country', async () => {
      geocoding.reverseGeocodeCoordinates.mockResolvedValue({
        ...mockGeoResult,
        country_code: 'GB',
      });

      await expect(
        service.fetchPropertiesNearby({
          lat: 6.4474,
          lng: 3.4736,
          country_code: 'NG',
        } as any),
      ).rejects.toThrow('selected country');
    });

    it('throws BadRequestException when no location is supplied at all', async () => {
      await expect(service.fetchPropertiesNearby({} as any)).rejects.toThrow(
        BadRequestException,
      );

      expect(prisma.property.findMany).not.toHaveBeenCalled();
    });

    it('resolves the centre via geocodeSearchTerm when a free-text location is given', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      geocoding.geocodeSearchTerm.mockResolvedValue(mockGeoResult);
      prisma.property.findMany.mockResolvedValue([]);

      await service.fetchPropertiesNearby({ location: 'Lekki Phase 1, Lagos' } as any);

      expect(geocoding.geocodeSearchTerm).toHaveBeenCalledWith(
        'Lekki Phase 1, Lagos',
        'NG',
      );
    });

    it('resolves the centre via getPlaceDetails when a place_id is given', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      geocoding.getPlaceDetails.mockResolvedValue({
        ...mockGeoResult,
        country_code: 'NG',
      });
      prisma.property.findMany.mockResolvedValue([]);

      await service.fetchPropertiesNearby({ place_id: 'ChIJ_R4gWMuOOxARtHRMWMPGJ3E' } as any);

      expect(geocoding.getPlaceDetails).toHaveBeenCalledWith('ChIJ_R4gWMuOOxARtHRMWMPGJ3E');
    });

    it('rejects a place whose authoritative country conflicts with the selected country', async () => {
      geocoding.getPlaceDetails.mockResolvedValue({
        ...mockGeoResult,
        country_code: 'GB',
      });

      await expect(
        service.fetchPropertiesNearby({
          place_id: 'place-in-london',
          country_code: 'NG',
        } as any),
      ).rejects.toThrow('selected country');
    });

    it('allows a place from any country when worldwide mode is enabled', async () => {
      cacheManager.get.mockResolvedValueOnce(null);
      geocoding.getPlaceDetails.mockResolvedValue({
        ...mockGeoResult,
        country_code: 'GB',
      });
      prisma.property.findMany.mockResolvedValue([]);

      await expect(
        service.fetchPropertiesNearby({
          place_id: 'place-in-london',
          country_code: 'NG',
          worldwide: true,
        } as any),
      ).resolves.toBeDefined();
    });

    it('filters out candidates outside the radius after the exact distance check', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([nearCandidate, farCandidate]);

      const result = await service.fetchPropertiesNearby({
        lat: 6.4474,
        lng: 3.4736,
        radius_km: 5,
      } as any);

      const ids = result.data.map((p: any) => p.id);
      expect(ids).toContain('prop-near');
      expect(ids).not.toContain('prop-far');
      expect(result.meta.total).toBe(1);
    });

    it('sorts by price ascending when map_sort=price_asc', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([
        { ...nearCandidate, id: 'expensive', price: '5000000' },
        { ...nearCandidate, id: 'cheap', price: '1000000' },
      ]);

      const result = await service.fetchPropertiesNearby({
        lat: 6.4474,
        lng: 3.4736,
        radius_km: 5,
        map_sort: MapSortDto.price_asc,
      } as any);

      expect(result.data.map((p: any) => p.id)).toEqual(['cheap', 'expensive']);
    });

    it('sorts by distance (nearest first) by default', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      prisma.property.findMany.mockResolvedValue([
        { ...nearCandidate, id: 'closer', latitude: 6.4474, longitude: 3.4736 },
        { ...nearCandidate, id: 'closest', latitude: 6.4474, longitude: 3.4736 },
      ]);

      const result = await service.fetchPropertiesNearby({
        lat: 6.4474,
        lng: 3.4736,
        radius_km: 5,
      } as any);

      // Both are equidistant here, so just confirm distance_km is present and sorted ascending
      const distances = result.data.map((p: any) => p.distance_km);
      expect(distances).toEqual([...distances].sort((a, b) => a - b));
    });

    it('returns the cached result directly on a cache hit, without querying the DB', async () => {
      const cached = {
        data: [],
        center: null,
        meta: { total: 0, page: 1, limit: 10, total_pages: 0 },
      };
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(cached);

      const result = await service.fetchPropertiesNearby({
        lat: 6.4474,
        lng: 3.4736,
      } as any);

      expect(prisma.property.findMany).not.toHaveBeenCalled();
      expect(result).toEqual(cached);
    });
  });

  // ────────────────────────────────────────────────────────────
  // fetchPropertiesInBounds() — viewport search
  // ────────────────────────────────────────────────────────────
  describe('fetchPropertiesInBounds', () => {
    const validBounds = { ne_lat: 6.5, ne_lng: 3.55, sw_lat: 6.4, sw_lng: 3.4 };

    it('throws BadRequestException when bounds are inverted (ne below/left of sw)', async () => {
      await expect(
        service.fetchPropertiesInBounds({
          ne_lat: 6.4,
          ne_lng: 3.4,
          sw_lat: 6.5,
          sw_lng: 3.55,
        } as any),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.property.findMany).not.toHaveBeenCalled();
    });

    it('queries properties within the viewport and computes distance from its centre', async () => {
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(null);
      const property = {
        id: 'prop-1',
        price: '1000000',
        created_at: new Date(),
        latitude: 6.4474,
        longitude: 3.4736,
        reviews: [],
      };
      prisma.property.findMany.mockResolvedValue([property]);
      prisma.property.count.mockResolvedValue(1);

      const result = await service.fetchPropertiesInBounds(validBounds as any);

      const callArgs = prisma.property.findMany.mock.calls[0][0];
      expect(callArgs.where.latitude).toEqual({
        not: null,
        gte: validBounds.sw_lat,
        lte: validBounds.ne_lat,
      });
      expect(callArgs.where.longitude).toEqual({
        not: null,
        gte: validBounds.sw_lng,
        lte: validBounds.ne_lng,
      });
      expect(result.data[0].id).toBe('prop-1');
      expect(result.data[0].distance_km).toBeGreaterThanOrEqual(0);
      expect(result.center).toBeNull();
    });

    it('returns the cached result directly on a cache hit, without querying the DB', async () => {
      const cached = {
        data: [],
        center: null,
        meta: { total: 0, page: 1, limit: 10, total_pages: 0 },
      };
      cacheManager.get.mockResolvedValueOnce(1).mockResolvedValueOnce(cached);

      const result = await service.fetchPropertiesInBounds(validBounds as any);

      expect(prisma.property.findMany).not.toHaveBeenCalled();
      expect(result).toEqual(cached);
    });
  });

  // ────────────────────────────────────────────────────────────
  // autocompleteLocation()
  // ────────────────────────────────────────────────────────────
  describe('autocompleteLocation', () => {
    it('delegates to GeocodingService.autocomplete and wraps the result', async () => {
      const suggestions = [
        {
          place_id: 'ChIJ_R4gWMuOOxARtHRMWMPGJ3E',
          description: 'Lekki Phase 1, Lagos, Nigeria',
          main_text: 'Lekki Phase 1',
          secondary_text: 'Lagos, Nigeria',
        },
      ];
      geocoding.autocomplete.mockResolvedValue(suggestions);

      const result = await service.autocompleteLocation('Lekki');

      expect(geocoding.autocomplete).toHaveBeenCalledWith('Lekki');
      expect(result).toEqual({ suggestions });
    });

    it('returns an empty suggestions array when Google returns nothing', async () => {
      geocoding.autocomplete.mockResolvedValue([]);

      const result = await service.autocompleteLocation('xyz123nonsense');

      expect(result).toEqual({ suggestions: [] });
    });
  });

  // ────────────────────────────────────────────────────────────
  // backfillCoordinates()
  // ────────────────────────────────────────────────────────────
  describe('backfillCoordinates', () => {
    // The service pauses 120ms between geocode calls to respect Google's
    // rate limit — fire that timer immediately so tests stay fast.
    beforeEach(() => {
      jest.spyOn(global, 'setTimeout').mockImplementation(((fn: any) => {
        fn();
        return 0 as any;
      }) as any);
    });

    it('geocodes each pending property and reports updated/failed/remaining counts', async () => {
      const pending = [
        { id: 'p1', address: '1 A St', city: 'Lagos', state: 'Lagos', country: 'Nigeria' },
        { id: 'p2', address: '2 B St', city: 'Lagos', state: 'Lagos', country: 'Nigeria' },
      ];
      prisma.property.findMany.mockResolvedValue(pending);
      geocoding.geocodeAddress
        .mockResolvedValueOnce(mockGeoResult) // p1 succeeds
        .mockResolvedValueOnce(null); // p2 fails
      prisma.property.update.mockResolvedValue(undefined);
      prisma.property.count.mockResolvedValue(148); // remaining after this batch
      cacheManager.get.mockResolvedValue(1);

      const result = await service.backfillCoordinates(50);

      expect(prisma.property.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { latitude: null }, take: 50 }),
      );
      expect(geocoding.geocodeAddress).toHaveBeenNthCalledWith(
        1,
        '1 A St, Lagos, Lagos, Nigeria',
        'NG',
      );
      expect(geocoding.geocodeAddress).toHaveBeenNthCalledWith(
        2,
        '2 B St, Lagos, Lagos, Nigeria',
        'NG',
      );
      expect(prisma.property.update).toHaveBeenCalledTimes(1);
      expect(prisma.property.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: {
          latitude: mockGeoResult.latitude,
          longitude: mockGeoResult.longitude,
          formatted_address: mockGeoResult.formatted_address,
          google_place_id: mockGeoResult.google_place_id,
        },
      });
      expect(result).toEqual({
        message: 'Backfill batch complete',
        processed: 2,
        updated: 1,
        failed: 1,
        remaining: 148,
      });
    });

    it('counts a country-mismatched geocode as failed without updating', async () => {
      prisma.property.findMany.mockResolvedValue([
        {
          id: 'p1',
          address: '10 Downing Street',
          city: 'London',
          state: 'London',
          country: 'United Kingdom',
          country_code: 'GB',
        },
      ]);
      geocoding.geocodeAddress.mockResolvedValue({
        ...mockGeoResult,
        country_code: 'NG',
      });
      prisma.property.count.mockResolvedValue(1);

      const result = await service.backfillCoordinates(50);

      expect(prisma.property.update).not.toHaveBeenCalled();
      expect(result.updated).toBe(0);
      expect(result.failed).toBe(1);
    });

    it('does not invalidate the cache when nothing was updated', async () => {
      prisma.property.findMany.mockResolvedValue([
        { id: 'p1', address: 'Bad Address', city: '', state: '', country: '' },
      ]);
      geocoding.geocodeAddress.mockResolvedValue(null);
      prisma.property.count.mockResolvedValue(1);

      const result = await service.backfillCoordinates(50);

      expect(prisma.property.update).not.toHaveBeenCalled();
      expect(cacheManager.set).not.toHaveBeenCalledWith(
        'properties:cache-version',
        expect.any(Number),
      );
      expect(result.updated).toBe(0);
      expect(result.failed).toBe(1);
    });

    it('returns zeroed counts when there is nothing left to backfill', async () => {
      prisma.property.findMany.mockResolvedValue([]);
      prisma.property.count.mockResolvedValue(0);

      const result = await service.backfillCoordinates(50);

      expect(geocoding.geocodeAddress).not.toHaveBeenCalled();
      expect(result).toEqual({
        message: 'Backfill batch complete',
        processed: 0,
        updated: 0,
        failed: 0,
        remaining: 0,
      });
    });
  });

  // ────────────────────────────────────────────────────────────
  // fetchPropertyById()
  // ────────────────────────────────────────────────────────────
  describe('fetchPropertyById', () => {
    it('returns the property with an incremented view count and computed avg_rating', async () => {
      const property = {
        id: 'prop-1',
        view_count: 10,
        reviews: [{ rating: 3 }, { rating: 5 }],
      };
      prisma.property.findUnique.mockResolvedValue(property);
      prisma.property.update.mockResolvedValue(undefined);

      const result = await service.fetchPropertyById('prop-1');

      expect(prisma.property.update).toHaveBeenCalledWith({
        where: { id: 'prop-1' },
        data: { view_count: { increment: 1 } },
      });
      expect(result).toMatchObject({ id: 'prop-1', view_count: 11, avg_rating: 4 });
    });

    it('returns avg_rating of 0 when the property has no reviews', async () => {
      const property = { id: 'prop-1', view_count: 0, reviews: [] };
      prisma.property.findUnique.mockResolvedValue(property);
      prisma.property.update.mockResolvedValue(undefined);

      const result = await service.fetchPropertyById('prop-1');

      expect(result.avg_rating).toBe(0);
    });

    it('throws NotFoundException when the property does not exist, without incrementing views', async () => {
      prisma.property.findUnique.mockResolvedValue(null);

      await expect(service.fetchPropertyById('missing')).rejects.toThrow(NotFoundException);
      expect(prisma.property.update).not.toHaveBeenCalled();
    });
  });

  // ────────────────────────────────────────────────────────────
  // updateProperty()
  // ────────────────────────────────────────────────────────────
  describe('updateProperty', () => {
    const propertyId = 'prop-1';
    const existingProperty = {
      id: propertyId,
      user_id: userId,
      status: 'approved',
      address: '12 Lekki Close',
      city: 'Lagos',
      state: 'Lagos',
      country: 'Nigeria',
      country_code: 'NG',
      currency: 'NGN',
      images: [{ image_url: 'https://example.com/old.jpg' }],
    };

    it('allows the owner to partially update details and sends the listing back to pending', async () => {
      cacheManager.get.mockResolvedValue(1);
      prisma.property.findUnique.mockResolvedValue(existingProperty);
      prisma.property.update.mockResolvedValue({
        ...existingProperty,
        property_title: 'Updated title',
        status: 'pending',
      });

      await service.updateProperty(propertyId, userId, 'user', {
        property_title: 'Updated title',
      } as any);

      expect(prisma.property.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: propertyId },
          data: expect.objectContaining({
            property_title: 'Updated title',
            status: 'pending',
          }),
        }),
      );
      expect(cacheManager.set).toHaveBeenCalledWith('properties:cache-version', 2);
    });

    it.each(['pending', 'rejected', 'approved'])(
      'does not change an admin-edited listing status (%s)',
      async (status) => {
        cacheManager.get.mockResolvedValue(1);
        prisma.property.findUnique.mockResolvedValue({
          ...existingProperty,
          status,
          user_id: 'another-user',
        });
        prisma.property.update.mockResolvedValue({ ...existingProperty, status });

        await service.updateProperty(propertyId, userId, 'admin', {
          property_title: 'Admin edit',
        } as any);

        const call = prisma.property.update.mock.calls[0][0];
        expect(call.data).not.toHaveProperty('status');
      },
    );

    it('rejects edits from a non-owner who is not an admin', async () => {
      prisma.property.findUnique.mockResolvedValue({
        ...existingProperty,
        user_id: 'another-user',
      });

      await expect(
        service.updateProperty(propertyId, userId, 'user', {
          property_title: 'Not allowed',
        } as any),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.property.update).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the property does not exist', async () => {
      prisma.property.findUnique.mockResolvedValue(null);

      await expect(
        service.updateProperty(propertyId, userId, 'user', {
          property_title: 'Missing property',
        } as any),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.property.update).not.toHaveBeenCalled();
    });

    it('replaces images only when images are included in the request', async () => {
      cacheManager.get.mockResolvedValue(1);
      prisma.property.findUnique.mockResolvedValue(existingProperty);
      prisma.property.update.mockResolvedValue(existingProperty);

      await service.updateProperty(propertyId, userId, 'admin', {
        images: ['https://example.com/new-1.jpg', 'https://example.com/new-2.jpg'],
      } as any);

      expect(prisma.property.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            images: {
              deleteMany: {},
              create: [
                { image_url: 'https://example.com/new-1.jpg', is_primary: true },
                { image_url: 'https://example.com/new-2.jpg', is_primary: false },
              ],
            },
          }),
        }),
      );
    });
  });

  // ────────────────────────────────────────────────────────────
  // deleteProperty()
  // ────────────────────────────────────────────────────────────
  describe('deleteProperty', () => {
    const propertyId = 'prop-1';

    it('rejects permanent deletion by the property owner', async () => {
      await expect(
        service.deleteProperty(propertyId, userId, 'buyer'),
      ).rejects.toThrow(ForbiddenException);

      // Authorization is checked before looking up or deleting the property.
      expect(prisma.property.findUnique).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.property.delete).not.toHaveBeenCalled();
    });

    it('rejects permanent deletion by a non-admin who does not own the property', async () => {
      await expect(
        service.deleteProperty(propertyId, 'another-user', 'buyer'),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.property.findUnique).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.property.delete).not.toHaveBeenCalled();
    });

    it('allows an admin to permanently delete a property they do not own', async () => {
      prisma.property.findUnique.mockResolvedValue({
        id: propertyId,
        user_id: 'someone-else',
      });
      prisma.property.delete.mockResolvedValue(undefined);

      const result = await service.deleteProperty(propertyId, userId, 'admin');

      expect(prisma.property.findUnique).toHaveBeenCalledWith({
        where: { id: propertyId },
      });

      expect(prisma.$transaction).toHaveBeenCalled();

      expect(prisma.property.delete).toHaveBeenCalledWith({
        where: { id: propertyId },
      });

      expect(result).toEqual({
        deleted: true,
        financial_records_preserved: true,
        message: 'Property and associated records deleted successfully',
        property_id: propertyId,
      });
    });

    it('deletes associated inspection records instead of blocking deletion', async () => {
      prisma.property.findUnique.mockResolvedValue({
        id: propertyId,
        user_id: 'someone-else',
      });

      await service.deleteProperty(propertyId, userId, 'admin');

      expect(prisma.inspection.deleteMany).toHaveBeenCalledWith({
        where: { property_id: propertyId },
      });

      expect(prisma.property.delete).toHaveBeenCalledWith({
        where: { id: propertyId },
      });
    });

    it('preserves financial records by unlinking them from the deleted property', async () => {
      prisma.property.findUnique.mockResolvedValue({
        id: propertyId,
        user_id: 'someone-else',
      });

      await service.deleteProperty(propertyId, userId, 'admin');

      expect(prisma.propertyValuation.updateMany).toHaveBeenCalledWith({
        where: { property_id: propertyId },
        data: { property_id: null },
      });

      expect(prisma.propertyExpense.updateMany).toHaveBeenCalledWith({
        where: { property_id: propertyId },
        data: { property_id: null },
      });

      expect(prisma.propertyIncome.updateMany).toHaveBeenCalledWith({
        where: { property_id: propertyId },
        data: { property_id: null },
      });

      expect(prisma.investment.updateMany).toHaveBeenCalledWith({
        where: { property_id: propertyId },
        data: { property_id: null },
      });
    });

    it('throws NotFoundException when an admin tries to delete a property that does not exist', async () => {
      prisma.property.findUnique.mockResolvedValue(null);

      await expect(
        service.deleteProperty(propertyId, userId, 'admin'),
      ).rejects.toThrow(NotFoundException);

      expect(prisma.property.delete).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  // ────────────────────────────────────────────────────────────
  // fetchUserProperties() — thin delegate
  // ────────────────────────────────────────────────────────────
  describe('fetchUserProperties', () => {
    it('delegates to fetchProperties with userId merged into the dto', async () => {
      const dto = { page: 1 } as any;
      const spy = jest
        .spyOn(service, 'fetchProperties')
        .mockResolvedValue({ data: [], meta: {} } as any);

      await service.fetchUserProperties(userId, dto);

      expect(spy).toHaveBeenCalledWith({ ...dto, userId });
    });
  });
});