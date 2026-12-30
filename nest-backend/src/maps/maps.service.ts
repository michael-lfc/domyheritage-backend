import {
  BadRequestException,
  Inject,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException } from '../common/exceptions/not-found.exception';
import {
  ComputedRoute,
  GoogleRoutesClient,
  LatLng,
  MatrixElement,
} from './google/google-routes.client';
import { CommuteQueryDto, RouteQueryDto } from './dto/route-query.dto';
import { DistanceMatrixDto } from './dto/distance-matrix.dto';
import { TravelMode } from './dto/travel-mode.enum';
import {
  CommuteResponseDto,
  DistanceMatrixResponseDto,
  DistanceMatrixResultDto,
  DistanceMatrixSkippedDto,
  MapPropertyPointDto,
  MatrixSkipReason,
  RouteResponseDto,
  TripMetricsDto,
} from './dto/responses/maps-responses.dto';
import { formatDistance, formatDuration } from './maps.format';

type UsableProperty = {
  id: string;
  title: string;
  latitude: number;
  longitude: number;
};

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

// Cache lifetimes. Roads change slowly; traffic changes by the minute.
const FREE_FLOW_TTL_MS = 6 * HOUR_MS;
const TRAFFIC_TTL_MS = 5 * MINUTE_MS;
const SCHEDULED_TTL_MS = 1 * HOUR_MS;

// Departure times are bucketed so "7:31" and "7:38" share one cache entry.
const DEPARTURE_BUCKET_MS = 15 * MINUTE_MS;
const MAX_DEPARTURE_DAYS_AHEAD = 90;

// Coordinates in cache keys are rounded to 4 decimals (~11 m).
const KEY_PRECISION = 4;

const NO_ROUTE_MESSAGE =
  'No route found between the property and the destination for this travel mode';

