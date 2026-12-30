import {
  BadRequestException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { MapsService } from './maps.service';
import { NotFoundException } from '../common/exceptions/not-found.exception';
import { TravelMode } from './dto/travel-mode.enum';
import { MatrixSkipReason } from './dto/responses/maps-responses.dto';

const PROPERTY_ID = '3f6c1c52-7d2a-4b57-9d0e-2a4a8f6c9b11';
const OTHER_ID = '9a1e7b36-5c44-41f0-8f2d-0c7d6b5a4e22';
const THIRD_ID = '5b7d8e90-1a2b-4c3d-8e4f-6a7b8c9d0e33';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const propertyRow = (overrides: Record<string, unknown> = {}) => ({
  id: PROPERTY_ID,
  property_title: 'Cozy 3-Bedroom Bungalow',
  latitude: 6.4474,
  longitude: 3.4736,
  ...overrides,
});

const route = {
  distance_meters: 12430,
  duration_seconds: 2280,
  static_duration_seconds: 1620,
  polyline: 'a~l~Fjk~uOwHJ',
};

describe('MapsService', () => {
  let service: MapsService;
  let prisma: { property: { findFirst: jest.Mock; findMany: jest.Mock } };
  let routes: { computeRoute: jest.Mock; computeMatrix: jest.Mock };
  let store: Map<string, unknown>;
  let cache: { get: jest.Mock; set: jest.Mock };

  beforeEach(() => {
    prisma = {
      property: {
        findFirst: jest.fn().mockResolvedValue(propertyRow()),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    routes = {
      computeRoute: jest.fn().mockResolvedValue(route),
      computeMatrix: jest.fn().mockResolvedValue([]),
    };
    store = new Map();
    cache = {
      get: jest.fn(async (key: string) => store.get(key) ?? null),
      set: jest.fn(async (key: string, value: unknown) => {
        store.set(key, value);
      }),
    };

    service = new MapsService(prisma as any, routes as any, cache as any);
  });

  // ───────────────────────── ROUTE ─────────────────────────
  describe('getRoute', () => {
    const dto = {
      destination_lat: 6.4281,
      destination_lng: 3.4219,
      mode: TravelMode.DRIVE,
    };

    it('returns metrics, display text and the polyline', async () => {
      const result = await service.getRoute(PROPERTY_ID, dto);

      expect(result).toEqual({
        property: {
          id: PROPERTY_ID,
          title: 'Cozy 3-Bedroom Bungalow',
          latitude: 6.4474,
          longitude: 3.4736,
        },
        destination: { latitude: 6.4281, longitude: 3.4219 },
        travel_mode: 'DRIVE',
        traffic_aware: false,
        distance_meters: 12430,
        distance_km: 12.43,
        distance_text: '12.4 km',
        duration_seconds: 2280,
        duration_minutes: 38,
        duration_text: '38 min',
        static_duration_seconds: 1620,
        traffic_delay_seconds: null,
        polyline: 'a~l~Fjk~uOwHJ',
      });
    });

    it('only looks up approved properties', async () => {
      await service.getRoute(PROPERTY_ID, dto);

      expect(prisma.property.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: PROPERTY_ID, status: 'approved' },
        }),
      );
    });

    it('answers 404 when the property is missing or not approved', async () => {
      prisma.property.findFirst.mockResolvedValue(null);

      await expect(service.getRoute(PROPERTY_ID, dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(routes.computeRoute).not.toHaveBeenCalled();
    });

    it('answers 422 when the property has no coordinates', async () => {
      prisma.property.findFirst.mockResolvedValue(
        propertyRow({ latitude: null, longitude: null }),
      );

      await expect(service.getRoute(PROPERTY_ID, dto)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
      expect(routes.computeRoute).not.toHaveBeenCalled();
    });

    it('answers 404 when Google has no route, and caches nothing', async () => {
      routes.computeRoute.mockResolvedValue(null);

      await expect(service.getRoute(PROPERTY_ID, dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(cache.set).not.toHaveBeenCalled();
    });

    it('calls Google once for repeated identical requests', async () => {
      await service.getRoute(PROPERTY_ID, dto);
      await service.getRoute(PROPERTY_ID, dto);

      expect(routes.computeRoute).toHaveBeenCalledTimes(1);
    });

    it('treats destinations ~10 m apart as the same cache entry', async () => {
      await service.getRoute(PROPERTY_ID, dto);
      await service.getRoute(PROPERTY_ID, {
        ...dto,
        destination_lat: 6.42811,
        destination_lng: 3.42189,
      });

      expect(routes.computeRoute).toHaveBeenCalledTimes(1);
    });

    it('asks Google for a free-flow route with a polyline', async () => {
      await service.getRoute(PROPERTY_ID, { ...dto, mode: TravelMode.WALK });

      expect(routes.computeRoute).toHaveBeenCalledWith(
        { latitude: 6.4474, longitude: 3.4736 },
        { latitude: 6.4281, longitude: 3.4219 },
        TravelMode.WALK,
        { trafficAware: false, includePolyline: true },
      );
    });
  });

  // ──────────────────────── COMMUTE ────────────────────────
  describe('getCommute', () => {
    const dto = {
      destination_lat: 6.4281,
      destination_lng: 3.4219,
      mode: TravelMode.DRIVE,
    };

    it('reports the traffic delay for DRIVE', async () => {
      const result = await service.getCommute(PROPERTY_ID, dto);

      expect(result).toEqual(
        expect.objectContaining({
          traffic_aware: true,
          departure_time: null,
          duration_seconds: 2280,
          static_duration_seconds: 1620,
          traffic_delay_seconds: 660,
          duration_text: '38 min',
        }),
      );
      expect(result).not.toHaveProperty('polyline');
      expect(routes.computeRoute).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        TravelMode.DRIVE,
        { trafficAware: true, departureTime: undefined, includePolyline: false },
      );
    });

    it('is not traffic-aware for WALK', async () => {
      const result = await service.getCommute(PROPERTY_ID, {
        ...dto,
        mode: TravelMode.WALK,
      });

      expect(result.traffic_aware).toBe(false);
      expect(result.traffic_delay_seconds).toBeNull();
    });

    it('never reports a negative traffic delay', async () => {
      routes.computeRoute.mockResolvedValue({
        ...route,
        duration_seconds: 1500,
        static_duration_seconds: 1620,
      });

      const result = await service.getCommute(PROPERTY_ID, dto);

      expect(result.traffic_delay_seconds).toBe(0);
    });

    it('passes a future departure time to Google and echoes it back', async () => {
      const departure = new Date(Date.now() + 2 * DAY_MS);

      const result = await service.getCommute(PROPERTY_ID, {
        ...dto,
        departure_time: departure.toISOString(),
      });

      expect(result.departure_time).toBe(departure.toISOString());
      expect(routes.computeRoute.mock.calls[0][3].departureTime).toEqual(
        departure,
      );
      expect(cache.set).toHaveBeenCalledWith(
        expect.stringContaining('maps:commute'),
        expect.anything(),
        HOUR_MS,
      );
    });

    it('caches "right now" traffic answers for only 5 minutes', async () => {
      await service.getCommute(PROPERTY_ID, dto);

      expect(cache.set).toHaveBeenCalledWith(
        expect.stringContaining('maps:commute'),
        expect.anything(),
        5 * 60 * 1000,
      );
    });

    it('rejects a departure time in the past', async () => {
      await expect(
        service.getCommute(PROPERTY_ID, {
          ...dto,
          departure_time: new Date(Date.now() - HOUR_MS).toISOString(),
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(routes.computeRoute).not.toHaveBeenCalled();
    });

    it('rejects a departure time more than 90 days ahead', async () => {
      await expect(
        service.getCommute(PROPERTY_ID, {
          ...dto,
          departure_time: new Date(Date.now() + 120 * DAY_MS).toISOString(),
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('nudges a departure a few seconds old into the future', async () => {
      await service.getCommute(PROPERTY_ID, {
        ...dto,
        departure_time: new Date(Date.now() - 10_000).toISOString(),
      });

      expect(
        routes.computeRoute.mock.calls[0][3].departureTime.getTime(),
      ).toBeGreaterThan(Date.now());
    });
  });

  // ───────────────────── DISTANCE MATRIX ─────────────────────
  describe('getDistanceMatrix', () => {
    const destinations = [
      { latitude: 6.4281, longitude: 3.4219, label: 'Office' },
      { latitude: 6.5244, longitude: 3.3792 },
    ];

    const element = (
      origin_index: number,
      destination_index: number,
      found = true,
    ) => ({
      origin_index,
      destination_index,
      route_found: found,
      distance_meters: found ? 5000 : null,
      duration_seconds: found ? 600 : null,
      static_duration_seconds: found ? 540 : null,
    });

    it('lists missing and coordinate-less properties as skipped', async () => {
      prisma.property.findMany.mockResolvedValue([
        propertyRow(),
        propertyRow({ id: OTHER_ID, latitude: null, longitude: null }),
      ]);
      routes.computeMatrix.mockResolvedValue([element(0, 0), element(0, 1)]);

      const result = await service.getDistanceMatrix({
        property_ids: [PROPERTY_ID, OTHER_ID, THIRD_ID],
        destinations,
        mode: TravelMode.DRIVE,
        include_traffic: false,
      });

      expect(result.skipped_properties).toEqual([
        { property_id: OTHER_ID, reason: MatrixSkipReason.NO_COORDINATES },
        { property_id: THIRD_ID, reason: MatrixSkipReason.NOT_FOUND },
      ]);
      expect(result.results).toHaveLength(2);
      expect(routes.computeMatrix).toHaveBeenCalledTimes(1);
      // Only the one usable property is sent to Google as an origin.
      expect(routes.computeMatrix.mock.calls[0][0]).toEqual([
        { latitude: 6.4474, longitude: 3.4736 },
      ]);
    });

    it('maps results, labels and display text', async () => {
      prisma.property.findMany.mockResolvedValue([propertyRow()]);
      routes.computeMatrix.mockResolvedValue([element(0, 1), element(0, 0)]);

      const result = await service.getDistanceMatrix({
        property_ids: [PROPERTY_ID],
        destinations,
        mode: TravelMode.DRIVE,
        include_traffic: false,
      });

      // Sorted by destination even though Google returned them out of order.
      expect(result.results.map((r) => r.destination_index)).toEqual([0, 1]);
      expect(result.results[0]).toEqual({
        property_id: PROPERTY_ID,
        destination_index: 0,
        destination_label: 'Office',
        route_found: true,
        distance_meters: 5000,
        distance_km: 5,
        distance_text: '5.0 km',
        duration_seconds: 600,
        duration_minutes: 10,
        duration_text: '10 min',
        static_duration_seconds: 540,
      });
      expect(result.results[1]).not.toHaveProperty('destination_label');
    });

    it('reports pairs Google could not connect', async () => {
      prisma.property.findMany.mockResolvedValue([propertyRow()]);
      routes.computeMatrix.mockResolvedValue([element(0, 0, false)]);

      const result = await service.getDistanceMatrix({
        property_ids: [PROPERTY_ID],
        destinations: [destinations[0]],
        mode: TravelMode.DRIVE,
        include_traffic: false,
      });

      expect(result.results[0]).toEqual(
        expect.objectContaining({
          route_found: false,
          distance_meters: null,
          duration_text: null,
        }),
      );
    });

    it('does not call Google when nothing can be measured', async () => {
      prisma.property.findMany.mockResolvedValue([]);

      const result = await service.getDistanceMatrix({
        property_ids: [PROPERTY_ID],
        destinations,
        mode: TravelMode.DRIVE,
        include_traffic: false,
      });

      expect(result.results).toEqual([]);
      expect(result.skipped_properties).toHaveLength(1);
      expect(routes.computeMatrix).not.toHaveBeenCalled();
    });

    it('ignores include_traffic for non-DRIVE modes', async () => {
      prisma.property.findMany.mockResolvedValue([propertyRow()]);

      const result = await service.getDistanceMatrix({
        property_ids: [PROPERTY_ID],
        destinations,
        mode: TravelMode.WALK,
        include_traffic: true,
      });

      expect(result.traffic_aware).toBe(false);
    });

    it('serves a repeated matrix from the cache', async () => {
      prisma.property.findMany.mockResolvedValue([propertyRow()]);
      routes.computeMatrix.mockResolvedValue([element(0, 0)]);
      const body = {
        property_ids: [PROPERTY_ID],
        destinations,
        mode: TravelMode.DRIVE,
        include_traffic: false,
      };

      await service.getDistanceMatrix(body);
      await service.getDistanceMatrix(body);

      expect(routes.computeMatrix).toHaveBeenCalledTimes(1);
    });

    it('caches traffic-aware matrices for 5 minutes', async () => {
      prisma.property.findMany.mockResolvedValue([propertyRow()]);
      routes.computeMatrix.mockResolvedValue([element(0, 0)]);

      const result = await service.getDistanceMatrix({
        property_ids: [PROPERTY_ID],
        destinations,
        mode: TravelMode.DRIVE,
        include_traffic: true,
      });

      expect(result.traffic_aware).toBe(true);
      expect(cache.set).toHaveBeenCalledWith(
        expect.stringContaining('maps:matrix:'),
        expect.anything(),
        5 * 60 * 1000,
      );
    });

    it('rejects an invalid departure time before touching the database', async () => {
      await expect(
        service.getDistanceMatrix({
          property_ids: [PROPERTY_ID],
          destinations,
          mode: TravelMode.DRIVE,
          include_traffic: true,
          departure_time: new Date(Date.now() - DAY_MS).toISOString(),
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.property.findMany).not.toHaveBeenCalled();
    });
  });
});