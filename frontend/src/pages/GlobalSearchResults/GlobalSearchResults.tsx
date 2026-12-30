import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import GlobalSearchResultsDesktop from "./desktop/GlobalSearchResultsDesktop";

import {
  fetchAllInvestmentOpportunitiess,
} from "./searchApi";

import {
  fetchApprovedProperties,
} from "../ExploreProperties/propertyApi";

import {
  getCurrentUserLocation,
  type UserLocation,
} from "../../services/google/googleLocation";

import type {
  SearchResult,
  PropertySearchResult,
  InvestmentOpportunitiesSearchResult,
} from "./types";

type ApiPropertyExtended = {
  id?: string | number;
  property_id?: string | number;
  property_title?: string;
  title?: string;
  name?: string;
  description?: string;
  property_type?: string;
  propertyType?: string;
  type?: string;
  price?: string | number;
  property_price?: string | number;
  amount?: string | number;
  sale_price?: string | number;
  rent_price?: string | number;
  currency?: string;
  price_currency?: string;
  images?: unknown[];
  property_images?: unknown[];
  photos?: unknown[];
  media?: unknown[];
  image_url?: string;
  image?: string;
  thumbnail?: string;
  cover_image?: string;
  address?: string;
  location?: string | {
    address?: string;
    latitude?: number | string;
    longitude?: number | string;
    lat?: number | string;
    lng?: number | string;
  };
  property_location?: string;
  city?: string;
  state?: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  lat?: number | string | null;
  lng?: number | string | null;
  location_latitude?: number | string | null;
  location_longitude?: number | string | null;
  coordinates?: {
    latitude?: number | string;
    longitude?: number | string;
    lat?: number | string;
    lng?: number | string;
  };
  bedrooms?: number | string;
  bedroom_count?: number | string;
  beds?: number | string;
  bathrooms?: number | string;
  bathroom_count?: number | string;
  baths?: number | string;
  area?: number | string;
  property_area?: number | string;
  square_feet?: number | string;
  status?: string;
  availability_status?: string;
  availabilityStatus?: string;
  premium?: boolean;
  is_verified?: boolean;
  verified?: boolean;
  avg_rating?: number | string;
  average_rating?: number | string;
  rating?: number | string;
  view_count?: number | string;
  views?: number | string;
  created_at?: string;
  createdAt?: string;
  yield?: number | string;
  expected_yield?: number | string;
  rental_yield?: number | string;
  [key: string]: unknown;
};

type NormalizedPropertySearchResult = PropertySearchResult & {
  latitude?: number;
  longitude?: number;
  currency?: string;
  bedrooms?: number;
  bathrooms?: number;
  verified?: boolean;
  address?: string;
  availabilityStatus?: string;
  yield?: string;
};

function asRecord(
  value: unknown,
): Record<string, unknown> | null {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value)
  )
    ? value as Record<string, unknown>
    : null;
}

function asArray(
  value: unknown,
): unknown[] | null {
  return Array.isArray(value) ? value : null;
}

/**
 * Supports Axios responses and common API response envelopes:
 * response.data.data.data
 * response.data.data
 * response.data
 * { data: [...], meta: {...} }
 * [...]
 */
function normalizeApiResponse(
  response: unknown,
): unknown[] {
  const root = asRecord(response);
  const body = asRecord(root?.data) ?? root;
  const nestedData = asRecord(body?.data);

  const candidates: unknown[] = [
    asArray(body?.data),
    asArray(body?.properties),
    asArray(body?.items),
    asArray(body?.results),
    asArray(nestedData?.data),
    asArray(nestedData?.properties),
    asArray(nestedData?.items),
    asArray(nestedData?.results),
    asArray(root?.properties),
    asArray(root?.results),
    asArray(response),
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate)) {
      return candidate.filter((item) => {
        const record = asRecord(item);

        return Boolean(
          record?.id ?? record?.property_id,
        );
      });
    }
  }

  return [];
}

