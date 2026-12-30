import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import ExplorePropertyListings from "./ExplorePropertyListings";
import SearchBar from "./components/SearchBar";
import ViewToggle from "./components/ViewToggle";
import FilterBar from "./components/FilterBar";
import GooglePropertyMap from "../PropertySearchFilters/components/GooglePropertyMap";

import {
  fetchApprovedProperties,
} from "./propertyApi";

import {
  getCurrentUserLocation,
  type UserLocation,
} from "../../services/google/googleLocation";

import type {
  ApiProperty,
  Property,
  PropertyFilter,
  PropertyView,
} from "./types";

import type {
  InternationalMapProperty,
} from "../../services/property/internationalPropertyMap";

type ApiPropertyExtended = ApiProperty & {
  property_id?: string | number;
  latitude?: number | string | null;
  longitude?: number | string | null;
  lat?: number | string | null;
  lng?: number | string | null;
  location_latitude?: number | string | null;
  location_longitude?: number | string | null;
  currency?: string;
  city?: string;
  state?: string;
  address?: string;
  bedrooms?: number | string;
  bathrooms?: number | string;
  avg_rating?: number | string;
  is_verified?: boolean;
  availability_status?: string;
};

function asRecord(
  value: unknown,
): Record<string, unknown> | null {
  return value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function asArray(
  value: unknown,
): unknown[] | null {
  return Array.isArray(value) ? value : null;
}

/**
 * Supports direct arrays, Axios responses, and common API envelopes:
 *
 * response.data
 * response.data.data
 * response.data.data.data
 * { properties: [...] }
 * { data: { properties: [...] } }
 * { items: [...] }
 * { results: [...] }
 */
function normalizeApprovedResponse(
  response: unknown,
): {
  properties: ApiProperty[];
  total?: number;
  totalPages?: number;
} {
  const root = asRecord(response);
  const body = asRecord(root?.data) ?? root;
  const nestedData = asRecord(body?.data);

  const candidates: unknown[] = [
    body?.data,
    body?.properties,
    body?.items,
    body?.results,
    nestedData?.data,
    nestedData?.properties,
    nestedData?.items,
    nestedData?.results,
    response,
  ];

  let rows: unknown[] = [];

  for (const candidate of candidates) {
    const array = asArray(candidate);

    if (array) {
      rows = array;
      break;
    }
  }

  const meta =
    asRecord(body?.meta) ??
    asRecord(nestedData?.meta) ??
    asRecord(root?.meta);

  const totalValue = Number(meta?.total);

  const pagesValue = Number(
    meta?.total_pages ??
    meta?.totalPages ??
    meta?.last_page,
  );

  const properties = rows.filter(
    (item): item is ApiProperty => {
      const record = asRecord(item);

      return Boolean(
        record?.id ?? record?.property_id,
      );
    },
  );

  return {
    properties,
    total:
      Number.isFinite(totalValue) &&
      totalValue >= 0
        ? totalValue
        : undefined,
    totalPages:
      Number.isFinite(pagesValue) &&
      pagesValue >= 1
        ? pagesValue
        : undefined,
  };
}

function getPrimaryImage(
  images: ApiProperty["images"],
): string {
  if (!Array.isArray(images) || images.length === 0) {
    return "";
  }

  const primary = images.find(
    (image) => image.is_primary,
  );

  return (
    primary?.image_url ||
    primary?.url ||
    images[0]?.image_url ||
    images[0]?.url ||
    ""
  );
}

function parseCoordinate(
  value: number | string | null | undefined,
): number | undefined {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return undefined;
  }

  const parsed =
    typeof value === "number"
      ? value
      : Number(value);

  return Number.isFinite(parsed)
    ? parsed
    : undefined;
}

function getPropertyCoordinates(
  property: ApiProperty,
): {
  latitude?: number;
  longitude?: number;
} {
  const item = property as ApiPropertyExtended;

  const latitude = parseCoordinate(
    item.latitude ??
    item.lat ??
    item.location_latitude,
  );

  const longitude = parseCoordinate(
    item.longitude ??
    item.lng ??
    item.location_longitude,
  );

  if (
    latitude === undefined ||
    longitude === undefined ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return {};
  }

  return {
    latitude,
    longitude,
  };
}

