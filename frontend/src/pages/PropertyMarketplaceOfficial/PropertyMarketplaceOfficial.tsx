import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ChevronDown,
  SlidersHorizontal,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import api from "../../services/api";

import GoogleMap from "../../components/GoogleMaps/GoogleMap";
import type {
  GoogleMapItem,
} from "../../components/GoogleMaps/types";

import MarketplaceHeader from "./components/MarketplaceHeader";
import MarketplaceSearch from "./components/MarketplaceSearch";
import MarketplaceFilters from "./components/MarketplaceFilters";
import MarketplaceSort from "./components/MarketplaceSort";
import PropertyMarketplaceGrid from "./components/PropertyMarketplaceGrid";
import MarketplaceSkeleton from "./components/MarketplaceSkeleton";
import MarketplaceEmptyState from "./components/MarketplaceEmptyState";
import MarketplaceErrorState from "./components/MarketplaceErrorState";
import MarketplaceMobileNav from "./components/MarketplaceMobileNav";

import type {
  FavoriteItem,
  FavoriteResponse,
  MarketplaceFilters as FilterState,
  MarketplaceProperty,
  MarketplaceSort as SortValue,
  NotificationItem,
  PropertyListResponse,
  UserProfile,
} from "./types";

const PAGE_LIMIT = 10;

const DEFAULT_FILTERS: FilterState = {
  city: "",
  state: "",
  category: "",
  property_type: "",
  min_price: "",
  max_price: "",
  bedrooms: "",
  bathrooms: "",
  is_verified: false,
  availability_status: "",
};

