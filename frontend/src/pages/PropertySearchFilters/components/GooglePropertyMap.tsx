import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import GoogleMap, {
  type GoogleMapProperty,
  type GoogleMapUserLocation,
} from "../../../components/GoogleMaps/GoogleMap";

import {
  searchLocationAutocomplete,
  searchNearbyProperties,
  searchPropertiesInBounds,
  type InternationalMapProperty,
  type LocationSuggestion,
} from "../../../services/property/internationalPropertyMap";

interface PropertySearchMapProperty extends GoogleMapProperty {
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
  latitude?: number;
  longitude?: number;
}

interface GooglePropertyMapProps {
  properties: PropertySearchMapProperty[];
  userLocation?: GoogleMapUserLocation | null;
  locationLoading?: boolean;
  locationError?: string;
  onRequestLocation?: () => void | Promise<void>;
  onPropertiesChange?: (
    properties: InternationalMapProperty[]
  ) => void;
}

const COUNTRIES = [
  { code: "NG", name: "Nigeria", currency: "NGN" },
  { code: "GB", name: "United Kingdom", currency: "GBP" },
  { code: "US", name: "United States", currency: "USD" },
  { code: "CA", name: "Canada", currency: "CAD" },
  { code: "GH", name: "Ghana", currency: "GHS" },
  { code: "ZA", name: "South Africa", currency: "ZAR" },
  { code: "KE", name: "Kenya", currency: "KES" },
  { code: "UG", name: "Uganda", currency: "UGX" },
  { code: "TZ", name: "Tanzania", currency: "TZS" },
  { code: "RW", name: "Rwanda", currency: "RWF" },
  { code: "EG", name: "Egypt", currency: "EGP" },
  { code: "AE", name: "United Arab Emirates", currency: "AED" },
  { code: "SA", name: "Saudi Arabia", currency: "SAR" },
  { code: "QA", name: "Qatar", currency: "QAR" },
  { code: "IN", name: "India", currency: "INR" },
  { code: "PK", name: "Pakistan", currency: "PKR" },
  { code: "SG", name: "Singapore", currency: "SGD" },
  { code: "MY", name: "Malaysia", currency: "MYR" },
  { code: "AU", name: "Australia", currency: "AUD" },
  { code: "NZ", name: "New Zealand", currency: "NZD" },
  { code: "IE", name: "Ireland", currency: "EUR" },
  { code: "FR", name: "France", currency: "EUR" },
  { code: "DE", name: "Germany", currency: "EUR" },
  { code: "ES", name: "Spain", currency: "EUR" },
  { code: "IT", name: "Italy", currency: "EUR" },
  { code: "NL", name: "Netherlands", currency: "EUR" },
  { code: "PT", name: "Portugal", currency: "EUR" },
  { code: "BE", name: "Belgium", currency: "EUR" },
  { code: "CH", name: "Switzerland", currency: "CHF" },
  { code: "SE", name: "Sweden", currency: "SEK" },
  { code: "NO", name: "Norway", currency: "NOK" },
  { code: "DK", name: "Denmark", currency: "DKK" },
  { code: "PL", name: "Poland", currency: "PLN" },
  { code: "TR", name: "Türkiye", currency: "TRY" },
  { code: "JP", name: "Japan", currency: "JPY" },
  { code: "KR", name: "South Korea", currency: "KRW" },
  { code: "CN", name: "China", currency: "CNY" },
  { code: "HK", name: "Hong Kong", currency: "HKD" },
  { code: "ID", name: "Indonesia", currency: "IDR" },
  { code: "TH", name: "Thailand", currency: "THB" },
  { code: "PH", name: "Philippines", currency: "PHP" },
  { code: "BR", name: "Brazil", currency: "BRL" },
  { code: "MX", name: "Mexico", currency: "MXN" },
  { code: "AR", name: "Argentina", currency: "ARS" },
  { code: "CL", name: "Chile", currency: "CLP" },
  { code: "CO", name: "Colombia", currency: "COP" },
];

