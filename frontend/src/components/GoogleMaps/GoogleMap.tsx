import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  Loader2,
  X,
  Globe2,
  SlidersHorizontal,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  School,
  Hospital,
  ShoppingBag,
  Coffee,
  Building2,
  MapPinned,
} from "lucide-react";

import api from "../../services/api";

import {
  loadGoogleMaps,
} from "../../services/google/googleMaps";

import {
  searchLocationAutocomplete,
  searchNearbyProperties,
  searchPropertiesInBounds,
  searchNearbyAmenities,
  type LocationSuggestion,
  type InternationalMapAmenity,
  type MapBounds,
  type MapSearchOptions,
} from "../../services/property/internationalPropertyMap";

export { loadGoogleMaps };

/* ============================================================
 * PUBLIC TYPES
 * ========================================================== */

export interface GoogleMapCoordinates {
  lat: number;
  lng: number;
}

const DEFAULT_CENTER: GoogleMapCoordinates = {
  lat: 6.5244,
  lng: 3.3792,
};

const DEFAULT_ZOOM = 12;
const DEFAULT_RADIUS = 5000;

export interface GoogleMapUserLocation {
  latitude: number;
  longitude: number;
}

export interface GoogleMapProperty {
  id: string;
  name: string;
  location?: string;
  address?: string;
  type?: string;
  price?: number | string;
  currency?: string;
  image?: string;
  bedrooms?: number;
  bathrooms?: number;
  rating?: number;
  verified?: boolean;
  latitude?: number;
  longitude?: number;
  distance_km?: number;
  promotionAttribution?: string;
  detailsUrl?: string;
}

export interface GoogleMapItem
  extends Omit<
    GoogleMapProperty,
    "name" | "location" | "latitude" | "longitude"
  > {
  title: string;
  coordinates?: GoogleMapCoordinates | null;
  location?: string;
  latitude?: number;
  longitude?: number;
  attribution?: string;
  metadata?: Record<string, unknown>;
}

export interface GoogleMapProps {
  properties?: GoogleMapProperty[];
  items?: GoogleMapItem[];

  center?: GoogleMapCoordinates;
  zoom?: number;

  onMapReady?: (map: google.maps.Map) => void;
  onClick?: (event: google.maps.MapMouseEvent) => void;

  children?: ReactNode;

  userLocation?: GoogleMapUserLocation | null;
  locationLoading?: boolean;
  locationError?: string;

  onRequestLocation?: () => void | Promise<void>;

  defaultCenter?: GoogleMapCoordinates;
  defaultZoom?: number;
  defaultRadius?: number;
  maxNearbyPlaces?: number;

  enableNearbySearch?: boolean;
  enableAutomaticLocation?: boolean;
  requestBrowserLocationOnLoad?: boolean;

  showControls?: boolean;
  showCounts?: boolean;
  fitPropertiesOnLoad?: boolean;
  searchNearbyOnLoad?: boolean;

  defaultSearchQuery?: string;
  heightClassName?: string;

  title?: string;
  description?: string;
  className?: string;

  onPropertyMarkerClick?: (
    property: GoogleMapProperty
  ) => void;

  onItemClick?: (
    item: GoogleMapItem
  ) => void;

  renderItemInfoWindow?: (
    item: GoogleMapItem
  ) => string;

  onNearbyPlacesLoaded?: (
    places: unknown[]
  ) => void;

  enableNearbyPlaces?: boolean;
  nearbyKeyword?: string;

  hideHeader?: boolean;
  hideNearbyControls?: boolean;
  hideStatistics?: boolean;
  hideCenterItemsButton?: boolean;

  onGooglePlaceClick?: (
    place: any
  ) => void;

  /**
   * Default country for backend map requests.
   */
  countryCode?: string;

  /**
   * Allow property searches outside the selected country.
   */
  worldwide?: boolean;

  /**
   * Optional initially selected Google Place ID.
   */
  placeId?: string;

  /**
   * Whether map movement should automatically
   * reload backend properties.
   */
  enableBoundsSearch?: boolean;

  /**
   * Backend properties pagination size.
   */
  pageSize?: number;
}

/* ============================================================
 * HELPERS
 * ========================================================== */

const isValidCoordinates = (
  coordinates?: GoogleMapCoordinates | null
): boolean => {
  if (!coordinates) return false;

  return (
    Number.isFinite(coordinates.lat) &&
    Number.isFinite(coordinates.lng) &&
    coordinates.lat >= -90 &&
    coordinates.lat <= 90 &&
    coordinates.lng >= -180 &&
    coordinates.lng <= 180
  );
};

const getPropertyCoordinates = (
  property: GoogleMapProperty
): GoogleMapCoordinates | null => {
  if (
    typeof property.latitude !== "number" ||
    typeof property.longitude !== "number"
  ) {
    return null;
  }

  const coordinates = {
    lat: property.latitude,
    lng: property.longitude,
  };

  return isValidCoordinates(coordinates)
    ? coordinates
    : null;
};

const escapeHtml = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const getSafeCurrency = (currency?: string): string => {
  const value = String(currency || "NGN").toUpperCase();

  const supported = [
    "NGN",
    "USD",
    "GBP",
    "EUR",
    "CAD",
    "AUD",
    "GHS",
    "ZAR",
    "KES",
  ];

  return supported.includes(value) ? value : "NGN";
};

const formatMoney = (
  value?: number | string,
  currency?: string
): string => {
  const numericValue =
    typeof value === "number"
      ? value
      : Number.parseFloat(
          String(value ?? "").replace(/,/g, "")
        );

  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return "Price unavailable";
  }

  const safeCurrency = getSafeCurrency(currency);

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: safeCurrency,
      maximumFractionDigits: 0,
    }).format(numericValue);
  } catch {
    return `${safeCurrency} ${numericValue.toLocaleString()}`;
  }
};

const asRecord = (
  value: unknown
): Record<string, any> => {
  return value !== null && typeof value === "object"
    ? value as Record<string, any>
    : {};
};

const unwrapResponse = (value: unknown): unknown => {
  let current = value;

  for (let index = 0; index < 6; index += 1) {
    const record = asRecord(current);

    if (
      record.data === undefined ||
      record.data === null ||
      Array.isArray(record.data)
    ) {
      break;
    }

    current = record.data;
  }

  return current;
};

const findPropertyArray = (
  value: unknown,
  depth = 0
): unknown[] => {
  if (Array.isArray(value)) return value;
  if (depth >= 6) return [];

  const record = asRecord(value);

  for (const key of [
    "properties",
    "items",
    "results",
  ]) {
    if (Array.isArray(record[key])) {
      return record[key];
    }
  }

  for (const key of [
    "data",
    "result",
    "payload",
    "response",
  ]) {
    if (record[key] !== undefined) {
      const result = findPropertyArray(
        record[key],
        depth + 1
      );

      if (result.length > 0) return result;
    }
  }

  return [];
};

const normalizeBackendProperty = (
  value: unknown
): GoogleMapProperty | null => {
  const item = asRecord(value);

  const id =
    item.id ??
    item.property_id ??
    item.propertyId;

  if (id === undefined || id === null) {
    return null;
  }

  const images = Array.isArray(item.images)
    ? item.images
    : [];

  const primaryImage = images
    .map((entry: any) => {
      if (typeof entry === "string") return entry;

      return (
        entry?.image_url ||
        entry?.url ||
        entry?.image ||
        entry?.file_url ||
        ""
      );
    })
    .find(Boolean);

  const image =
    item.image ||
    item.image_url ||
    item.thumbnail ||
    item.cover_image ||
    item.featured_image ||
    primaryImage ||
    "";

  const latitude = Number(
    item.latitude ??
    item.lat ??
    item.location_latitude
  );

  const longitude = Number(
    item.longitude ??
    item.lng ??
    item.location_longitude
  );

  return {
    id: String(id),

    name:
      item.property_title ||
      item.title ||
      item.name ||
      "Property listing",

    location:
      item.city ||
      item.location ||
      item.address ||
      "",

    address:
      item.formatted_address ||
      item.address ||
      item.location ||
      "",

    type:
      item.property_type ||
      item.type ||
      "Property",

    price:
      Number(item.price ?? item.amount ?? item.rent_price) ||
      0,

    currency:
      item.currency ||
      (
        String(item.country_code || "").toUpperCase() === "NG"
          ? "NGN"
          : "USD"
      ),

    image: String(image || ""),

    bedrooms: Number(
      item.bedrooms ??
      item.bedroom_count ??
      0
    ),

    bathrooms: Number(
      item.bathrooms ??
      item.bathroom_count ??
      0
    ),

    rating: Number(
      item.rating ??
      item.avg_rating ??
      0
    ),

    verified:
      item.is_verified === true ||
      item.verified === true,

    latitude: Number.isFinite(latitude)
      ? latitude
      : undefined,

    longitude: Number.isFinite(longitude)
      ? longitude
      : undefined,

    distance_km: Number(
      item.distance_km
    ) || undefined,
  };
};

const normalizeBackendProperties = (
  value: unknown
): GoogleMapProperty[] => {
  return findPropertyArray(
    unwrapResponse(value)
  )
    .map(normalizeBackendProperty)
    .filter(
      (item): item is GoogleMapProperty =>
        item !== null
    );
};

const getFriendlyError = (
  error: unknown,
  fallback: string
): string => {
  if (
    error instanceof DOMException &&
    error.name === "AbortError"
  ) {
    return "";
  }

  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : "";

  if (
    message.includes("network") ||
    message.includes("fetch") ||
    message.includes("connection")
  ) {
    return "We couldn't connect to the property service. Please check your internet connection and try again.";
  }

  if (
    message.includes("503") ||
    message.includes("google") ||
    message.includes("provider")
  ) {
    return "The location service is temporarily unavailable. Your property search is still available. Please try again shortly.";
  }

  if (
    message.includes("401") ||
    message.includes("unauthorized") ||
    message.includes("token")
  ) {
    return "Your session may have expired. Please sign in again to continue searching.";
  }

  if (
    message.includes("400") ||
    message.includes("invalid")
  ) {
    return "Please select a valid location and check your search settings before trying again.";
  }

  return fallback;
};

/* ============================================================
 * PROPERTY INFO WINDOW
 * ========================================================== */