function getNumber(
  value: unknown,
): number | undefined {
  if (
    typeof value === "number" &&
    Number.isFinite(value)
  ) {
    return value;
  }

  if (
    typeof value === "string" &&
    value.trim() !== ""
  ) {
    const parsed = Number(
      value.trim(),
    );

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return undefined;
}

function getString(
  value: unknown,
): string | undefined {
  if (
    typeof value === "string" &&
    value.trim()
  ) {
    return value.trim();
  }

  if (
    typeof value === "number" &&
    Number.isFinite(value)
  ) {
    return String(value);
  }

  return undefined;
}

function getRecord(
  property: MarketplaceProperty,
): Record<string, unknown> {
  return property as unknown as Record<
    string,
    unknown
  >;
}

/**
 * Reads property coordinates from every supported
 * backend coordinate shape.
 *
 * Supported:
 * - latitude / longitude
 * - lat / lng
 * - lat / lon
 * - location_latitude / location_longitude
 * - location.latitude / location.longitude
 * - location.lat / location.lng
 * - coordinates.latitude / coordinates.longitude
 * - coordinates.lat / coordinates.lng
 */
function getPropertyCoordinates(
  property: MarketplaceProperty,
): {
  lat: number;
  lng: number;
} | undefined {
  const record = getRecord(property);

  const latitude =
    getNumber(record.latitude) ??
    getNumber(record.lat) ??
    getNumber(
      record.location_latitude,
    );

  const longitude =
    getNumber(record.longitude) ??
    getNumber(record.lng) ??
    getNumber(record.lon) ??
    getNumber(
      record.location_longitude,
    );

  if (
    latitude !== undefined &&
    longitude !== undefined &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  ) {
    return {
      lat: latitude,
      lng: longitude,
    };
  }

  const location =
    record.location;

  if (
    location &&
    typeof location === "object"
  ) {
    const locationRecord =
      location as Record<
        string,
        unknown
      >;

    const nestedLatitude =
      getNumber(
        locationRecord.latitude,
      ) ??
      getNumber(
        locationRecord.lat,
      );

    const nestedLongitude =
      getNumber(
        locationRecord.longitude,
      ) ??
      getNumber(
        locationRecord.lng,
      ) ??
      getNumber(
        locationRecord.lon,
      );

    if (
      nestedLatitude !== undefined &&
      nestedLongitude !== undefined &&
      nestedLatitude >= -90 &&
      nestedLatitude <= 90 &&
      nestedLongitude >= -180 &&
      nestedLongitude <= 180
    ) {
      return {
        lat: nestedLatitude,
        lng: nestedLongitude,
      };
    }
  }

  const coordinates =
    record.coordinates;

  if (
    coordinates &&
    typeof coordinates === "object"
  ) {
    const coordinateRecord =
      coordinates as Record<
        string,
        unknown
      >;

    const nestedLatitude =
      getNumber(
        coordinateRecord.latitude,
      ) ??
      getNumber(
        coordinateRecord.lat,
      );

    const nestedLongitude =
      getNumber(
        coordinateRecord.longitude,
      ) ??
      getNumber(
        coordinateRecord.lng,
      ) ??
      getNumber(
        coordinateRecord.lon,
      );

    if (
      nestedLatitude !== undefined &&
      nestedLongitude !== undefined &&
      nestedLatitude >= -90 &&
      nestedLatitude <= 90 &&
      nestedLongitude >= -180 &&
      nestedLongitude <= 180
    ) {
      return {
        lat: nestedLatitude,
        lng: nestedLongitude,
      };
    }
  }

  return undefined;
}

function getPropertyTitle(
  property: MarketplaceProperty,
): string {
  const record = getRecord(property);

  return (
    getString(record.property_title) ??
    getString(record.title) ??
    getString(record.name) ??
    getString(record.property_name) ??
    "Property"
  );
}

function getPropertyAddress(
  property: MarketplaceProperty,
): string {
  const record = getRecord(property);

  const location =
    record.location;

  if (
    location &&
    typeof location === "object"
  ) {
    const locationRecord =
      location as Record<
        string,
        unknown
      >;

    const locationText =
      getString(
        locationRecord.address,
      ) ??
      getString(
        locationRecord.formatted_address,
      ) ??
      getString(
        locationRecord.name,
      );

    if (locationText) {
      return locationText;
    }
  }

  return (
    getString(record.address) ??
    getString(record.full_address) ??
    getString(record.location_name) ??
    [
      getString(record.city),
      getString(record.state),
      getString(record.country),
    ]
      .filter(Boolean)
      .join(", ")
  );
}

function getPropertyImage(
  property: MarketplaceProperty,
): string | undefined {
  const record = getRecord(property);

  const directImage =
    getString(record.image) ??
    getString(record.image_url) ??
    getString(record.cover_image) ??
    getString(record.thumbnail);

  if (directImage) {
    return directImage;
  }

  const images =
    record.images;

  if (Array.isArray(images)) {
    const primaryImage =
      images.find((image) => {
        if (
          !image ||
          typeof image !== "object"
        ) {
          return false;
        }

        const imageRecord =
          image as Record<
            string,
            unknown
          >;

        return (
          imageRecord.is_primary ===
          true
        );
      });

    const orderedImages = [
      primaryImage,
      ...images.filter(
        (image) =>
          image !==
          primaryImage,
      ),
    ];

    for (const image of orderedImages) {
      if (
        typeof image ===
        "string"
      ) {
        return image;
      }

      if (
        image &&
        typeof image === "object"
      ) {
        const imageRecord =
          image as Record<
            string,
            unknown
          >;

        const imageUrl =
          getString(
            imageRecord.image_url,
          ) ??
          getString(
            imageRecord.url,
          ) ??
          getString(
            imageRecord.src,
          );

        if (imageUrl) {
          return imageUrl;
        }
      }
    }
  }

  return undefined;
}

function getPropertyPrice(
  property: MarketplaceProperty,
): number | string | undefined {
  const record = getRecord(property);

  return (
    record.price ??
    record.amount ??
    record.listing_price ??
    record.monthly_rent
  ) as
    | number
    | string
    | undefined;
}

function getPropertyCurrency(
  property: MarketplaceProperty,
): string {
  const record = getRecord(property);

  return (
    getString(record.currency) ??
    getString(
      record.price_currency,
    ) ??
    "NGN"
  );
}

function getPropertyType(
  property: MarketplaceProperty,
): string | undefined {
  const record = getRecord(property);

  return (
    getString(
      record.property_type,
    ) ??
    getString(record.type) ??
    getString(record.category)
  );
}

function getPropertyNumber(
  property: MarketplaceProperty,
  keys: string[],
): number | undefined {
  const record = getRecord(property);

  for (const key of keys) {
    const value = getNumber(
      record[key],
    );

    if (value !== undefined) {
      return value;
    }
  }

  return undefined;
}

function getPropertyVerified(
  property: MarketplaceProperty,
): boolean {
  const record = getRecord(property);

  return Boolean(
    record.is_verified ??
      record.verified ??
      record.verification_status ===
        "verified",
  );
}

function getPropertyRating(
  property: MarketplaceProperty,
): number | undefined {
  return getPropertyNumber(
    property,
    [
      "rating",
      "avg_rating",
      "average_rating",
      "review_rating",
    ],
  );
}

function getPropertyAttribution(
  property: MarketplaceProperty,
): string | undefined {
  const record = getRecord(property);

  return (
    getString(
      record.attribution,
    ) ??
    getString(
      record.promotion_attribution,
    ) ??
    getString(
      record.promoted_by,
    ) ??
    getString(
      record.sponsored_by,
    )
  );
}

/**
 * Exact normalized mapping used by the
 * GoogleMap component.
 *
 * MarketplaceProperty
 *        ↓
 * getPropertyCoordinates()
 * getPropertyImage()
 * getPropertyAddress()
 * getPropertyPrice()
 * getPropertyType()
 *        ↓
 * GoogleMapItem
 *        ↓
 * GoogleMap
 *
 * Properties without valid coordinates are
 * intentionally excluded from the map.
 */
function mapMarketplacePropertyToMapItem(
  property: MarketplaceProperty,
): GoogleMapItem | null {
  const coordinates =
    getPropertyCoordinates(
      property,
    );

  if (!coordinates) {
    return null;
  }

  const record =
    getRecord(property);

  const id = record.id;

  if (
    id === undefined ||
    id === null
  ) {
    return null;
  }

  return {
    id: String(id),

    title:
      getPropertyTitle(
        property,
      ),

    coordinates,

    address:
      getPropertyAddress(
        property,
      ),

    image:
      getPropertyImage(
        property,
      ),

    price:
      getPropertyPrice(
        property,
      ),

    currency:
      getPropertyCurrency(
        property,
      ),

    type:
      getPropertyType(
        property,
      ),

    bedrooms:
      getPropertyNumber(
        property,
        [
          "bedrooms",
          "beds",
        ],
      ),

    bathrooms:
      getPropertyNumber(
        property,
        [
          "bathrooms",
          "baths",
        ],
      ),

    rating:
      getPropertyRating(
        property,
      ),

    verified:
      getPropertyVerified(
        property,
      ),

    detailsUrl:
      `/properties/${encodeURIComponent(
        String(id),
      )}`,

    attribution:
      getPropertyAttribution(
        property,
      ),

    metadata: {
      property,
    },
  };
}

const PropertyMarketplaceOfficial =
  () => {
    const navigate =
      useNavigate();

    const [
      properties,
      setProperties,
    ] = useState<
      MarketplaceProperty[]
    >([]);

    const [search, setSearch] =
      useState("");

    const [
      filters,
      setFilters,
    ] = useState<FilterState>(
      DEFAULT_FILTERS,
    );

    const [sort, setSort] =
      useState<SortValue>(
        "newest",
      );

    const [page, setPage] =
      useState(1);

    const [
      totalPages,
      setTotalPages,
    ] = useState(1);

    const [total, setTotal] =
      useState(0);

    const [loading, setLoading] =
      useState(true);

    const [
      loadingMore,
      setLoadingMore,
    ] = useState(false);

    const [error, setError] =
      useState("");

    const [
      filtersOpen,
      setFiltersOpen,
    ] = useState(false);

    const [
      favorites,
      setFavorites,
    ] = useState<Set<string>>(
      new Set(),
    );

    const [
      favoriteLoadingIds,
      setFavoriteLoadingIds,
    ] = useState<Set<string>>(
      new Set(),
    );

    const [user, setUser] =
      useState<UserProfile | null>(
        null,
      );

    const [
      unreadNotifications,
      setUnreadNotifications,
    ] = useState(0);

    const [
      userLocation,
      setUserLocation,
    ] = useState<{
      latitude: number;
      longitude: number;
    } | null>(null);

    const [
      locationLoading,
      setLocationLoading,
    ] = useState(false);

    const [
      locationError,
      setLocationError,
    ] = useState("");

    const searchTimer =
      useRef<
        ReturnType<
          typeof setTimeout
        > | null
      >(null);

    const activeFilterCount =
      useMemo(() => {
        return Object.entries(
          filters,
        ).filter(
          ([key, value]) => {
            if (
              key ===
              "is_verified"
            ) {
              return (
                value === true
              );
            }

            return Boolean(value);
          },
        ).length;
      }, [filters]);

    const extractProperties = (
      response: PropertyListResponse,
    ): MarketplaceProperty[] => {
      if (
        Array.isArray(
          response.properties,
        )
      ) {
        return response.properties;
      }

      if (
        Array.isArray(
          response.items,
        )
      ) {
        return response.items;
      }

      if (
        Array.isArray(
          response.data,
        )
      ) {
        return response.data;
      }

      if (
        response.data &&
        typeof response.data ===
          "object"
      ) {
        if (
          Array.isArray(
            response.data.data,
          )
        ) {
          return response.data.data;
        }

        if (
          Array.isArray(
            response.data.properties,
          )
        ) {
          return response.data.properties;
        }

        if (
          Array.isArray(
            response.data.items,
          )
        ) {
          return response.data.items;
        }
      }

      return [];
    };

    const getResponseMeta = (
      response: PropertyListResponse,
      currentPage: number,
    ) => {
      const nested =
        response.data &&
        !Array.isArray(
          response.data,
        ) &&
        typeof response.data ===
          "object"
          ? response.data
          : undefined;

      const responseTotal =
        response.total ??
        nested?.total;

      const responsePage =
        response.page ??
        nested?.page ??
        currentPage;

      const responseLimit =
        response.limit ??
        nested?.limit ??
        PAGE_LIMIT;

      const responseTotalPages =
        response.total_pages ??
        nested?.total_pages ??
        (responseTotal
          ? Math.ceil(
              Number(
                responseTotal,
              ) /
                Number(
                  responseLimit,
                ),
            )
          : undefined);

      return {
        total:
          typeof responseTotal ===
          "number"
            ? responseTotal
            : responseTotal
              ? Number(
                  responseTotal,
                )
              : undefined,

        page:
          typeof responsePage ===
          "number"
            ? responsePage
            : Number(
                responsePage,
              ),

        limit:
          typeof responseLimit ===
          "number"
            ? responseLimit
            : Number(
                responseLimit,
              ),

        totalPages:
          typeof responseTotalPages ===
          "number"
            ? responseTotalPages
            : responseTotalPages
              ? Number(
                  responseTotalPages,
                )
              : undefined,
      };
    };

    const buildQuery =
      useCallback(
        (
          requestedPage: number,
        ) => {
          const params =
            new URLSearchParams();

          params.set(
            "page",
            String(
              requestedPage,
            ),
          );

          params.set(
            "limit",
            String(
              PAGE_LIMIT,
            ),
          );

          params.set(
            "order",
            "desc",
          );

          if (search.trim()) {
            params.set(
              "search",
              search.trim(),
            );
          }

          if (filters.city.trim()) {
            params.set(
              "city",
              filters.city.trim(),
            );
          }

          if (filters.state.trim()) {
            params.set(
              "state",
              filters.state.trim(),
            );
          }

          if (filters.category) {
            params.set(
              "category",
              filters.category,
            );
          }

          if (
            filters.property_type.trim()
          ) {
            params.set(
              "property_type",
              filters.property_type.trim(),
            );
          }

          if (filters.min_price) {
            params.set(
              "min_price",
              filters.min_price,
            );
          }

          if (filters.max_price) {
            params.set(
              "max_price",
              filters.max_price,
            );
          }

          if (filters.bedrooms) {
            params.set(
              "bedrooms",
              filters.bedrooms,
            );
          }

          if (filters.bathrooms) {
            params.set(
              "bathrooms",
              filters.bathrooms,
            );
          }

          if (filters.is_verified) {
            params.set(
              "is_verified",
              "true",
            );
          }

          if (
            filters.availability_status
          ) {
            params.set(
              "availability_status",
              filters.availability_status,
            );
          }

          params.set(
            "sort",
            sort,
          );

          return params.toString();
        },
        [
          filters,
          search,
          sort,
        ],
      );

    const fetchProperties =
      useCallback(
        async (
          requestedPage: number,
          append: boolean,
        ) => {
          if (append) {
            setLoadingMore(
              true,
            );
          } else {
            setLoading(true);
          }

          setError("");

          try {
            const response =
              await api<PropertyListResponse>(
                `/property/fetch-property?${buildQuery(
                  requestedPage,
                )}`,
              );

            const incomingProperties =
              extractProperties(
                response,
              );

            const meta =
              getResponseMeta(
                response,
                requestedPage,
              );

            setProperties(
              (previous) => {
                if (!append) {
                  return incomingProperties;
                }

                const existingIds =
                  new Set(
                    previous.map(
                      (
                        property,
                      ) =>
                        String(
                          property.id,
                        ),
                    ),
                  );

                return [
                  ...previous,
                  ...incomingProperties.filter(
                    (
                      property,
                    ) =>
                      !existingIds.has(
                        String(
                          property.id,
                        ),
                      ),
                  ),
                ];
              },
            );

            setPage(
              meta.page ||
                requestedPage,
            );

            if (
              meta.total !==
              undefined
            ) {
              setTotal(
                meta.total,
              );
            } else if (!append) {
              setTotal(
                incomingProperties.length,
              );
            }

            if (
              meta.totalPages !==
              undefined
            ) {
              setTotalPages(
                meta.totalPages,
              );
            } else if (
              incomingProperties.length <
              PAGE_LIMIT
            ) {
              setTotalPages(
                requestedPage,
              );
            } else {
              setTotalPages(
                requestedPage + 1,
              );
            }
          } catch (
            requestError
          ) {
            const message =
              requestError instanceof
              Error
                ? requestError.message
                : "Unable to load marketplace properties.";

            setError(
              message,
            );

            if (!append) {
              setProperties(
                [],
              );
              setTotal(0);
            }
          } finally {
            setLoading(false);
            setLoadingMore(
              false,
            );
          }
        },
        [buildQuery],
      );

    const loadFavorites =
      useCallback(
        async () => {
          if (
            !localStorage.getItem(
              "access_token",
            )
          ) {
            return;
          }

          try {
            const response =
              await api<FavoriteResponse>(
                "/favorite",
              );

            let favoriteItems: FavoriteItem[] =
              [];

            if (
              Array.isArray(
                response.favorites,
              )
            ) {
              favoriteItems =
                response.favorites;
            } else if (
              Array.isArray(
                response.items,
              )
            ) {
              favoriteItems =
                response.items;
            } else if (
              Array.isArray(
                response.data,
              )
            ) {
              favoriteItems =
                response.data;
            } else if (
              response.data &&
              typeof response.data ===
                "object"
            ) {
              if (
                Array.isArray(
                  response.data
                    .favorites,
                )
              ) {
                favoriteItems =
                  response.data
                    .favorites;
              } else if (
                Array.isArray(
                  response.data
                    .items,
                )
              ) {
                favoriteItems =
                  response.data.items;
              } else if (
                Array.isArray(
                  response.data
                    .data,
                )
              ) {
                favoriteItems =
                  response.data.data;
              }
            }

            const favoriteIds =
              new Set<string>();

            favoriteItems.forEach(
              (item) => {
                const id =
                  item.property_id ??
                  item.property?.id;

                if (
                  id !==
                    undefined &&
                  id !== null
                ) {
                  favoriteIds.add(
                    String(id),
                  );
                }
              },
            );

            setFavorites(
              favoriteIds,
            );
          } catch {
            // Favorites are optional.
          }
        },
        [],
      );

    const loadAuthenticatedHeaderData =
      useCallback(
        async () => {
          if (
            !localStorage.getItem(
              "access_token",
            )
          ) {
            return;
          }

          try {
            const [
              userResponse,
              notificationsResponse,
            ] =
              await Promise.allSettled(
                [
                  api<UserProfile>(
                    "/user/fetch-user",
                  ),
                  api<NotificationItem[]>(
                    "/notification/my-notifications",
                  ),
                ],
              );

            if (
              userResponse.status ===
              "fulfilled"
            ) {
              const response =
                userResponse.value;

              const possibleUser =
                "data" in response &&
                response.data &&
                typeof response.data ===
                  "object"
                  ? response.data
                  : response;

              setUser(
                possibleUser as UserProfile,
              );
            }

            if (
              notificationsResponse.status ===
              "fulfilled"
            ) {
              const response =
                notificationsResponse.value;

              const notifications =
                Array.isArray(
                  response,
                )
                  ? response
                  : [];

              const unread =
                notifications.filter(
                  (
                    notification,
                  ) =>
                    notification.read ===
                      false ||
                    notification.is_read ===
                      false,
                ).length;

              setUnreadNotifications(
                unread,
              );
            }
          } catch {
            // Header data is optional.
          }
        },
        [],
      );

    const requestUserLocation =
      useCallback(
        async () => {
          if (
            !navigator.geolocation
          ) {
            setLocationError(
              "Location services are not supported by this browser.",
            );
            return;
          }

          setLocationLoading(
            true,
          );
          setLocationError("");

          await new Promise<void>(
            (resolve) => {
              navigator.geolocation.getCurrentPosition(
                (position) => {
                  setUserLocation({
                    latitude:
                      position.coords
                        .latitude,
                    longitude:
                      position.coords
                        .longitude,
                  });

                  setLocationLoading(
                    false,
                  );

                  resolve();
                },
                (error) => {
                  setLocationLoading(
                    false,
                  );

                  switch (
                    error.code
                  ) {
                    case error.PERMISSION_DENIED:
                      setLocationError(
                        "Location permission was denied.",
                      );
                      break;

                    case error.POSITION_UNAVAILABLE:
                      setLocationError(
                        "Your location is currently unavailable.",
                      );
                      break;

                    case error.TIMEOUT:
                      setLocationError(
                        "Location request timed out.",
                      );
                      break;

                    default:
                      setLocationError(
                        "Unable to determine your location.",
                      );
                  }

                  resolve();
                },
                {
                  enableHighAccuracy:
                    true,
                  timeout: 10000,
                  maximumAge:
                    300000,
                },
              );
            },
          );
        },
        [],
      );

    useEffect(() => {
      if (
        searchTimer.current
      ) {
        clearTimeout(
          searchTimer.current,
        );
      }

      searchTimer.current =
        setTimeout(() => {
          setPage(1);

          void fetchProperties(
            1,
            false,
          );
        }, 450);

      return () => {
        if (
          searchTimer.current
        ) {
          clearTimeout(
            searchTimer.current,
          );
        }
      };
    }, [
      search,
      filters,
      sort,
      fetchProperties,
    ]);

    useEffect(() => {
      void loadFavorites();
      void loadAuthenticatedHeaderData();
    }, [
      loadFavorites,
      loadAuthenticatedHeaderData,
    ]);

    const handleFilterChange = (
      nextFilters: FilterState,
    ) => {
      setFilters(
        nextFilters,
      );
    };

    const clearFilters =
      () => {
        setFilters(
          DEFAULT_FILTERS,
        );
        setSearch("");
        setPage(1);
      };

    const handleShowMore =
      () => {
        if (
          loadingMore ||
          page >= totalPages
        ) {
          return;
        }

        void fetchProperties(
          page + 1,
          true,
        );
      };

    const handleFavorite =
      async (
        propertyId:
          | string
          | number,
        currentState: boolean,
      ) => {
        const token =
          localStorage.getItem(
            "access_token",
          );

        if (!token) {
          navigate("/login");
          return;
        }

        const id =
          String(propertyId);

        setFavoriteLoadingIds(
          (previous) => {
            const next =
              new Set(
                previous,
              );

            next.add(id);

            return next;
          },
        );

        const optimistic =
          new Set(
            favorites,
          );

        if (currentState) {
          optimistic.delete(
            id,
          );
        } else {
          optimistic.add(id);
        }

        setFavorites(
          optimistic,
        );

        try {
          await api(
            "/favorite/add",
            {
              method: "POST",
              body: JSON.stringify(
                {
                  property_id:
                    propertyId,
                  is_favorite:
                    !currentState,
                },
              ),
            },
          );
        } catch (
          requestError
        ) {
          setFavorites(
            (previous) => {
              const reverted =
                new Set(
                  previous,
                );

              if (currentState) {
                reverted.add(
                  id,
                );
              } else {
                reverted.delete(
                  id,
                );
              }

              return reverted;
            },
          );

          if (
            requestError instanceof
              Error &&
            /401|unauthorized/i.test(
              requestError.message,
            )
          ) {
            navigate(
              "/login",
            );
          }
        } finally {
          setFavoriteLoadingIds(
            (previous) => {
              const next =
                new Set(
                  previous,
                );

              next.delete(id);

              return next;
            },
          );
        }
      };

    /*
     * Final map mapping.
     *
     * Only properties with valid backend
     * coordinates are passed to GoogleMap.
     */
    const mapItems =
      useMemo(
        () =>
          properties
            .map(
              mapMarketplacePropertyToMapItem,
            )
            .filter(
              (
                item,
              ): item is GoogleMapItem =>
                item !== null,
            ),
        [properties],
      );

    const handleMapItemClick =
      useCallback(
        (
          item: GoogleMapItem,
        ) => {
          if (item.id) {
            navigate(
              `/properties/${encodeURIComponent(
                item.id,
              )}`,
            );
          }
        },
        [navigate],
      );

    const hasMore =
      page < totalPages;

    return (
      <div className="min-h-screen bg-[#f7f9fc] pb-24 text-slate-900 md:pb-8">
        <MarketplaceHeader
          user={user}
          unreadNotifications={
            unreadNotifications
          }
        />

        <main>
          <MarketplaceSearch
            search={search}
            onSearchChange={
              setSearch
            }
            onOpenFilters={() =>
              setFiltersOpen(true)
            }
            activeFilterCount={
              activeFilterCount
            }
          />

          <section className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#d4a017]">
                  Premium Real Estate
                </p>

                <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
                  Property Marketplace
                </h1>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
                  Institutional-grade real estate assets for your portfolio.
                </p>
              </div>

              <MarketplaceSort
                value={sort}
                onChange={
                  setSort
                }
              />
            </div>

            {activeFilterCount >
              0 && (
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-semibold text-slate-500">
                  Active filters:
                </span>

                {filters.category && (
                  <FilterChip
                    label={
                      filters.category
                    }
                    onRemove={() =>
                      setFilters({
                        ...filters,
                        category:
                          "",
                      })
                    }
                  />
                )}

                {filters.city && (
                  <FilterChip
                    label={
                      filters.city
                    }
                    onRemove={() =>
                      setFilters({
                        ...filters,
                        city: "",
                      })
                    }
                  />
                )}

                {filters.state && (
                  <FilterChip
                    label={
                      filters.state
                    }
                    onRemove={() =>
                      setFilters({
                        ...filters,
                        state: "",
                      })
                    }
                  />
                )}

                {filters.property_type && (
                  <FilterChip
                    label={
                      filters.property_type
                    }
                    onRemove={() =>
                      setFilters({
                        ...filters,
                        property_type:
                          "",
                      })
                    }
                  />
                )}

                {filters.min_price && (
                  <FilterChip
                    label={`Min ${filters.min_price}`}
                    onRemove={() =>
                      setFilters({
                        ...filters,
                        min_price:
                          "",
                      })
                    }
                  />
                )}

                {filters.max_price && (
                  <FilterChip
                    label={`Max ${filters.max_price}`}
                    onRemove={() =>
                      setFilters({
                        ...filters,
                        max_price:
                          "",
                      })
                    }
                  />
                )}

                {filters.bedrooms && (
                  <FilterChip
                    label={`${filters.bedrooms}+ beds`}
                    onRemove={() =>
                      setFilters({
                        ...filters,
                        bedrooms:
                          "",
                      })
                    }
                  />
                )}

                {filters.bathrooms && (
                  <FilterChip
                    label={`${filters.bathrooms}+ baths`}
                    onRemove={() =>
                      setFilters({
                        ...filters,
                        bathrooms:
                          "",
                      })
                    }
                  />
                )}

                {filters.availability_status && (
                  <FilterChip
                    label={
                      filters.availability_status
                    }
                    onRemove={() =>
                      setFilters({
                        ...filters,
                        availability_status:
                          "",
                      })
                    }
                  />
                )}

                {filters.is_verified && (
                  <FilterChip
                    label="Verified"
                    onRemove={() =>
                      setFilters({
                        ...filters,
                        is_verified:
                          false,
                      })
                    }
                  />
                )}
              </div>
            )}

            <div className="mb-8">
              <GoogleMap
                items={mapItems}
                userLocation={
                  userLocation
                }
                locationLoading={
                  locationLoading
                }
                locationError={
                  locationError
                }
                onRequestLocation={
                  requestUserLocation
                }
                defaultCenter={{
                  lat: 6.5244,
                  lng: 3.3792,
                }}
                defaultZoom={11}
                defaultRadius={10000}
                heightClassName="h-[380px] sm:h-[440px] lg:h-[500px]"
                title="Property Map"
                description="Explore available marketplace properties by location."
                onItemClick={
                  handleMapItemClick
                }
                hideNearbyControls
              />
            </div>

            <div className="mb-5 flex items-center justify-between">
              <p className="text-sm text-slate-500">
                {loading
                  ? "Loading properties..."
                  : `${total.toLocaleString()} ${
                      total === 1
                        ? "property"
                        : "properties"
                    }`}
              </p>

              <button
                type="button"
                onClick={() =>
                  setFiltersOpen(
                    true,
                  )
                }
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:text-[#00366c] sm:hidden"
              >
                <SlidersHorizontal
                  size={15}
                />
                Filters
              </button>
            </div>

            {loading ? (
              <MarketplaceSkeleton />
            ) : error ? (
              <MarketplaceErrorState
                message={error}
                onRetry={() =>
                  void fetchProperties(
                    1,
                    false,
                  )
                }
              />
            ) : properties.length ===
              0 ? (
              <MarketplaceEmptyState
                onClear={
                  clearFilters
                }
              />
            ) : (
              <>
                <PropertyMarketplaceGrid
                  properties={
                    properties
                  }
                  favorites={
                    favorites
                  }
                  favoriteLoadingIds={
                    favoriteLoadingIds
                  }
                  onFavorite={
                    handleFavorite
                  }
                />

                {hasMore && (
                  <div className="mt-10 flex justify-center">
                    <button
                      type="button"
                      onClick={
                        handleShowMore
                      }
                      disabled={
                        loadingMore
                      }
                      className="inline-flex items-center gap-2 rounded-xl border border-[#00366c] bg-white px-7 py-3 text-sm font-bold text-[#00366c] transition hover:bg-[#00366c] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {loadingMore
                        ? "Loading..."
                        : "Show More Listings"}

                      {!loadingMore && (
                        <ChevronDown
                          size={17}
                        />
                      )}
                    </button>
                  </div>
                )}

                {!hasMore &&
                  properties.length >
                    0 && (
                    <p className="mt-10 text-center text-xs font-medium text-slate-400">
                      You've reached the end of the marketplace.
                    </p>
                  )}
              </>
            )}
          </section>
        </main>

        <MarketplaceFilters
          filters={filters}
          onChange={
            handleFilterChange
          }
          onClose={() =>
            setFiltersOpen(
              false,
            )
          }
          onClear={
            clearFilters
          }
          open={filtersOpen}
        />

        <MarketplaceMobileNav />
      </div>
    );
  };

interface FilterChipProps {
  label: string;
  onRemove: () => void;
}

const FilterChip = ({
  label,
  onRemove,
}: FilterChipProps) => (
  <button
    type="button"
    onClick={onRemove}
    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium capitalize text-slate-600 transition hover:border-[#00366c] hover:text-[#00366c]"
  >
    {label} ×
  </button>
);

export default PropertyMarketplaceOfficial;
