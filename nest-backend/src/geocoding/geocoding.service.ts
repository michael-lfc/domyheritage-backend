import {
  Injectable,
  Inject,
  Logger,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import axios, { AxiosInstance } from 'axios';

// ─────────────────────────────────────────────────────────
// TYPE DEFINITIONS
// ─────────────────────────────────────────────────────────

/**
 * A resolved geographic point. This is what the rest of the
 * application cares about — everything else Google returns
 * is noise we deliberately throw away.
 */
export type GeocodeResult = {
  latitude: number;
  longitude: number;
  formatted_address: string;
  google_place_id: string | null;
  country_code?: string;
};

/**
 * A single suggestion for the frontend's search box.
 */
export type PlaceSuggestion = {
  place_id: string;
  description: string;
  main_text: string;
  secondary_text: string;
  /** Coordinates resolved from the place_id; null when Google has no geometry. */
  latitude: number | null;
  longitude: number | null;
};

export type NearbyPlace = {
  place_id: string;
  name: string;
  formatted_address: string;
  latitude: number;
  longitude: number;
  types: string[];
  rating?: number;
  user_ratings_total?: number;
  open_now?: boolean;
  business_status?: string;
};

// Shapes of the Google API responses we actually read.
type GoogleGeocodeResponse = {
  status: string;
  error_message?: string;
  results: Array<{
    place_id?: string;
    formatted_address?: string;
      geometry?: {
        location?: { lat: number; lng: number };
      };
      address_components?: Array<{
        short_name?: string;
        types?: string[];
      }>;
    }>;
};

type GoogleAutocompleteResponse = {
  status: string;
  error_message?: string;
  predictions: Array<{
    place_id: string;
    description: string;
    structured_formatting?: {
      main_text?: string;
      secondary_text?: string;
    };
  }>;
};

type GoogleNearbySearchResponse = {
  status: string;
  error_message?: string;
  results?: Array<{
    place_id?: string;
    name?: string;
    vicinity?: string;
    formatted_address?: string;
    types?: string[];
    rating?: number;
    user_ratings_total?: number;
    business_status?: string;
    opening_hours?: { open_now?: boolean };
    geometry?: { location?: { lat: number; lng: number } };
  }>;
};

type GooglePlaceDetailsResponse = {
  status: string;
  error_message?: string;
  result?: {
    place_id?: string;
    formatted_address?: string;
    geometry?: {
      location?: { lat: number; lng: number };
    };
    address_components?: Array<{
      long_name?: string;
      short_name?: string;
      types?: string[];
    }>;
  };
};

@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);

  private readonly http: AxiosInstance;

  private readonly apiKey: string;

  private readonly defaultCountry: string;

  // Geocoding results almost never change, so we cache them
  // for a long time. Every cache hit is a Google call we do
  // not pay for.
  private readonly GEOCODE_TTL = 30 * 24 * 60 * 60 * 1000; // 30 days

  // Autocomplete is typed character by character, so it is
  // cached briefly just to absorb repeated keystrokes.
  private readonly AUTOCOMPLETE_TTL = 60 * 60 * 1000; // 1 hour

  // Schools, hospitals and shops rarely change, so nearby-amenity
  // results are kept for a full day instead of the short
  // autocomplete window.
  private readonly NEARBY_PLACES_TTL = 24 * 60 * 60 * 1000; // 24 hours

  // Coordinates are rounded to 3 decimals (~110 m) when building the
  // nearby-places cache key, so two users standing a few metres apart
  // share one cached result instead of each costing a Google call.
  private readonly NEARBY_CACHE_PRECISION = 3;

  constructor(
    private readonly config: ConfigService,
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
  ) {
    this.apiKey = this.config.get<string>('googleMaps.apiKey', '');

    this.defaultCountry = (
      this.config.get<string>('googleMaps.defaultCountry') ||
      this.config.get<string>('googleMaps.country', 'NG')
    ).toUpperCase();

    this.http = axios.create({
      baseURL: this.config.get<string>(
        'googleMaps.baseUrl',
        'https://maps.googleapis.com/maps/api',
      ),
      timeout: 10_000,
    });

    if (!this.apiKey) {
      this.logger.warn(
        'GOOGLE_MAPS_API_KEY is not set — geocoding will be skipped.',
      );
    }
  }

  // ─────────────────────────────────────────────────────────
  // IS THE SERVICE USABLE?
  // ─────────────────────────────────────────────────────────

  /**
   * Lets callers degrade gracefully instead of crashing when
   * the key is missing (for example in local dev or CI).
   */
  isEnabled(): boolean {
    return Boolean(this.apiKey);
  }

  // ─────────────────────────────────────────────────────────
  // ADDRESS  ->  COORDINATES
  // ─────────────────────────────────────────────────────────

  /**
   * Turns a human address into a latitude/longitude pair.
   *
   * Returns null rather than throwing, because a failed
   * geocode should never block a listing from being created.
   */
  async geocodeAddress(
    address: string,
    countryCode?: string | null,
  ): Promise<GeocodeResult | null> {
    const cleaned = address.trim().replace(/\s+/g, ' ');

    if (!cleaned) {
      return null;
    }

    if (!this.isEnabled()) {
      this.logger.warn(
        'Geocoding skipped — no API key configured.',
      );

      return null;
    }

    const country = countryCode === null
      ? null
      : (countryCode || this.defaultCountry).toUpperCase();
    const cacheKey = `geocode:address:${country ?? 'worldwide'}:${cleaned.toLowerCase()}`;

    const cached = await this.cacheManager.get<GeocodeResult>(cacheKey);

    if (cached) {
      this.logger.log(`Geocode cache hit: ${cleaned}`);

      return cached;
    }

    try {
      const { data } = await this.http.get<GoogleGeocodeResponse>(
        '/geocode/json',
        {
          params: {
            address: cleaned,
            key: this.apiKey,
            ...(country ? { components: `country:${country}` } : {}),
          },
        },
      );

      if (data.status === 'ZERO_RESULTS') {
        this.logger.warn(`No geocode match for: ${cleaned}`);

        return null;
      }

      if (data.status !== 'OK' || !data.results?.length) {
        this.logger.error(
          `Geocode failed (${data.status}): ${data.error_message ?? 'no detail'}`,
        );

        return null;
      }

      const top = data.results[0];

      const location = top.geometry?.location;

      if (!location) {
        return null;
      }

      const result: GeocodeResult = {
        latitude: location.lat,
        longitude: location.lng,
        formatted_address: top.formatted_address ?? cleaned,
        google_place_id: top.place_id ?? null,
        country_code: top.address_components
          ?.find((component) => component.types?.includes('country'))
          ?.short_name?.toUpperCase(),
      };

      await this.cacheManager.set(cacheKey, result, this.GEOCODE_TTL);

      this.logger.log(
        `Geocoded "${cleaned}" -> ${result.latitude}, ${result.longitude}`,
      );

      return result;
    } catch (error) {
      this.logger.error(
        `Geocoding request threw: ${(error as Error).message}`,
      );

      return null;
    }
  }

  /**
   * Verifies raw map-picker coordinates against Google's authoritative
   * address components before they are persisted on a property.
   */
  async reverseGeocodeCoordinates(
    latitude: number,
    longitude: number,
  ): Promise<GeocodeResult | null> {
    if (!this.isEnabled()) {
      return null;
    }

    const cacheKey = `geocode:coordinates:${latitude}:${longitude}`;
    const cached = await this.cacheManager.get<GeocodeResult>(cacheKey);
    if (cached) {
      return cached;
    }

    try {
      const { data } = await this.http.get<GoogleGeocodeResponse>(
        '/geocode/json',
        {
          params: {
            latlng: `${latitude},${longitude}`,
            key: this.apiKey,
          },
        },
      );

      if (data.status !== 'OK' || !data.results?.length) {
        this.logger.error(
          `Reverse geocode failed (${data.status}): ${data.error_message ?? 'no detail'}`,
        );
        return null;
      }

      const top = data.results[0];
      const location = top.geometry?.location;
      // The first result is not always a street address (it can be a plus
      // code or similar with no address_components), so look for the country
      // across every returned result instead of the first one only.
      const countryCode = data.results
        .flatMap((result) => result.address_components ?? [])
        .find((component) => component.types?.includes('country'))
        ?.short_name?.toUpperCase();

      if (!location || !countryCode) {
        this.logger.warn(
          `Reverse geocode returned no ${!location ? 'location' : 'country'} for ${latitude},${longitude}`,
        );
        return null;
      }

      const result: GeocodeResult = {
        latitude: location.lat,
        longitude: location.lng,
        formatted_address: top.formatted_address ?? 'Unknown location',
        google_place_id: top.place_id ?? null,
        country_code: countryCode,
      };

      await this.cacheManager.set(cacheKey, result, this.GEOCODE_TTL);
      return result;
    } catch (error) {
      this.logger.error(
        `Reverse geocoding request threw: ${(error as Error).message}`,
      );
      return null;
    }
  }

  /**
   * Same as geocodeAddress, but for search: here we DO want to
   * fail loudly, because if we cannot resolve the location the
   * user typed there is nothing sensible to return.
   */
  async geocodeSearchTerm(
    location: string,
    countryCode?: string | null,
  ): Promise<GeocodeResult> {
    if (!this.isEnabled()) {
      throw new ServiceUnavailableException(
        'Location search is temporarily unavailable',
      );
    }

    const result = await this.geocodeAddress(location, countryCode);

    if (!result) {
      throw new BadRequestException(
        `Could not find a location matching "${location}"`,
      );
    }

    return result;
  }

  // ─────────────────────────────────────────────────────────
  // PLACE ID  ->  COORDINATES
  // ─────────────────────────────────────────────────────────

  /**
   * When the frontend uses the autocomplete dropdown it gets
   * back a place_id, which is more precise than re-sending the
   * text. This resolves that id to coordinates.
   */
  async getPlaceDetails(placeId: string): Promise<GeocodeResult> {
    if (!this.isEnabled()) {
      throw new ServiceUnavailableException(
        'Location search is temporarily unavailable',
      );
    }

    const cacheKey = `geocode:place:${placeId}`;

    const cached = await this.cacheManager.get<GeocodeResult>(cacheKey);

    if (cached) {
      return cached;
    }

    try {
      const { data } = await this.http.get<GooglePlaceDetailsResponse>(
        '/place/details/json',
        {
          params: {
            place_id: placeId,
            fields: 'place_id,formatted_address,geometry,address_components',
            key: this.apiKey,
          },
        },
      );

      const location = data.result?.geometry?.location;

      if (data.status !== 'OK' || !location) {
        throw new BadRequestException(
          'Could not resolve the selected location',
        );
      }

      const result: GeocodeResult = {
        latitude: location.lat,
        longitude: location.lng,
        formatted_address:
          data.result?.formatted_address ?? 'Unknown location',
        google_place_id: data.result?.place_id ?? placeId,
        country_code: data.result?.address_components
          ?.find((component) => component.types?.includes('country'))
          ?.short_name?.toUpperCase(),
      };

      await this.cacheManager.set(cacheKey, result, this.GEOCODE_TTL);

      return result;
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      this.logger.error(
        `Place details request threw: ${(error as Error).message}`,
      );

      throw new ServiceUnavailableException(
        'Location lookup failed. Please try again.',
      );
    }
  }

  // ─────────────────────────────────────────────────────────
  // AUTOCOMPLETE SUGGESTIONS
  // ─────────────────────────────────────────────────────────

  /**
   * Powers the "search a location" dropdown on the frontend.
   * Proxying it here keeps the Google API key on the server.
   */
  async autocomplete(
    input: string,
    countryCode?: string | null,
  ): Promise<PlaceSuggestion[]> {
    const cleaned = input.trim();

    if (cleaned.length < 2) {
      return [];
    }

    if (!this.isEnabled()) {
      throw new ServiceUnavailableException(
        'Location search is temporarily unavailable',
      );
    }

    const country = countryCode === null
      ? null
      : (countryCode || this.defaultCountry).toLowerCase();
    const cacheKey = `geocode:autocomplete:v2:${country ?? 'worldwide'}:${cleaned.toLowerCase()}`;

    const cached = await this.cacheManager.get<PlaceSuggestion[]>(cacheKey);

    if (cached) {
      return cached;
    }

    try {
      const { data } = await this.http.get<GoogleAutocompleteResponse>(
        '/place/autocomplete/json',
        {
          params: {
            input: cleaned,
            types: 'geocode',
            key: this.apiKey,
            ...(country ? { components: `country:${country}` } : {}),
          },
        },
      );

      if (data.status === 'ZERO_RESULTS') {
        await this.cacheManager.set(
          cacheKey,
          [],
          this.AUTOCOMPLETE_TTL,
        );

        return [];
      }

      if (data.status !== 'OK') {
        this.logger.error(
          `Autocomplete failed (${data.status}): ${data.error_message ?? 'no detail'}`,
        );

        throw new ServiceUnavailableException(
          'Location search is temporarily unavailable',
        );
      }

      // Autocomplete predictions contain a place_id but not coordinates.
      // Resolve each ID through the existing cached Place Details method so
      // the frontend can use coordinates immediately after receiving results.
      // A failed details lookup should not discard an otherwise valid suggestion.
      const suggestions: PlaceSuggestion[] = await Promise.all(
        (data.predictions ?? []).map(async (prediction) => {
          let latitude: number | null = null;
          let longitude: number | null = null;

          try {
            const details = await this.getPlaceDetails(prediction.place_id);
            latitude = details.latitude;
            longitude = details.longitude;
          } catch (error) {
            this.logger.warn(
              `Could not resolve coordinates for autocomplete place ${prediction.place_id}: ${(error as Error).message}`,
            );
          }

          return {
            place_id: prediction.place_id,
            description: prediction.description,
            main_text:
              prediction.structured_formatting?.main_text ??
              prediction.description,
            secondary_text:
              prediction.structured_formatting?.secondary_text ?? '',
            latitude,
            longitude,
          };
        }),
      );

      await this.cacheManager.set(
        cacheKey,
        suggestions,
        this.AUTOCOMPLETE_TTL,
      );

      return suggestions;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }

      this.logger.error(
        `Autocomplete request threw: ${(error as Error).message}`,
      );

      throw new ServiceUnavailableException(
        'Location search is temporarily unavailable',
      );
    }
  }

  /**
   * Finds Google Places near a coordinate for backend amenity searches.
   * ZERO_RESULTS is a valid empty response; provider failures are surfaced
   * so callers do not mistake an unavailable Google API for no amenities.
   */
  async searchNearbyPlaces(
    latitude: number,
    longitude: number,
    radiusMeters: number,
    type?: string,
    keyword?: string,
  ): Promise<NearbyPlace[]> {
    if (!this.isEnabled()) {
      throw new ServiceUnavailableException(
        'Location search is temporarily unavailable',
      );
    }

    const cacheKey = [
      'geocode:nearby-places',
      latitude.toFixed(this.NEARBY_CACHE_PRECISION),
      longitude.toFixed(this.NEARBY_CACHE_PRECISION),
      radiusMeters,
      type ?? '',
      keyword?.trim().toLowerCase() ?? '',
    ].join(':');
    const cached = await this.cacheManager.get<NearbyPlace[]>(cacheKey);
    if (cached) {
      return cached;
    }

    try {
      const { data } = await this.http.get<GoogleNearbySearchResponse>(
        '/place/nearbysearch/json',
        {
          params: {
            location: `${latitude},${longitude}`,
            radius: radiusMeters,
            key: this.apiKey,
            ...(type ? { type } : {}),
            ...(keyword?.trim() ? { keyword: keyword.trim() } : {}),
          },
        },
      );

      if (data.status === 'ZERO_RESULTS') {
        await this.cacheManager.set(cacheKey, [], this.NEARBY_PLACES_TTL);
        return [];
      }

      if (data.status !== 'OK') {
        this.logger.error(
          `Nearby Places failed (${data.status}): ${data.error_message ?? 'no detail'}`,
        );
        throw new ServiceUnavailableException(
          'Nearby amenities are temporarily unavailable',
        );
      }

      const places: NearbyPlace[] = (data.results ?? [])
        .map((place) => {
          const location = place.geometry?.location;
          if (!place.place_id || !place.name || !location) {
            return null;
          }

          return {
            place_id: place.place_id,
            name: place.name,
            formatted_address:
              place.formatted_address ?? place.vicinity ?? 'Unknown location',
            latitude: location.lat,
            longitude: location.lng,
            types: place.types ?? [],
            ...(place.rating !== undefined ? { rating: place.rating } : {}),
            ...(place.user_ratings_total !== undefined
              ? { user_ratings_total: place.user_ratings_total }
              : {}),
            ...(place.opening_hours?.open_now !== undefined
              ? { open_now: place.opening_hours.open_now }
              : {}),
            ...(place.business_status
              ? { business_status: place.business_status }
              : {}),
          } satisfies NearbyPlace;
        })
        .filter((place): place is NearbyPlace => place !== null);

      await this.cacheManager.set(cacheKey, places, this.NEARBY_PLACES_TTL);
      return places;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }

      this.logger.error(
        `Nearby Places request threw: ${(error as Error).message}`,
      );
      throw new ServiceUnavailableException(
        'Nearby amenities are temporarily unavailable',
      );
    }
  }

  // ─────────────────────────────────────────────────────────
  // DISTANCE MATHS
  // ─────────────────────────────────────────────────────────

  /**
   * Great-circle ("as the crow flies") distance in kilometres
   * between two coordinate pairs, using the Haversine formula.
   */
  static distanceKm(
    lat1: number,
    lng1: number,
    lat2: number,
    lng2: number,
  ): number {
    const EARTH_RADIUS_KM = 6371;

    const toRad = (value: number) => (value * Math.PI) / 180;

    const dLat = toRad(lat2 - lat1);

    const dLng = toRad(lng2 - lng1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return EARTH_RADIUS_KM * c;
  }

  /**
   * Builds the rough square used for the cheap first-pass
   * database filter.
   *
   * One degree of latitude is ~111 km everywhere. One degree of
   * longitude shrinks as you move away from the equator, so we
   * divide by cos(latitude) to widen the box appropriately.
   */
  static boundingBox(
    latitude: number,
    longitude: number,
    radiusKm: number,
  ): {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  } {
    const KM_PER_DEGREE_LAT = 111;

    const latDelta = radiusKm / KM_PER_DEGREE_LAT;

    const cosLat = Math.cos((latitude * Math.PI) / 180);

    // Guard against division by ~0 near the poles.
    const lngDelta =
      radiusKm / (KM_PER_DEGREE_LAT * Math.max(Math.abs(cosLat), 0.01));

    return {
      minLat: latitude - latDelta,
      maxLat: latitude + latDelta,
      minLng: longitude - lngDelta,
      maxLng: longitude + lngDelta,
    };
  }
}