function getPrimaryImage(
  property: ApiPropertyExtended,
): string {
  const images =
    property.images ??
    property.property_images ??
    property.photos ??
    property.media;

  if (Array.isArray(images) && images.length > 0) {
    const primary = images.find((image) => {
      const record = asRecord(image);

      return Boolean(record?.is_primary);
    });

    const selected =
      primary ?? images[0];

    if (typeof selected === "string") {
      return selected;
    }

    const record = asRecord(selected);

    if (record) {
      const imageUrl =
        record.image_url ??
        record.url ??
        record.src ??
        record.image;

      if (typeof imageUrl === "string") {
        return imageUrl;
      }
    }
  }

  return (
    property.image_url ||
    property.image ||
    property.thumbnail ||
    property.cover_image ||
    ""
  );
}

function parseCoordinate(
  value: unknown,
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
  property: ApiPropertyExtended,
): {
  latitude?: number;
  longitude?: number;
} {
  const nestedLocation =
    asRecord(property.location);

  const coordinates =
    asRecord(property.coordinates);

  const latitude =
    parseCoordinate(property.latitude) ??
    parseCoordinate(property.lat) ??
    parseCoordinate(property.location_latitude) ??
    parseCoordinate(nestedLocation?.latitude) ??
    parseCoordinate(nestedLocation?.lat) ??
    parseCoordinate(coordinates?.latitude) ??
    parseCoordinate(coordinates?.lat);

  const longitude =
    parseCoordinate(property.longitude) ??
    parseCoordinate(property.lng) ??
    parseCoordinate(property.location_longitude) ??
    parseCoordinate(nestedLocation?.longitude) ??
    parseCoordinate(nestedLocation?.lng) ??
    parseCoordinate(coordinates?.longitude) ??
    parseCoordinate(coordinates?.lng);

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
  property: ApiPropertyExtended,
): string {
  const nestedLocation =
    asRecord(property.location);

  const address =
    property.address ||
    (typeof property.location === "string"
      ? property.location
      : "") ||
    (typeof nestedLocation?.address === "string"
      ? nestedLocation.address
      : "");

  const parts = [
    address,
    property.city,
    property.state,
  ].filter(
    (part): part is string =>
      typeof part === "string" &&
      Boolean(part.trim()),
  );

  return parts.join(", ") || "Location unavailable";
}

function getPropertyYield(
  property: ApiPropertyExtended,
): string {
  const value =
    property.yield ??
    property.expected_yield ??
    property.rental_yield;

  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "";
  }

  return String(value).replace("%", "").trim();
}

/**
 * Uses the same approved-property image, coordinate, location,
 * price, bedroom, bathroom and verification mapping as
 * PropertySearchFilters.tsx.
 */
