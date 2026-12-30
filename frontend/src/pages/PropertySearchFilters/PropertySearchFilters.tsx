import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link } from "react-router-dom";
import {
  Grid2X2,
  List,
  Loader2,
  Map as MapIcon,
} from "lucide-react";

import FilterSidebar from "./components/FilterSidebar";
import PropertySearchCard from "./components/PropertySearchCard";
import GooglePropertyMap from "./components/GooglePropertyMap";

import {
  fetchApprovedProperties,
  fetchFavorites,
  updateFavorite,
} from "../ExploreProperties/propertyApi";

import type {
  ApiProperty,
} from "../ExploreProperties/types";

import type {
  InternationalMapProperty,
} from "../../services/property/internationalPropertyMap";

import type {
  Property as SearchProperty,
} from "./data/properties";

import {
  getCurrentUserLocation,
  type UserLocation,
} from "../../services/google/googleLocation";

type PropertyType = "All" | "Residential" | "Commercial" | "Land";
type YieldRange = "All" | "4% - 6%" | "6% - 8%" | "8% - 10%" | "10%+";
type ViewMode = "grid" | "list" | "map";

type MappedSearchProperty = SearchProperty & {
  latitude?: number;
  longitude?: number;
  currency?: string;
  bedrooms?: number;
  bathrooms?: number;
  rating?: number;
  verified?: boolean;
  address?: string;
  availabilityStatus?: string;
  listingPurpose?: "sale" | "rent";
  source?: "approved" | "nearby";
};

