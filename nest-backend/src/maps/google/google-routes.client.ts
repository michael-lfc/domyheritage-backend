import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance, isAxiosError } from 'axios';
import { TravelMode } from '../dto/travel-mode.enum';

// ─────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────

export type LatLng = { latitude: number; longitude: number };

export type RouteOptions = {
  /** DRIVE only. Asks Google for traffic-aware durations. */
  trafficAware: boolean;
  departureTime?: Date;
  includePolyline: boolean;
};

export type ComputedRoute = {
  distance_meters: number;
  duration_seconds: number;
  static_duration_seconds: number;
  polyline: string | null;
};

export type MatrixOptions = {
  trafficAware: boolean;
  departureTime?: Date;
};

export type MatrixElement = {
  origin_index: number;
  destination_index: number;
  route_found: boolean;
  distance_meters: number | null;
  duration_seconds: number | null;
  static_duration_seconds: number | null;
};

// Shapes of the Google Routes API responses we actually read.
type GoogleRoutesResponse = {
  routes?: Array<{
    distanceMeters?: number;
    duration?: string;
    staticDuration?: string;
    polyline?: { encodedPolyline?: string };
  }>;
};

type GoogleMatrixElement = {
  originIndex?: number;
  destinationIndex?: number;
  status?: { code?: number; message?: string };
  condition?: string;
  distanceMeters?: number;
  duration?: string;
  staticDuration?: string;
};

const UNAVAILABLE_MESSAGE = 'Routing is temporarily unavailable';

/**
 * The ONLY class that talks to Google's Routes API.
 *
 * Think of it as a translator at an embassy: the rest of the app
 * speaks plain latitude/longitude and gets plain numbers back,
 * while this class deals with Google's request format, its error
 * codes, timeouts and retries.
 */
@Injectable()
export class GoogleRoutesClient {
  private readonly logger = new Logger(GoogleRoutesClient.name);

  private readonly http: AxiosInstance;

  private readonly apiKey: string;

  // One quick retry for network blips and Google 5xx errors.
  // (Kept as a plain field so tests can set it to 0.)
  private retryDelayMs = 300;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('googleMaps.apiKey', '');

    this.http = axios.create({
      baseURL: this.config.get<string>(
        'googleMaps.routesBaseUrl',
        'https://routes.googleapis.com',
      ),
      timeout: 8_000,
    });

