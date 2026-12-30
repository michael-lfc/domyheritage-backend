import { ServiceUnavailableException } from '@nestjs/common';
import { GeocodingService } from './geocoding.service';

describe('GeocodingService — Nearby Places', () => {
  let service: GeocodingService;
  let httpGet: jest.Mock;
  let cache: { get: jest.Mock; set: jest.Mock };

  beforeEach(() => {
    cache = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
    };

    service = new GeocodingService(
      { get: jest.fn((key: string, fallback?: unknown) => {
        if (key === 'googleMaps.apiKey') return 'test-key';
        return fallback;
      }) } as any,
      cache as any,
    );

    httpGet = jest.fn();
    service['http'] = { get: httpGet } as any;
  });

  it('includes coordinates resolved from each autocomplete place_id', async () => {
    httpGet
      .mockResolvedValueOnce({
        data: {
          status: 'OK',
          predictions: [
            {
              place_id: 'london-place-id',
              description: 'London, UK',
              structured_formatting: {
                main_text: 'London',
                secondary_text: 'UK',
              },
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          status: 'OK',
          result: {
            place_id: 'london-place-id',
            formatted_address: 'London, UK',
            geometry: { location: { lat: 51.5072, lng: -0.1276 } },
            address_components: [
              { short_name: 'GB', types: ['country'] },
            ],
          },
        },
      });

    await expect(service.autocomplete('London', 'GB')).resolves.toEqual([
      {
        place_id: 'london-place-id',
        description: 'London, UK',
        main_text: 'London',
        secondary_text: 'UK',
        latitude: 51.5072,
        longitude: -0.1276,
      },
    ]);

    expect(httpGet).toHaveBeenNthCalledWith(
      2,
      '/place/details/json',
      expect.objectContaining({
        params: expect.objectContaining({
          place_id: 'london-place-id',
          fields: 'place_id,formatted_address,geometry,address_components',
          key: 'test-key',
        }),
      }),
    );
  });

  it('keeps autocomplete suggestions when coordinates cannot be resolved', async () => {
    httpGet
      .mockResolvedValueOnce({
        data: {
          status: 'OK',
          predictions: [
            { place_id: 'place-without-geometry', description: 'Somewhere' },
          ],
        },
      })
      .mockResolvedValueOnce({ data: { status: 'ZERO_RESULTS' } });

    await expect(service.autocomplete('Somewhere', 'GB')).resolves.toEqual([
      {
        place_id: 'place-without-geometry',
        description: 'Somewhere',
        main_text: 'Somewhere',
        secondary_text: '',
        latitude: null,
        longitude: null,
      },
    ]);
  });

  it('normalizes Google Nearby Search results', async () => {
    httpGet.mockResolvedValue({
      data: {
        status: 'OK',
        results: [
          {
            place_id: 'place-1',
            name: 'Example School',
            vicinity: 'Lekki, Lagos',
            types: ['school'],
            rating: 4.5,
            user_ratings_total: 120,
            opening_hours: { open_now: true },
            business_status: 'OPERATIONAL',
            geometry: { location: { lat: 6.45, lng: 3.47 } },
          },
        ],
      },
    });

    await expect(
      service.searchNearbyPlaces(6.4474, 3.4736, 5000, 'school'),
    ).resolves.toEqual([
      expect.objectContaining({
        place_id: 'place-1',
        name: 'Example School',
        formatted_address: 'Lekki, Lagos',
        latitude: 6.45,
        longitude: 3.47,
        types: ['school'],
        open_now: true,
      }),
    ]);

    expect(httpGet).toHaveBeenCalledWith(
      '/place/nearbysearch/json',
      expect.objectContaining({
        params: expect.objectContaining({
          location: '6.4474,3.4736',
          radius: 5000,
          type: 'school',
          key: 'test-key',
        }),
      }),
    );
  });

  it('returns an empty array for ZERO_RESULTS', async () => {
    httpGet.mockResolvedValue({ data: { status: 'ZERO_RESULTS' } });

    await expect(
      service.searchNearbyPlaces(6.4474, 3.4736, 5000),
    ).resolves.toEqual([]);
    expect(cache.set).toHaveBeenCalledWith(
      expect.stringContaining('geocode:nearby-places'),
      [],
      expect.any(Number),
    );
  });

  it('surfaces Google provider failures as service unavailable', async () => {
    httpGet.mockResolvedValue({
      data: { status: 'REQUEST_DENIED', error_message: 'Invalid key' },
    });

    await expect(
      service.searchNearbyPlaces(6.4474, 3.4736, 5000),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('surfaces network failures as service unavailable', async () => {
    httpGet.mockRejectedValue(new Error('network offline'));

    await expect(
      service.searchNearbyPlaces(6.4474, 3.4736, 5000),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('builds the cache key from coordinates rounded to 3 decimals', async () => {
    httpGet.mockResolvedValue({ data: { status: 'ZERO_RESULTS' } });

    await service.searchNearbyPlaces(6.44741, 3.47362, 5000, 'school');
    await service.searchNearbyPlaces(6.44744, 3.47358, 5000, 'school');

    const keys = cache.get.mock.calls.map(([key]) => key);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[0]).toContain('6.447:3.474');
  });

  it('caches nearby places for 24 hours', async () => {
    httpGet.mockResolvedValue({ data: { status: 'ZERO_RESULTS' } });

    await service.searchNearbyPlaces(6.4474, 3.4736, 5000);

    expect(cache.set).toHaveBeenCalledWith(
      expect.stringContaining('geocode:nearby-places'),
      [],
      24 * 60 * 60 * 1000,
    );
  });
});