type ApiPropertyExtended = ApiProperty & {
  yield?: number | string;
  expected_yield?: number | string;
  rental_yield?: number | string;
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

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asArray(value: unknown): unknown[] | null {
  return Array.isArray(value) ? value : null;
}

/**
 * Supports Axios responses and common API envelopes:
 * response.data.data.data
 * response.data.data
 * response.data
 * { data: [...], meta: {...} }
 * [...]
 */
function normalizeApprovedResponse(response: unknown): {
  properties: ApiProperty[];
  total?: number;
  totalPages?: number;
} {
  const root = asRecord(response);
  const body = asRecord(root?.data) ?? root;

  const candidates: unknown[] = [
    body?.data,
    body?.properties,
    body?.items,
    body?.results,
    asRecord(body?.data)?.data,
    asRecord(body?.data)?.properties,
    asRecord(body?.data)?.items,
    asRecord(body?.data)?.results,
    response,
  ];

  let rows: unknown[] | null = null;

  for (const candidate of candidates) {
    rows = asArray(candidate);
    if (rows) break;
  }

  const nestedData = asRecord(body?.data);
  const meta =
    asRecord(body?.meta) ??
    asRecord(nestedData?.meta) ??
    asRecord(root?.meta);

  const totalValue = Number(meta?.total);
  const pagesValue = Number(
    meta?.total_pages ?? meta?.totalPages ?? meta?.last_page,
  );

  return {
    properties: (rows ?? []).filter(
      (item): item is ApiProperty =>
        Boolean(asRecord(item)) &&
        Boolean(
          (item as Record<string, unknown>).id ??
          (item as Record<string, unknown>).property_id,
        ),
    ),
    total:
      Number.isFinite(totalValue) && totalValue >= 0
        ? totalValue
        : undefined,
    totalPages:
      Number.isFinite(pagesValue) && pagesValue >= 1
        ? pagesValue
        : undefined,
  };
}

function getPrimaryImage(images?: ApiProperty["images"]): string {
  if (!Array.isArray(images) || images.length === 0) return "";

  const primary = images.find((image) => image.is_primary);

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
  if (value === null || value === undefined || value === "") {
    return undefined;
  }

  const parsed = typeof value === "number" ? value : Number(value);

  return Number.isFinite(parsed) ? parsed : undefined;
}

function getPropertyCoordinates(property: ApiProperty): {
  latitude?: number;
  longitude?: number;
} {
  const item = property as ApiPropertyExtended;

  const latitude = parseCoordinate(
    item.latitude ?? item.lat ?? item.location_latitude,
  );

  const longitude = parseCoordinate(
    item.longitude ?? item.lng ?? item.location_longitude,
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

  return { latitude, longitude };
}

function formatLocation(property: ApiProperty): string {
  const item = property as ApiPropertyExtended;

  const parts = [item.address, item.city, item.state].filter(
    (part): part is string => Boolean(part?.trim()),
  );

  return parts.join(", ") || "Location unavailable";
}

function getSearchPropertyType(
  propertyType: string,
): SearchProperty["type"] {
  const value = propertyType.toLowerCase();

  if (
    value.includes("land") ||
    value.includes("plot") ||
    value.includes("farm")
  ) {
    return "Land";
  }

  if (
    value.includes("commercial") ||
    value.includes("office") ||
    value.includes("shop") ||
    value.includes("warehouse") ||
    value.includes("business")
  ) {
    return "Commercial";
  }

  return "Residential";
}

function getYieldValue(property: ApiProperty): number {
  const item = property as ApiPropertyExtended;
  const value = item.yield ?? item.expected_yield ?? item.rental_yield;

  if (value === null || value === undefined || value === "") return 0;

  const parsed = Number(String(value).replace("%", "").trim());

  return Number.isFinite(parsed) ? parsed : 0;
}

function getPropertyGrade(
  property: ApiProperty,
): SearchProperty["grade"] {
  const item = property as ApiPropertyExtended & Record<string, unknown>;

  const rawGrade = [
    item.investment_grade,
    item.investmentGrade,
    item.property_grade,
    item.propertyGrade,
    item.grade,
  ].find((value) => typeof value === "string" && value.trim());

  if (typeof rawGrade === "string") {
    const normalized = rawGrade.trim().toUpperCase().replace(/\\s+/g, "");

    if (["A+", "GRADEA+", "A_PLUS", "GRADEA_PLUS"].includes(normalized)) {
      return "Grade A+";
    }

    if (["B", "GRADEB"].includes(normalized)) {
      return "Grade B";
    }

    if (["A", "GRADEA"].includes(normalized)) {
      return "Grade A";
    }
  }

  return property.is_verified ? "Grade A+" : "Grade A";
}

function mapApiProperty(property: ApiProperty): MappedSearchProperty {
  const item = property as ApiPropertyExtended;
  const coordinates = getPropertyCoordinates(property);

  const rawPrice = Number(
    String(property.price ?? "").replace(/[^0-9.-]/g, ""),
  );

  const yieldValue = getYieldValue(property);

  return {
    id: String(property.id ?? (property as ApiPropertyExtended).id),

    name: property.property_title || "Untitled Property",
    location: formatLocation(property),
    type: getSearchPropertyType(property.property_type || ""),
    price: Number.isFinite(rawPrice) ? rawPrice : 0,
    yield: yieldValue,

    size:
      Number(item.bedrooms) > 0
        ? `${item.bedrooms} Bed`
        : "N/A",

    grade: getPropertyGrade(property),
    highYield: yieldValue >= 8,
    image: getPrimaryImage(property.images),

    latitude: coordinates.latitude,
    longitude: coordinates.longitude,
    currency: item.currency || "NGN",
    bedrooms: Number(item.bedrooms) || 0,
    bathrooms: Number(item.bathrooms) || 0,
    rating: Number(item.avg_rating) || 0,
    verified: Boolean(item.is_verified),
    address: item.address || "",
    availabilityStatus: item.availability_status || "available",
  };
}

function getMapProperty(property: MappedSearchProperty) {
  return {
    id: String(property.id),
    name: property.name || "Untitled Property",
    location: property.location || "Location unavailable",
    type: property.type || "Property",
    price: Number(property.price) || 0,
    currency: property.currency || "NGN",
    image: property.image || "",
    bedrooms: property.bedrooms || 0,
    bathrooms: property.bathrooms || 0,
    rating: property.rating || 0,
    verified: property.verified ?? property.grade === "Grade A+",
    address: property.address || property.location || "",
    availabilityStatus: property.availabilityStatus || "available",
    latitude: property.latitude,
    longitude: property.longitude,
  };
}

function mapInternationalProperty(
  property: InternationalMapProperty,
): MappedSearchProperty {
  const bedrooms = Number(property.bedrooms) || 0;
  const latitude = parseCoordinate(property.latitude);
  const longitude = parseCoordinate(property.longitude);

  return {
    id: String(property.id),
    name: property.name || "Untitled Property",
    location: property.location || property.address || "Location unavailable",
    type: getSearchPropertyType(property.type || ""),
    price: Number(property.price) || 0,
    yield: 0,
    size: bedrooms > 0 ? `${bedrooms} Bed` : "N/A",
    grade: property.verified ? "Grade A+" : "Grade A",
    highYield: false,
    image: property.image || "",
    latitude,
    longitude,
    currency: property.currency || "NGN",
    bedrooms,
    bathrooms: Number(property.bathrooms) || 0,
    rating: Number(property.rating) || 0,
    verified: Boolean(property.verified),
    address: property.address || property.location || "",
    availabilityStatus: "available",
    listingPurpose: "sale",
    source: "nearby",
  };
}

function matchesYieldRange(
  property: SearchProperty,
  range: YieldRange,
): boolean {
  if (range === "All") return true;

  const value = Number(property.yield);
  if (!Number.isFinite(value)) return false;

  switch (range) {
    case "4% - 6%":
      return value >= 4 && value < 6;
    case "6% - 8%":
      return value >= 6 && value < 8;
    case "8% - 10%":
      return value >= 8 && value < 10;
    case "10%+":
      return value >= 10;
    default:
      return true;
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;

  const response = asRecord(asRecord(error)?.response);
  const data = asRecord(response?.data);

  const message = data?.message;

  if (typeof message === "string") return message;

  if (Array.isArray(message)) {
    return message.filter((item) => typeof item === "string").join(", ");
  }

  return "Unable to load approved properties. Please try again.";
}

export default function PropertySearchFilters() {
  const [properties, setProperties] = useState<MappedSearchProperty[]>([]);
  const [nearbyProperties, setNearbyProperties] = useState<MappedSearchProperty[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [keyword, setKeyword] = useState("");
  const [location, setLocation] = useState("All Locations");
  const [propertyType, setPropertyType] = useState<PropertyType>("All");
  const [yieldRange, setYieldRange] = useState<YieldRange>("All");
  const [price, setPrice] = useState(50);
  const [priceFilterActive, setPriceFilterActive] = useState(false);
  const [investmentGrades, setInvestmentGrades] = useState<string[]>([]);
  const [view, setView] = useState<ViewMode>("grid");
  const [favorites, setFavorites] = useState<Set<string>>(new Set());

  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");

  const resetFilters = useCallback(() => {
    setKeyword("");
    setLocation("All Locations");
    setPropertyType("All");
    setYieldRange("All");
    setPrice(50);
    setPriceFilterActive(false);
    setInvestmentGrades([]);
    setPage(1);
  }, []);

  const toggleGrade = useCallback((grade: string) => {
    setInvestmentGrades((current) =>
      current.includes(grade)
        ? current.filter((item) => item !== grade)
        : [...current, grade],
    );
    setPage(1);
  }, []);

  const requestUserLocation = useCallback(async () => {
    setLocationLoading(true);
    setLocationError("");

    try {
      const result = await getCurrentUserLocation();
      setUserLocation(result);
    } catch (locationRequestError) {
      setLocationError(
        locationRequestError instanceof Error
          ? locationRequestError.message
          : "Unable to get your current location.",
      );
    } finally {
      setLocationLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadApprovedProperties = async () => {
      setLoading(true);
      setError("");

      try {
        // Fetch approved properties the same way as Manage Listing.
        // Do not filter the API response before storing the properties.
        const response = await fetchApprovedProperties();
        const normalized = normalizeApprovedResponse(response);
        const mapped = normalized.properties.map(mapApiProperty);

        if (!active) return;

        setProperties(mapped);
        setTotalPages(1);
        setPage(1);
      } catch (requestError) {
        if (!active) return;

        console.error(
          "Failed to load approved properties:",
          requestError,
        );

        setProperties([]);
        setTotalPages(1);
        setError(getErrorMessage(requestError));
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadApprovedProperties();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    void requestUserLocation();
  }, [requestUserLocation]);

  useEffect(() => {
    let active = true;

    const loadFavorites = async () => {
      try {
        const response = await fetchFavorites();
        const body = asRecord(response);
        const rows =
          asArray(response) ??
          asArray(body?.data) ??
          asArray(asRecord(body?.data)?.data) ??
          [];

        const favoriteIds = rows
          .map((item) => {
            const record = asRecord(item);
            const id = record?.property_id ?? record?.propertyId;
            return id === null || id === undefined ? "" : String(id);
          })
          .filter(Boolean);

        if (active) setFavorites(new Set(favoriteIds));
      } catch (favoriteError) {
        console.warn("Unable to load favorites:", favoriteError);
      }
    };

    void loadFavorites();

    return () => {
      active = false;
    };
  }, []);

  const handleNearbyPropertiesChange = useCallback(
    (results: InternationalMapProperty[]) => {
      setNearbyProperties(results.map(mapInternationalProperty));
    },
    [],
  );

  const allProperties = useMemo(() => {
    const merged = new Map<string, MappedSearchProperty>();

    properties.forEach((property) => {
      merged.set(String(property.id), property);
    });

    nearbyProperties.forEach((property) => {
      const id = String(property.id);
      const existing = merged.get(id);

      merged.set(id, {
        ...existing,
        ...property,
        image: property.image || existing?.image || "",
        yield: existing?.yield ?? 0,
        grade: existing?.grade ?? property.grade,
        highYield: existing?.highYield ?? false,
      });
    });

    return Array.from(merged.values());
  }, [properties, nearbyProperties]);

  const filteredProperties = useMemo(
    () =>
      allProperties.filter((property) => {
        const normalizedKeyword = keyword.trim().toLowerCase();

        if (normalizedKeyword) {
          const source = property as MappedSearchProperty & Record<string, unknown>;

          const searchableText = [
            property.name,
            property.location,
            property.address,
            source.description,
            source.property_description,
            source.property_title,
            source.property_type,
            source.city,
            source.state,
          ]
            .filter((value) => value !== null && value !== undefined)
            .map((value) => String(value).toLowerCase())
            .join(" ");

          if (!searchableText.includes(normalizedKeyword)) {
            return false;
          }
        }

        // Keep all approved properties when "All Locations" is selected.
        // Apply location filtering only when the user chooses a location.
        if (
          location &&
          location !== "All Locations" &&
          !String(property.location ?? "")
            .toLowerCase()
            .includes(location.toLowerCase())
        ) {
          return false;
        }

        if (propertyType !== "All" && property.type !== propertyType) {
          return false;
        }

        if (!matchesYieldRange(property, yieldRange)) return false;

        if (
          investmentGrades.length > 0 &&
          !investmentGrades.includes(property.grade)
        ) {
          return false;
        }

        // Do not exclude approved properties by price until the user
        // explicitly changes the price filter.
        if (
          priceFilterActive &&
          price < 50 &&
          Number(property.price) > price * 1_000_000
        ) {
          return false;
        }

        return true;
      }),
    [
      allProperties,
      keyword,
      location,
      propertyType,
      yieldRange,
      investmentGrades,
      price,
      priceFilterActive,
    ],
  );

  const mapProperties = useMemo(
    () => filteredProperties.map(getMapProperty),
    [filteredProperties],
  );

  const handleToggleFavorite = useCallback(
    async (propertyId: string) => {
      const wasFavorite = favorites.has(propertyId);

      setFavorites((current) => {
        const next = new Set(current);

        if (wasFavorite) next.delete(propertyId);
        else next.add(propertyId);

        return next;
      });

      try {
        await updateFavorite(propertyId, !wasFavorite);
      } catch (favoriteError) {
        console.error("Failed to update favorite:", favoriteError);

        setFavorites((current) => {
          const next = new Set(current);

          if (wasFavorite) next.add(propertyId);
          else next.delete(propertyId);

          return next;
        });
      }
    },
    [favorites],
  );

  const handleLocationChange = (value: string) => {
    setLocation(value);
    setPage(1);
  };

  const handlePropertyTypeChange = (value: PropertyType) => {
    setPropertyType(value);
    setPage(1);
  };

  const handleYieldRangeChange = (value: YieldRange) => {
    setYieldRange(value);
    setPage(1);
  };

  const handlePriceChange = (value: number) => {
    setPrice(value);
    setPriceFilterActive(true);
    setPage(1);
  };

  const canGoPrevious = page > 1;
  const canGoNext = page < totalPages;

  return (
    <main className="min-h-screen bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#00366c]">
              DOMYHERITAGE
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
              Property Search
            </h1>

            <p className="mt-2 max-w-2xl text-sm text-gray-500">
              Explore approved properties and refine your search using the
              available filters.
            </p>
          </div>

      <Link
  to="/manage-listing"
  className="inline-flex items-center justify-center rounded-xl border border-[#00366c] bg-white px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#00366c] focus:ring-offset-2"
>
  Manage Listings
</Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <aside>
            <FilterSidebar
              keyword={keyword}
              location={location}
              propertyType={propertyType}
              yieldRange={yieldRange}
              price={price}
              investmentGrades={investmentGrades}
              setKeyword={(value) => {
                setKeyword(value);
                setPage(1);
              }}
              setLocation={handleLocationChange}
              setPropertyType={handlePropertyTypeChange}
              setYieldRange={handleYieldRangeChange}
              setPrice={handlePriceChange}
              toggleGrade={toggleGrade}
              resetFilters={resetFilters}
            />
          </aside>

          <section className="min-w-0">
            <div className="mb-5 flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {loading
                    ? "Loading properties..."
                    : `${filteredProperties.length} properties shown`}
                </p>

                <p className="mt-1 text-xs text-gray-500">
                  {loading
                    ? "Fetching approved listings"
                    : `${filteredProperties.length} matching properties from approved listings and map searches`}
                </p>
              </div>

              
              <div className="flex items-center gap-2 rounded-xl bg-gray-100 p-1">
  <button
    type="button"
    aria-label="Grid view"
    aria-pressed={view === "grid"}
    title="Grid View — Display properties in a two-column card layout for easy visual browsing."
    onClick={() => setView("grid")}
    className={`group relative flex h-9 w-9 items-center justify-center rounded-lg transition ${
      view === "grid"
        ? "bg-white text-[#00366c] shadow-sm"
        : "text-gray-500 hover:bg-white hover:text-gray-900"
    }`}
  >
    <Grid2X2 size={17} aria-hidden="true" />
  </button>

  <button
    type="button"
    aria-label="List view"
    aria-pressed={view === "list"}
    title="List View — Display properties in a vertical list for easier side-by-side scanning of listing details."
    onClick={() => setView("list")}
    className={`group relative flex h-9 w-9 items-center justify-center rounded-lg transition ${
      view === "list"
        ? "bg-white text-[#00366c] shadow-sm"
        : "text-gray-500 hover:bg-white hover:text-gray-900"
    }`}
  >
    <List size={18} aria-hidden="true" />
  </button>

  <button
    type="button"
    aria-label="Map view"
    aria-pressed={view === "map"}
    title="Map View — Explore property locations on the map and view their geographical positions."
    onClick={() => setView("map")}
    className={`group relative flex h-9 w-9 items-center justify-center rounded-lg transition ${
      view === "map"
        ? "bg-white text-[#00366c] shadow-sm"
        : "text-gray-500 hover:bg-white hover:text-gray-900"
    }`}
  >
    <MapIcon size={18} aria-hidden="true" />
  </button>
</div>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <span>{error}</span>

                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="rounded-lg border border-red-200 px-3 py-1.5 font-semibold hover:bg-red-100"
                >
                  Reload page
                </button>
              </div>
            )}

            {view === "map" ? (
              <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                <GooglePropertyMap
                  userLocation={userLocation}
                  locationLoading={locationLoading}
                  locationError={locationError}
                  onRequestLocation={requestUserLocation}
                  properties={mapProperties}
                  onPropertiesChange={handleNearbyPropertiesChange}
                />
              </div>
            ) : loading ? (
              <div className="flex min-h-[420px] items-center justify-center rounded-2xl border border-gray-200 bg-white">
                <div className="flex flex-col items-center gap-3 text-gray-500">
                  <Loader2
                    size={30}
                    className="animate-spin text-[#00366c]"
                  />

                  <span className="text-sm">
                    Loading approved properties...
                  </span>
                </div>
              </div>
            ) : filteredProperties.length === 0 ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-gray-200 bg-white px-6 text-center">
                <h2 className="text-lg font-bold text-gray-900">
                  {allProperties.length === 0
                    ? "No properties available"
                    : "No properties match your filters"}
                </h2>

                <p className="mt-2 max-w-md text-sm text-gray-500">
                  {allProperties.length === 0
                    ? "Approved and nearby listings will appear here when the API returns available properties."
                    : "Try changing your filters or resetting the search."}
                </p>

                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#002b55]"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div
                className={
                  view === "grid"
                    ? "grid gap-5 md:grid-cols-2"
                    : "space-y-5"
                }
              >
                {filteredProperties.map((property) => (
                  <PropertySearchCard
                    key={property.id}
                    property={property}
                    view={view}
                    isFavorite={favorites.has(property.id)}
                    onToggleFavorite={() =>
                      void handleToggleFavorite(property.id)
                    }
                  />
                ))}
              </div>
            )}

            {view !== "map" && totalPages > 1 && (
              <div className="mt-6 flex items-center justify-between rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <button
                  type="button"
                  disabled={!canGoPrevious || loading}
                  onClick={() =>
                    setPage((current) => Math.max(1, current - 1))
                  }
                  className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:border-[#00366c] hover:text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                <span className="text-sm font-semibold text-gray-600">
                  Page {page} of {totalPages}
                </span>

                <button
                  type="button"
                  disabled={!canGoNext || loading}
                  onClick={() =>
                    setPage((current) =>
                      Math.min(totalPages, current + 1),
                    )
                  }
                  className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:border-[#00366c] hover:text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
