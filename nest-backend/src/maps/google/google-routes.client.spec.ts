import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AxiosError } from 'axios';
import { GoogleRoutesClient } from './google-routes.client';
import { TravelMode } from '../dto/travel-mode.enum';

const origin = { latitude: 6.4474, longitude: 3.4736 };
const destination = { latitude: 6.4281, longitude: 3.4219 };

function httpError(status: number | undefined, message = 'boom') {
  return new AxiosError(
    message,
    status ? 'ERR_BAD_RESPONSE' : 'ECONNABORTED',
    undefined,
    undefined,
    status
      ? ({ status, data: { error: { message } } } as any)
      : undefined,
  );
}

describe('GoogleRoutesClient', () => {
  let client: GoogleRoutesClient;
  let post: jest.Mock;

  function build(apiKey = 'test-key') {
    const instance = new GoogleRoutesClient({
      get: jest.fn((key: string, fallback?: unknown) =>
        key === 'googleMaps.apiKey' ? apiKey : fallback,
      ),
    } as any);
    post = jest.fn();
    (instance as any).http = { post };
    (instance as any).retryDelayMs = 0;
    return instance;
  }

  beforeEach(() => {
    client = build();
  });

  describe('computeRoute', () => {
    const okResponse = {
      data: {
        routes: [
          {
            distanceMeters: 12430,
            duration: '2280s',
            staticDuration: '1620s',
            polyline: { encodedPolyline: 'a~l~Fjk~uOwHJ' },
          },
        ],
      },
    };

    it('parses distance, durations and polyline', async () => {
      post.mockResolvedValue(okResponse);

      await expect(
        client.computeRoute(origin, destination, TravelMode.DRIVE, {
          trafficAware: false,
          includePolyline: true,
        }),
      ).resolves.toEqual({
        distance_meters: 12430,
        duration_seconds: 2280,
        static_duration_seconds: 1620,
        polyline: 'a~l~Fjk~uOwHJ',
      });
    });

    it('sends the key and field mask as headers, never in the URL', async () => {
      post.mockResolvedValue(okResponse);

      await client.computeRoute(origin, destination, TravelMode.DRIVE, {
        trafficAware: false,
        includePolyline: true,
      });

      const [path, body, config] = post.mock.calls[0];
      expect(path).toBe('/directions/v2:computeRoutes');
      expect(config.headers['X-Goog-Api-Key']).toBe('test-key');
      expect(config.headers['X-Goog-FieldMask']).toContain(
        'routes.polyline.encodedPolyline',
      );
      expect(body.routingPreference).toBe('TRAFFIC_UNAWARE');
      expect(body.departureTime).toBeUndefined();
      expect(JSON.stringify(body)).not.toContain('test-key');
    });

    it('leaves the polyline out of the field mask when not needed', async () => {
      post.mockResolvedValue(okResponse);

      await client.computeRoute(origin, destination, TravelMode.DRIVE, {
        trafficAware: true,
        includePolyline: false,
      });

      expect(post.mock.calls[0][2].headers['X-Goog-FieldMask']).not.toContain(
        'polyline',
      );
    });

    it('asks for traffic and sends the departure time for DRIVE', async () => {
      post.mockResolvedValue(okResponse);
      const departureTime = new Date('2026-10-26T07:30:00Z');

      await client.computeRoute(origin, destination, TravelMode.DRIVE, {
        trafficAware: true,
        departureTime,
        includePolyline: false,
      });

      const body = post.mock.calls[0][1];
      expect(body.routingPreference).toBe('TRAFFIC_AWARE');
      expect(body.departureTime).toBe('2026-10-26T07:30:00.000Z');
    });

    it('never sends traffic fields for WALK', async () => {
      post.mockResolvedValue(okResponse);

      await client.computeRoute(origin, destination, TravelMode.WALK, {
        trafficAware: true,
        departureTime: new Date('2026-10-26T07:30:00Z'),
        includePolyline: false,
      });

      const body = post.mock.calls[0][1];
      expect(body.travelMode).toBe('WALK');
      expect(body.routingPreference).toBeUndefined();
      expect(body.departureTime).toBeUndefined();
    });

    it('sends the departure time for TRANSIT timetables', async () => {
      post.mockResolvedValue(okResponse);

      await client.computeRoute(origin, destination, TravelMode.TRANSIT, {
        trafficAware: false,
        departureTime: new Date('2026-10-26T07:30:00Z'),
        includePolyline: false,
      });

      const body = post.mock.calls[0][1];
      expect(body.routingPreference).toBeUndefined();
      expect(body.departureTime).toBe('2026-10-26T07:30:00.000Z');
    });

    it('returns null when Google has no route', async () => {
      post.mockResolvedValue({ data: {} });

      await expect(
        client.computeRoute(origin, destination, TravelMode.TRANSIT, {
          trafficAware: false,
          includePolyline: true,
        }),
      ).resolves.toBeNull();
    });

    it('maps Google 400 to Bad Request without retrying', async () => {
      post.mockRejectedValue(httpError(400, 'bad coords'));

      await expect(
        client.computeRoute(origin, destination, TravelMode.DRIVE, {
          trafficAware: false,
          includePolyline: true,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(post).toHaveBeenCalledTimes(1);
    });

    it.each([401, 403, 429])(
      'maps Google %i to Service Unavailable without retrying',
      async (status) => {
        post.mockRejectedValue(httpError(status));

        await expect(
          client.computeRoute(origin, destination, TravelMode.DRIVE, {
            trafficAware: false,
            includePolyline: true,
          }),
        ).rejects.toBeInstanceOf(ServiceUnavailableException);
        expect(post).toHaveBeenCalledTimes(1);
      },
    );

    it('retries once on a Google 5xx and succeeds', async () => {
      post.mockRejectedValueOnce(httpError(503)).mockResolvedValueOnce(okResponse);

      await expect(
        client.computeRoute(origin, destination, TravelMode.DRIVE, {
          trafficAware: false,
          includePolyline: true,
        }),
      ).resolves.toEqual(expect.objectContaining({ distance_meters: 12430 }));
      expect(post).toHaveBeenCalledTimes(2);
    });

    it('gives up after one retry on repeated network failures', async () => {
      post.mockRejectedValue(httpError(undefined, 'timeout of 8000ms exceeded'));

      await expect(
        client.computeRoute(origin, destination, TravelMode.DRIVE, {
          trafficAware: false,
          includePolyline: true,
        }),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(post).toHaveBeenCalledTimes(2);
    });

    it('fails fast with 503 when no API key is configured', async () => {
      client = build('');

      await expect(
        client.computeRoute(origin, destination, TravelMode.DRIVE, {
          trafficAware: false,
          includePolyline: true,
        }),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(post).not.toHaveBeenCalled();
    });
  });

  describe('computeMatrix', () => {
    it('parses elements, defaulting omitted zero indexes', async () => {
      post.mockResolvedValue({
        data: [
          {
            // originIndex and destinationIndex are 0, so Google omits them
            status: {},
            condition: 'ROUTE_EXISTS',
            distanceMeters: 5000,
            duration: '600s',
            staticDuration: '540s',
          },
          {
            destinationIndex: 1,
            status: {},
            condition: 'ROUTE_NOT_FOUND',
          },
        ],
      });

      const result = await client.computeMatrix(
        [origin],
        [destination, { latitude: 6.5, longitude: 3.3 }],
        TravelMode.DRIVE,
        { trafficAware: false },
      );

      expect(result).toEqual([
        {
          origin_index: 0,
          destination_index: 0,
          route_found: true,
          distance_meters: 5000,
          duration_seconds: 600,
          static_duration_seconds: 540,
        },
        {
          origin_index: 0,
          destination_index: 1,
          route_found: false,
          distance_meters: null,
          duration_seconds: null,
          static_duration_seconds: null,
        },
      ]);
    });

    it('treats an element with an error status as not found', async () => {
      post.mockResolvedValue({
        data: [
          {
            originIndex: 0,
            destinationIndex: 0,
            status: { code: 9, message: 'unreachable' },
          },
        ],
      });

      const [element] = await client.computeMatrix(
        [origin],
        [destination],
        TravelMode.DRIVE,
        { trafficAware: false },
      );

      expect(element.route_found).toBe(false);
    });

    it('builds the matrix request with every origin and destination', async () => {
      post.mockResolvedValue({ data: [] });

      await client.computeMatrix(
        [origin, destination],
        [destination],
        TravelMode.DRIVE,
        { trafficAware: true },
      );

      const [path, body] = post.mock.calls[0];
      expect(path).toBe('/distanceMatrix/v2:computeRouteMatrix');
      expect(body.origins).toHaveLength(2);
      expect(body.destinations).toHaveLength(1);
      expect(body.routingPreference).toBe('TRAFFIC_AWARE');
    });

    it('returns an empty list when Google answers with something unexpected', async () => {
      post.mockResolvedValue({ data: {} });

      await expect(
        client.computeMatrix([origin], [destination], TravelMode.DRIVE, {
          trafficAware: false,
        }),
      ).resolves.toEqual([]);
    });
  });
});