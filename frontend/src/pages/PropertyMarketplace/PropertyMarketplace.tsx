import {
  Filter,
  Heart,
  Loader2,
  MapPin,
  MessageCircle,
  Star,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";

import {
  getCurrentUserLocation,
  type UserLocation,
} from "../../services/google/googleLocation";

import GooglePropertyMap from "../PropertySearchFilters/components/GooglePropertyMap";

import MarketplaceCategoryTabs from "./components/MarketplaceCategoryTabs";
import MarketplaceSearch from "./components/MarketplaceSearch";

import {
  fetchApprovedProperties,
  fetchFavoriteStatus,
  updateFavorite,
  type MarketplaceImage,
  type Property,
} from "./marketplaceApi";

type MarketplaceCategory =
  | "buy"
  | "rent"
  | "land"
  | "commercial";

type BackendCategory =
  | "buy"
  | "lease"
  | "rent"
  | "shortlet"
  | "invest";

type PropertyExtended = Property & {
  id: string;
  property_id?: string | number;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price: string | number;
  currency?: string;
  city?: string;
  state?: string;
  address?: string;
  bedrooms?: number | string;
  bathrooms?: number | string;
  avg_rating?: number | string;
  is_verified?: boolean;
  availability_status?: string;
  images?: MarketplaceImage[];
  latitude?: number | string | null;
  longitude?: number | string | null;
  lat?: number | string | null;
  lng?: number | string | null;
  location_latitude?: number | string | null;
  location_longitude?: number | string | null;
  yield?: number | string;
  expected_yield?: number | string;
  rental_yield?: number | string;
  [key: string]: unknown;
};

type NormalizedProperties = {
  properties: Property[];
  total?: number;
  totalPages?: number;
};


const backendCategories: Partial<
  Record<MarketplaceCategory, BackendCategory>
> = {
  buy: "buy",
  rent: "rent",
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
 * Supports Axios responses and common backend envelopes:
 * response.data.data.data
 * response.data.data
 * response.data
 * { properties: [...] }
 * { items: [...] }
 * { results: [...] }
 * [...]
 */
function normalizeApprovedResponse(
  response: unknown,
): NormalizedProperties {
  const root = asRecord(response);
  const outerData = asRecord(root?.data);
  const body = outerData ?? root;

  const candidates: unknown[] = [
    asRecord(body?.data)?.data,
    body?.data,
    body?.properties,
    body?.items,
    body?.results,
    asRecord(body?.data)?.properties,
    asRecord(body?.data)?.items,
    asRecord(body?.data)?.results,
    asRecord(outerData?.data)?.data,
    response,
  ];

  let rows: unknown[] | null = null;

  for (const candidate of candidates) {
    rows = asArray(candidate);

    if (rows) {
      break;
    }
  }

  const nestedData = asRecord(body?.data);
  const metadata =
    asRecord(body?.meta) ??
    asRecord(nestedData?.meta) ??
    asRecord(root?.meta);

  const totalValue = Number(metadata?.total);
  const pagesValue = Number(
    metadata?.total_pages ??
      metadata?.totalPages ??
      metadata?.last_page,
  );

  const properties = (rows ?? [])
    .map((item): Property | null => {
      const record = asRecord(item);

      if (!record) {
        return null;
      }

      const id = record.id ?? record.property_id;

      if (id === null || id === undefined || String(id).trim() === "") {
        return null;
      }

      return {
        ...record,
        id: String(id),
        property_title:
          typeof record.property_title === "string"
            ? record.property_title
            : typeof record.title === "string"
              ? record.title
              : "Untitled Property",
        property_type:
          typeof record.property_type === "string"
            ? record.property_type
            : "",
        property_category:
          typeof record.property_category === "string"
            ? record.property_category
            : "",
        price:
          typeof record.price === "number" ||
          typeof record.price === "string"
            ? record.price
            : 0,
        images: Array.isArray(record.images)
          ? (record.images as MarketplaceImage[])
          : [],
      } as Property;
    })
    .filter((item): item is Property => item !== null);

  return {
    properties,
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

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  const record = asRecord(error);
  const response = asRecord(record?.response);
  const data = asRecord(response?.data);
  const message = data?.message;

  if (typeof message === "string") {
    return message;
  }

  if (Array.isArray(message)) {
    return message
      .filter((item): item is string => typeof item === "string")
      .join(", ");
  }

  return "Unable to load approved properties. Please try again.";
}

const getPropertyImage = (property: Property): string => {
  const images = Array.isArray(property.images) ? property.images : [];

  const primaryImage = images.find(
    (image: MarketplaceImage) => image.is_primary,
  );

  return (
    primaryImage?.image_url ||
    primaryImage?.url ||
    images.find((image) => Boolean(image.image_url || image.url))
      ?.image_url ||
    images.find((image) => Boolean(image.url))?.url ||
    ""
  );
};

const formatPrice = (
  price: string | number,
  currency = "NGN",
): string => {
  const numericPrice =
    typeof price === "number"
      ? price
      : Number(String(price ?? "").replace(/[^0-9.-]/g, ""));

  if (!Number.isFinite(numericPrice)) {
    return `${currency} ${price}`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(numericPrice);
  } catch {
    return `${currency} ${numericPrice.toLocaleString("en-NG")}`;
  }
};

const getLocation = (property: Property): string => {
  const item = property as PropertyExtended;

  return [item.city, item.state]
    .filter((part): part is string => Boolean(part?.trim()))
    .join(", ");
};

const parseCoordinate = (
  value: unknown,
): number | undefined => {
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
      : Number(String(value).trim());

  return Number.isFinite(parsed) ? parsed : undefined;
};

/**
 * Uses the same backend coordinate fields as PropertySearchFilters.
 * Invalid coordinates are deliberately omitted.
 */
const getPropertyCoordinates = (
  property: Property,
): {
  lat: number;
  lng: number;
} | undefined => {
  const raw = property as PropertyExtended;

  const latitude =
    parseCoordinate(raw.latitude) ??
    parseCoordinate(raw.lat) ??
    parseCoordinate(raw.location_latitude);

  const longitude =
    parseCoordinate(raw.longitude) ??
    parseCoordinate(raw.lng) ??
    parseCoordinate(raw.location_longitude);

  if (
    latitude === undefined ||
    longitude === undefined ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return undefined;
  }

  return {
    lat: latitude,
    lng: longitude,
  };
};

const getPropertyAddress = (property: Property): string => {
  const item = property as PropertyExtended;

  return [item.address, item.city, item.state]
    .filter((part): part is string => Boolean(part?.trim()))
    .join(", ");
};

/**
 * Converts the marketplace API property into the object consumed by
 * GooglePropertyMap, matching PropertySearchFilters' mapping approach.
 */
const getMapProperty = (property: Property) => {
  const item = property as PropertyExtended;
  const coordinates = getPropertyCoordinates(property);

  const numericPrice =
    typeof property.price === "number"
      ? property.price
      : Number(
          String(property.price ?? "").replace(/[^0-9.-]/g, ""),
        ) || 0;

  return {
    id: String(property.id),
    name: property.property_title || "Untitled Property",
    location:
      getLocation(property) ||
      item.address ||
      "Location unavailable",
    type:
      item.property_type ||
      item.property_category ||
      "Property",
    price: numericPrice,
    currency: item.currency || "NGN",
    image: getPropertyImage(property),
    bedrooms: Number(item.bedrooms) || 0,
    bathrooms: Number(item.bathrooms) || 0,
    rating: Number(item.avg_rating) || 0,
    verified: Boolean(item.is_verified),
    address: getPropertyAddress(property),
    availabilityStatus: item.availability_status || "available",
    latitude: coordinates?.lat,
    longitude: coordinates?.lng,
  };
};

function PropertyCard({
  property,
  isFavorite,
  favoriteLoading,
  onFavorite,
  onOpen,
}: {
  property: Property;
  isFavorite: boolean;
  favoriteLoading: boolean;
  onFavorite: (propertyId: string) => void;
  onOpen: (propertyId: string) => void;
}) {
  const item = property as PropertyExtended;
  const image = getPropertyImage(property);
  const location =
    getLocation(property) ||
    item.address ||
    "Location unavailable";
  const rating = Number(item.avg_rating);

  return (
    <article className="overflow-hidden rounded-2xl border border-[#e2e6eb] bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative h-56 overflow-hidden bg-[#eef1f5]">
        {image ? (
          <img
            src={image}
            alt={item.property_title || "Property"}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 hover:scale-105"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-[#777]">
            No image available
          </div>
        )}

        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          {item.property_category && (
            <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-bold capitalize text-[#00366c] shadow-sm">
              {item.property_category}
            </span>
          )}

          {item.is_verified && (
            <span className="rounded-full bg-[#00366c] px-3 py-1 text-xs font-bold text-white">
              Verified
            </span>
          )}
        </div>

        <button
          type="button"
          aria-label={
            isFavorite ? "Remove from favorites" : "Add to favorites"
          }
          disabled={favoriteLoading}
          onClick={() => onFavorite(String(property.id))}
          className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 shadow-sm transition hover:scale-105 disabled:opacity-60"
        >
          {favoriteLoading ? (
            <Loader2
              size={18}
              className="animate-spin text-[#00366c]"
            />
          ) : (
            <Heart
              size={19}
              className={
                isFavorite
                  ? "fill-[#5d0136] text-[#5d0136]"
                  : "text-[#424751]"
              }
            />
          )}
        </button>
      </div>

      <div className="p-5">
        <button
          type="button"
          onClick={() => onOpen(String(property.id))}
          className="w-full text-left"
        >
          <div className="mb-2 flex items-start justify-between gap-3">
            <h3 className="line-clamp-2 text-lg font-bold text-[#00366c]">
              {item.property_title || "Untitled Property"}
            </h3>

            {Number.isFinite(rating) && rating > 0 && (
              <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-[#795900]">
                <Star size={14} className="fill-current" />
                {rating.toFixed(1)}
              </span>
            )}
          </div>

          <div className="mb-4 flex items-center gap-1 text-sm text-[#60656d]">
            <MapPin size={15} />
            <span className="truncate">{location}</span>
          </div>

          <div className="mb-4 flex flex-wrap gap-4 text-sm text-[#424751]">
            {item.bedrooms !== undefined &&
              item.bedrooms !== null &&
              item.bedrooms != null && Number.isFinite(Number(item.bedrooms)) && Number(item.bedrooms) > 0 && (
                <span>
                  {item.bedrooms}{" "}
                  {Number(item.bedrooms) === 1 ? "Bedroom" : "Bedrooms"}
                </span>
              )}

            {item.bathrooms !== undefined &&
              item.bathrooms !== null &&
              item.bathrooms != null && Number.isFinite(Number(item.bathrooms)) && Number(item.bathrooms) > 0 && (
                <span>
                  {item.bathrooms}{" "}
                  {Number(item.bathrooms) === 1 ? "Bath" : "Baths"}
                </span>
              )}

            {item.property_type && (
              <span className="capitalize">{item.property_type}</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-lg font-extrabold text-[#191c1e]">
              {formatPrice(item.price, item.currency || "NGN")}
            </p>

            <span className="text-sm font-semibold text-[#00366c]">
              View details
            </span>
          </div>
        </button>
      </div>
    </article>
  );
}

export default function PropertyMarketplace() {
  const navigate = useNavigate();

  const [activeCategory, setActiveCategory] =
    useState<MarketplaceCategory>("buy");

  const [search, setSearch] = useState("");
  const [properties, setProperties] = useState<Property[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [favoriteLoadingId, setFavoriteLoadingId] = useState<string | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [userLocation, setUserLocation] =
    useState<UserLocation | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");

  const discoverUserLocation = useCallback(async () => {
    setLocationLoading(true);
    setLocationError("");

    try {
      const detectedLocation = await getCurrentUserLocation();
      setUserLocation(detectedLocation);
    } catch (requestError) {
      setLocationError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to determine your current location.",
      );
    } finally {
      setLocationLoading(false);
    }
  }, []);

  useEffect(() => {
    void discoverUserLocation();
  }, [discoverUserLocation]);

  const loadProperties = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      /*
       * Use the same approved-property API integration as
       * PropertySearchFilters. Normalize the response before mapping.
       *
       * The existing marketplace API may accept these filters. When a
       * category has no direct backend mapping, fetch approved properties
       * and apply the category filter locally below.
       */
      const response = await fetchApprovedProperties({
        page: 1,
        limit: 100,
        order: "desc",
        search: search.trim() || undefined,
        category: backendCategories[activeCategory],
      });

      const normalized = normalizeApprovedResponse(response);
      let approvedProperties = normalized.properties;

      /*
       * Land and commercial are marketplace presentation categories.
       * The approved endpoint's category parameter does not define either
       * value, so filter those categories against returned property fields.
       */
      if (activeCategory === "land") {
        approvedProperties = approvedProperties.filter((property) => {
          const item = property as PropertyExtended;
          const type =
            `${item.property_type || ""} ${item.property_category || ""}`
              .toLowerCase();

          return (
            type.includes("land") ||
            type.includes("plot") ||
            type.includes("farm")
          );
        });
      } else if (activeCategory === "commercial") {
        approvedProperties = approvedProperties.filter((property) => {
          const item = property as PropertyExtended;
          const type =
            `${item.property_type || ""} ${item.property_category || ""}`
              .toLowerCase();

          return (
            type.includes("commercial") ||
            type.includes("office") ||
            type.includes("shop") ||
            type.includes("warehouse") ||
            type.includes("business")
          );
        });
      }

      setProperties(approvedProperties);
    } catch (requestError) {
      console.error(
        "Failed to fetch approved properties:",
        requestError,
      );

      setProperties([]);
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [activeCategory, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProperties();
    }, 300);

    return () => {
      window.clearTimeout(timer);
    };
  }, [loadProperties]);

  const mapProperties = useMemo(
    () => properties.map(getMapProperty),
    [properties],
  );

  const loadFavoriteStatuses = useCallback(
    async (propertyList: Property[]) => {
      const token = localStorage.getItem("access_token");

      if (!token || propertyList.length === 0) {
        setFavoriteIds(new Set());
        return;
      }

      const results = await Promise.all(
        propertyList.map(async (property) => {
          try {
            const response = await fetchFavoriteStatus(
              String(property.id),
            );

            return {
              propertyId: String(property.id),
              isFavorite: response?.is_favorite === true,
            };
          } catch (requestError) {
            console.error(
              `Failed to check favorite status for ${property.id}:`,
              requestError,
            );

            return {
              propertyId: String(property.id),
              isFavorite: false,
            };
          }
        }),
      );

      setFavoriteIds(
        new Set(
          results
            .filter((result) => result.isFavorite)
            .map((result) => result.propertyId),
        ),
      );
    },
    [],
  );

  useEffect(() => {
    void loadFavoriteStatuses(properties);
  }, [properties, loadFavoriteStatuses]);

  const handleFavorite = async (propertyId: string) => {
    const token = localStorage.getItem("access_token");

    if (!token) {
      navigate("/login");
      return;
    }

    const currentlyFavorite = favoriteIds.has(propertyId);

    setFavoriteLoadingId(propertyId);

    try {
      await updateFavorite(propertyId, !currentlyFavorite);

      setFavoriteIds((previous) => {
        const next = new Set(previous);

        if (currentlyFavorite) {
          next.delete(propertyId);
        } else {
          next.add(propertyId);
        }

        return next;
      });
    } catch (requestError) {
      console.error("Failed to update favorite:", requestError);
    } finally {
      setFavoriteLoadingId(null);
    }
  };

  const handleOpenProperty = (propertyId: string) => {
    navigate(`/property-details/${encodeURIComponent(propertyId)}`);
  };


  const handleFilter = () => {
    navigate("/property-search-filters");
  };

  const handleAssistant = () => {
    navigate("/ai-assistant");
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-8 text-[#191c1e]">
      <main className="mx-auto w-full max-w-[1280px] px-5 py-6 md:px-12 md:py-10">
        <section className="mb-8">
          <div className="mb-6">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#795900]">
              Property Marketplace
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-[#00366c] md:text-[32px] md:leading-10">
              Discover exceptional heritage properties
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-[#424751] md:text-base">
              Find verified homes, land and commercial properties across
              premium destinations and emerging heritage markets.
            </p>
          </div>

          <MarketplaceSearch onSearch={setSearch} />
        </section>

        <section className="mb-10">
          <MarketplaceCategoryTabs
            activeCategory={activeCategory}
            onChange={setActiveCategory}
          />
        </section>

        <section className="mb-12">
          <GooglePropertyMap
            userLocation={userLocation}
            locationLoading={locationLoading}
            locationError={locationError}
            onRequestLocation={discoverUserLocation}
            properties={mapProperties}
          />
        </section>

        <section className="mt-12">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#00366c]">
                Recommended for You
              </h2>

              <p className="mt-1 text-sm text-[#424751]">
                Properties selected from the approved marketplace.
              </p>
            </div>

            <button
              type="button"
              onClick={handleFilter}
              className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-[#424751] transition hover:bg-[#e6e8eb] hover:text-[#00366c]"
            >
              <Filter size={18} />
              <span className="hidden sm:inline">Filter</span>
            </button>
          </div>

          {!loading && !error && properties.length > 0 && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {properties.slice(0, 4).map((property) => (
                <PropertyCard
                  key={`recommended-${property.id}`}
                  property={property}
                  isFavorite={favoriteIds.has(String(property.id))}
                  favoriteLoading={
                    favoriteLoadingId === String(property.id)
                  }
                  onFavorite={handleFavorite}
                  onOpen={handleOpenProperty}
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <button
        type="button"
        aria-label="Ask property assistant"
        onClick={handleAssistant}
        className="fixed bottom-24 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#00366c] text-white shadow-2xl transition hover:scale-105 hover:bg-[#0b4d91] md:bottom-8 md:right-12"
      >
        <MessageCircle size={25} />
      </button>
    </div>
  );
}