const createPropertyInfoWindowContent = (
  property: GoogleMapProperty
): string => {
  const image = property.image
    ? `
      <img
        src="${escapeHtml(property.image)}"
        alt="${escapeHtml(property.name)}"
        style="width:100%;height:150px;object-fit:cover;display:block;"
      />
    `
    : `
      <div style="
        height:110px;
        display:flex;
        align-items:center;
        justify-content:center;
        background:#f3f4f6;
        color:#9ca3af;
        font-size:13px;
      ">
        Property image unavailable
      </div>
    `;

  const stats = [
    Number(property.bedrooms) > 0
      ? `${property.bedrooms} bed`
      : "",

    Number(property.bathrooms) > 0
      ? `${property.bathrooms} bath`
      : "",

    property.type || "",
  ]
    .filter(Boolean)
    .join(" • ");

  const detailsUrl =
    property.detailsUrl ||
    `/property-details/${encodeURIComponent(property.id)}`;

  return `
    <div style="
      width:290px;
      max-width:calc(100vw - 48px);
      overflow:hidden;
      border-radius:12px;
      background:white;
      font-family:Arial,sans-serif;
    ">
      ${image}

      <div style="padding:12px;">
        <div style="
          color:#00366c;
          font-size:16px;
          font-weight:700;
          margin-bottom:6px;
        ">
          ${escapeHtml(property.name)}
        </div>

        <div style="
          color:#00366c;
          font-size:17px;
          font-weight:800;
          margin-bottom:7px;
        ">
          ${escapeHtml(formatMoney(property.price, property.currency))}
        </div>

        ${
          property.location || property.address
            ? `
              <div style="
                color:#6b7280;
                font-size:12px;
                margin-bottom:7px;
              ">
                ${escapeHtml(property.location || property.address)}
              </div>
            `
            : ""
        }

        ${
          stats
            ? `
              <div style="
                color:#4b5563;
                font-size:12px;
                margin-bottom:8px;
              ">
                ${escapeHtml(stats)}
              </div>
            `
            : ""
        }

        ${
          property.verified
            ? `
              <span style="
                display:inline-block;
                padding:4px 8px;
                border-radius:999px;
                background:#00366c;
                color:white;
                font-size:10px;
                font-weight:700;
              ">
                VERIFIED
              </span>
            `
            : ""
        }

        ${
          property.promotionAttribution
            ? `
              <div style="
                margin-top:9px;
                padding:7px;
                border-radius:8px;
                background:#f7f9fc;
                color:#6b7280;
                font-size:10px;
              ">
                ${escapeHtml(property.promotionAttribution)}
              </div>
            `
            : ""
        }

        <a
          href="${escapeHtml(detailsUrl)}"
          style="
            display:block;
            margin-top:11px;
            padding:10px;
            border-radius:8px;
            background:#00366c;
            color:white;
            text-align:center;
            text-decoration:none;
            font-size:12px;
            font-weight:700;
          "
        >
          View Property
        </a>
      </div>
    </div>
  `;
};

/* ============================================================
 * AMENITY INFO WINDOW
 * ========================================================== */

const createGooglePlaceInfoWindowContent = (
  amenity: InternationalMapAmenity
): string => {
  const categories = amenity.types
    .slice(0, 3)
    .map((type) => escapeHtml(type.replace(/_/g, " ")))
    .join(" · ");

  return `
    <div style="
      width:270px;
      max-width:calc(100vw - 48px);
      padding:14px;
      border-radius:12px;
      background:white;
      font-family:Arial,sans-serif;
    ">
      <div style="
        color:#00366c;
        font-size:15px;
        font-weight:700;
        margin-bottom:8px;
      ">
        ${escapeHtml(amenity.name)}
      </div>

      ${
        amenity.address
          ? `
            <div style="
              color:#6b7280;
              font-size:12px;
              margin-bottom:7px;
            ">
              ${escapeHtml(amenity.address)}
            </div>
          `
          : ""
      }

      ${
        amenity.rating !== undefined
          ? `
            <div style="
              color:#374151;
              font-size:12px;
              margin-bottom:7px;
            ">
              ★ ${escapeHtml(amenity.rating)}
              ${
                amenity.ratings_count
                  ? `(${escapeHtml(amenity.ratings_count)} reviews)`
                  : ""
              }
            </div>
          `
          : ""
      }

      ${
        categories
          ? `
            <div style="
              font-size:11px;
              color:#6b7280;
              margin-bottom:7px;
            ">
              ${categories}
            </div>
          `
          : ""
      }

      ${
        amenity.open_now !== undefined
          ? `
            <div style="
              font-size:12px;
              color:#0b4d91;
            ">
              ${amenity.open_now ? "Open now" : "Currently closed"}
            </div>
          `
          : ""
      }

      <div style="
        margin-top:10px;
        color:#9ca3af;
        font-size:10px;
      ">
        DomyHeritage nearby amenity
      </div>
    </div>
  `;
};

/* ============================================================
 * COMPONENT
 * ========================================================== */

