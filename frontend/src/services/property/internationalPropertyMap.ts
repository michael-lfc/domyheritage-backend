import api from "../api";

export interface LocationSuggestion {
  place_id: string;
  description: string;
  main_text: string;
  secondary_text: string;
  latitude: number | null;
  longitude: number | null;
}

export interface MapCenter {
  latitude: number;
  longitude: number;
  formatted_address?: string;
  radius_km?: number;
}

export interface InternationalMapProperty {
  id: string;
  name: string;
  location: string;
  address: string;
  type: string;
  price: number;
  currency: string;
  image: string;
  bedrooms: number;
  bathrooms: number;
  rating: number;
  verified: boolean;
  latitude?: number;
  longitude?: number;
  distance_km?: number;
  [key: string]: unknown;
}

export interface NearbyPropertiesResponse {
  properties: InternationalMapProperty[];
  center?: MapCenter;
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
}

export interface MapBounds {
  ne_lat: number;
  ne_lng: number;
  sw_lat: number;
  sw_lng: number;
}

export interface MapSearchOptions {
  country_code: string;
  worldwide: boolean;
  page?: number;
  limit?: number;
  radius_km?: number;
  map_sort?: string;
}

type QueryValue = string | number | boolean | undefined;

function buildUrl(
  path: string,
  params: Record<string, QueryValue>
): string {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") {
      searchParams.set(key, String(value));
    }
  });

  const query = searchParams.toString();

  return `${path.replace(/^\/+/, "")}${
    query ? `?${query}` : ""
  }`;
}

async function getJson<T>(
  endpoint: string,
  signal?: AbortSignal
): Promise<T> {
  return api<T>(endpoint, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    signal,
  });
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function readString(value: unknown): string {
  if (typeof value === "string") {
    return value.trim();
  }

  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }

  return "";
}

function readNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return undefined;
}

function readBoolean(value: unknown): boolean {
  return (
    value === true ||
    value === 1 ||
    value === "true" ||
    value === "1"
  );
}

function unwrapData(value: unknown): unknown {
  let current = value;

  for (let index = 0; index < 5; index += 1) {
    const record = asRecord(current);

    if (
      record.data === undefined ||
      record.data === null
    ) {
      break;
    }

    current = record.data;
  }

  return current;
}

function readApiError(value: unknown): string {
  const root = asRecord(value);
  const firstData = asRecord(root.data);
  const secondData = asRecord(firstData.data);

  const message =
    readString(root.message) ||
    readString(firstData.message) ||
    readString(secondData.message) ||
    readString(root.error) ||
    readString(firstData.error);

  return message;
}

function assertApiSuccess(value: unknown): void {
  const root = asRecord(value);
  const firstData = asRecord(root.data);
  const secondData = asRecord(firstData.data);

  if (
    root.success === false ||
    firstData.success === false ||
    secondData.success === false
  ) {
    throw new Error(
      readApiError(value) ||
        "The server could not complete the location request."
    );
  }
}

function findArray(
  value: unknown,
  keys: string[],
  depth = 0
): unknown[] {
  if (Array.isArray(value)) {
    return value;
  }

  if (depth >= 6) {
    return [];
  }

  const record = asRecord(value);

  for (const key of keys) {
    if (Array.isArray(record[key])) {
      return record[key] as unknown[];
    }
  }

  for (const key of [
    "data",
    "result",
    "payload",
    "response",
  ]) {
    const nested = record[key];

    if (nested === undefined || nested === null) {
      continue;
    }

    const found = findArray(nested, keys, depth + 1);

    if (found.length > 0 || Array.isArray(nested)) {
      return found;
    }
  }

  return [];
}

function getPropertyImage(item: Record<string, unknown>): string {
  const directImage =
    readString(item.image) ||
    readString(item.image_url) ||
    readString(item.thumbnail) ||
    readString(item.cover_image) ||
    readString(item.featured_image);

  if (directImage) {
    return directImage;
  }

  const images = item.images;

  if (!Array.isArray(images)) {
    return "";
  }

  const normalizedImages = images
    .map((entry) => {
      if (typeof entry === "string") {
        return {
          url: entry,
          primary: false,
        };
      }

      const image = asRecord(entry);

      return {
        url:
          readString(image.image_url) ||
          readString(image.url) ||
          readString(image.image) ||
          readString(image.file_url),
        primary:
          readBoolean(image.is_primary) ||
          readBoolean(image.is_featured),
      };
    })
    .filter((entry) => entry.url !== "");

  return (
    normalizedImages.find((entry) => entry.primary)?.url ||
    normalizedImages[0]?.url ||
    ""
  );
}