function getPropertyLocation(
  property: ApiProperty,
): string {
  const item = property as ApiPropertyExtended;

  return [
    item.address,
    item.city,
    item.state,
  ]
    .filter(
      (part): part is string =>
        typeof part === "string" &&
        Boolean(part.trim()),
    )
    .join(", ") || "Location unavailable";
}

/**
 * API property -> existing Explore Properties Property type.
 *
 * Preserve backend coordinates without frontend geocoding.
 */
function mapApiProperty(
  property: ApiProperty,
): Property {
  const item = property as ApiPropertyExtended;
  const coordinates = getPropertyCoordinates(property);

  const rawPrice = Number(
    String(property.price ?? "").replace(
      /[^0-9.-]/g,
      "",
    ),
  );

  const currency = item.currency || "NGN";

  return {
    id: String(
      property.id ?? item.property_id ?? "",
    ),

    title:
      property.property_title ||
      "Untitled Property",

    price: `${currency} ${
      Number.isFinite(rawPrice)
        ? rawPrice.toLocaleString()
        : "0"
    }`,

    location: getPropertyLocation(property),

    image: getPrimaryImage(property.images),

    beds: Number(item.bedrooms ?? property.bedrooms) || 0,

    baths: Number(item.bathrooms ?? property.bathrooms) || 0,

    sqft: "",

    category: property.property_category,

    verified: Boolean(item.is_verified),

    currency,

    propertyType: property.property_type,

    propertyCategory: property.property_category,

    city: item.city,

    state: item.state,

    address: item.address,

    availabilityStatus:
      item.availability_status || "available",

    viewCount: property.view_count,

    avgRating: item.avg_rating,

    images: property.images,

    user: property.user,

    createdAt: property.created_at,

    latitude: coordinates.latitude,

    longitude: coordinates.longitude,
  };
}

/**
 * Existing Property -> GooglePropertyMap data contract.
 */
function getMapProperty(property: Property) {
  const numericPrice = Number(
    String(property.price ?? "").replace(
      /[^0-9.-]/g,
      "",
    ),
  );

  return {
    id: String(property.id),

    name: property.title || "Untitled Property",

    location:
      property.location ||
      [
        property.city,
        property.state,
      ]
        .filter(Boolean)
        .join(", ") ||
      "Location unavailable",

    type:
      property.propertyType ||
      property.propertyCategory ||
      property.category ||
      "Property",

    price:
      Number.isFinite(numericPrice)
        ? numericPrice
        : 0,

    currency: property.currency || "NGN",

    image: property.image || "",

    bedrooms: Number(property.beds) || 0,

    bathrooms: Number(property.baths) || 0,

    rating: Number(property.avgRating) || 0,

    verified: Boolean(property.verified),

    address:
      property.address ||
      property.location ||
      "",

    availabilityStatus:
      property.availabilityStatus || "available",

    latitude: property.latitude,

    longitude: property.longitude,
  };
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  const response = asRecord(asRecord(error)?.response);
  const data = asRecord(response?.data);
  const message = data?.message;

  if (typeof message === "string") {
    return message;
  }

  if (Array.isArray(message)) {
    return message
      .filter(
        (item): item is string =>
          typeof item === "string",
      )
      .join(", ");
  }

  return "Unable to load approved properties. Please try again.";
}

/**
 * Apply the existing FilterBar selections to property data.
 *
 * The matching supports property categories, verification,
 * availability, location, property type and bedroom filters.
 */
