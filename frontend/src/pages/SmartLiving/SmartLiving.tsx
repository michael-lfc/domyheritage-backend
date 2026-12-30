import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  Home,
  Loader2,
  MapPin,
  RefreshCw,
} from "lucide-react";

import { api } from "../../services/api";

import WelcomeBanner from "./components/WelcomeBanner";
import LiveCameraCard from "./components/LiveCameraCard";
import DoorLockCard from "./components/DoorLockCard";
import ElectricityUsage from "./components/ElectricityUsage";
import WaterUsage from "./components/WaterUsage";
import ClimateControl from "./components/ClimateControl";
import SmartLighting from "./components/SmartLighting";

type User = {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
  phone?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
};

type PropertyImage = {
  id: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
};

type Property = {
  id: string;
  property_title: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  is_verified?: boolean;
  availability_status?: string;
  view_count?: number;
  avg_rating?: number;
  images?: PropertyImage[];
  created_at?: string;
};

type PropertyDetail = Property & {
  parking_spaces?: number;
  property_description?: string;
  interior_features?: string[];
  amenities?: unknown[];
  reviews?: unknown[];
  status?: string;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
  };
};

type ApiResponse<T> = {
  success?: boolean;
  data?: T;
};

type PropertiesPayload = {
  data?: Property[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

function unwrapResponse<T>(response: ApiResponse<T>): T {
  /*
   * The backend sometimes returns:
   *
   * {
   *   success: true,
   *   data: {...}
   * }
   *
   * and some endpoints return another nested data object.
   *
   * This helper keeps the page tolerant of both shapes.
   */
  const firstData = response?.data;

  if (
    firstData &&
    typeof firstData === "object" &&
    "data" in firstData
  ) {
    const nested = firstData as T & {
      data?: unknown;
    };

    if (nested.data !== undefined) {
      return nested.data as T;
    }
  }

  return firstData as T;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return "Unable to load your property information.";
}

function getPropertyImage(property?: Property | null) {
  if (!property?.images?.length) {
    return null;
  }

  const primaryImage = property.images.find(
    (image) => image.is_primary,
  );

  return (
    primaryImage?.image_url ||
    primaryImage?.url ||
    property.images[0]?.image_url ||
    property.images[0]?.url ||
    null
  );
}

export default function SmartLiving() {
  const [user, setUser] = useState<User | null>(null);
  const [properties, setProperties] = useState<Property[]>(
    [],
  );
  const [selectedPropertyId, setSelectedPropertyId] =
    useState("");

  const [selectedProperty, setSelectedProperty] =
    useState<PropertyDetail | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isPropertyLoading, setIsPropertyLoading] =
    useState(false);
  const [error, setError] = useState("");

  const [showPropertyMenu, setShowPropertyMenu] =
    useState(false);

  /*
   * Load the authenticated user and their properties.
   *
   * Endpoints used:
   * GET /api/v1/user/fetch-user
   * GET /api/v1/user/my-properties
   */
  const loadSmartLivingContext = async () => {
    setIsLoading(true);
    setError("");

    try {
      const [userResponse, propertiesResponse] =
        await Promise.all([
          api<ApiResponse<User>>(
            "/user/fetch-user",
          ),
          api<ApiResponse<PropertiesPayload>>(
            "/user/my-properties",
          ),
        ]);

      const userData = unwrapResponse<User>(
        userResponse,
      );

      const propertiesPayload =
        unwrapResponse<PropertiesPayload>(
          propertiesResponse,
        );

      const propertyList = Array.isArray(
        propertiesPayload?.data,
      )
        ? propertiesPayload.data
        : [];

      setUser(userData || null);
      setProperties(propertyList);

      /*
       * Restore a previously selected property when possible.
       * Otherwise select the first property returned by the API.
       */
      const storedPropertyId =
        localStorage.getItem(
          "smart_living_property_id",
        );

      const propertyExists = propertyList.some(
        (property) =>
          property.id === storedPropertyId,
      );

      const nextPropertyId = propertyExists
        ? storedPropertyId || ""
        : propertyList[0]?.id || "";

      setSelectedPropertyId(nextPropertyId);
    } catch (requestError) {
      console.error(
        "Failed to load Smart Living context:",
        requestError,
      );

      setError(getErrorMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  };

  /*
   * Load complete information for the selected property.
   *
   * Endpoint used:
   * GET /api/v1/property/:id
   */
  const loadSelectedProperty = async (
    propertyId: string,
  ) => {
    if (!propertyId) {
      setSelectedProperty(null);
      return;
    }

    setIsPropertyLoading(true);
    setError("");

    try {
      const response = await api<
        ApiResponse<PropertyDetail>
      >(`/property/${propertyId}`);

      const propertyData =
        unwrapResponse<PropertyDetail>(response);

      setSelectedProperty(propertyData || null);

      localStorage.setItem(
        "smart_living_property_id",
        propertyId,
      );
    } catch (requestError) {
      console.error(
        "Failed to load selected property:",
        requestError,
      );

      /*
       * If the detail endpoint fails but the property
       * exists in /user/my-properties, keep that basic
       * property information available.
       */
      const fallbackProperty = properties.find(
        (property) => property.id === propertyId,
      );

      setSelectedProperty(
        fallbackProperty || null,
      );

      setError(getErrorMessage(requestError));
    } finally {
      setIsPropertyLoading(false);
    }
  };

  useEffect(() => {
    void loadSmartLivingContext();
  }, []);

  useEffect(() => {
    if (selectedPropertyId) {
      void loadSelectedProperty(
        selectedPropertyId,
      );
    } else {
      setSelectedProperty(null);
    }
  }, [selectedPropertyId]);

  const selectedPropertyFromList = useMemo(
    () =>
      properties.find(
        (property) =>
          property.id === selectedPropertyId,
      ) || null,
    [properties, selectedPropertyId],
  );

  const propertyForDisplay =
    selectedProperty || selectedPropertyFromList;

  const propertyImage = getPropertyImage(
    propertyForDisplay,
  );

  const userName = useMemo(() => {
    if (!user) {
      return "Member";
    }

    return (
      user.first_name ||
      "Member"
    );
  }, [user]);

  const propertyLocation = [
    propertyForDisplay?.city,
    propertyForDisplay?.state,
    propertyForDisplay?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const handlePropertyChange = (
    propertyId: string,
  ) => {
    setSelectedPropertyId(propertyId);
    setShowPropertyMenu(false);
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Loader2
              size={24}
              className="animate-spin text-primary"
            />
          </div>

          <div>
            <p className="font-semibold text-primary">
              Loading Smart Living
            </p>

            <p className="mt-1 text-sm text-on-surface-variant">
              Loading your profile and properties...
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface">
      <div className="mx-auto max-w-container-max px-5 py-6 md:px-8 md:py-8 lg:px-10">
        {/* Page context */}
        <div className="mb-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-sm font-medium text-secondary">
                Smart Living
              </p>

              <h1 className="mt-1 text-2xl font-bold tracking-tight text-primary md:text-3xl">
                Welcome, {userName}
              </h1>

              <p className="mt-1 text-sm text-on-surface-variant">
                Manage and monitor your property experience.
              </p>
            </div>

            {/* Property selector */}
            {properties.length > 0 && (
              <div className="relative w-full md:w-[360px]">
                <button
                  type="button"
                  onClick={() =>
                    setShowPropertyMenu(
                      (current) => !current,
                    )
                  }
                  className="flex w-full items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-3 text-left shadow-sm transition hover:border-primary/30"
                  aria-expanded={showPropertyMenu}
                  aria-haspopup="listbox"
                >
                  {propertyImage ? (
                    <img
                      src={propertyImage}
                      alt=""
                      className="h-11 w-11 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Home size={20} />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-on-surface-variant">
                      Active Property
                    </p>

                    <p className="truncate text-sm font-semibold text-primary">
                      {propertyForDisplay
                        ?.property_title ||
                        "Select property"}
                    </p>

                    {propertyLocation && (
                      <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-on-surface-variant">
                        <MapPin size={11} />
                        {propertyLocation}
                      </p>
                    )}
                  </div>

                  {isPropertyLoading ? (
                    <Loader2
                      size={18}
                      className="shrink-0 animate-spin text-primary"
                    />
                  ) : (
                    <ChevronDown
                      size={18}
                      className={`shrink-0 text-on-surface-variant transition ${
                        showPropertyMenu
                          ? "rotate-180"
                          : ""
                      }`}
                    />
                  )}
                </button>

                {showPropertyMenu && (
                  <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-72 overflow-y-auto rounded-xl border border-outline-variant bg-surface-container-lowest p-2 shadow-xl">
                    {properties.map((property) => {
                      const image =
                        getPropertyImage(
                          property,
                        );

                      const isSelected =
                        property.id ===
                        selectedPropertyId;

                      return (
                        <button
                          key={property.id}
                          type="button"
                          onClick={() =>
                            handlePropertyChange(
                              property.id,
                            )
                          }
                          className={`flex w-full items-center gap-3 rounded-lg p-2.5 text-left transition ${
                            isSelected
                              ? "bg-primary/5"
                              : "hover:bg-surface-container"
                          }`}
                        >
                          {image ? (
                            <img
                              src={image}
                              alt=""
                              className="h-10 w-10 shrink-0 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                              <Home size={18} />
                            </div>
                          )}

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-primary">
                              {
                                property.property_title
                              }
                            </p>

                            <p className="mt-0.5 truncate text-xs text-on-surface-variant">
                              {[
                                property.city,
                                property.state,
                              ]
                                .filter(Boolean)
                                .join(
                                  ", ",
                                ) ||
                                "Location unavailable"}
                            </p>
                          </div>

                          {isSelected && (
                            <span className="shrink-0 rounded-full bg-primary px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-white">
                              Active
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* API error */}
        {error && (
          <div className="mb-6 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-red-700">
                Unable to load property information
              </p>

              <p className="mt-1 text-xs text-red-600">
                {error}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                void loadSmartLivingContext()
              }
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-red-700"
            >
              <RefreshCw size={14} />
              Retry
            </button>
          </div>
        )}

        {/* Property summary */}
        {propertyForDisplay && (
          <section className="mb-6 overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-sm">
            <div className="flex flex-col md:flex-row">
              {propertyImage && (
                <div className="h-44 w-full shrink-0 md:h-auto md:w-64">
                  <img
                    src={propertyImage}
                    alt={
                      propertyForDisplay.property_title
                    }
                    className="h-full w-full object-cover"
                  />
                </div>
              )}

              <div className="flex min-w-0 flex-1 flex-col justify-center p-5">
                <div className="flex flex-wrap items-center gap-2">
                  {propertyForDisplay.property_type && (
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-primary">
                      {
                        propertyForDisplay.property_type
                      }
                    </span>
                  )}

                  {propertyForDisplay.availability_status && (
                    <span className="rounded-full bg-green-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-green-700">
                      {
                        propertyForDisplay.availability_status
                      }
                    </span>
                  )}

                  {propertyForDisplay.is_verified && (
                    <span className="rounded-full bg-secondary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-secondary">
                      Verified
                    </span>
                  )}
                </div>

                <h2 className="mt-2 text-xl font-bold text-primary">
                  {
                    propertyForDisplay.property_title
                  }
                </h2>

                <p className="mt-1 flex items-center gap-1.5 text-sm text-on-surface-variant">
                  <MapPin size={15} />

                  {propertyLocation ||
                    propertyForDisplay.address ||
                    "Property location unavailable"}
                </p>

                <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  {typeof propertyForDisplay.bedrooms ===
                    "number" && (
                    <span className="text-on-surface-variant">
                      <strong className="text-primary">
                        {
                          propertyForDisplay.bedrooms
                        }
                      </strong>{" "}
                      Bedrooms
                    </span>
                  )}

                  {typeof propertyForDisplay.bathrooms ===
                    "number" && (
                    <span className="text-on-surface-variant">
                      <strong className="text-primary">
                        {
                          propertyForDisplay.bathrooms
                        }
                      </strong>{" "}
                      Bathrooms
                    </span>
                  )}

                  {typeof propertyForDisplay.view_count ===
                    "number" && (
                    <span className="text-on-surface-variant">
                      <strong className="text-primary">
                        {
                          propertyForDisplay.view_count
                        }
                      </strong>{" "}
                      Views
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* No properties */}
        {properties.length === 0 && (
          <section className="mb-6 rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Home size={22} />
            </div>

            <h2 className="mt-4 text-lg font-bold text-primary">
              No properties available
            </h2>

            <p className="mx-auto mt-1 max-w-md text-sm text-on-surface-variant">
              Your Smart Living controls need to be
              associated with one of your properties.
              Add or list a property first.
            </p>
          </section>
        )}

        {/* Existing Smart Living UI */}
        <WelcomeBanner />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Live CCTV */}
          <div className="lg:col-span-8">
            <LiveCameraCard />
          </div>

          {/* Door Lock */}
          <div className="lg:col-span-4">
            <DoorLockCard />
          </div>

          {/* Usage Cards */}
          <div className="md:col-span-1 lg:col-span-6">
            <ElectricityUsage />
          </div>

          <div className="md:col-span-1 lg:col-span-6">
            <WaterUsage />
          </div>

          {/* Climate Control */}
          <div className="lg:col-span-7">
            <ClimateControl />
          </div>

          {/* Lighting */}
          <div className="lg:col-span-5">
            <SmartLighting />
          </div>
        </div>
      </div>
    </div>
  );
}