    if (!this.apiKey) {
      this.logger.warn(
        'GOOGLE_MAPS_API_KEY is not set — routing requests will fail with 503.',
      );
    }
  }

  isEnabled(): boolean {
    return Boolean(this.apiKey);
  }

  // ─────────────────────────────────────────────────────────
  // ONE ROUTE
  // ─────────────────────────────────────────────────────────

  /**
   * Returns null when Google answers but has no route for this
   * mode (for example TRANSIT where no timetable data exists).
   */
  async computeRoute(
    origin: LatLng,
    destination: LatLng,
    mode: TravelMode,
    options: RouteOptions,
  ): Promise<ComputedRoute | null> {
    const useTraffic = options.trafficAware && this.supportsTraffic(mode);

    const body: Record<string, unknown> = {
      origin: this.waypoint(origin),
      destination: this.waypoint(destination),
      travelMode: mode,
      units: 'METRIC',
      ...this.trafficFields(mode, useTraffic, options.departureTime),
    };

    const fieldMask = [
      'routes.distanceMeters',
      'routes.duration',
      'routes.staticDuration',
      ...(options.includePolyline ? ['routes.polyline.encodedPolyline'] : []),
    ].join(',');

    const data = await this.post<GoogleRoutesResponse>(
      '/directions/v2:computeRoutes',
      body,
      fieldMask,
    );

    const route = data?.routes?.[0];
    if (!route || route.distanceMeters === undefined) {
      return null;
    }

    const duration = this.parseDuration(route.duration);
    if (duration === null) {
      return null;
    }

    return {
      distance_meters: route.distanceMeters,
      duration_seconds: duration,
      static_duration_seconds:
        this.parseDuration(route.staticDuration) ?? duration,
      polyline: route.polyline?.encodedPolyline ?? null,
    };
  }

  // ─────────────────────────────────────────────────────────
  // MANY ORIGINS x MANY DESTINATIONS
  // ─────────────────────────────────────────────────────────

  async computeMatrix(
    origins: LatLng[],
    destinations: LatLng[],
    mode: TravelMode,
    options: MatrixOptions,
  ): Promise<MatrixElement[]> {
    const useTraffic = options.trafficAware && this.supportsTraffic(mode);

    const body: Record<string, unknown> = {
      origins: origins.map((point) => ({ waypoint: this.waypoint(point) })),
      destinations: destinations.map((point) => ({
        waypoint: this.waypoint(point),
      })),
      travelMode: mode,
      ...this.trafficFields(mode, useTraffic, options.departureTime),
    };

    const fieldMask = [
      'originIndex',
      'destinationIndex',
      'status',
      'condition',
      'distanceMeters',
      'duration',
      'staticDuration',
    ].join(',');

    const data = await this.post<GoogleMatrixElement[]>(
      '/distanceMatrix/v2:computeRouteMatrix',
      body,
      fieldMask,
    );

    // The matrix endpoint answers with a JSON array, one item per pair.
    const elements = Array.isArray(data) ? data : [];

    return elements.map((element) => {
      // Google omits numeric fields that equal 0, so default the indexes.
      const failed = Boolean(element.status?.code);
      const found =
        !failed &&
        element.condition !== 'ROUTE_NOT_FOUND' &&
        element.distanceMeters !== undefined;
      const duration = this.parseDuration(element.duration);

      return {
        origin_index: element.originIndex ?? 0,
        destination_index: element.destinationIndex ?? 0,
        route_found: found && duration !== null,
        distance_meters: found ? (element.distanceMeters ?? 0) : null,
        duration_seconds: found ? duration : null,
        static_duration_seconds: found
          ? (this.parseDuration(element.staticDuration) ?? duration)
          : null,
      };
    });
  }

  // ─────────────────────────────────────────────────────────
  // HELPERS
  // ─────────────────────────────────────────────────────────

  private waypoint(point: LatLng) {
    return {
      location: {
        latLng: { latitude: point.latitude, longitude: point.longitude },
      },
    };
  }

  /** Google only offers live traffic for motor vehicles. */
  private supportsTraffic(mode: TravelMode): boolean {
    return mode === TravelMode.DRIVE;
  }

  /**
   * routingPreference is only legal for DRIVE, and departureTime is only
   * meaningful with traffic (DRIVE) or timetables (TRANSIT).
   */
  private trafficFields(
    mode: TravelMode,
    useTraffic: boolean,
    departureTime?: Date,
  ): Record<string, unknown> {
    const fields: Record<string, unknown> = {};

    if (mode === TravelMode.DRIVE) {
      fields.routingPreference = useTraffic
        ? 'TRAFFIC_AWARE'
        : 'TRAFFIC_UNAWARE';
    }

    if (departureTime && (useTraffic || mode === TravelMode.TRANSIT)) {
      fields.departureTime = departureTime.toISOString();
    }

    return fields;
  }

  /** Google sends durations as strings like "1234s" or "1234.5s". */
  private parseDuration(value?: string): number | null {
    if (!value) {
      return null;
    }
    const match = /^(\d+(?:\.\d+)?)s$/.exec(value);
    return match ? Math.round(Number(match[1])) : null;
  }

  private async post<T>(
    path: string,
    body: unknown,
    fieldMask: string,
  ): Promise<T> {
    if (!this.isEnabled()) {
      throw new ServiceUnavailableException(UNAVAILABLE_MESSAGE);
    }

    const maxAttempts = 2;

    for (let attempt = 1; ; attempt += 1) {
      try {
        const { data } = await this.http.post<T>(path, body, {
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': this.apiKey,
            'X-Goog-FieldMask': fieldMask,
          },
        });
        return data;
      } catch (error) {
        const status = isAxiosError(error) ? error.response?.status : undefined;
        const transient =
          isAxiosError(error) && (!error.response || (status ?? 0) >= 500);

        if (transient && attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, this.retryDelayMs));
          continue;
        }

        throw this.translateError(error, status, path);
      }
    }
  }

  /**
   * Turns a Google/network failure into the right HTTP error for OUR
   * callers, and logs the real reason (never the API key).
   */
  private translateError(error: unknown, status: number | undefined, path: string) {
    const detail = isAxiosError(error)
      ? ((error.response?.data as { error?: { message?: string } } | undefined)
          ?.error?.message ?? error.message)
      : (error as Error).message;

    this.logger.error(`Routes API ${status ?? 'network error'} on ${path}: ${detail}`);

    if (status === 400) {
      return new BadRequestException(
        'The routing provider rejected these coordinates or options',
      );
    }

    if (status === 429) {
      return new ServiceUnavailableException(
        'Routing is busy right now, please try again shortly',
      );
    }

    // 401/403 (bad key, API not enabled, billing off), 5xx, timeouts.
    return new ServiceUnavailableException(UNAVAILABLE_MESSAGE);
  }
}