function matchesActiveFilter(
  property: Property,
  filter: PropertyFilter,
): boolean {
  const value = String(filter)
    .trim()
    .toLowerCase();

  if (!value || value === "all") {
    return true;
  }

  const category = String(
    property.propertyCategory ||
    property.category ||
    "",
  ).toLowerCase();

  const type = String(
    property.propertyType || "",
  ).toLowerCase();

  const availability = String(
    property.availabilityStatus || "",
  ).toLowerCase();

  if (
    value.includes("verified") ||
    value.includes("unverified")
  ) {
    const wantsVerified = !value.includes("unverified");

    return Boolean(property.verified) === wantsVerified;
  }

  if (
    value.includes("residential") ||
    value.includes("commercial") ||
    value === "land"
  ) {
    return (
      category.includes(value) ||
      type.includes(value)
    );
  }

  if (
    value.includes("rent") ||
    value.includes("sale") ||
    value.includes("available") ||
    value.includes("sold") ||
    value.includes("leased")
  ) {
    const searchValue = value.replace(
      /[^a-z]/g,
      "",
    );

    return (
      availability.includes(searchValue) ||
      type.includes(searchValue) ||
      category.includes(searchValue)
    );
  }

  const bedroomMatch = value.match(
    /(\d+)\s*(?:\+|plus)?\s*(?:bed|bedroom)/,
  );

  if (bedroomMatch) {
    const requiredBeds = Number(bedroomMatch[1]);

    if (value.includes("+") || value.includes("plus")) {
      return Number(property.beds) >= requiredBeds;
    }

    return Number(property.beds) === requiredBeds;
  }

  const searchableValues = [
    property.title,
    property.location,
    property.city,
    property.state,
    property.address,
    property.propertyType,
    property.propertyCategory,
    property.category,
    property.availabilityStatus,
  ];

  return searchableValues.some(
    (field) =>
      String(field ?? "")
        .toLowerCase()
        .includes(value),
  );
}

function mapInternationalMapProperty(
  property: InternationalMapProperty
): Property {
  const currency = property.currency || "NGN";
  const numericPrice = Number(property.price) || 0;

  return {
    id: String(property.id),
    title: property.name || "Untitled Property",
    price: `${currency} ${numericPrice.toLocaleString()}`,
    location:
      property.location ||
      property.address ||
      "Location unavailable",
    image: property.image || "",
    beds: Number(property.bedrooms) || 0,
    baths: Number(property.bathrooms) || 0,
    sqft: "",
    category: property.type || "Property",
    verified: Boolean(property.verified),
    currency,
    propertyType: property.type || "Property",
    address: property.address || property.location || "",
    avgRating: Number(property.rating) || 0,
    latitude: property.latitude,
    longitude: property.longitude,
  };
}