function isValidCoordinatePair(
  latitude: unknown,
  longitude: unknown
): latitude is number {
  return (
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    typeof longitude === "number" &&
    Number.isFinite(longitude) &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function mergeMapProperties(
  original: PropertySearchMapProperty[],
  searched: PropertySearchMapProperty[],
): PropertySearchMapProperty[] {
  const merged = new Map<string, PropertySearchMapProperty>();

  const keyFor = (
    property: PropertySearchMapProperty,
    index: number,
  ): string => {
    if (property.id !== undefined && property.id !== null && String(property.id)) {
      return `id:${String(property.id)}`;
    }

    return `fallback:${property.latitude ?? ""}:${property.longitude ?? ""}:${property.address ?? ""}:${index}`;
  };

  // Preserve DomyHeritage data when the same listing occurs in both sources.
  original.forEach((property, index) => {
    merged.set(keyFor(property, index), property);
  });

  searched.forEach((property, index) => {
    const key = keyFor(property, index);
    if (!merged.has(key)) merged.set(key, property);
  });

  return Array.from(merged.values());
}

function toGoogleProperty(
  property: InternationalMapProperty
): PropertySearchMapProperty {
  return {
    id: property.id,
    name: property.name,
    location: property.location,
    address: property.address,
    type: property.type,
    price: property.price,
    currency: property.currency,
    image: property.image,
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms,
    rating: property.rating,
    verified: property.verified,
    ...(isValidCoordinatePair(
      property.latitude,
      property.longitude
    )
      ? {
          latitude: property.latitude,
          longitude: property.longitude,
        }
      : {}),
  };
}

export default function GooglePropertyMap({
  properties: initialProperties,
  userLocation,
  locationLoading = false,
  locationError,
  onRequestLocation,
  onPropertiesChange,
}: GooglePropertyMapProps) {
  const [countryCode, setCountryCode] = useState("NG");
  const [worldwide, setWorldwide] = useState(true);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [selectedPlace, setSelectedPlace] =
    useState<LocationSuggestion | null>(null);
  const [selectedMapCenter, setSelectedMapCenter] =
    useState<{ lat: number; lng: number } | null>(null);
  const [mapProperties, setMapProperties] = useState<PropertySearchMapProperty[]>([]);

  const onPropertiesChangeRef = useRef(onPropertiesChange);

  useEffect(() => {
    onPropertiesChangeRef.current = onPropertiesChange;
  }, [onPropertiesChange]);
  const [searchingSuggestions, setSearchingSuggestions] =
    useState(false);
  const [searchingProperties, setSearchingProperties] =
    useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [radiusKm, setRadiusKm] = useState(5);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const mapRef = useRef<any>(null);
  const boundsListenerRef = useRef<any>(null);
  const boundsTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const autocompleteControllerRef = useRef<AbortController | null>(null);
  const latestSearchRef = useRef(0);
  const lastBoundsSearchKeyRef = useRef("");
  const selectedPlaceRef = useRef<LocationSuggestion | null>(null);
  const countryRef = useRef("NG");
  const worldwideRef = useRef(true);
  const radiusRef = useRef(5);
  const pageRef = useRef(1);
  const boundsSearchEnabledRef = useRef(false);

  useEffect(() => {
    countryRef.current = countryCode;
  }, [countryCode]);

  useEffect(() => {
    worldwideRef.current = worldwide;
  }, [worldwide]);

  useEffect(() => {
    radiusRef.current = radiusKm;
  }, [radiusKm]);

  useEffect(() => {
    pageRef.current = page;
  }, [page]);

  useEffect(() => {
    selectedPlaceRef.current = selectedPlace;
  }, [selectedPlace]);

useEffect(() => {
    const trimmed = query.trim();

    autocompleteControllerRef.current?.abort();
    setSuggestions([]);

    if (trimmed.length < 2) {
      setSearchingSuggestions(false);
      return;
    }

    const controller = new AbortController();
    autocompleteControllerRef.current = controller;

    const timer = setTimeout(async () => {
      setSearchingSuggestions(true);

      try {
        let results: LocationSuggestion[] = [];

        // Primary: DomyHeritage location autocomplete.
        try {
          results = await searchLocationAutocomplete(
            trimmed,
            {
              country_code: countryCode,
              worldwide,
            },
            controller.signal
          );
        } catch (error) {
          if (controller.signal.aborted) return;
          console.warn(
            "DomyHeritage location autocomplete failed; trying Google Places.",
            error
          );
        }

        if (controller.signal.aborted) return;

        // Fallback: Google Places when the backend fails or returns no results.
        if (results.length === 0) {
          const AutocompleteService =
            window.google?.maps?.places?.AutocompleteService;

          if (!AutocompleteService) {
            throw new Error(
              "Google Places Autocomplete is unavailable."
            );
          }

          const service = new AutocompleteService();

          const predictions: any[] = await new Promise(
            (resolve, reject) => {
              service.getPlacePredictions(
                {
                  input: trimmed,
                  ...(!worldwide
                    ? {
                        componentRestrictions: {
                          country: countryCode.toLowerCase(),
                        },
                      }
                    : {}),
                },
                (items: any[] | null, status: string) => {
                  if (controller.signal.aborted) {
                    resolve([]);
                    return;
                  }

                  const placesStatus =
                    window.google?.maps?.places?.PlacesServiceStatus;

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

          results = predictions
            .map(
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
            )
            .filter(
              (suggestion) =>
                suggestion.place_id !== "" &&
                suggestion.description !== ""
            );
        }

        if (controller.signal.aborted) return;

        setSuggestions(results);
        setError("");
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Location autocomplete failed:", error);
          setSuggestions([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchingSuggestions(false);
        }
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, countryCode, worldwide]);

  const loadBounds = useCallback(
    async (map: any, requestedPage = 1) => {
      if (!map || !boundsSearchEnabledRef.current) return;

      const bounds = map.getBounds?.();
      if (!bounds) return;

      const northEast = bounds.getNorthEast?.();
      const southWest = bounds.getSouthWest?.();

      if (!northEast || !southWest) return;

      const coordinates = {
        ne_lat: northEast.lat(),
        ne_lng: northEast.lng(),
        sw_lat: southWest.lat(),
        sw_lng: southWest.lng(),
      };

      // Avoid fetching the same viewport repeatedly when Google Maps
      // emits multiple idle events without a meaningful map movement.
      const boundsKey = [
        countryRef.current,
        worldwideRef.current ? "worldwide" : "country",
        coordinates.ne_lat.toFixed(5),
        coordinates.ne_lng.toFixed(5),
        coordinates.sw_lat.toFixed(5),
        coordinates.sw_lng.toFixed(5),
        requestedPage,
      ].join(":");

      if (lastBoundsSearchKeyRef.current === boundsKey) return;

      lastBoundsSearchKeyRef.current = boundsKey;
      const searchId = ++latestSearchRef.current;
      setSearchingProperties(true);

      try {
        const result = await searchPropertiesInBounds(
          coordinates,
          {
            country_code: countryRef.current,
            worldwide: worldwideRef.current,
            page: requestedPage,
            limit: 50,
          }
        );

        if (searchId !== latestSearchRef.current) return;

        setMapProperties(result.properties.map(toGoogleProperty));
      onPropertiesChangeRef.current?.(result.properties);
        setPage(result.meta?.page ?? requestedPage);
        setTotalPages(Math.max(1, result.meta?.total_pages ?? 1));
        setNotice(
          result.properties.length
            ? `${result.properties.length} properties in this map area`
            : "No properties found in this map area. Try moving the map or changing the country."
        );
        setError("");
      } catch (caught) {
        if (searchId !== latestSearchRef.current) return;

        if (lastBoundsSearchKeyRef.current === boundsKey) {
          lastBoundsSearchKeyRef.current = "";
        }

        setError(
          caught instanceof Error
            ? caught.message
            : "Unable to load properties for this map area."
        );
      } finally {
        if (searchId === latestSearchRef.current) {
          setSearchingProperties(false);
        }
      }
    },
    []
  );

  const handleMapReady = useCallback(
    (map: any) => {
      mapRef.current = map;

      if (boundsListenerRef.current) {
        boundsListenerRef.current.remove?.();
        boundsListenerRef.current = null;
      }

      boundsListenerRef.current = map.addListener(
        "idle",
        () => {
          if (!boundsSearchEnabledRef.current) return;

          if (boundsTimerRef.current) {
            clearTimeout(boundsTimerRef.current);
          }

          boundsTimerRef.current = setTimeout(() => {
            if (selectedPlaceRef.current) {
              return;
            }

            void loadBounds(map, pageRef.current);
          }, 300);
        }
      );
    },
    [loadBounds]
  );

  useEffect(() => {
    return () => {
      autocompleteControllerRef.current?.abort();

      if (boundsTimerRef.current) {
        clearTimeout(boundsTimerRef.current);
      }

      boundsListenerRef.current?.remove?.();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (selectedPlace) return;

    boundsSearchEnabledRef.current = true;
    void loadBounds(map, 1);
  }, [countryCode, worldwide, loadBounds, selectedPlace]);

  const handleSelectSuggestion = async (
    suggestion: LocationSuggestion
  ) => {
    setSelectedPlace(suggestion);
    selectedPlaceRef.current = suggestion;
    setQuery(suggestion.description);
    setSuggestions([]);
    setError("");
    setNotice("");
    setPage(1);
    pageRef.current = 1;
    boundsSearchEnabledRef.current = false;

    // Resolve the selected place and center the map on that exact location.
    // Do not fit the map to the entire country.
    const applySelectedCoordinates = (
      coordinates: { lat: number; lng: number },
    ) => {
      setSelectedMapCenter(coordinates);

      const currentMap = mapRef.current;
      if (currentMap) {
        currentMap.panTo(coordinates);
        currentMap.setZoom(12);
      }
    };

    if (
      typeof suggestion.latitude === "number" &&
      Number.isFinite(suggestion.latitude) &&
      typeof suggestion.longitude === "number" &&
      Number.isFinite(suggestion.longitude)
    ) {
      applySelectedCoordinates({
        lat: suggestion.latitude,
        lng: suggestion.longitude,
      });
    } else if (window.google?.maps?.Geocoder) {
      const geocoder = new window.google.maps.Geocoder();

      geocoder.geocode(
        { placeId: suggestion.place_id },
        (
          results: google.maps.GeocoderResult[] | null,
          status: google.maps.GeocoderStatus,
        ) => {
          const selectedResult = results?.[0];
          const selectedLocation = selectedResult?.geometry?.location;

          if (status !== "OK" || !selectedLocation) {
            setError(
              `Unable to locate "${suggestion.description}" on the map.`
            );
            return;
          }

          applySelectedCoordinates({
            lat: selectedLocation.lat(),
            lng: selectedLocation.lng(),
          });
        },
      );
    }

    try {
      setSearchingProperties(true);

      const result = await searchNearbyProperties(
        suggestion.place_id,
        {
          country_code: countryCode,
          worldwide,
          radius_km: radiusKm,
          page: 1,
          limit: 10,
          map_sort: "distance",
        }
      );

      setMapProperties(result.properties.map(toGoogleProperty));
      onPropertiesChangeRef.current?.(result.properties);
      setPage(result.meta?.page ?? 1);
      setTotalPages(Math.max(1, result.meta?.total_pages ?? 1));
      setNotice(
        result.center?.formatted_address ||
          (result.properties.length > 0
            ? `${result.properties.length} properties near ${suggestion.description}`
            : `No properties found near ${suggestion.description}. Showing the selected country or area on the map.`)
      );

      setError("");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to search properties near this location."
      );
    } finally {
      setSearchingProperties(false);
    }
  };

  const handleClearLocation = () => {
    setQuery("");
    setSelectedPlace(null);
    selectedPlaceRef.current = null;
    setSelectedMapCenter(null);
    setSuggestions([]);
    setPage(1);
    pageRef.current = 1;
    setError("");
    setNotice("");

    const map = mapRef.current;
    if (map) {
      boundsSearchEnabledRef.current = true;
      void loadBounds(map, 1);
    }
  };

  const handleNearbyPage = async (nextPage: number) => {
    if (!selectedPlace) return;

    try {
      setSearchingProperties(true);
      setError("");

      const result = await searchNearbyProperties(
        selectedPlace.place_id,
        {
          country_code: countryCode,
          worldwide,
          radius_km: radiusKm,
          page: nextPage,
          limit: 10,
          map_sort: "distance",
        }
      );

      setMapProperties(result.properties.map(toGoogleProperty));
      onPropertiesChangeRef.current?.(result.properties);
      setPage(result.meta?.page ?? nextPage);
      pageRef.current = result.meta?.page ?? nextPage;
      setTotalPages(Math.max(1, result.meta?.total_pages ?? 1));
      setNotice(
        `${result.properties.length} properties near ${selectedPlace.description}`
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to load the next page of properties."
      );
    } finally {
      setSearchingProperties(false);
    }
  };

  const handleRadiusChange = async (value: number) => {
    setRadiusKm(value);

    if (!selectedPlace) return;

    try {
      setSearchingProperties(true);
      setError("");

      const result = await searchNearbyProperties(
        selectedPlace.place_id,
        {
          country_code: countryCode,
          worldwide,
          radius_km: value,
          page: 1,
          limit: 10,
          map_sort: "distance",
        }
      );

      setMapProperties(result.properties.map(toGoogleProperty));
      onPropertiesChangeRef.current?.(result.properties);
      setPage(1);
      pageRef.current = 1;
      setTotalPages(Math.max(1, result.meta?.total_pages ?? 1));
      setNotice(
        `${result.properties.length} properties within ${value} km`
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to update the search radius."
      );
    } finally {
      setSearchingProperties(false);
    }
  };

  const handleCountryChange = (nextCountry: string) => {
    latestSearchRef.current += 1;
    lastBoundsSearchKeyRef.current = "";
    setSearchingProperties(false);
    setWorldwide(false);
    setCountryCode(nextCountry);
    setQuery("");
    setSelectedPlace(null);
    setSelectedMapCenter(null);
    selectedPlaceRef.current = null;
    setSuggestions([]);
    setPage(1);
    pageRef.current = 1;
    setError("");
    setNotice("");
    boundsSearchEnabledRef.current = true;
  };

  const handleWorldwideChange = (enabled: boolean) => {
    latestSearchRef.current += 1;
    lastBoundsSearchKeyRef.current = "";
    setSearchingProperties(false);
    setWorldwide(enabled);

    if (enabled) {
      const globalCenter = { lat: 20, lng: 0 };
      setSelectedMapCenter(globalCenter);
      mapRef.current?.setCenter(globalCenter);
      mapRef.current?.setZoom(2);
    } else {
      setSelectedMapCenter(null);
    }

    setQuery("");
    setSelectedPlace(null);
    setSelectedMapCenter(null);
    selectedPlaceRef.current = null;
    setSuggestions([]);
    setPage(1);
    pageRef.current = 1;
    setError("");
    setNotice("");
    boundsSearchEnabledRef.current = true;
  };

  return (
    <section className="w-full space-y-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              International property search
            </h3>
            <p className="text-sm text-slate-500">
              Search by country or location to find nearby listings.
            </p>
          </div>

          {searchingProperties && (
            <span
              className="text-sm text-blue-700"
              role="status"
              aria-live="polite"
            >
              Searching properties…
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(180px,0.8fr)_minmax(220px,1.5fr)_auto]">
          <label className="block text-sm font-medium text-slate-700">
            Country
            <select
              value={countryCode}
              onChange={(event) =>
                handleCountryChange(event.target.value)
              }
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
            >
              {COUNTRIES.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name} ({country.code})
                </option>
              ))}
            </select>
          </label>

          <div className="relative">
            <label
              htmlFor="domy-international-location"
              className="block text-sm font-medium text-slate-700"
            >
              Location
            </label>
            <input
              id="domy-international-location"
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSelectedPlace(null);
                selectedPlaceRef.current = null;
                setNotice("");
              }}
              placeholder={
                worldwide
                  ? "Search anywhere in the world"
                  : "Enter a city or area"
              }
              autoComplete="off"
              className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
            />

            {!selectedPlace && !query.trim() && (
              <div className="mt-2 rounded-xl border border-blue-100 bg-blue-50 px-3 py-2.5">
                <p className="text-xs font-semibold text-blue-900">
                  Find properties anywhere
                </p>
                <p className="mt-1 text-xs leading-relaxed text-blue-800">
                  Enter a city, neighbourhood, landmark or full address.
                  Choose a suggested location to discover available
                  properties nearby.
                </p>
              </div>
            )}

            {query.trim().length >= 2 &&
              !searchingSuggestions &&
              suggestions.length === 0 &&
              !selectedPlace && (
                <p className="mt-2 text-xs text-slate-500">
                  No locations to show yet. Try another city, area or
                  landmark.
                </p>
              )}

            {searchingSuggestions && (
              <p className="mt-1 text-xs text-slate-500">
                Finding locations…
              </p>
            )}

            {suggestions.length > 0 && (
              <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                {suggestions.map((suggestion) => (
                  <li key={suggestion.place_id}>
                    <button
                      type="button"
                      onClick={() =>
                        void handleSelectSuggestion(suggestion)
                      }
                      className="w-full px-3 py-2.5 text-left hover:bg-blue-50 focus:bg-blue-50 focus:outline-none"
                    >
                      <span className="block text-sm font-medium text-slate-900">
                        {suggestion.main_text || suggestion.description}
                      </span>
                      {suggestion.secondary_text && (
                        <span className="block text-xs text-slate-500">
                          {suggestion.secondary_text}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={handleClearLocation}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Clear location
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={worldwide}
              onChange={(event) =>
                handleWorldwideChange(event.target.checked)
              }
              className="h-4 w-4 rounded border-slate-300 accent-blue-800"
            />
            Search worldwide
          </label>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            Search radius
            <select
              value={radiusKm}
              onChange={(event) =>
                void handleRadiusChange(Number(event.target.value))
              }
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5"
            >
              {[1, 5, 10, 25, 50, 100, 200].map((radius) => (
                <option key={radius} value={radius}>
                  {radius} km
                </option>
              ))}
            </select>
          </label>

          {selectedPlace && (
            <button
              type="button"
              onClick={() => void handleNearbyPage(page + 1)}
              disabled={searchingProperties || page >= totalPages}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next results
            </button>
          )}
        </div>

        {query.trim().length === 1 && (
          <p className="mt-2 text-xs text-slate-500">
            Enter at least 2 characters to search locations.
          </p>
        )}

        {notice && (
          <p
            className="mt-3 text-sm text-slate-600"
            role="status"
            aria-live="polite"
          >
            {notice}
          </p>
        )}

        {error && (
          <div
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            role="alert"
          >
            {error}
          </div>
        )}
      </div>

      <GoogleMap
        properties={mergeMapProperties(initialProperties, mapProperties)}
        center={
          selectedMapCenter ??
          (worldwide ? { lat: 20, lng: 0 } : undefined)
        }
        zoom={worldwide && !selectedPlace ? 2 : undefined}
        countryCode={countryCode}
        worldwide={worldwide}
        userLocation={userLocation}
        locationLoading={locationLoading}
        locationError={locationError}
        onRequestLocation={onRequestLocation}
        title="Nearby Locations & Property Listings"
        description="Property listings and location searches are retrieved from the DomyHeritage backend."
        enableNearbySearch
        enableAutomaticLocation={false}
        showControls
        showCounts
        fitPropertiesOnLoad={false}
        enableBoundsSearch={false}
        hideHeader
        searchNearbyOnLoad
        heightClassName="h-[620px] sm:h-[720px] lg:h-[780px]"
        onMapReady={handleMapReady}
      />
    </section>
  );
}