function normalizeProperty(
  value: unknown
): InternationalMapProperty | null {
  const item = asRecord(value);

  const rawId =
    item.id ??
    item.property_id ??
    item.propertyId;

  if (rawId === undefined || rawId === null || rawId === "") {
    return null;
  }

  const latitude =
    readNumber(item.latitude) ??
    readNumber(item.lat) ??
    readNumber(item.location_latitude);

  const longitude =
    readNumber(item.longitude) ??
    readNumber(item.lng) ??
    readNumber(item.location_longitude);

  const name =
    readString(item.property_title) ||
    readString(item.title) ||
    readString(item.name) ||
    "Property listing";

  const address =
    readString(item.formatted_address) ||
    readString(item.address) ||
    readString(item.location) ||
    "";

  const price =
    readNumber(item.price) ??
    readNumber(item.amount) ??
    readNumber(item.rent_price) ??
    0;

  const countryCode = readString(
    item.country_code
  ).toUpperCase();

  const currency =
    readString(item.currency).toUpperCase() ||
    (countryCode === "NG" ? "NGN" : "");

  const rating =
    readNumber(item.avg_rating) ??
    readNumber(item.rating) ??
    0;

  const verified =
    readBoolean(item.is_verified) ||
    readBoolean(item.verified);

  return {
    ...item,

    id: String(rawId),

    name,

    location:
      readString(item.city) ||
      readString(item.location) ||
      address,

    address,

    type:
      readString(item.property_type) ||
      readString(item.type) ||
      "Property",

    price,

    currency,

    image: getPropertyImage(item),

    bedrooms:
      readNumber(item.bedrooms) ??
      readNumber(item.bedroom_count) ??
      0,

    bathrooms:
      readNumber(item.bathrooms) ??
      readNumber(item.bathroom_count) ??
      0,

    rating,

    verified,

    latitude,

    longitude,

    distance_km: readNumber(item.distance_km),
  };
}

function normalizeProperties(
  value: unknown
): InternationalMapProperty[] {
  const unwrapped = unwrapData(value);

  const rows = findArray(unwrapped, [
    "properties",
    "items",
    "results",
    "data",
  ]);

  return rows
    .map(normalizeProperty)
    .filter(
      (
        property
      ): property is InternationalMapProperty =>
        property !== null
    );
}

function normalizeSuggestions(
  value: unknown
): LocationSuggestion[] {
  const rows = findArray(value, ["suggestions"]);

  return rows
    .map((entry): LocationSuggestion => {
      const item = asRecord(entry);

      return {
        place_id: readString(item.place_id),
        description:
          readString(item.description) ||
          readString(item.main_text),
        main_text:
          readString(item.main_text) ||
          readString(item.description),
        secondary_text: readString(item.secondary_text),
        latitude: readNumber(item.latitude) ?? null,
        longitude: readNumber(item.longitude) ?? null,
      };
    })
    .filter(
      (suggestion) =>
        suggestion.place_id !== "" &&
        suggestion.description !== ""
    );
}