export default function ExploreProperties() {
  const [view, setView] = useState<PropertyView>("grid");

  const [search, setSearch] = useState("");

  const [activeFilters, setActiveFilters] =
    useState<PropertyFilter[]>([]);

  const [properties, setProperties] =
    useState<Property[]>([]);

  const [mapSearchResults, setMapSearchResults] =
    useState<Property[]>([]);

  const handleMapPropertiesChange = useCallback(
    (results: InternationalMapProperty[]) => {
      setMapSearchResults(
        results.map(mapInternationalMapProperty)
      );
    },
    []
  );

  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [reloadVersion, setReloadVersion] = useState(0);

  const [userLocation, setUserLocation] =
    useState<UserLocation | null>(null);

  const [locationLoading, setLocationLoading] =
    useState(false);

  const [locationError, setLocationError] = useState("");

  /*
   * Current user location.
   */
  const requestUserLocation = useCallback(async () => {
    setLocationLoading(true);
    setLocationError("");

    try {
      const result = await getCurrentUserLocation();

      setUserLocation(result);
    } catch (locationRequestError) {
      setLocationError(
        getErrorMessage(locationRequestError) ||
          "Unable to determine your current location.",
      );
    } finally {
      setLocationLoading(false);
    }
  }, []);

  useEffect(() => {
    void requestUserLocation();
  }, [requestUserLocation]);

  /*
   * Approved properties.
   *
   * Uses the same fetch and response normalization strategy
   * as PropertySearchFilters. The API response is normalized
   * before the properties are mapped for the UI.
   */
  useEffect(() => {
    let active = true;

    const loadApprovedProperties = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetchApprovedProperties();

        const normalized =
          normalizeApprovedResponse(response);

        const mapped =
          normalized.properties.map(mapApiProperty);

        if (!active) {
          return;
        }

        setProperties(mapped);

        setTotal(
          normalized.total ?? mapped.length,
        );
      } catch (requestError) {
        if (!active) {
          return;
        }

        console.error(
          "Failed to load approved properties:",
          requestError,
        );

        setProperties([]);
        setTotal(0);
        setError(getErrorMessage(requestError));
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadApprovedProperties();

    return () => {
      active = false;
    };
  }, [reloadVersion]);

  /*
   * Search, category filters and location filtering.
   */
  const filteredProperties = useMemo(() => {
    const query = search.trim().toLowerCase();

    return properties.filter((property) => {
      if (query) {
        const searchableValues = [
          property.title,
          property.location,
          property.city,
          property.state,
          property.address,
          property.propertyType,
          property.propertyCategory,
          property.category,
        ];

        const matchesSearch = searchableValues.some(
          (value) =>
            String(value ?? "")
              .toLowerCase()
              .includes(query),
        );

        if (!matchesSearch) {
          return false;
        }
      }

      if (
        activeFilters.some(
          (filter) =>
            !matchesActiveFilter(property, filter),
        )
      ) {
        return false;
      }

      return true;
    });
  }, [properties, search, activeFilters]);

  /*
   * Dedicated map data mapping.
   *
   * The map and listing views use the same filtered property
   * collection. Coordinates come directly from the API.
   */
  const mapProperties = useMemo(
    () => filteredProperties.map(getMapProperty),
    [filteredProperties],
  );

  const handleSearchChange = useCallback(
    (value: string) => {
      setSearch(value);
    },
    [],
  );

  const handleFilterToggle = useCallback(
    (filter: PropertyFilter) => {
      setActiveFilters((current) =>
        current.includes(filter)
          ? current.filter((item) => item !== filter)
          : [...current, filter],
      );
    },
    [],
  );

  const handleRetry = useCallback(() => {
    setReloadVersion((current) => current + 1);
  }, []);

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-12">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchBar
            value={search}
            onChange={handleSearchChange}
          />

          <ViewToggle
            view={view}
            onChange={setView}
          />
        </div>

        <FilterBar
          activeFilters={activeFilters}
          onToggle={handleFilterToggle}
        />

        <div className="mb-5 mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-600">
            {loading
              ? "Loading approved properties..."
              : `${filteredProperties.length} properties shown`}
          </p>

          {activeFilters.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveFilters([])}
              className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-[#00366c] transition hover:bg-gray-50"
            >
              Clear filters
            </button>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
          >
            <p className="text-sm text-red-700">
              {error}
            </p>

            <button
              type="button"
              onClick={handleRetry}
              className="rounded-lg bg-[#0b4d91] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#00366c]"
            >
              Try Again
            </button>
          </div>
        )}

        {/*
         * ONE GOOGLE MAP INSTANCE.
         *
         * Grid view: property listings.
         * Map view: Google Property Map.
         *
         * The map is deliberately not rendered above this
         * conditional, so switching views cannot duplicate it.
         */}
        {view === "map" ? (
          <>
            <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <GooglePropertyMap
              userLocation={userLocation}
              locationLoading={locationLoading}
              locationError={locationError}
              onRequestLocation={requestUserLocation}
              properties={mapProperties}
              onPropertiesChange={handleMapPropertiesChange}
            />
            </section>

            {mapSearchResults.length > 0 && (
              <div className="mt-6">
                <ExplorePropertyListings
                  properties={mapSearchResults}
                />
              </div>
            )}
          </>
        ) : loading ? (
          <div className="flex min-h-[300px] items-center justify-center rounded-2xl border border-gray-200 bg-white">
            <div className="text-center">
              <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-[#00366c]" />

              <p className="text-sm text-gray-500">
                Loading approved properties...
              </p>
            </div>
          </div>
        ) : filteredProperties.length === 0 ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white px-6 text-center">
            <h2 className="text-lg font-semibold text-gray-900">
              {properties.length === 0
                ? "No approved properties available"
                : "No properties match your search"}
            </h2>

            <p className="mt-2 max-w-md text-sm text-gray-500">
              {properties.length === 0
                ? "Approved listings will appear here when the API returns available properties."
                : "Try changing your search or removing some filters."}
            </p>

            {(search || activeFilters.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setActiveFilters([]);
                }}
                className="mt-5 rounded-lg bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#002b55]"
              >
                Reset search and filters
              </button>
            )}

            {properties.length === 0 && error === "" && (
              <button
                type="button"
                onClick={handleRetry}
                className="mt-5 rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-gray-50"
              >
                Refresh properties
              </button>
            )}
          </div>
        ) : (
          <ExplorePropertyListings
            properties={filteredProperties}
          />
        )}

        {!loading && !error && total > 0 && (
          <p className="mt-6 border-t border-gray-200 pt-5 text-sm text-gray-500">
            {filteredProperties.length} matching properties
            {total !== filteredProperties.length
              ? ` · ${total} approved properties reported by the API`
              : " available"}
          </p>
        )}
      </main>
    </div>
  );
}
