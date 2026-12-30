import { loadGoogleMaps } from "./googleMaps";

export interface GeocodedLocation {
  latitude: number;
  longitude: number;
  formattedAddress?: string;
  placeId?: string;
}

const CACHE_PREFIX =
  "domyheritage_geocode_v2:";

const normalizeAddress = (
  address: string,
) =>
  address
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

const isValidCoordinates = (
  latitude: number,
  longitude: number,
) =>
  Number.isFinite(latitude) &&
  Number.isFinite(longitude) &&
  latitude >= -90 &&
  latitude <= 90 &&
  longitude >= -180 &&
  longitude <= 180;

const getCacheKey = (
  address: string,
) =>
  `${CACHE_PREFIX}${normalizeAddress(
    address,
  )}`;

function readCachedLocation(
  address: string,
): GeocodedLocation | null {
  try {
    const cached =
      sessionStorage.getItem(
        getCacheKey(address),
      );

    if (!cached) {
      return null;
    }

    const parsed =
      JSON.parse(cached) as GeocodedLocation;

    if (
      !isValidCoordinates(
        parsed.latitude,
        parsed.longitude,
      )
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

function writeCachedLocation(
  address: string,
  location: GeocodedLocation,
) {
  try {
    sessionStorage.setItem(
      getCacheKey(address),
      JSON.stringify(location),
    );
  } catch {
    // Ignore storage errors.
  }
}

let geocoderPromise:
  | Promise<google.maps.Geocoder>
  | null = null;

async function getGeocoder() {
  if (geocoderPromise) {
    return geocoderPromise;
  }

  geocoderPromise =
    loadGoogleMaps().then(
      (maps) =>
        new maps.maps.Geocoder(),
    );

  try {
    return await geocoderPromise;
  } catch (error) {
    geocoderPromise = null;
    throw error;
  }
}

export async function geocodePropertyAddress(
  address: string,
): Promise<GeocodedLocation | null> {
  const normalized =
    address.trim();

  if (!normalized) {
    return null;
  }

  const cached =
    readCachedLocation(
      normalized,
    );

  if (cached) {
    return cached;
  }

  const geocoder =
    await getGeocoder();

  try {
    const response =
      await geocoder.geocode({
        address: normalized,
        region: "NG",
      });

    const result =
      response.results?.[0];

    if (
      !result ||
      !result.geometry?.location
    ) {
      return null;
    }

    const latitude =
      result.geometry.location.lat();

    const longitude =
      result.geometry.location.lng();

    if (
      !isValidCoordinates(
        latitude,
        longitude,
      )
    ) {
      return null;
    }

    const location: GeocodedLocation =
      {
        latitude,
        longitude,
        formattedAddress:
          result.formatted_address,
        placeId:
          result.place_id,
      };

    writeCachedLocation(
      normalized,
      location,
    );

    return location;
  } catch (error) {
    console.error(
      "Google property geocoding failed:",
      normalized,
      error,
    );

    return null;
  }
}

export async function geocodePropertyAddresses(
  addresses: string[],
): Promise<
  Map<string, GeocodedLocation>
> {
  const results =
    new Map<
      string,
      GeocodedLocation
    >();

  const uniqueAddresses =
    Array.from(
      new Set(
        addresses
          .map((address) =>
            address.trim(),
          )
          .filter(Boolean),
      ),
    );

  for (
    const address of uniqueAddresses
  ) {
    const location =
      await geocodePropertyAddress(
        address,
      );

    if (location) {
      results.set(
        normalizeAddress(address),
        location,
      );
    }

    /*
     * Small delay prevents a page of properties
     * from immediately firing many geocoding
     * requests at exactly the same time.
     */
    await new Promise<void>(
      (resolve) =>
        window.setTimeout(
          resolve,
          150,
        ),
    );
  }

  return results;
}

export function normalizeGeocodingAddress(
  address: string,
) {
  return normalizeAddress(
    address,
  );
}