const normalizeProperty = (
  rawItem: unknown,
): NormalizedPropertySearchResult => {
  const item =
    (asRecord(rawItem) ?? {}) as ApiPropertyExtended;

  const {
    latitude,
    longitude,
  } = getPropertyCoordinates(item);

  const rawPrice =
    item.price ??
    item.property_price ??
    item.amount ??
    item.sale_price ??
    item.rent_price ??
    0;

  const parsedPrice = Number(
    String(rawPrice).replace(/[^0-9.-]/g, ""),
  );

  const bedrooms = Number(
    item.bedrooms ??
    item.beds ??
    item.bedroom_count ??
    0,
  ) || 0;

  const bathrooms = Number(
    item.bathrooms ??
    item.baths ??
    item.bathroom_count ??
    0,
  ) || 0;

  const rating = Number(
    item.avg_rating ??
    item.average_rating ??
    item.rating ??
    0,
  ) || 0;

  const location = getPropertyLocation(item);

  const address =
    item.address ||
    (typeof item.location === "string"
      ? item.location
      : "") ||
    location;

  const verified = Boolean(
    item.is_verified ?? item.verified,
  );

  const availabilityStatus =
    item.availability_status ||
    item.availabilityStatus ||
    item.status ||
    "available";

  const propertyType =
    item.property_type ||
    item.propertyType ||
    item.type ||
    "Property";

  const image = getPrimaryImage(item);

  return {
    ...item,

    id: String(
      item.id ??
      item.property_id ??
      "",
    ),

    type: "property",

    title:
      item.property_title ||
      item.title ||
      item.name ||
      "Untitled Property",

    location,

    price: Number.isFinite(parsedPrice)
      ? String(parsedPrice)
      : "0",

    currency:
      item.currency ||
      item.price_currency ||
      "NGN",

    image,

    status:
      item.status ||
      availabilityStatus,

    premium: Boolean(item.premium),

    beds: bedrooms,
    baths: bathrooms,

    area: String(
      item.area ??
      item.property_area ??
      item.square_feet ??
      "",
    ),

    propertyType,

    city: item.city || "",
    state: item.state || "",
    address,

    verified,
    availabilityStatus,
    rating,

    viewCount: Number(
      item.view_count ??
      item.views ??
      0,
    ) || 0,

    createdAt:
      item.created_at ||
      item.createdAt ||
      "",

    latitude,
    longitude,

    bedrooms,
    bathrooms,

    yield: getPropertyYield(item),
  } as NormalizedPropertySearchResult;
};

const normalizeInvestmentOpportunities = (
  rawItem: unknown,
): InvestmentOpportunitiesSearchResult => {
  const item = asRecord(rawItem) ?? {};

  return {
    ...item,

    id: String(
      item.id ??
      item.investment_id ??
      "",
    ),

    type: "investment",

    title:
      String(
        item.title ||
        item.name ||
        item.investment_title ||
        "Investment Opportunity",
      ),

    description:
      String(item.description || ""),

    yield: String(
      item.yield ??
      item.expected_return ??
      item.annual_yield ??
      "",
    ),

    minimumInvestmentOpportunities: String(
      item.minimumInvestmentOpportunities ??
      item.minimum_investment ??
      item.minimumInvestment ??
      item.minimum_amount ??
      "",
    ),

    fundedPercentage: Number(
      item.fundedPercentage ??
      item.funded_percentage ??
      item.funded ??
      0,
    ),

    fundingGoal: String(
      item.fundingGoal ??
      item.funding_goal ??
      item.target_amount ??
      "",
    ),

    shares: Number(item.shares ?? 0),

    amount:
      item.amount != null
        ? String(item.amount)
        : "",

    status: String(item.status || ""),

    propertyId: String(
      item.property_id ??
      item.propertyId ??
      "",
    ),

    propertyTitle: String(
      item.property_title ??
      item.propertyTitle ??
      "",
    ),

    city: String(item.city || ""),
  } as InvestmentOpportunitiesSearchResult;
};


const getStoredRole = (): string => {
  try {
    return (
      localStorage.getItem("domyheritage_role") ||
      localStorage.getItem("role") ||
      localStorage.getItem("userRole") ||
      localStorage.getItem("user_role") ||
      ""
    ).toLowerCase();
  } catch {
    return "";
  }
};

const isAdminUser = (): boolean => {
  return [
    "admin",
    "super_admin",
    "superadmin",
    "administrator",
  ].includes(getStoredRole());
};