export default function GoogleMap({
  properties = [],
  items,

  userLocation = null,
  locationLoading = false,
  locationError = "",
  onRequestLocation,

  defaultCenter = DEFAULT_CENTER,
  defaultZoom = DEFAULT_ZOOM,

  center,
  zoom,
  onMapReady,
  onClick,

  defaultRadius = DEFAULT_RADIUS,
  maxNearbyPlaces = 30,

  enableNearbySearch = true,
  enableAutomaticLocation = true,
  requestBrowserLocationOnLoad,

  showControls = true,
  showCounts = true,
  fitPropertiesOnLoad = true,
  searchNearbyOnLoad = true,


  heightClassName = "h-[420px] sm:h-[500px]",

  title = "Nearby Locations & Property Listings",

  description =
    "Explore DomyHeritage property listings, nearby amenities and locations around the world.",

  className = "",

  onPropertyMarkerClick,
  onGooglePlaceClick,
  onItemClick,
  renderItemInfoWindow,
  onNearbyPlacesLoaded,

  enableNearbyPlaces,
  nearbyKeyword,

  hideHeader,
  hideNearbyControls,
  hideStatistics,

  countryCode = "NG",
  worldwide: initialWorldwide = false,
  placeId,
  enableBoundsSearch = true,
  pageSize = 50,

}: GoogleMapProps) {
  /* ==========================================================
   * COMPATIBILITY
   * ======================================================== */

  const normalizedProperties: GoogleMapProperty[] =
    properties.length > 0
      ? properties
      : (items ?? []).map(
          (item): GoogleMapProperty => ({
            id: String(item.id),
            name: item.title || "Property",
            location: item.location,
            address: item.address,
            type: item.type,
            price: item.price,
            currency: item.currency,
            image: item.image,
            bedrooms: item.bedrooms,
            bathrooms: item.bathrooms,
            rating: item.rating,
            verified: item.verified,
            latitude:
              item.coordinates?.lat ??
              item.latitude,
            longitude:
              item.coordinates?.lng ??
              item.longitude,
            promotionAttribution:
              item.promotionAttribution ??
              item.attribution,
            detailsUrl: item.detailsUrl,
          })
        );

  const automaticLocation =
    requestBrowserLocationOnLoad ??
    enableAutomaticLocation;

  const nearbyEnabled =
    enableNearbyPlaces ??
    enableNearbySearch;

  /* ==========================================================
   * REFS
   * ======================================================== */

  const mapContainerRef = useRef<HTMLDivElement | null>(null);

  const mapRef = useRef<any>(null);

  const infoWindowRef = useRef<any>(null);

  const geocoderRef = useRef<any>(null);

  const backendMarkersRef = useRef<any[]>([]);

  const googlePlaceMarkersRef = useRef<any[]>([]);

  const userLocationMarkerRef = useRef<any>(null);

  const userLocationCircleRef = useRef<any>(null);

  const propertiesRef = useRef<GoogleMapProperty[]>([]);

  const remotePropertiesRef = useRef<GoogleMapProperty[]>([]);

  const locationRequestRef = useRef<AbortController | null>(null);

  const propertyRequestRef = useRef<AbortController | null>(null);

  const amenityRequestRef = useRef<AbortController | null>(null);

  const autocompleteRequestRef = useRef<AbortController | null>(null);

  const boundsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const mountedRef = useRef(false);

  const initializationRef = useRef(false);

  const boundsListenerRef = useRef<any>(null);

  const onClickRef = useRef(onClick);

  const callbacksRef = useRef({
    onMapReady,
    onPropertyMarkerClick,
    onGooglePlaceClick,
    onItemClick,
    renderItemInfoWindow,
    onNearbyPlacesLoaded,
  });

  /* ==========================================================
   * STATE
   * ======================================================== */

  const [mapReady, setMapReady] = useState(false);

  const [mapError, setMapError] = useState("");

  const [searchError, setSearchError] = useState("");

  const [searching, setSearching] = useState(false);

  const [loadingProperties, setLoadingProperties] = useState(false);

  const [loadingAutocomplete, setLoadingAutocomplete] = useState(false);

  const [radius, setRadius] = useState(defaultRadius);

  const [searchText, setSearchText] = useState("");

  const [locationText, setLocationText] = useState("");

  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);

  const [selectedPlaceId, setSelectedPlaceId] = useState(placeId || "");

  const [selectedLocation, setSelectedLocation] = useState("");

  const [internalUserLocation, setInternalUserLocation] =
    useState<GoogleMapCoordinates | null>(null);

  const [remoteProperties, setRemoteProperties] =
    useState<GoogleMapProperty[]>([]);

  const [googlePlaceCount, setGooglePlaceCount] = useState(0);

  const [backendMarkerCount, setBackendMarkerCount] = useState(0);

  const [worldwide, setWorldwide] = useState(initialWorldwide);

  const [selectedCountry, setSelectedCountry] = useState(
    countryCode.toUpperCase()
  );

  const [mapSort, setMapSort] = useState("distance");

  const [amenityType, setAmenityType] = useState("");

  const [page, setPage] = useState(1);

  const [totalPages, setTotalPages] = useState(1);

  const [totalProperties, setTotalProperties] = useState(0);

  const [activeTab, setActiveTab] = useState<"properties" | "amenities">(
    "properties"
  );

  const [showFilters, setShowFilters] = useState(false);

  const [emptyMessage, setEmptyMessage] = useState("");

  /* ==========================================================
   * KEEP REFS CURRENT
   * ======================================================== */

  useEffect(() => {
    onClickRef.current = onClick;

    callbacksRef.current = {
      onMapReady,
      onPropertyMarkerClick,
      onGooglePlaceClick,
      onItemClick,
      renderItemInfoWindow,
      onNearbyPlacesLoaded,
    };
  }, [
    onClick,
    onMapReady,
    onPropertyMarkerClick,
    onGooglePlaceClick,
    onItemClick,
    renderItemInfoWindow,
    onNearbyPlacesLoaded,
  ]);

  useEffect(() => {
    propertiesRef.current = [
      ...normalizedProperties,
      ...remoteProperties,
    ];
  }, [normalizedProperties, remoteProperties]);

  const effectiveUserLocation = userLocation
    ? {
        lat: userLocation.latitude,
        lng: userLocation.longitude,
      }
    : internalUserLocation;

  const searchOptions: MapSearchOptions = {
    country_code: selectedCountry,
    worldwide,
    page,
    limit: pageSize,
    radius_km: radius / 1000,
    map_sort: mapSort,
  };

  /* ==========================================================
   * LOCAL PROPERTY SEARCH - NO PROPERTY API REQUIRED
   * ======================================================== */

  const showLocalNearbyProperties = useCallback(
    (
      coordinates?: GoogleMapCoordinates,
      selectedPage = 1
    ) => {
      const map = mapRef.current;

      const origin =
        coordinates && isValidCoordinates(coordinates)
          ? coordinates
          : (() => {
              const center = map?.getCenter?.();

              return center
                ? {
                    lat: center.lat(),
                    lng: center.lng(),
                  }
                : null;
            })();

      const bounds = map?.getBounds?.();

      const uniqueProperties = new Map<
        string,
        GoogleMapProperty
      >();

      normalizedProperties.forEach((property) => {
        uniqueProperties.set(String(property.id), property);
      });

      const toRadians = (degrees: number) =>
        (degrees * Math.PI) / 180;

      const calculateDistance = (
        first: GoogleMapCoordinates,
        second: GoogleMapCoordinates
      ) => {
        const earthRadiusKm = 6371;

        const latitudeDifference = toRadians(
          second.lat - first.lat
        );

        const longitudeDifference = toRadians(
          second.lng - first.lng
        );

        const firstLatitude = toRadians(first.lat);
        const secondLatitude = toRadians(second.lat);

        const a =
          Math.sin(latitudeDifference / 2) ** 2 +
          Math.cos(firstLatitude) *
            Math.cos(secondLatitude) *
            Math.sin(longitudeDifference / 2) ** 2;

        return (
          earthRadiusKm *
          2 *
          Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
        );
      };

      const nearby = Array.from(uniqueProperties.values())
        .map((property) => {
          const propertyCoordinates =
            getPropertyCoordinates(property);

          if (!propertyCoordinates) return null;

          const distance = origin
            ? calculateDistance(origin, propertyCoordinates)
            : undefined;

          return {
            ...property,
            ...(distance !== undefined
              ? { distance_km: distance }
              : {}),
          };
        })
        .filter(
          (
            property
          ): property is GoogleMapProperty =>
            property !== null
        )
        .filter((property) => {
          const propertyCoordinates =
            getPropertyCoordinates(property);

          if (!propertyCoordinates) return false;

          // When a location is selected, apply the chosen radius.
          if (
            coordinates &&
            origin &&
            property.distance_km !== undefined
          ) {
            return property.distance_km <= radius / 1000;
          }

          // Otherwise, use the currently visible map area.
          if (bounds) {
            return bounds.contains(propertyCoordinates);
          }

          // If map bounds are unavailable, retain all locally
          // loaded properties with valid coordinates.
          return true;
        });

      if (mapSort === "distance") {
        nearby.sort(
          (a, b) =>
            (a.distance_km ?? Infinity) -
            (b.distance_km ?? Infinity)
        );
      } else if (
        mapSort === "price_asc" ||
        mapSort === "price_desc"
      ) {
        nearby.sort((a, b) => {
          const firstPrice = Number(a.price) || 0;
          const secondPrice = Number(b.price) || 0;

          return mapSort === "price_asc"
            ? firstPrice - secondPrice
            : secondPrice - firstPrice;
        });
      }

      const total = nearby.length;
      const safePage = Math.max(1, selectedPage);
      const start = (safePage - 1) * pageSize;
      const pageProperties = nearby.slice(
        start,
        start + pageSize
      );

      remotePropertiesRef.current = pageProperties;

      setRemoteProperties(pageProperties);
      setPage(safePage);
      setTotalPages(
        Math.max(1, Math.ceil(total / pageSize))
      );
      setTotalProperties(total);

      if (total > 0) {
        setEmptyMessage("");
        setSearchError("");
      } else {
        setEmptyMessage(
          "No locally loaded properties with valid coordinates were found in this area. Try expanding the radius or exploring another location."
        );
      }

      return total;
    },
    [
      normalizedProperties,
      radius,
      pageSize,
      mapSort,
    ]
  );

  // Display locally loaded properties immediately when the map
  // becomes available, without waiting for a property API.
  useEffect(() => {
    if (
      !mapReady ||
      activeTab !== "properties" ||
      remoteProperties.length > 0 ||
      normalizedProperties.length === 0
    ) {
      return;
    }

    showLocalNearbyProperties(undefined, 1);
  }, [
    mapReady,
    activeTab,
    normalizedProperties,
    remoteProperties.length,
    showLocalNearbyProperties,
  ]);

  /* ==========================================================
   * MARKER CLEANUP
   * ======================================================== */

  const clearMarkerCollection = useCallback(
    (collectionRef: { current: any[] }) => {
      collectionRef.current.forEach((marker) => {
        try {
          marker?.setMap?.(null);
        } catch {
          // Google Maps may already have disposed of the marker.
        }
      });

      collectionRef.current = [];
    },
    []
  );

  const clearUserLocationMarker = useCallback(() => {
    try {
      userLocationMarkerRef.current?.setMap?.(null);
      userLocationCircleRef.current?.setMap?.(null);
    } catch {
      // Ignore stale Google Maps objects.
    }

    userLocationMarkerRef.current = null;
    userLocationCircleRef.current = null;
  }, []);

  /* ==========================================================
   * USER LOCATION MARKER
   * ======================================================== */

  const renderUserLocationMarker = useCallback(
    (coordinates: GoogleMapCoordinates) => {
      const map = mapRef.current;

      if (
        !map ||
        !window.google?.maps ||
        !isValidCoordinates(coordinates)
      ) {
        return;
      }

      clearUserLocationMarker();

      userLocationCircleRef.current =
        new window.google.maps.Circle({
          map,
          center: coordinates,
          radius: 45,
          fillColor: "#2563eb",
          fillOpacity: 0.16,
          strokeColor: "#2563eb",
          strokeOpacity: 0.35,
          strokeWeight: 1,
          clickable: false,
          zIndex: 998,
        });

      userLocationMarkerRef.current =
        new window.google.maps.Marker({
          map,
          position: coordinates,
          title: "My Location",
          optimized: true,
          zIndex: 9999,
          icon: {
            path:
              "M12 0C5.373 0 0 5.373 0 12c0 8.25 12 20 12 20s12-11.75 12-20C24 5.373 18.627 0 12 0zm0 17a5 5 0 1 1 0-10 5 5 0 0 1 0 10z",
            fillColor: "#2563eb",
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 2.5,
            scale: 1.05,
            anchor: new window.google.maps.Point(12, 32),
          },
        });
    },
    [clearUserLocationMarker]
  );

  /* ==========================================================
   * PROPERTY MARKERS
   * ======================================================== */

  const renderBackendMarkers = useCallback(async () => {
    const map = mapRef.current;

    if (!map || !window.google?.maps) return;

    clearMarkerCollection(backendMarkersRef);

    const currentProperties = propertiesRef.current;

    const bounds = new window.google.maps.LatLngBounds();

    let validMarkerCount = 0;

    for (const property of currentProperties) {
      let coordinates = getPropertyCoordinates(property);

      if (
        !coordinates &&
        property.address &&
        geocoderRef.current
      ) {
        try {
          const result = await new Promise<any>((resolve) => {
            geocoderRef.current.geocode(
              { address: property.address },
              (results: any[], status: string) => {
                resolve(
                  status === "OK" && results?.[0]
                    ? results[0].geometry.location
                    : null
                );
              }
            );
          });

          if (result) {
            coordinates = {
              lat: result.lat(),
              lng: result.lng(),
            };
          }
        } catch {
          // Keep properties without coordinates in the property count.
        }
      }

      if (
        !coordinates ||
        !isValidCoordinates(coordinates)
      ) {
        continue;
      }

      const marker = new window.google.maps.Marker({
        map,
        position: coordinates,
        title: property.name,
        optimized: true,
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          fillColor: "#00366c",
          fillOpacity: 1,
          strokeColor: "#ffffff",
          strokeWeight: 2,
          scale: 9,
        },
      });

      marker.addListener("click", () => {
        const currentCallbacks = callbacksRef.current;

        if (infoWindowRef.current) {
          const legacyItem = items?.find(
            (item) => String(item.id) === property.id
          );

          const content =
            legacyItem && currentCallbacks.renderItemInfoWindow
              ? currentCallbacks.renderItemInfoWindow(legacyItem)
              : createPropertyInfoWindowContent(property);

          infoWindowRef.current.setContent(content);

          infoWindowRef.current.open({
            map,
            anchor: marker,
          });
        }

        currentCallbacks.onPropertyMarkerClick?.(property);

        const legacyItem = items?.find(
          (item) => String(item.id) === property.id
        );

        if (legacyItem) {
          currentCallbacks.onItemClick?.(legacyItem);
        }
      });

      backendMarkersRef.current.push(marker);

      bounds.extend(coordinates);

      validMarkerCount += 1;
    }

    if (
      fitPropertiesOnLoad &&
      validMarkerCount > 0 &&
      !effectiveUserLocation
    ) {
      map.fitBounds(bounds);

      const currentZoom = map.getZoom?.();

      if (
        typeof currentZoom === "number" &&
        currentZoom > 15
      ) {
        map.setZoom(15);
      }
    }

    if (mountedRef.current) {
      setBackendMarkerCount(validMarkerCount);
    }
  }, [
    clearMarkerCollection,
    effectiveUserLocation,
    fitPropertiesOnLoad,
    items,
  ]);

  /* ==========================================================
   * AMENITY MARKERS
   * ======================================================== */

  const clearGooglePlaces = useCallback(() => {
    clearMarkerCollection(googlePlaceMarkersRef);

    if (mountedRef.current) {
      setGooglePlaceCount(0);
    }
  }, [clearMarkerCollection]);

  const renderAmenityMarkers = useCallback(
    (amenities: InternationalMapAmenity[]) => {
      const map = mapRef.current;

      if (!map || !window.google?.maps) return;

      clearGooglePlaces();

      const limited = amenities.slice(0, maxNearbyPlaces);

      limited.forEach((amenity) => {
        const marker = new window.google.maps.Marker({
          map,
          position: {
            lat: amenity.lat,
            lng: amenity.lng,
          },
          title: amenity.name,
          optimized: true,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            fillColor: "#D4A017",
            fillOpacity: 1,
            strokeColor: "#ffffff",
            strokeWeight: 2,
            scale: 7,
          },
        });

        marker.addListener("click", () => {
          if (infoWindowRef.current) {
            infoWindowRef.current.setContent(
              createGooglePlaceInfoWindowContent(amenity)
            );

            infoWindowRef.current.open({
              map,
              anchor: marker,
            });
          }

          callbacksRef.current.onGooglePlaceClick?.(amenity);
        });

        googlePlaceMarkersRef.current.push(marker);
      });

      setGooglePlaceCount(limited.length);
    },
    [clearGooglePlaces, maxNearbyPlaces]
  );

  /* ==========================================================
   * NEARBY AMENITIES API
   * ======================================================== */

  const searchAmenities = useCallback(
    async (
      query?: string,
      requestedRadius?: number
    ) => {
      const map = mapRef.current;

      if (!map || !window.google?.maps) return;

      const mapCenter = map.getCenter?.();

      const coordinates = effectiveUserLocation || (
        mapCenter
          ? {
              lat: mapCenter.lat(),
              lng: mapCenter.lng(),
            }
          : null
      );

      if (
        !coordinates ||
        !isValidCoordinates(coordinates)
      ) {
        setSearchError(
          "Choose a location on the map or use My Location before searching for nearby amenities."
        );

        return;
      }

      amenityRequestRef.current?.abort();

      const controller = new AbortController();

      amenityRequestRef.current = controller;

      setSearching(true);
      setSearchError("");
      setEmptyMessage("");

      clearGooglePlaces();

      const keyword =
        query?.trim() ||
        nearbyKeyword?.trim() ||
        searchText.trim() ||
        undefined;

      try {
        const amenities = await searchNearbyAmenities(
          coordinates.lat,
          coordinates.lng,
          requestedRadius || radius,
          keyword,
          controller.signal
        );

        if (
          !mountedRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        const filtered = amenityType
          ? amenities.filter((amenity) =>
              amenity.types.some((type) =>
                type.toLowerCase().includes(
                  amenityType.toLowerCase()
                )
              )
            )
          : amenities;

        // Fall back to Google Places when the backend returns no usable results.
        if (filtered.length === 0) {
          throw new Error(
            "No amenities returned. Trying Google Places fallback."
          );
        }

        renderAmenityMarkers(filtered);

        callbacksRef.current.onNearbyPlacesLoaded?.(filtered);

        if (filtered.length === 0) {
          setEmptyMessage(
            "No nearby places matched this search. Try a larger radius or a different keyword."
          );
        }
      } catch (error) {
        if (
          !mountedRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        // Fall back to Google Places if the backend amenities API fails.
        try {
          const Place = (window.google?.maps?.places as any)?.Place;

          if (!Place || typeof Place.searchNearby !== "function") {
            throw new Error("Google Places Nearby Search is unavailable.");
          }

          const searchRadius = Math.max(
            1,
            Math.min(50000, Math.round(requestedRadius || radius))
          );

          const { places = [] } = await Place.searchNearby({
            fields: [
              "id",
              "displayName",
              "formattedAddress",
              "location",
              "types",
              "rating",
              "userRatingCount",
              "businessStatus",
              "currentOpeningHours",
            ],
            locationRestriction: {
              center: {
                lat: coordinates.lat,
                lng: coordinates.lng,
              },
              radius: searchRadius,
            },
            maxResultCount: 20,
          });

          const fallbackResults: InternationalMapAmenity[] = places
            .map((place: any): InternationalMapAmenity | null => {
              const location = place.location;

              const lat =
                typeof location?.lat === "function"
                  ? location.lat()
                  : location?.lat;

              const lng =
                typeof location?.lng === "function"
                  ? location.lng()
                  : location?.lng;

              const name =
                typeof place.displayName === "string"
                  ? place.displayName
                  : place.displayName?.text;

              if (
                !place.id ||
                !name ||
                !Number.isFinite(lat) ||
                !Number.isFinite(lng)
              ) {
                return null;
              }

              return {
                place_id: place.id,
                name,
                address: place.formattedAddress || "",
                lat,
                lng,
                types: Array.isArray(place.types) ? place.types : [],
                rating: place.rating,
                ratings_count: place.userRatingCount,
                open_now: place.currentOpeningHours?.openNow,
                business_status: place.businessStatus,
              };
            })
            .filter(
              (
                place: InternationalMapAmenity | null
              ): place is InternationalMapAmenity => place !== null
            );

          console.log("[Google Places Nearby Search]", {
            coordinates,
            radius: searchRadius,
            resultsCount: fallbackResults.length,
          });

          if (!mountedRef.current || controller.signal.aborted) {
            return;
          }

          const filtered = amenityType
            ? fallbackResults.filter((amenity) =>
                amenity.types.some((type) =>
                  type.toLowerCase().includes(
                    amenityType.toLowerCase()
                  )
                )
              )
            : fallbackResults;

          renderAmenityMarkers(filtered);

          callbacksRef.current.onNearbyPlacesLoaded?.(filtered);

          setSearchError("");

          if (filtered.length === 0) {
            setEmptyMessage(
              "No nearby places matched this search. Try a larger radius or a different keyword."
            );
          }
        } catch (fallbackError) {
          if (
            !mountedRef.current ||
            controller.signal.aborted
          ) {
            return;
          }

          setSearchError(
            getFriendlyError(
              fallbackError,
              getFriendlyError(
                error,
                "We couldn't load nearby places. Try changing your search or searching again."
              )
            )
          );

          callbacksRef.current.onNearbyPlacesLoaded?.([]);
        }
      } finally {
        if (
          mountedRef.current &&
          !controller.signal.aborted
        ) {
          setSearching(false);
        }
      }
    },
    [
      amenityType,
      clearGooglePlaces,
      effectiveUserLocation,
      nearbyKeyword,
      radius,
      renderAmenityMarkers,
      searchText,
    ]
  );

  /* ==========================================================
   * NEARBY PROPERTY API - PLACE ID
   * ======================================================== */

  const searchPropertiesByPlace = useCallback(
    async (
      selectedPlace: string,
      selectedPage = 1
    ) => {
      if (!selectedPlace.trim()) return;

      propertyRequestRef.current?.abort();

      const controller = new AbortController();

      propertyRequestRef.current = controller;

      setLoadingProperties(true);
      setSearchError("");
      setEmptyMessage("");

      try {
        const result = await searchNearbyProperties(
          selectedPlace,
          {
            ...searchOptions,
            page: selectedPage,
            map_sort: mapSort === "distance" ? "distance" : mapSort,
          },
          controller.signal
        );

        if (
          !mountedRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        const normalized = result.properties.map(
          (property): GoogleMapProperty => ({
            ...property,
            distance_km: property.distance_km,
          })
        );

        remotePropertiesRef.current = normalized;

        setRemoteProperties(normalized);

        setPage(result.meta?.page || selectedPage);

        setTotalPages(
          Math.max(1, result.meta?.total_pages || 1)
        );

        setTotalProperties(
          result.meta?.total ?? normalized.length
        );

        if (result.center) {
          const coordinates = {
            lat: result.center.latitude,
            lng: result.center.longitude,
          };

          if (isValidCoordinates(coordinates)) {
            mapRef.current?.panTo(coordinates);
          }
        }

        if (normalized.length === 0) {
          showLocalNearbyProperties(undefined, selectedPage);
        }
      } catch (error) {
        if (
          !mountedRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        setSearchError(
          getFriendlyError(
            error,
            "We couldn't find properties around this location. Please try another location or adjust your search."
          )
        );

        showLocalNearbyProperties(undefined, selectedPage);
      } finally {
        if (
          mountedRef.current &&
          !controller.signal.aborted
        ) {
          setLoadingProperties(false);
        }
      }
    },
    [
      mapSort,
      searchOptions,
      showLocalNearbyProperties,
    ]
  );

  /* ==========================================================
   * NEARBY PROPERTY API - GPS COORDINATES
   * ======================================================== */

  const searchPropertiesByCoordinates = useCallback(
    async (
      coordinates: GoogleMapCoordinates,
      selectedPage = 1
    ) => {
      if (!isValidCoordinates(coordinates)) {
        setSearchError(
          "A valid map location is needed before searching for properties."
        );

        return;
      }

      propertyRequestRef.current?.abort();

      const controller = new AbortController();

      propertyRequestRef.current = controller;

      setLoadingProperties(true);
      setSearchError("");
      setEmptyMessage("");

      try {
        const params = new URLSearchParams({
          lat: String(coordinates.lat),
          lng: String(coordinates.lng),
          radius_km: String(radius / 1000),
          page: String(selectedPage),
          limit: String(pageSize),
          map_sort: mapSort,
          worldwide: String(worldwide),
        });

        if (!worldwide) {
          params.set("country_code", selectedCountry);
        }

        const response = await api<unknown>(
          `property/map/nearby?${params.toString()}`,
          {
            method: "GET",
            headers: {
              Accept: "application/json",
            },
            signal: controller.signal,
          }
        );

        if (
          !mountedRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        const root = asRecord(response);

        if (
          root.success === false ||
          asRecord(root.data).success === false
        ) {
          throw new Error(
            root.message ||
            "The location search could not be completed."
          );
        }

        const propertiesFound =
          normalizeBackendProperties(response);

        const payload = asRecord(unwrapResponse(response));

        const meta = asRecord(payload.meta);

        remotePropertiesRef.current = propertiesFound;

        setRemoteProperties(propertiesFound);

        setPage(Number(meta.page) || selectedPage);

        setTotalPages(
          Math.max(1, Number(meta.total_pages) || 1)
        );

        setTotalProperties(
          Number(meta.total) || propertiesFound.length
        );

        const rawCenter = asRecord(payload.center);

        const centerCoordinates = {
          lat: Number(
            rawCenter.latitude ??
            rawCenter.lat ??
            coordinates.lat
          ),
          lng: Number(
            rawCenter.longitude ??
            rawCenter.lng ??
            coordinates.lng
          ),
        };

        if (isValidCoordinates(centerCoordinates)) {
          mapRef.current?.panTo(centerCoordinates);
        }

        if (propertiesFound.length === 0) {
          showLocalNearbyProperties(
            coordinates,
            selectedPage
          );
        }
      } catch (error) {
        if (
          !mountedRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        setSearchError(
          getFriendlyError(
            error,
            "We couldn't retrieve nearby properties. Please try again."
          )
        );

        showLocalNearbyProperties(
          coordinates,
          selectedPage
        );
      } finally {
        if (
          mountedRef.current &&
          !controller.signal.aborted
        ) {
          setLoadingProperties(false);
        }
      }
    },
    [
      mapSort,
      pageSize,
      radius,
      selectedCountry,
      worldwide,
      showLocalNearbyProperties,
    ]
  );

  /* ==========================================================
   * MAP BOUNDS API
   * ======================================================== */

  const searchPropertiesInMapBounds = useCallback(
    async (selectedPage = 1) => {
      const map = mapRef.current;

      if (
        !map ||
        !enableBoundsSearch ||
        !window.google?.maps
      ) {
        return;
      }

      const bounds = map.getBounds?.();

      if (!bounds) return;

      const northEast = bounds.getNorthEast();

      const southWest = bounds.getSouthWest();

      const coordinates: MapBounds = {
        ne_lat: northEast.lat(),
        ne_lng: northEast.lng(),
        sw_lat: southWest.lat(),
        sw_lng: southWest.lng(),
      };

      if (
        !Object.values(coordinates).every(Number.isFinite)
      ) {
        return;
      }

      propertyRequestRef.current?.abort();

      const controller = new AbortController();

      propertyRequestRef.current = controller;

      setLoadingProperties(true);
      setSearchError("");
      setEmptyMessage("");

      try {
        const result = await searchPropertiesInBounds(
          coordinates,
          {
            ...searchOptions,
            page: selectedPage,
            limit: pageSize,
          },
          controller.signal
        );

        if (
          !mountedRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        remotePropertiesRef.current = result.properties;

        setRemoteProperties(result.properties);

        setPage(result.meta?.page || selectedPage);

        setTotalPages(
          Math.max(1, result.meta?.total_pages || 1)
        );

        setTotalProperties(
          result.meta?.total ?? result.properties.length
        );

        if (result.properties.length === 0) {
          showLocalNearbyProperties(undefined, selectedPage);
        }
      } catch (error) {
        if (
          !mountedRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        setSearchError(
          getFriendlyError(
            error,
            "We couldn't update the properties in this map area. Move the map or try again."
          )
        );

        showLocalNearbyProperties(undefined, selectedPage);
      } finally {
        if (
          mountedRef.current &&
          !controller.signal.aborted
        ) {
          setLoadingProperties(false);
        }
      }
    },
    [
      enableBoundsSearch,
      pageSize,
      searchOptions,
      showLocalNearbyProperties,
    ]
  );

  /* ==========================================================
   * LOCATION AUTOCOMPLETE
   * ======================================================== */

  const handleLocationInput = useCallback(
    async (value: string) => {
      setLocationText(value);
      setSelectedPlaceId("");
      setSelectedLocation("");
      setSearchError("");

      autocompleteRequestRef.current?.abort();

      if (value.trim().length < 2) {
        setSuggestions([]);
        setLoadingAutocomplete(false);
        return;
      }

      const controller = new AbortController();
      autocompleteRequestRef.current = controller;

      setLoadingAutocomplete(true);

      try {
        let results: LocationSuggestion[] = [];
        let backendError: unknown = null;

        // Primary: DomyHeritage backend autocomplete.
        try {
          results = await searchLocationAutocomplete(
            value,
            {
              country_code: selectedCountry,
              worldwide,
            },
            controller.signal
          );
        } catch (error) {
          if (controller.signal.aborted) return;
          backendError = error;
        }

        if (
          !mountedRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        // Fallback: Google Places Autocomplete.
        if (results.length === 0) {
          const AutocompleteService =
            window.google?.maps?.places?.AutocompleteService;

          if (!AutocompleteService) {
            throw backendError ||
              new Error("Google Places Autocomplete is unavailable.");
          }

          const service = new AutocompleteService();

          const predictions: any[] = await new Promise(
            (resolve, reject) => {
              service.getPlacePredictions(
                {
                  input: value.trim(),
                  ...(!worldwide
                    ? {
                        componentRestrictions: {
                          country: selectedCountry.toLowerCase(),
                        },
                      }
                    : {}),
                },
                (items: any[] | null, status: string) => {
                  const placesStatus =
                    window.google?.maps?.places?.PlacesServiceStatus;

                  if (controller.signal.aborted) {
                    resolve([]);
                    return;
                  }

                  if (status === placesStatus?.OK) {
                    resolve(items || []);
                    return;
                  }

                  if (status === placesStatus?.ZERO_RESULTS) {
                    resolve([]);
                    return;
                  }

                  reject(
                    new Error(
                      `Google Places autocomplete failed: ${status}`
                    )
                  );
                }
              );
            }
          );

          results = predictions.map(
            (prediction): LocationSuggestion => ({
              place_id: prediction.place_id || "",
              description:
                prediction.description ||
                prediction.structured_formatting?.main_text ||
                "",
              main_text:
                prediction.structured_formatting?.main_text ||
                prediction.description ||
                "",
              secondary_text:
                prediction.structured_formatting?.secondary_text || "",
              latitude: null,
              longitude: null,
            })
          ).filter(
            (suggestion) =>
              suggestion.place_id !== "" &&
              suggestion.description !== ""
          );
        }

        if (
          !mountedRef.current ||
          controller.signal.aborted
        ) {
          return;
        }

        setSuggestions(results);

        if (results.length > 0) {
          setSearchError("");
        }
      } catch (error) {
        if (
          controller.signal.aborted ||
          !mountedRef.current
        ) {
          return;
        }

        setSuggestions([]);

        setSearchError(
          getFriendlyError(
            error,
            "We couldn't find that location. Check the spelling or try a nearby city."
          )
        );
      } finally {
        if (
          mountedRef.current &&
          !controller.signal.aborted
        ) {
          setLoadingAutocomplete(false);
        }
      }
    },
    [
      selectedCountry,
      worldwide,
    ]
  );

  const selectLocation = useCallback(
    (suggestion: LocationSuggestion) => {
      setSelectedPlaceId(suggestion.place_id);

      setSelectedLocation(suggestion.description);

      setLocationText(suggestion.description);

      setSuggestions([]);

      setPage(1);

      setActiveTab("properties");

      const localCoordinates =
        suggestion.latitude != null &&
        suggestion.longitude != null
          ? {
              lat: Number(suggestion.latitude),
              lng: Number(suggestion.longitude),
            }
          : undefined;

      showLocalNearbyProperties(
        localCoordinates &&
        isValidCoordinates(localCoordinates)
          ? localCoordinates
          : undefined,
        1
      );

      void searchPropertiesByPlace(
        suggestion.place_id,
        1
      );
    },
    [
      searchPropertiesByPlace,
      showLocalNearbyProperties,
    ]
  );

  /* ==========================================================
   * LOCATION PERMISSION
   * ======================================================== */

  const locateUser = useCallback(() => {
    if (onRequestLocation) {
      Promise.resolve(onRequestLocation()).catch(() => {
        if (mountedRef.current) {
          setSearchError(
            "We couldn't access your location. Check your browser location permission and try again."
          );
        }
      });

      return;
    }

    if (!navigator.geolocation) {
      setSearchError(
        "Your browser doesn't support location services. You can still search by entering a city or choosing a location on the map."
      );

      return;
    }

    setSearchError("");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!mountedRef.current) return;

        const coordinates = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };

        if (!isValidCoordinates(coordinates)) {
          setSearchError(
            "We couldn't confirm your current location. Please try again."
          );

          return;
        }

        setInternalUserLocation(coordinates);

        setSelectedPlaceId("");
        setSelectedLocation("");

        setPage(1);

        const map = mapRef.current;

        if (map) {
          map.panTo(coordinates);
          map.setZoom(14);
        }

        renderUserLocationMarker(coordinates);

        showLocalNearbyProperties(coordinates, 1);

        void searchPropertiesByCoordinates(coordinates, 1);
      },
      (error) => {
        if (!mountedRef.current) return;

        if (error.code === error.PERMISSION_DENIED) {
          setSearchError(
            "Location access is turned off. Allow location permission in your browser settings, or enter a location manually to continue."
          );
        } else if (error.code === error.TIMEOUT) {
          setSearchError(
            "Your location is taking longer than expected. Try again or search using a city name."
          );
        } else {
          setSearchError(
            "We couldn't determine your location. You can still explore properties by entering a location."
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000,
      }
    );
  }, [
    onRequestLocation,
    renderUserLocationMarker,
    searchPropertiesByCoordinates,
    showLocalNearbyProperties,
  ]);

  /* ==========================================================
   * INITIAL MAP CENTER
   * ======================================================== */

  const getInitialCenter = useCallback(() => {
    if (center && isValidCoordinates(center)) {
      return center;
    }

    if (
      effectiveUserLocation &&
      isValidCoordinates(effectiveUserLocation)
    ) {
      return effectiveUserLocation;
    }

    const firstProperty = normalizedProperties.find(
      (property) => getPropertyCoordinates(property)
    );

    return (
      (firstProperty &&
        getPropertyCoordinates(firstProperty)) ||
      defaultCenter
    );
  }, [
    center,
    defaultCenter,
    effectiveUserLocation,
    normalizedProperties,
  ]);

  /* ==========================================================
   * INITIALIZE GOOGLE MAP
   * ======================================================== */

  useEffect(() => {
    mountedRef.current = true;

    if (
      initializationRef.current ||
      !mapContainerRef.current
    ) {
      return;
    }

    initializationRef.current = true;

    let cancelled = false;

    loadGoogleMaps()
      .then((google) => {
        if (
          cancelled ||
          !mountedRef.current ||
          !mapContainerRef.current ||
          !google?.maps
        ) {
          return;
        }

        const map = new google.maps.Map(
          mapContainerRef.current,
          {
            center: getInitialCenter(),
            zoom: zoom ?? defaultZoom,

            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: true,
            zoomControl: true,
            clickableIcons: true,
            gestureHandling: "greedy",
            mapTypeId: google.maps.MapTypeId.ROADMAP,
          }
        );

        mapRef.current = map;

        infoWindowRef.current =
          new google.maps.InfoWindow();

        geocoderRef.current =
          new google.maps.Geocoder();

        map.addListener(
          "click",
          (event: google.maps.MapMouseEvent) => {
            onClickRef.current?.(event);
          }
        );

        setMapReady(true);
        setMapError("");

        callbacksRef.current.onMapReady?.(map);

        void renderBackendMarkers();

        if (
          automaticLocation &&
          !userLocation &&
          navigator.geolocation
        ) {
          navigator.geolocation.getCurrentPosition(
            (position) => {
              if (
                cancelled ||
                !mountedRef.current
              ) {
                return;
              }

              const coordinates = {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
              };

              if (!isValidCoordinates(coordinates)) return;

              setInternalUserLocation(coordinates);

              renderUserLocationMarker(coordinates);

              map.panTo(coordinates);

              map.setZoom(14);
            },
            () => {
              // Automatic location is optional.
            },
            {
              enableHighAccuracy: true,
              timeout: 10000,
              maximumAge: 60000,
            }
          );
        }

        if (placeId) {
          void searchPropertiesByPlace(placeId, 1);
        } else if (
          effectiveUserLocation &&
          searchNearbyOnLoad
        ) {
          void searchPropertiesByCoordinates(
            effectiveUserLocation,
            1
          );
        } else if (
          enableNearbySearch &&
          searchNearbyOnLoad
        ) {
          void searchAmenities(
            undefined,
            defaultRadius
          );
        }

        if (enableBoundsSearch) {
          boundsListenerRef.current =
            map.addListener("idle", () => {
              if (boundsTimerRef.current) {
                clearTimeout(boundsTimerRef.current);
              }

              boundsTimerRef.current = setTimeout(() => {
                if (
                  mountedRef.current &&
                  !selectedPlaceId &&
                  !effectiveUserLocation
                ) {
                  void searchPropertiesInMapBounds(1);
                }
              }, 600);
            });
        }
      })
      .catch(() => {
        if (
          cancelled ||
          !mountedRef.current
        ) {
          return;
        }

        setMapError(
          "We couldn't load the interactive map right now. Check your internet connection and try refreshing. You can still use the location search to find properties."
        );

        setMapReady(false);

        initializationRef.current = false;
      });

    return () => {
      cancelled = true;

      mountedRef.current = false;

      if (boundsTimerRef.current) {
        clearTimeout(boundsTimerRef.current);
      }

      locationRequestRef.current?.abort();
      propertyRequestRef.current?.abort();
      amenityRequestRef.current?.abort();
      autocompleteRequestRef.current?.abort();

      clearMarkerCollection(backendMarkersRef);
      clearMarkerCollection(googlePlaceMarkersRef);
      clearUserLocationMarker();

      try {
        boundsListenerRef.current?.remove?.();

        if (
          window.google?.maps?.event &&
          mapRef.current
        ) {
          window.google.maps.event.clearInstanceListeners(
            mapRef.current
          );
        }
      } catch {
        // Ignore Google Maps cleanup issues.
      }

      mapRef.current = null;
      infoWindowRef.current = null;
      geocoderRef.current = null;

      initializationRef.current = false;
    };
  }, []);

  /* ==========================================================
   * EXTERNAL LOCATION SYNC
   * ======================================================== */

  useEffect(() => {
    if (
      !mapReady ||
      !effectiveUserLocation ||
      !isValidCoordinates(effectiveUserLocation)
    ) {
      return;
    }

    renderUserLocationMarker(effectiveUserLocation);
  }, [
    mapReady,
    effectiveUserLocation?.lat,
    effectiveUserLocation?.lng,
    renderUserLocationMarker,
  ]);

  /* ==========================================================
   * EXTERNAL PROPERTY SYNC
   * ======================================================== */

  useEffect(() => {
    if (!mapReady) return;

    void renderBackendMarkers();
  }, [
    mapReady,
    normalizedProperties,
    remoteProperties,
    renderBackendMarkers,
  ]);

  /* ==========================================================
   * CONTROLLED MAP CENTER
   * ======================================================== */

  useEffect(() => {
    if (
      !mapReady ||
      !center ||
      !isValidCoordinates(center)
    ) {
      return;
    }

    const map = mapRef.current;

    if (!map) return;

    map.setCenter(center);

    if (typeof zoom === "number") {
      map.setZoom(zoom);
    }
  }, [
    center?.lat,
    center?.lng,
    zoom,
    mapReady,
  ]);

  /* ==========================================================
   * SEARCH HANDLERS
   * ======================================================== */

  const handleAmenitySearch = () => {
    void searchAmenities(searchText, radius);
  };

  const handleRadiusChange = (value: number) => {
    setRadius(value);

    if (activeTab === "amenities" && mapReady) {
      void searchAmenities(searchText, value);
    } else if (
      activeTab === "properties" &&
      selectedPlaceId
    ) {
      void searchPropertiesByPlace(selectedPlaceId, 1);
    } else if (
      activeTab === "properties" &&
      effectiveUserLocation
    ) {
      void searchPropertiesByCoordinates(
        effectiveUserLocation,
        1
      );
    }
  };

  const handleCountryChange = (value: string) => {
    setSelectedCountry(value);

    setSelectedPlaceId("");
    setSelectedLocation("");
    setLocationText("");

    setSuggestions([]);

    setPage(1);
    setRemoteProperties([]);

    remotePropertiesRef.current = [];

    setSearchError("");
  };

  const handleWorldwideChange = (value: boolean) => {
    setWorldwide(value);

    setSelectedPlaceId("");
    setSelectedLocation("");
    setLocationText("");

    setSuggestions([]);

    setPage(1);
    setRemoteProperties([]);

    remotePropertiesRef.current = [];

    setSearchError("");
  };

  const handleSortChange = (value: string) => {
    setMapSort(value);

    setPage(1);

    if (selectedPlaceId) {
      void searchPropertiesByPlace(selectedPlaceId, 1);
    } else if (effectiveUserLocation) {
      void searchPropertiesByCoordinates(
        effectiveUserLocation,
        1
      );
    } else if (mapReady && enableBoundsSearch) {
      void searchPropertiesInMapBounds(1);
    }
  };

  const handlePageChange = (nextPage: number) => {
    if (
      nextPage < 1 ||
      nextPage > totalPages ||
      nextPage === page
    ) {
      return;
    }

    setPage(nextPage);

    if (selectedPlaceId) {
      void searchPropertiesByPlace(
        selectedPlaceId,
        nextPage
      );
    } else if (effectiveUserLocation) {
      void searchPropertiesByCoordinates(
        effectiveUserLocation,
        nextPage
      );
    } else {
      void searchPropertiesInMapBounds(nextPage);
    }
  };

  /* ==========================================================
   * CENTER PROPERTIES
   * ======================================================== */

  const centerOnProperties = () => {
    const map = mapRef.current;

    if (!map || !window.google?.maps) return;

    const coordinates = propertiesRef.current
      .map(getPropertyCoordinates)
      .filter(
        (
          item
        ): item is GoogleMapCoordinates =>
          Boolean(item)
      );

    if (!coordinates.length) {
      setSearchError(
        "There are no property coordinates available to center the map yet. Try searching for a location first."
      );

      return;
    }

    const bounds = new window.google.maps.LatLngBounds();

    coordinates.forEach((coordinate) => {
      bounds.extend(coordinate);
    });

    map.fitBounds(bounds);
  };

  /* ==========================================================
   * CURRENT MAP SEARCH
   * ======================================================== */

  const refreshMapSearch = () => {
    setSearchError("");

    if (activeTab === "amenities") {
      void searchAmenities(searchText, radius);
      return;
    }

    if (selectedPlaceId) {
      void searchPropertiesByPlace(selectedPlaceId, page);
      return;
    }

    if (effectiveUserLocation) {
      void searchPropertiesByCoordinates(
        effectiveUserLocation,
        page
      );

      return;
    }

    void searchPropertiesInMapBounds(1);
  };

  /* ==========================================================
   * DISPLAY STATE
   * ======================================================== */

  const displayedError =
    locationError ||
    searchError;

  const isLoading =
    searching ||
    loadingProperties;

  /* ==========================================================
   * RENDER
   * ======================================================== */

  return (
    <section
      className={`
        mb-8 overflow-hidden rounded-3xl
        border border-gray-200 bg-white shadow-sm
        ${className}
      `}
    >
      {/* HEADER */}

      {showControls && !hideHeader && (
        <div className="border-b border-gray-200 bg-white p-4 sm:p-5">

          <div className="flex flex-col gap-4">

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

              <div>
                <div className="flex items-center gap-2">
                  <MapPin
                    size={21}
                    className="text-[#00366c]"
                  />

                  <h2 className="text-lg font-bold text-gray-900 sm:text-xl">
                    {title}
                  </h2>
                </div>

                <p className="mt-1 max-w-2xl text-sm leading-6 text-gray-500">
                  {description}
                </p>
              </div>

              {showCounts && !hideStatistics && (
                <div className="flex flex-wrap gap-2 text-xs font-semibold">

                  <span className="rounded-full bg-[#00366c]/10 px-3 py-2 text-[#00366c]">
                    {totalProperties || backendMarkerCount} Properties
                  </span>

                  {nearbyEnabled && (
                    <span className="rounded-full bg-amber-50 px-3 py-2 text-amber-800">
                      {googlePlaceCount} Amenities
                    </span>
                  )}

                </div>
              )}

            </div>

            {/* LOCATION SEARCH */}

            <div className="relative">

              <div className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_auto_auto]">

                <div className="relative">

                  <MapPin
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />

                  <input
                    value={locationText}
                    onChange={(event) => {
                      void handleLocationInput(
                        event.target.value
                      );
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") {
                        setSuggestions([]);
                      }
                    }}
                    placeholder="Enter a city, neighbourhood or address..."
                    autoComplete="off"
                    className="
                      h-12 w-full rounded-xl
                      border border-gray-200 bg-gray-50
                      pl-10 pr-10 text-sm outline-none
                      transition
                      focus:border-[#00366c]
                      focus:bg-white
                    "
                  />

                  {loadingAutocomplete && (
                    <Loader2
                      size={17}
                      className="
                        absolute right-3 top-1/2
                        -translate-y-1/2 animate-spin
                        text-[#00366c]
                      "
                    />
                  )}

                  {!loadingAutocomplete && locationText && (
                    <button
                      type="button"
                      onClick={() => {
                        setLocationText("");
                        setSelectedPlaceId("");
                        setSelectedLocation("");
                        setSuggestions([]);
                      }}
                      aria-label="Clear location"
                      className="
                        absolute right-3 top-1/2
                        -translate-y-1/2 text-gray-400
                        hover:text-gray-700
                      "
                    >
                      <X size={17} />
                    </button>
                  )}

                </div>

                <button
                  type="button"
                  onClick={locateUser}
                  disabled={locationLoading}
                  className="
                    flex h-12 items-center
                    justify-center gap-2 rounded-xl
                    border border-gray-200 bg-white
                    px-4 text-sm font-semibold
                    text-gray-700 transition
                    hover:border-[#00366c]
                    hover:text-[#00366c]
                    disabled:cursor-not-allowed
                    disabled:opacity-50
                  "
                >
                  {locationLoading ? (
                    <Loader2
                      size={17}
                      className="animate-spin"
                    />
                  ) : (
                    <LocateFixed size={17} />
                  )}

                  {locationLoading
                    ? "Locating..."
                    : "My Location"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (selectedPlaceId) {
                      void searchPropertiesByPlace(
                        selectedPlaceId,
                        1
                      );
                    } else if (effectiveUserLocation) {
                      void searchPropertiesByCoordinates(
                        effectiveUserLocation,
                        1
                      );
                    } else {
                      setSearchError(
                        "Please select a location from the suggestions or use My Location before searching for nearby properties."
                      );
                    }
                  }}
                  disabled={!mapReady || loadingProperties}
                  className="
                    flex h-12 items-center
                    justify-center gap-2 rounded-xl
                    bg-[#00366c] px-5
                    text-sm font-semibold text-white
                    transition hover:bg-[#0b4d91]
                    disabled:cursor-not-allowed
                    disabled:opacity-50
                  "
                >
                  {loadingProperties ? (
                    <Loader2
                      size={17}
                      className="animate-spin"
                    />
                  ) : (
                    <Search size={17} />
                  )}

                  Find Properties
                </button>

              </div>

              {/* AUTOCOMPLETE SUGGESTIONS */}

              {suggestions.length > 0 && (
                <div className="
                  absolute left-0 right-0 top-[calc(100%+6px)]
                  z-[1000] max-h-72 overflow-y-auto
                  rounded-xl border border-gray-200
                  bg-white shadow-xl
                ">

                  {suggestions.map((suggestion) => (
                    <button
                      type="button"
                      key={suggestion.place_id}
                      onClick={() => selectLocation(suggestion)}
                      className="
                        flex w-full items-start gap-3
                        border-b border-gray-100 p-3
                        text-left transition
                        last:border-0 hover:bg-gray-50
                      "
                    >
                      <MapPin
                        size={17}
                        className="mt-1 shrink-0 text-[#00366c]"
                      />

                      <span>
                        <span className="block text-sm font-semibold text-gray-800">
                          {suggestion.main_text ||
                            suggestion.description}
                        </span>

                        {suggestion.secondary_text && (
                          <span className="mt-1 block text-xs text-gray-500">
                            {suggestion.secondary_text}
                          </span>
                        )}
                      </span>
                    </button>
                  ))}

                </div>
              )}

            </div>

            {/* SEARCH MODES */}

            <div className="flex flex-wrap items-center gap-2">

              <button
                type="button"
                onClick={() => {
                  setActiveTab("properties");

                  if (selectedPlaceId) {
                    void searchPropertiesByPlace(
                      selectedPlaceId,
                      1
                    );
                  } else if (effectiveUserLocation) {
                    void searchPropertiesByCoordinates(
                      effectiveUserLocation,
                      1
                    );
                  } else if (mapReady) {
                    void searchPropertiesInMapBounds(1);
                  }
                }}
                className={`
                  flex items-center gap-2 rounded-full
                  px-4 py-2 text-xs font-bold transition
                  ${
                    activeTab === "properties"
                      ? "bg-[#00366c] text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }
                `}
              >
                <Building2 size={14} />
                Properties
              </button>

              {nearbyEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("amenities");
                    void searchAmenities(searchText, radius);
                  }}
                  className={`
                    flex items-center gap-2 rounded-full
                    px-4 py-2 text-xs font-bold transition
                    ${
                      activeTab === "amenities"
                        ? "bg-[#00366c] text-white"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }
                  `}
                >
                  <MapPinned size={14} />
                  Nearby Amenities
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowFilters((value) => !value)}
                className="
                  ml-auto flex items-center gap-2
                  rounded-full bg-gray-100 px-4 py-2
                  text-xs font-bold text-gray-700
                  transition hover:bg-gray-200
                "
              >
                <SlidersHorizontal size={14} />
                Filters
              </button>

            </div>

            {/* FILTER PANEL */}

            {showFilters && (
              <div className="
                grid grid-cols-1 gap-3 rounded-2xl
                border border-gray-200 bg-gray-50
                p-4 sm:grid-cols-2 lg:grid-cols-4
              ">

                <div>
                  <label className="
                    mb-2 block text-xs font-bold
                    text-gray-600
                  ">
                    Country
                  </label>

                  <select
                    value={selectedCountry}
                    disabled={worldwide}
                    onChange={(event) =>
                      handleCountryChange(event.target.value)
                    }
                    className="
                      h-11 w-full rounded-xl
                      border border-gray-200
                      bg-white px-3 text-sm outline-none
                      focus:border-[#00366c]
                      disabled:opacity-50
                    "
                  >
                    <option value="NG">Nigeria</option>
                    <option value="GB">United Kingdom</option>
                    <option value="US">United States</option>
                    <option value="CA">Canada</option>
                    <option value="GH">Ghana</option>
                    <option value="ZA">South Africa</option>
                    <option value="KE">Kenya</option>
                    <option value="AU">Australia</option>
                    <option value="AE">United Arab Emirates</option>
                  </select>
                </div>

                <div>
                  <label className="
                    mb-2 block text-xs font-bold
                    text-gray-600
                  ">
                    Sort properties
                  </label>

                  <select
                    value={mapSort}
                    onChange={(event) =>
                      handleSortChange(event.target.value)
                    }
                    className="
                      h-11 w-full rounded-xl
                      border border-gray-200
                      bg-white px-3 text-sm outline-none
                      focus:border-[#00366c]
                    "
                  >
                    <option value="distance">Nearest first</option>
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="price_asc">Price: Low to high</option>
                    <option value="price_desc">Price: High to low</option>
                  </select>
                </div>

                <div>
                  <label className="
                    mb-2 block text-xs font-bold
                    text-gray-600
                  ">
                    Search radius
                  </label>

                  <select
                    value={radius}
                    onChange={(event) =>
                      handleRadiusChange(
                        Number(event.target.value)
                      )
                    }
                    className="
                      h-11 w-full rounded-xl
                      border border-gray-200
                      bg-white px-3 text-sm outline-none
                      focus:border-[#00366c]
                    "
                  >
                    <option value={1000}>1 km</option>
                    <option value={3000}>3 km</option>
                    <option value={5000}>5 km</option>
                    <option value={10000}>10 km</option>
                    <option value={20000}>20 km</option>
                    <option value={50000}>50 km</option>
                    <option value={100000}>100 km</option>
                    <option value={200000}>200 km</option>
                  </select>
                </div>

                <div className="flex items-center gap-3">

                  <button
                    type="button"
                    role="switch"
                    aria-checked={worldwide}
                    onClick={() =>
                      handleWorldwideChange(!worldwide)
                    }
                    className={`
                      relative h-6 w-11 shrink-0
                      rounded-full transition
                      ${worldwide ? "bg-[#00366c]" : "bg-gray-300"}
                    `}
                  >
                    <span className={`
                      absolute top-1 h-4 w-4 rounded-full
                      bg-white transition
                      ${worldwide ? "left-6" : "left-1"}
                    `} />
                  </button>

                  <div>
                    <p className="text-xs font-bold text-gray-700">
                      Worldwide search
                    </p>

                    <p className="text-[11px] text-gray-500">
                      {worldwide
                        ? "All countries"
                        : "Selected country only"}
                    </p>
                  </div>

                  <Globe2
                    size={19}
                    className="ml-auto text-[#00366c]"
                  />

                </div>

              </div>
            )}

            {/* QUICK RADIUS FILTERS */}

            {activeTab === "amenities" && !hideNearbyControls && (
              <div className="flex flex-wrap items-center gap-2">

                <span className="mr-1 text-xs font-semibold text-gray-500">
                  Radius:
                </span>

                {[1000, 3000, 5000, 10000, 20000].map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => handleRadiusChange(value)}
                    className={`
                      rounded-full px-3 py-1.5
                      text-xs font-semibold transition
                      ${
                        radius === value
                          ? "bg-[#00366c] text-white"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }
                    `}
                  >
                    {value / 1000} km
                  </button>
                ))}

              </div>
            )}

            {/* AMENITY SEARCH */}

            {activeTab === "amenities" && nearbyEnabled && (
              <div className="
                grid grid-cols-1 gap-2
                md:grid-cols-[1fr_auto_auto]
              ">

                <div className="relative">
                  <Search
                    size={16}
                    className="
                      absolute left-3 top-1/2
                      -translate-y-1/2 text-gray-400
                    "
                  />

                  <input
                    value={searchText}
                    onChange={(event) =>
                      setSearchText(event.target.value)
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        handleAmenitySearch();
                      }
                    }}
                    placeholder="Find schools, hospitals, restaurants..."
                    className="
                      h-11 w-full rounded-xl
                      border border-gray-200 bg-gray-50
                      pl-10 pr-3 text-sm outline-none
                      focus:border-[#00366c]
                    "
                  />
                </div>

                <select
                  value={amenityType}
                  onChange={(event) => {
                    setAmenityType(event.target.value);
                  }}
                  className="
                    h-11 rounded-xl
                    border border-gray-200 bg-white
                    px-3 text-sm text-gray-700 outline-none
                    focus:border-[#00366c]
                  "
                >
                  <option value="">All amenities</option>
                  <option value="school">Schools</option>
                  <option value="hospital">Hospitals</option>
                  <option value="bank">Banks</option>
                  <option value="restaurant">Restaurants</option>
                  <option value="shopping">Shopping</option>
                  <option value="supermarket">Supermarkets</option>
                  <option value="pharmacy">Pharmacies</option>
                  <option value="airport">Airports</option>
                  <option value="park">Parks</option>
                  <option value="gym">Gyms</option>
                </select>

                <button
                  type="button"
                  onClick={handleAmenitySearch}
                  disabled={!mapReady || searching}
                  className="
                    flex h-11 items-center
                    justify-center gap-2 rounded-xl
                    bg-[#00366c] px-5
                    text-sm font-semibold text-white
                    transition hover:bg-[#0b4d91]
                    disabled:opacity-50
                  "
                >
                  {searching ? (
                    <Loader2
                      size={16}
                      className="animate-spin"
                    />
                  ) : (
                    <Search size={16} />
                  )}

                  Search Amenities
                </button>

              </div>
            )}

          </div>
        </div>
      )}

      {/* MAP */}

      {mapError ? (
        <div className={`
          flex ${heightClassName}
          items-center justify-center bg-gray-50 p-6
        `}>

          <div className="
            max-w-lg rounded-2xl
            border border-amber-200
            bg-amber-50 p-6 text-center
          ">

            <MapPin
              size={30}
              className="mx-auto mb-3 text-amber-600"
            />

            <h3 className="font-bold text-amber-900">
              Interactive map temporarily unavailable
            </h3>

            <p className="
              mt-2 text-sm leading-6
              text-amber-800
            ">
              {mapError}
            </p>

            <button
              type="button"
              onClick={() => {
                setMapError("");
                initializationRef.current = false;
                setMapReady(false);
                window.location.reload();
              }}
              className="
                mt-4 inline-flex items-center
                gap-2 rounded-xl bg-[#00366c]
                px-5 py-3 text-sm font-bold
                text-white transition hover:bg-[#0b4d91]
              "
            >
              <RefreshCw size={15} />
              Refresh map
            </button>

          </div>

        </div>
      ) : (
        <div className={`
          relative w-full ${heightClassName}
        `}>

          <div
            ref={mapContainerRef}
            className="h-full w-full"
          />

          {!mapReady && (
            <div className="
              absolute inset-0 z-10
              flex items-center justify-center
              bg-gray-50/90 backdrop-blur-sm
            ">
              <div className="
                rounded-2xl bg-white
                px-6 py-5 text-center shadow-lg
              ">
                <Loader2
                  size={30}
                  className="
                    mx-auto mb-3 animate-spin
                    text-[#00366c]
                  "
                />

                <p className="
                  text-sm font-bold text-gray-800
                ">
                  Preparing property map...
                </p>

                <p className="
                  mt-1 text-xs text-gray-500
                ">
                  Connecting to DomyHeritage locations
                </p>
              </div>
            </div>
          )}

          {/* MAP LOADING INDICATOR */}

          {isLoading && mapReady && (
            <div className="
              absolute right-3 top-3
              z-10 flex items-center gap-2
              rounded-full bg-white
              px-4 py-2 text-xs font-semibold
              text-gray-700 shadow-lg
            ">
              <Loader2
                size={14}
                className="animate-spin text-[#00366c]"
              />
              Updating map...
            </div>
          )}

          {/* USER LOCATION INDICATOR */}

          {effectiveUserLocation && mapReady && (
            <div className="
              absolute bottom-3 left-3
              z-10 flex items-center gap-2
              rounded-full bg-white
              px-3 py-2 text-xs font-semibold
              text-gray-700 shadow-lg
            ">
              <span className="
                relative flex h-3 w-3
                items-center justify-center
              ">
                <span className="
                  absolute h-3 w-3
                  animate-ping rounded-full
                  bg-blue-500/40
                " />

                <span className="
                  relative h-2.5 w-2.5
                  rounded-full bg-blue-600
                  ring-2 ring-white
                " />
              </span>

              My Location
            </div>
          )}

          {/* MAP ACTIONS */}

          {mapReady && (
            <div className="
              absolute bottom-3 right-3
              z-10 flex flex-col gap-2
            ">

              <button
                type="button"
                title="Center map on properties"
                onClick={centerOnProperties}
                className="
                  flex h-10 w-10
                  items-center justify-center
                  rounded-xl bg-white
                  text-[#00366c] shadow-lg
                  transition hover:bg-gray-50
                "
              >
                <Navigation size={18} />
              </button>

              <button
                type="button"
                title="Refresh map results"
                onClick={refreshMapSearch}
                className="
                  flex h-10 w-10
                  items-center justify-center
                  rounded-xl bg-white
                  text-[#00366c] shadow-lg
                  transition hover:bg-gray-50
                "
              >
                <RefreshCw size={17} />
              </button>

            </div>
          )}

        </div>
      )}

      {/* FRIENDLY ERROR MESSAGE */}

      {displayedError && (
        <div className="
          border-t border-amber-100
          bg-amber-50 px-4 py-3
        ">

          <div className="
            flex flex-col gap-2
            sm:flex-row sm:items-center
            sm:justify-between
          ">

            <div className="flex items-start gap-2">
              <MapPin
                size={17}
                className="mt-0.5 shrink-0 text-amber-700"
              />

              <p className="
                text-sm leading-6 text-amber-900
              ">
                {displayedError}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setSearchError("");

                if (onRequestLocation) {
                  void onRequestLocation();
                } else {
                  locateUser();
                }
              }}
              className="
                shrink-0 text-left text-xs
                font-bold text-amber-900
                underline hover:text-amber-700
              "
            >
              Try again / Update location
            </button>

          </div>

        </div>
      )}

      {/* EMPTY RESULTS */}

      {emptyMessage && !displayedError && (
        <div className="
          border-t border-gray-100
          bg-gray-50 px-4 py-4
        ">

          <div className="
            flex flex-col gap-2
            sm:flex-row sm:items-center
            sm:justify-between
          ">

            <p className="text-sm text-gray-600">
              {emptyMessage}
            </p>

            <button
              type="button"
              onClick={refreshMapSearch}
              className="
                flex shrink-0 items-center
                gap-2 text-xs font-bold
                text-[#00366c] hover:underline
              "
            >
              <RefreshCw size={14} />
              Try again
            </button>

          </div>

        </div>
      )}

      {/* PROPERTY RESULTS */}

      {activeTab === "properties" && (
        <div className="border-t border-gray-100">

          <div className="
            flex flex-col gap-2
            border-b border-gray-100
            px-4 py-3 sm:flex-row
            sm:items-center sm:justify-between
          ">

            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Properties in this area
              </h3>

              <p className="mt-1 text-xs text-gray-500">
                {totalProperties || remoteProperties.length} listings found
                {selectedLocation
                  ? ` around ${selectedLocation}`
                  : ""}
              </p>
            </div>

            <select
              value={mapSort}
              onChange={(event) =>
                handleSortChange(event.target.value)
              }
              className="
                h-9 rounded-lg border
                border-gray-200 bg-white
                px-3 text-xs font-semibold
                text-gray-700 outline-none
              "
            >
              <option value="distance">Nearest first</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="price_asc">Lowest price</option>
              <option value="price_desc">Highest price</option>
            </select>

          </div>

          {loadingProperties && (
            <div className="
              flex items-center justify-center
              gap-2 py-5 text-xs text-gray-500
            ">
              <Loader2
                size={16}
                className="animate-spin text-[#00366c]"
              />
              Loading property listings...
            </div>
          )}

          {!loadingProperties && remoteProperties.length > 0 && (
            <div className="
              grid grid-cols-1 gap-3
              p-4 sm:grid-cols-2
              lg:grid-cols-3
            ">

              {remoteProperties.map((property) => (
                <article
                  key={property.id}
                  className="
                    overflow-hidden rounded-xl
                    border border-gray-200
                    bg-white transition
                    hover:border-[#00366c]/40
                    hover:shadow-md
                  "
                >

                  <div className="
                    relative h-40 overflow-hidden
                    bg-gray-100
                  ">

                    {property.image ? (
                      <img
                        src={property.image}
                        alt={property.name}
                        loading="lazy"
                        className="
                          h-full w-full
                          object-cover transition
                          duration-300 hover:scale-105
                        "
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      <div className="
                        flex h-full items-center
                        justify-center text-xs
                        text-gray-400
                      ">
                        Image unavailable
                      </div>
                    )}

                    {property.verified && (
                      <span className="
                        absolute left-2 top-2
                        rounded-full bg-[#00366c]
                        px-2 py-1 text-[10px]
                        font-bold text-white
                      ">
                        VERIFIED
                      </span>
                    )}

                    {property.distance_km !== undefined && (
                      <span className="
                        absolute bottom-2 right-2
                        rounded-full bg-white/95
                        px-2 py-1 text-[10px]
                        font-bold text-[#00366c]
                      ">
                        {property.distance_km.toFixed(1)} km away
                      </span>
                    )}

                  </div>

                  <div className="p-3">

                    <h4 className="
                      line-clamp-1 text-sm
                      font-bold text-gray-900
                    ">
                      {property.name}
                    </h4>

                    <p className="
                      mt-1 line-clamp-1
                      text-xs text-gray-500
                    ">
                      {property.location || property.address || "Location unavailable"}
                    </p>

                    <p className="
                      mt-2 text-base
                      font-extrabold text-[#00366c]
                    ">
                      {formatMoney(
                        property.price,
                        property.currency
                      )}
                    </p>

                    <div className="
                      mt-2 flex flex-wrap
                      items-center gap-3
                      text-[11px] text-gray-500
                    ">
                      {property.bedrooms ? (
                        <span>
                          {property.bedrooms} beds
                        </span>
                      ) : null}

                      {property.bathrooms ? (
                        <span>
                          {property.bathrooms} baths
                        </span>
                      ) : null}

                      <span>
                        {property.type}
                      </span>
                    </div>

                    <a
                      href={
                        property.detailsUrl ||
                        `/property-details/${encodeURIComponent(property.id)}`
                      }
                      className="
                        mt-3 flex w-full
                        items-center justify-center
                        rounded-lg bg-[#00366c]
                        px-3 py-2.5 text-xs
                        font-bold text-white
                        transition hover:bg-[#0b4d91]
                      "
                    >
                      View Property
                    </a>

                  </div>

                </article>
              ))}

            </div>
          )}

          {/* PAGINATION */}

          {totalPages > 1 && (
            <div className="
              flex items-center justify-center
              gap-3 border-t border-gray-100
              px-4 py-4
            ">

              <button
                type="button"
                disabled={page <= 1 || loadingProperties}
                onClick={() => handlePageChange(page - 1)}
                className="
                  flex h-9 items-center gap-1
                  rounded-lg border border-gray-200
                  px-3 text-xs font-semibold
                  text-gray-700 transition
                  hover:bg-gray-50 disabled:opacity-40
                "
              >
                <ChevronLeft size={15} />
                Previous
              </button>

              <span className="text-xs font-semibold text-gray-600">
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                disabled={
                  page >= totalPages ||
                  loadingProperties
                }
                onClick={() => handlePageChange(page + 1)}
                className="
                  flex h-9 items-center gap-1
                  rounded-lg border border-gray-200
                  px-3 text-xs font-semibold
                  text-gray-700 transition
                  hover:bg-gray-50 disabled:opacity-40
                "
              >
                Next
                <ChevronRight size={15} />
              </button>

            </div>
          )}

        </div>
      )}

      {/* AMENITIES RESULTS */}

      {activeTab === "amenities" && nearbyEnabled && (
        <div className="
          border-t border-gray-100
          px-4 py-4
        ">

          <div className="
            flex items-center justify-between
            gap-3
          ">

            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Nearby amenities
              </h3>

              <p className="mt-1 text-xs text-gray-500">
                Explore facilities around your selected location.
              </p>
            </div>

            <span className="
              rounded-full bg-amber-50
              px-3 py-1.5 text-xs
              font-bold text-amber-800
            ">
              {googlePlaceCount} found
            </span>

          </div>

          <div className="
            mt-4 grid grid-cols-2
            gap-3 sm:grid-cols-4
          ">

            {[
              {
                label: "Schools",
                value: "school",
                Icon: School,
              },
              {
                label: "Hospitals",
                value: "hospital",
                Icon: Hospital,
              },
              {
                label: "Shopping",
                value: "shopping",
                Icon: ShoppingBag,
              },
              {
                label: "Restaurants",
                value: "restaurant",
                Icon: Coffee,
              },
            ].map(({ label, value, Icon }) => (
              <button
                type="button"
                key={value}
                onClick={() => {
                  setAmenityType(value);

                  void searchAmenities(
                    value,
                    radius
                  );
                }}
                className={`
                  flex items-center gap-2
                  rounded-xl border p-3
                  text-left text-xs font-semibold
                  transition
                  ${
                    amenityType === value
                      ? "border-[#00366c] bg-[#00366c]/5 text-[#00366c]"
                      : "border-gray-200 bg-white text-gray-600 hover:border-[#00366c]"
                  }
                `}
              >
                <Icon size={17} />
                {label}
              </button>
            ))}

          </div>

        </div>
      )}

      {/* MAP FOOTER */}

      <div className="
        flex flex-col gap-2
        border-t border-gray-100
        bg-gray-50 px-4 py-3
        sm:flex-row sm:items-center
        sm:justify-between
      ">

        <p className="text-[11px] leading-5 text-gray-500">
          {worldwide
            ? "Worldwide property search is enabled."
            : `Showing results for ${selectedCountry}.`}
          {" "}
          Move the map to explore properties in another area.
        </p>

        <button
          type="button"
          onClick={refreshMapSearch}
          disabled={!mapReady || isLoading}
          className="
            flex items-center gap-2
            text-xs font-bold
            text-[#00366c] transition
            hover:text-[#0b4d91]
            disabled:opacity-40
          "
        >
          {isLoading ? (
            <Loader2
              size={14}
              className="animate-spin"
            />
          ) : (
            <RefreshCw size={14} />
          )}

          Refresh results
        </button>

      </div>

    </section>
  );
}