export async function searchLocationAutocomplete(
  input: string,
  options: Pick<
    MapSearchOptions,
    "country_code" | "worldwide"
  >,
  signal?: AbortSignal
): Promise<LocationSuggestion[]> {
  const query = input.trim();

  if (query.length < 2) {
    return [];
  }

  if (signal?.aborted) {
    throw new DOMException(
      "The location search was cancelled.",
      "AbortError"
    );
  }

  const params = new URLSearchParams({
    input: query,
    worldwide: String(options.worldwide),
  });

  if (!options.worldwide) {
    params.set("country_code", options.country_code || "NG");
  }

  const body = await api<unknown>(
    `property/location/autocomplete?${params.toString()}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal,
    }
  );

  assertApiSuccess(body);

  return normalizeSuggestions(body);
}

export async function searchNearbyProperties(
  placeId: string,
  options: MapSearchOptions,
  signal?: AbortSignal
): Promise<NearbyPropertiesResponse> {
  const normalizedPlaceId = placeId.trim();

  if (!normalizedPlaceId) {
    throw new Error(
      "A valid location must be selected before searching for properties."
    );
  }

  const url = buildUrl("property/map/nearby", {
    place_id: normalizedPlaceId,
    country_code: options.worldwide
      ? undefined
      : options.country_code || "NG",
    worldwide: options.worldwide,
    radius_km: options.radius_km ?? 5,
    page: options.page ?? 1,
    limit: options.limit ?? 10,
    map_sort: options.map_sort ?? "distance",
  });

  const body = await getJson<unknown>(url, signal);

  assertApiSuccess(body);

  const findNearbyPayload = (
    value: unknown,
    depth = 0
  ): Record<string, unknown> => {
    const record = asRecord(value);

    if (depth >= 6) {
      return record;
    }

    const hasPropertyArray = [
      "data",
      "properties",
      "items",
      "results",
    ].some((key) => Array.isArray(record[key]));

    if (
      record.center !== undefined ||
      record.meta !== undefined ||
      hasPropertyArray
    ) {
      return record;
    }

    for (const key of [
      "data",
      "result",
      "payload",
      "response",
    ]) {
      const nested = record[key];

      if (nested === undefined || nested === null) {
        continue;
      }

      const found = findNearbyPayload(nested, depth + 1);

      if (
        found.center !== undefined ||
        found.meta !== undefined ||
        ["data", "properties", "items", "results"].some(
          (name) => Array.isArray(found[name])
        )
      ) {
        return found;
      }
    }

    return record;
  };

  const payload = findNearbyPayload(body);
  const rawCenter = asRecord(payload.center);
  const rawMeta = asRecord(payload.meta);

  const latitude =
    readNumber(rawCenter.latitude) ??
    readNumber(rawCenter.lat);

  const longitude =
    readNumber(rawCenter.longitude) ??
    readNumber(rawCenter.lng);

  return {
    properties: normalizeProperties(payload),

    center:
      latitude !== undefined &&
      longitude !== undefined
        ? {
            latitude,
            longitude,
            formatted_address: readString(
              rawCenter.formatted_address
            ),
            radius_km: readNumber(
              rawCenter.radius_km
            ),
          }
        : undefined,

    meta: {
      total: readNumber(rawMeta.total),
      page: readNumber(rawMeta.page),
      limit: readNumber(rawMeta.limit),
      total_pages: readNumber(rawMeta.total_pages),
    },
  };
}


export async function searchPropertiesInBounds(
  bounds: MapBounds,
  options: MapSearchOptions,
  signal?: AbortSignal
): Promise<NearbyPropertiesResponse> {
  const url = buildUrl("property/map/bounds", {
    ...bounds,
    country_code: options.worldwide
      ? undefined
      : options.country_code || "NG",
    worldwide: options.worldwide ? true : undefined,
    page: options.page ?? 1,
    limit: options.limit ?? 50,
    sort:
      options.map_sort === "distance"
        ? undefined
        : options.map_sort,
  });

  const body = await getJson<unknown>(url, signal);

  assertApiSuccess(body);

  const envelope = asRecord(body);
  const data = unwrapData(body);
  const record = asRecord(data);

  const rawMeta = asRecord(
    record.meta ?? envelope.meta
  );

  return {
    properties: normalizeProperties(data),
    meta: {
      total: readNumber(rawMeta.total),
      page: readNumber(rawMeta.page),
      limit: readNumber(rawMeta.limit),
      total_pages: readNumber(rawMeta.total_pages),
    },
  };
}



/* ============================================================
 * BACKEND NEARBY AMENITIES
 * ========================================================== */

export interface InternationalMapAmenity {
  place_id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  types: string[];
  rating?: number;
  ratings_count?: number;
  open_now?: boolean;
  business_status?: string;
}

function normalizeAmenity(
  value: unknown
): InternationalMapAmenity | null {
  const item = asRecord(value);

  const lat =
    readNumber(item.lat) ??
    readNumber(item.latitude);

  const lng =
    readNumber(item.lng) ??
    readNumber(item.longitude);

  const name = readString(item.name);

  if (
    !name ||
    lat === undefined ||
    lng === undefined
  ) {
    return null;
  }

  const rawTypes = item.types;

  return {
    place_id:
      readString(item.place_id) ||
      readString(item.id),

    name,

    address:
      readString(item.address) ||
      readString(item.vicinity) ||
      readString(item.formatted_address),

    lat,
    lng,

    types: Array.isArray(rawTypes)
      ? rawTypes.filter(
          (type): type is string =>
            typeof type === "string"
        )
      : [],

    rating: readNumber(item.rating),

    ratings_count:
      readNumber(item.ratings_count) ??
      readNumber(item.user_ratings_total),

    open_now:
      item.open_now === undefined
        ? undefined
        : readBoolean(item.open_now),

    business_status:
      readString(item.business_status),
  };
}

export async function searchNearbyAmenities(
  latitude: number,
  longitude: number,
  radiusMeters = 5000,
  keyword?: string,
  signal?: AbortSignal
): Promise<InternationalMapAmenity[]> {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error(
      "A valid map location is required to search nearby amenities."
    );
  }

  const params = new URLSearchParams({
    lat: String(latitude),
    lng: String(longitude),
    radius_m: String(
      Math.max(1, Math.round(radiusMeters))
    ),
  });

  const normalizedKeyword = keyword?.trim();

  if (normalizedKeyword) {
    params.set("keyword", normalizedKeyword);
  }

  const body = await getJson<unknown>(
    `property/map/amenities?${params.toString()}`,
    signal
  );

  assertApiSuccess(body);

  const rows = findArray(unwrapData(body), [
    "amenities",
    "items",
    "results",
  ]);

  return rows
    .map(normalizeAmenity)
    .filter(
      (
        amenity
      ): amenity is InternationalMapAmenity =>
        amenity !== null
    );
}