const matchesSearch = (
  result: SearchResult,
  value: string,
): boolean => {
  const search = value.trim().toLowerCase();

  if (!search) {
    return true;
  }

  const item = result as unknown as Record<string, unknown>;

  const searchableText = [
    item.title,
    item.name,
    item.description,
    item.location,
    item.address,
    item.property_type,
    item.propertyType,
    item.type,
    item.file_name,
    item.filename,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return searchableText.includes(search);
};

export type GlobalSearchMapProperty = {
  id: string;
  name: string;
  location: string;
  type: string;
  price: number;
  currency: string;
  image: string;
  bedrooms: number;
  bathrooms: number;
  rating: number;
  verified: boolean;
  address: string;
  availabilityStatus: string;
  latitude?: number;
  longitude?: number;
};

const getMapProperty = (
  property: NormalizedPropertySearchResult,
): GlobalSearchMapProperty => ({
  id: String(property.id),

  name:
    property.title ||
    "Untitled Property",

  location:
    property.location ||
    property.address ||
    "Location unavailable",

  type:
    property.propertyType ||
    "Property",

  price:
    Number(
      String(property.price ?? "")
        .replace(/[^0-9.-]/g, ""),
    ) || 0,

  currency:
    property.currency || "NGN",

  image:
    property.image || "",

  bedrooms:
    Number(property.beds) || 0,

  bathrooms:
    Number(property.baths) || 0,

  rating:
    Number(property.rating) || 0,

  verified:
    Boolean(property.verified),

  address:
    property.address ||
    property.location ||
    "",

  availabilityStatus:
    property.availabilityStatus ||
    "available",

  latitude:
    property.latitude,

  longitude:
    property.longitude,
});

export default function GlobalSearchResults() {
  const [searchInput, setSearchInput] =
    useState("");

  const [query, setQuery] =
    useState("");

  const [location, setLocation] =
    useState("");

  const [propertyType, setPropertyType] =
    useState("");

  const [priceRange, setPriceRange] =
    useState("");

  const [view, setView] =
    useState<"grid" | "list" | "map">("grid");

  const [results, setResults] =
    useState<SearchResult[]>([]);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [userLocation, setUserLocation] =
    useState<UserLocation | null>(null);

  const [locationLoading, setLocationLoading] =
    useState(false);

  const [locationError, setLocationError] =
    useState("");

  const requestUserLocation = useCallback(async () => {
    setLocationLoading(true);
    setLocationError("");

    try {
      const currentLocation =
        await getCurrentUserLocation();

      setUserLocation(currentLocation);
    } catch (err: unknown) {
      setLocationError(
        err instanceof Error
          ? err.message
          : "Unable to get your current location. Please allow location access.",
      );
    } finally {
      setLocationLoading(false);
    }
  }, []);

  const loadResults = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        propertiesResult,
        investmentsResult,
      ] = await Promise.allSettled([
        // Use the same approved-property API as
        // PropertySearchFilters.tsx. Apply search filters
        // locally so the complete approved result set is retained.
        fetchApprovedProperties(),
isAdminUser()
          ? fetchAllInvestmentOpportunitiess()
          : Promise.resolve([]),
      ]);

      const nextResults: SearchResult[] = [];

      if (propertiesResult.status === "fulfilled") {
        const propertyItems =
          normalizeApiResponse(propertiesResult.value);

        nextResults.push(
          ...propertyItems.map(normalizeProperty),
        );
      } else {
        console.error(
          "Failed to load approved properties:",
          propertiesResult.reason,
        );
      }

      if (investmentsResult.status === "fulfilled") {
        const investmentItems =
          normalizeApiResponse(investmentsResult.value);

        nextResults.push(
          ...investmentItems.map(
            normalizeInvestmentOpportunities,
          ),
        );
      } else {
        console.warn(
          "Unable to load investment opportunities:",
          investmentsResult.reason,
        );
      }

      if (
        propertiesResult.status === "rejected" &&
        investmentsResult.status === "rejected"
      ) {
        throw propertiesResult.reason;
      }

      setResults(nextResults);

      if (propertiesResult.status === "rejected") {
        setError(
          "Unable to load approved properties. Other available search results are still shown.",
        );
      }
    } catch (err: unknown) {
      const response = asRecord(
        asRecord(err)?.response,
      );

      const data = asRecord(response?.data);
      const message = data?.message;

      setError(
        typeof message === "string"
          ? message
          : err instanceof Error
            ? err.message
            : "Unable to load search results. Please try again.",
      );

      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadResults();
  }, [loadResults]);

  useEffect(() => {
    if (
      view === "map" &&
      !userLocation &&
      !locationLoading
    ) {
      void requestUserLocation();
    }
  }, [
    view,
    userLocation,
    locationLoading,
    requestUserLocation,
  ]);

  const filteredResults = useMemo(() => {
    return results.filter((result) => {
      if (!matchesSearch(result, query)) {
        return false;
      }

      const item = result as unknown as Record<string, unknown>;

      if (location.trim()) {
        const nestedLocation =
          asRecord(item.location);

        const resultLocation = [
          typeof item.location === "string"
            ? item.location
            : "",
          item.address,
          item.property_location,
          nestedLocation?.address,
          item.city,
          item.state,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (
          !resultLocation.includes(
            location.trim().toLowerCase(),
          )
        ) {
          return false;
        }
      }

      if (propertyType.trim()) {
        const resultType = String(
          item.property_type ||
          item.propertyType ||
          "",
        ).toLowerCase();

        if (
          !resultType.includes(
            propertyType.trim().toLowerCase(),
          )
        ) {
          return false;
        }
      }

      if (priceRange.trim() && result.type === "property") {
        const property = result as NormalizedPropertySearchResult;

        const price = Number(
          String(property.price ?? "")
            .replace(/[^0-9.-]/g, ""),
        );

        // Apply a price range only when the selected value
        // contains a recognizable numeric range.
        const numbers = priceRange.match(
          /[\d,.]+/g,
        );

        if (numbers && numbers.length >= 2) {
          const min = Number(
            numbers[0].replace(/,/g, ""),
          );

          const max = Number(
            numbers[1].replace(/,/g, ""),
          );

          if (
            Number.isFinite(price) &&
            Number.isFinite(min) &&
            Number.isFinite(max) &&
            (price < min || price > max)
          ) {
            return false;
          }
        } else if (numbers && numbers.length === 1) {
          const max = Number(
            numbers[0].replace(/,/g, ""),
          );

          if (
            Number.isFinite(price) &&
            Number.isFinite(max) &&
            price > max
          ) {
            return false;
          }
        }
      }

      return true;
    });
  }, [
    results,
    query,
    location,
    propertyType,
    priceRange,
  ]);

  const properties = useMemo(
    () =>
      filteredResults.filter(
        (
          result,
        ): result is NormalizedPropertySearchResult =>
          result.type === "property",
      ),
    [filteredResults],
  );

  const investments = useMemo(
    () =>
      filteredResults.filter(
        (
          result,
        ): result is InvestmentOpportunitiesSearchResult =>
          result.type === "investment",
      ),
    [filteredResults],
  );

  const mapProperties = useMemo(
    () => properties.map(getMapProperty),
    [properties],
  );

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    setQuery(searchInput.trim());
  };

  const handleLocationChange = (value: string) => {
    setLocation(value);
  };

  const handlePropertyTypeChange = (value: string) => {
    setPropertyType(value);
  };

  const handlePriceRangeChange = (value: string) => {
    setPriceRange(value);
  };

  return (
    <GlobalSearchResultsDesktop
      searchInput={searchInput}
      setSearchInput={setSearchInput}
      query={query}
      location={location}
      propertyType={propertyType}
      priceRange={priceRange}
      listView={view === "list"}
      setListView={(value) =>
        setView(value ? "list" : "grid")
      }
      results={filteredResults}
      properties={properties}
      investments={investments}
      loading={loading}
      error={error}
      handleSearch={handleSearch}
      handleLocationChange={handleLocationChange}
      handlePropertyTypeChange={handlePropertyTypeChange}
      handlePriceRangeChange={handlePriceRangeChange}
      view={view}
      setView={setView}
      mapProperties={mapProperties}
      userLocation={userLocation}
      locationLoading={locationLoading}
      locationError={locationError}
      onRequestLocation={requestUserLocation}
    />
  );
}