@Injectable()
export class MapsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly routes: GoogleRoutesClient,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  // ─────────────────────────────────────────────────────────
  // GET /property/:id/map/route
  // ─────────────────────────────────────────────────────────

  async getRoute(
    propertyId: string,
    dto: RouteQueryDto,
  ): Promise<RouteResponseDto> {
    const property = await this.loadUsableProperty(propertyId);
    const origin = this.pointOf(property);
    const destination = this.destinationOf(dto);
    const mode = dto.mode ?? TravelMode.DRIVE;

    const cacheKey = [
      'maps:route',
      mode,
      this.pointKey(origin),
      this.pointKey(destination),
    ].join(':');

    let route: ComputedRoute | null | undefined =
      await this.cache.get<ComputedRoute>(cacheKey);

    if (!route) {
      route = await this.routes.computeRoute(origin, destination, mode, {
        trafficAware: false,
        includePolyline: true,
      });

      if (!route) {
        throw new NotFoundException(NO_ROUTE_MESSAGE);
      }

      await this.cache.set(cacheKey, route, FREE_FLOW_TTL_MS);
    }

    return {
      property: this.propertyPoint(property),
      destination,
      travel_mode: mode,
      traffic_aware: false,
      ...this.metrics(route, false),
      polyline: route.polyline ?? '',
    };
  }

  // ─────────────────────────────────────────────────────────
  // GET /property/:id/map/commute
  // ─────────────────────────────────────────────────────────

  async getCommute(
    propertyId: string,
    dto: CommuteQueryDto,
  ): Promise<CommuteResponseDto> {
    const property = await this.loadUsableProperty(propertyId);
    const origin = this.pointOf(property);
    const destination = this.destinationOf(dto);
    const mode = dto.mode ?? TravelMode.DRIVE;
    const departure = this.resolveDeparture(dto.departure_time);
    const trafficAware = mode === TravelMode.DRIVE;

    const cacheKey = [
      'maps:commute',
      mode,
      this.pointKey(origin),
      this.pointKey(destination),
      departure ? this.departureBucket(departure) : 'now',
    ].join(':');

    let route: ComputedRoute | null | undefined =
      await this.cache.get<ComputedRoute>(cacheKey);

    if (!route) {
      route = await this.routes.computeRoute(origin, destination, mode, {
        trafficAware,
        departureTime: departure,
        includePolyline: false,
      });

      if (!route) {
        throw new NotFoundException(NO_ROUTE_MESSAGE);
      }

      const ttl = departure
        ? SCHEDULED_TTL_MS
        : trafficAware
          ? TRAFFIC_TTL_MS
          : FREE_FLOW_TTL_MS;
      await this.cache.set(cacheKey, route, ttl);
    }

    return {
      property: this.propertyPoint(property),
      destination,
      travel_mode: mode,
      traffic_aware: trafficAware,
      departure_time: departure ? departure.toISOString() : null,
      ...this.metrics(route, trafficAware),
    };
  }

  // ─────────────────────────────────────────────────────────
  // POST /property/map/distance-matrix
  // ─────────────────────────────────────────────────────────

  async getDistanceMatrix(
    dto: DistanceMatrixDto,
  ): Promise<DistanceMatrixResponseDto> {
    const mode = dto.mode ?? TravelMode.DRIVE;
    const trafficAware = mode === TravelMode.DRIVE && dto.include_traffic === true;
    const departure = this.resolveDeparture(dto.departure_time);

    const rows = await this.prisma.property.findMany({
      where: { id: { in: dto.property_ids }, status: 'approved' },
      select: {
        id: true,
        property_title: true,
        latitude: true,
        longitude: true,
      },
    });

    const usable: UsableProperty[] = [];
    const skipped: DistanceMatrixSkippedDto[] = [];

    // Walk the REQUESTED ids so the output order matches the request.
    for (const id of dto.property_ids) {
      const row = rows.find((candidate) => candidate.id === id);

      if (!row) {
        skipped.push({ property_id: id, reason: MatrixSkipReason.NOT_FOUND });
      } else if (
        typeof row.latitude !== 'number' ||
        typeof row.longitude !== 'number'
      ) {
        skipped.push({
          property_id: id,
          reason: MatrixSkipReason.NO_COORDINATES,
        });
      } else {
        usable.push({
          id: row.id,
          title: row.property_title,
          latitude: row.latitude,
          longitude: row.longitude,
        });
      }
    }

    const base = {
      travel_mode: mode,
      traffic_aware: trafficAware,
      departure_time: departure ? departure.toISOString() : null,
      skipped_properties: skipped,
    };

    // Nothing to measure: do not pay Google for an empty question.
    if (usable.length === 0) {
      return { ...base, results: [] };
    }

    const origins = usable.map((property) => this.pointOf(property));
    const destinations: LatLng[] = dto.destinations.map((destination) => ({
      latitude: destination.latitude,
      longitude: destination.longitude,
    }));

    const cacheKey = this.matrixCacheKey(
      mode,
      trafficAware,
      departure,
      origins,
      destinations,
    );

    let elements = await this.cache.get<MatrixElement[]>(cacheKey);

    if (!elements) {
      elements = await this.routes.computeMatrix(origins, destinations, mode, {
        trafficAware,
        departureTime: departure,
      });

      const ttl = trafficAware ? TRAFFIC_TTL_MS : FREE_FLOW_TTL_MS;
      await this.cache.set(cacheKey, elements, ttl);
    }

    const results: DistanceMatrixResultDto[] = elements
      .filter(
        (element) =>
          usable[element.origin_index] !== undefined &&
          dto.destinations[element.destination_index] !== undefined,
      )
      .map((element) => this.matrixResult(element, usable, dto))
      .sort(
        (a, b) =>
          usable.findIndex((p) => p.id === a.property_id) -
            usable.findIndex((p) => p.id === b.property_id) ||
          a.destination_index - b.destination_index,
      );

    return { ...base, results };
  }

  // ─────────────────────────────────────────────────────────
  // HELPERS
  // ─────────────────────────────────────────────────────────

  /**
   * Only APPROVED listings can be measured, so these public endpoints
   * never reveal where an unapproved listing is. "Missing" and "not
   * approved" both answer 404 on purpose.
   */
  private async loadUsableProperty(id: string): Promise<UsableProperty> {
    const property = await this.prisma.property.findFirst({
      where: { id, status: 'approved' },
      select: {
        id: true,
        property_title: true,
        latitude: true,
        longitude: true,
      },
    });

    if (!property) {
      throw new NotFoundException('Property not found');
    }

    if (
      typeof property.latitude !== 'number' ||
      typeof property.longitude !== 'number'
    ) {
      throw new UnprocessableEntityException(
        'This property does not have map coordinates yet',
      );
    }

    return {
      id: property.id,
      title: property.property_title,
      latitude: property.latitude,
      longitude: property.longitude,
    };
  }

  private pointOf(property: { latitude: number; longitude: number }): LatLng {
    return { latitude: property.latitude, longitude: property.longitude };
  }

  private destinationOf(dto: RouteQueryDto): LatLng {
    return { latitude: dto.destination_lat, longitude: dto.destination_lng };
  }

  private propertyPoint(property: UsableProperty): MapPropertyPointDto {
    return {
      id: property.id,
      title: property.title,
      latitude: property.latitude,
      longitude: property.longitude,
    };
  }

  private pointKey(point: LatLng): string {
    return `${point.latitude.toFixed(KEY_PRECISION)},${point.longitude.toFixed(KEY_PRECISION)}`;
  }

  private departureBucket(departure: Date): number {
    return Math.floor(departure.getTime() / DEPARTURE_BUCKET_MS);
  }

  private matrixCacheKey(
    mode: TravelMode,
    trafficAware: boolean,
    departure: Date | undefined,
    origins: LatLng[],
    destinations: LatLng[],
  ): string {
    const fingerprint = createHash('sha1')
      .update(
        JSON.stringify({
          mode,
          trafficAware,
          departure: departure ? this.departureBucket(departure) : 'now',
          origins: origins.map((point) => this.pointKey(point)),
          destinations: destinations.map((point) => this.pointKey(point)),
        }),
      )
      .digest('hex');

    return `maps:matrix:${fingerprint}`;
  }

  /**
   * Validates an optional departure time. A time that is only a few
   * seconds old (the request took a moment to arrive) is nudged
   * forward, because Google rejects departure times in the past.
   */
  private resolveDeparture(value?: string): Date | undefined {
    if (!value) {
      return undefined;
    }

    const requested = new Date(value).getTime();
    const now = Date.now();

    if (Number.isNaN(requested)) {
      throw new BadRequestException('departure_time is not a valid date-time');
    }

    if (requested < now - MINUTE_MS) {
      throw new BadRequestException('departure_time must not be in the past');
    }

    if (requested > now + MAX_DEPARTURE_DAYS_AHEAD * 24 * HOUR_MS) {
      throw new BadRequestException(
        `departure_time can be at most ${MAX_DEPARTURE_DAYS_AHEAD} days ahead`,
      );
    }

    return new Date(Math.max(requested, now + 5_000));
  }

  private metrics(
    route: Pick<
      ComputedRoute,
      'distance_meters' | 'duration_seconds' | 'static_duration_seconds'
    >,
    trafficAware: boolean,
  ): TripMetricsDto {
    return {
      distance_meters: route.distance_meters,
      distance_km: Math.round((route.distance_meters / 1000) * 100) / 100,
      distance_text: formatDistance(route.distance_meters),
      duration_seconds: route.duration_seconds,
      duration_minutes: Math.round(route.duration_seconds / 60),
      duration_text: formatDuration(route.duration_seconds),
      static_duration_seconds: route.static_duration_seconds,
      traffic_delay_seconds: trafficAware
        ? Math.max(0, route.duration_seconds - route.static_duration_seconds)
        : null,
    };
  }

  private matrixResult(
    element: MatrixElement,
    usable: UsableProperty[],
    dto: DistanceMatrixDto,
  ): DistanceMatrixResultDto {
    const property = usable[element.origin_index];
    const destination = dto.destinations[element.destination_index];

    const found =
      element.route_found &&
      element.distance_meters !== null &&
      element.duration_seconds !== null;

    return {
      property_id: property.id,
      destination_index: element.destination_index,
      ...(destination.label ? { destination_label: destination.label } : {}),
      route_found: found,
      distance_meters: found ? element.distance_meters : null,
      distance_km: found
        ? Math.round((element.distance_meters! / 1000) * 100) / 100
        : null,
      distance_text: found ? formatDistance(element.distance_meters!) : null,
      duration_seconds: found ? element.duration_seconds : null,
      duration_minutes: found ? Math.round(element.duration_seconds! / 60) : null,
      duration_text: found ? formatDuration(element.duration_seconds!) : null,
      static_duration_seconds: found ? element.static_duration_seconds : null,
    };
  }
}