import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  BarChart3,
  Bell,
  Building2,
  Check,
  ChevronRight,
  Copy,
  Download,
  Home,
  Camera,
  Link2,
  Menu,
  MoreHorizontal,
  QrCode,
  Search,
  Share2,
  User,
  Wallet,
  X,
  ExternalLink,
  Loader2,
  CheckCheck,
} from "lucide-react";
import { api } from "../../services/api";
import GooglePropertyMap from "../PropertySearchFilters/components/GooglePropertyMap";
import {
  getCurrentUserLocation,
  type UserLocation,
} from "../../services/google/googleLocation";

type ApiResponse<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

type AgentDashboard = {
  role?: string;
  summary?: {
    total_listings?: number;
    approved_listings?: number;
    pending_listings?: number;
    total_views?: number;
    total_favorites?: number;
  };
  recent_listings?: AgentListing[];
};

type AgentListing = {
  id?: string;
  property_title?: string;
  status?: string;
  availability_status?: string;
  view_count?: number;
  city?: string;
  price?: string | number;
  images?: PropertyImage[];
};

type PropertyImage = {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
};

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  avatar?: string | null;
  profile_image?: string | null;
  profile_picture?: string | null;
};

type UserProperty = {
  id?: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  bedrooms?: number;
  bathrooms?: number;
  is_verified?: boolean;
  availability_status?: string;
  view_count?: number;
  avg_rating?: number;
  images?: PropertyImage[];
  created_at?: string;
};

type PropertyDetails = {
  id?: string;
  property_title?: string;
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
  parking_spaces?: number;
  property_description?: string;
  interior_features?: string[];
  images?: PropertyImage[];
  amenities?: unknown[];
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
  };
  created_at?: string;
};

type Notification = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

type MyPropertiesResponse = {
  data?: UserProperty[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

const navItems = [
  { label: "Home", to: "/dashboard", icon: Home },
  {
    label: "Explore",
    to: "/property-search-filters",
    icon: Search,
  },
  {
    label: "Performance",
    to: "/property-owner-performance-dashboard",
    icon: BarChart3,
  },
  { label: "Wallet", to: "/wallet", icon: Wallet },
  { label: "Profile", to: "/profile", icon: User },
];

const shareItems = [
  {
    label: "WhatsApp",
    icon: Share2,
    className: "bg-emerald-500 text-white",
  },
  {
    label: "Instagram",
    icon: Camera,
    className:
      "bg-gradient-to-tr from-orange-400 via-pink-500 to-purple-700 text-white",
  },
  {
    label: "LinkedIn",
    icon: Share2,
    className: "bg-sky-700 text-white",
  },
  {
    label: "More",
    icon: MoreHorizontal,
    className: "bg-slate-100 text-slate-700",
  },
];


const parseCoordinate = (
  value:
    | number
    | string
    | null
    | undefined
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
      : Number.parseFloat(String(value));

  return Number.isFinite(parsed)
    ? parsed
    : undefined;
};

const getPropertyCoordinates = (
  property: Record<string, unknown>
): {
  lat: number;
  lng: number;
} | undefined => {
  const latitude =
    parseCoordinate(
      property.latitude as
        | number
        | string
        | null
        | undefined
    ) ??
    parseCoordinate(
      property.lat as
        | number
        | string
        | null
        | undefined
    ) ??
    parseCoordinate(
      property.location_latitude as
        | number
        | string
        | null
        | undefined
    );

  const longitude =
    parseCoordinate(
      property.longitude as
        | number
        | string
        | null
        | undefined
    ) ??
    parseCoordinate(
      property.lng as
        | number
        | string
        | null
        | undefined
    ) ??
    parseCoordinate(
      property.location_longitude as
        | number
        | string
        | null
        | undefined
    );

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

const parsePropertyPrice = (
  value:
    | string
    | number
    | undefined
    | null
): number => {
  const parsed =
    typeof value === "number"
      ? value
      : Number.parseFloat(
          String(value ?? "").replace(/,/g, "")
        );

  return Number.isFinite(parsed)
    ? parsed
    : 0;
};

function formatCurrency(
  value?: string | number,
  currency = "NGN",
) {
  if (value === undefined || value === null || value === "") {
    return "—";
  }

  const numericValue = Number(value);

  if (Number.isNaN(numericValue)) {
    return String(value);
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(numericValue);
  } catch {
    return `${currency} ${numericValue.toLocaleString()}`;
  }
}

function getImageUrl(images?: PropertyImage[]) {
  if (!images?.length) {
    return "";
  }

  const image =
    images.find((item) => item.is_primary) ||
    images[0];

  return image?.image_url || image?.url || "";
}

function getAvatar(profile?: UserProfile | null) {
  return (
    profile?.avatar ||
    profile?.profile_image ||
    profile?.profile_picture ||
    ""
  );
}

function getInitials(profile?: UserProfile | null) {
  const first = profile?.first_name?.trim()?.[0] || "";
  const last = profile?.last_name?.trim()?.[0] || "";

  return `${first}${last}`.toUpperCase() || "DH";
}

function getNotificationTime(value?: string) {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function PropertyImage({
  property,
}: {
  property?: PropertyDetails;
}) {
  const imageUrl = getImageUrl(property?.images);

  return (
    <div className="relative h-64 w-full overflow-hidden bg-gradient-to-br from-blue-950 via-blue-800 to-slate-700">
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={property?.property_title || "Property"}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <>
          <div className="absolute inset-0">
            <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-blue-400/20 blur-3xl" />
            <div className="absolute bottom-0 left-0 h-48 w-48 rounded-full bg-amber-300/10 blur-3xl" />
          </div>

          <div className="absolute inset-0 flex items-center justify-center">
            <Building2
              className="h-28 w-28 text-white/20"
              strokeWidth={1}
            />
          </div>
        </>
      )}

      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-slate-950/70 to-transparent" />

      <div className="absolute left-4 top-4 rounded-full bg-blue-950/90 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm">
        {property?.availability_status || "Property"}
      </div>

      <div className="absolute bottom-4 left-4 text-white">
        <p className="text-xs font-medium uppercase tracking-[0.15em] text-white/70">
          {property?.property_type || "Premium Residence"}
        </p>

        <p className="mt-1 text-lg font-bold">
          {property?.property_title || "Property"}
        </p>
      </div>
    </div>
  );
}

function LoadingCard() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="animate-pulse space-y-4">
        <div className="h-5 w-40 rounded bg-slate-200" />
        <div className="h-4 w-full rounded bg-slate-100" />
        <div className="h-4 w-3/4 rounded bg-slate-100" />
        <div className="h-12 w-full rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}

export default function PropertyPromotionAttribution() {
  const [searchParams] = useSearchParams();

  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);

  const [notificationOpen, setNotificationOpen] =
    useState(false);

  const [copied, setCopied] = useState(false);
  const [generated, setGenerated] = useState(false);
  const [shareMessage, setShareMessage] = useState("");

  const [dashboard, setDashboard] =
    useState<AgentDashboard | null>(null);

  const [profile, setProfile] =
    useState<UserProfile | null>(null);

  const [properties, setProperties] =
    useState<UserProperty[]>([]);

  const [propertyDetails, setPropertyDetails] =
    useState<PropertyDetails | null>(null);

  const [notifications, setNotifications] =
    useState<Notification[]>([]);

  const [loading, setLoading] = useState(true);

  const [
    userLocation,
    setUserLocation,
  ] = useState<UserLocation | null>(
    null
  );

  const [
    locationLoading,
    setLocationLoading,
  ] = useState(false);

  const [
    locationError,
    setLocationError,
  ] = useState("");
  const [propertyLoading, setPropertyLoading] =
    useState(true);

  const [error, setError] = useState("");

  const [notificationsLoading, setNotificationsLoading] =
    useState(false);

  const [notificationActionLoading, setNotificationActionLoading] =
    useState<string | null>(null);

  const [selectedPropertyId, setSelectedPropertyId] =
    useState("");

  const requestedPropertyId =
    searchParams.get("id") ||
    searchParams.get("propertyId") ||
    "";

  useEffect(() => {
    let mounted = true;

    const loadPageData = async () => {
      setLoading(true);
      setError("");

      try {
        const [
          dashboardResponse,
          profileResponse,
          propertiesResponse,
          notificationsResponse,
        ] = await Promise.all([
          api<ApiResponse<AgentDashboard>>(
            "/dashboard/agent",
          ),
          api<ApiResponse<UserProfile>>(
            "/user/fetch-user",
          ),
          api<ApiResponse<MyPropertiesResponse>>(
            "/user/my-properties",
          ),
          api<Notification[]>(
            "/notification/my-notifications",
          ),
        ]);

        if (!mounted) {
          return;
        }

        setDashboard(
          dashboardResponse?.data || null,
        );

        setProfile(
          profileResponse?.data || null,
        );

        const propertyData =
          propertiesResponse?.data?.data || [];

        setProperties(
          Array.isArray(propertyData)
            ? propertyData
            : [],
        );

        setNotifications(
          Array.isArray(notificationsResponse)
            ? notificationsResponse
            : [],
        );
      } catch (requestError) {
        if (!mounted) {
          return;
        }

        const message =
          requestError instanceof Error
            ? requestError.message
            : "Unable to load promotion data.";

        setError(message);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void loadPageData();

    return () => {
      mounted = false;
    };
  }, []);


  const discoverUserLocation =
    useCallback(
      async () => {
        setLocationLoading(true);
        setLocationError("");

        try {
          const detectedLocation =
            await getCurrentUserLocation();

          setUserLocation(
            detectedLocation
          );
        } catch (error) {
          const locationRequestError =
            error as {
              message?: string;
            };

          setLocationError(
            locationRequestError.message ||
              "Unable to determine your current location."
          );
        } finally {
          setLocationLoading(false);
        }
      },
      []
    );

  useEffect(() => {
    discoverUserLocation();
  }, [discoverUserLocation]);

  useEffect(() => {
    if (requestedPropertyId) {
      setSelectedPropertyId(requestedPropertyId);
      return;
    }

    const dashboardProperty =
      dashboard?.recent_listings?.[0]?.id;

    const firstUserProperty =
      properties[0]?.id;

    setSelectedPropertyId(
      dashboardProperty ||
        firstUserProperty ||
        "",
    );
  }, [
    requestedPropertyId,
    dashboard,
    properties,
  ]);

  useEffect(() => {
    if (!selectedPropertyId) {
      setPropertyDetails(null);
      setPropertyLoading(false);
      return;
    }

    let mounted = true;

    const loadProperty = async () => {
      setPropertyLoading(true);

      try {
        const response =
          await api<ApiResponse<PropertyDetails>>(
            `/property/${encodeURIComponent(
              selectedPropertyId,
            )}`,
          );

        if (mounted) {
          setPropertyDetails(
            response?.data || null,
          );
        }
      } catch {
        if (mounted) {
          const fallback =
            properties.find(
              (property) =>
                property.id === selectedPropertyId,
            );

          if (fallback) {
            setPropertyDetails({
              id: fallback.id,
              property_title:
                fallback.property_title,
              property_type:
                fallback.property_type,
              property_category:
                fallback.property_category,
              price: fallback.price,
              currency: fallback.currency,
              address: fallback.address,
              city: fallback.city,
              state: fallback.state,
              bedrooms: fallback.bedrooms,
              bathrooms: fallback.bathrooms,
              is_verified:
                fallback.is_verified,
              availability_status:
                fallback.availability_status,
              view_count:
                fallback.view_count,
              avg_rating:
                fallback.avg_rating,
              images: fallback.images,
            });
          } else {
            setPropertyDetails(null);
          }
        }
      } finally {
        if (mounted) {
          setPropertyLoading(false);
        }
      }
    };

    void loadProperty();

    return () => {
      mounted = false;
    };
  }, [
    selectedPropertyId,
    properties,
  ]);

  const unreadNotifications = useMemo(
    () =>
      notifications.filter(
        (notification) =>
          !notification.is_read,
      ),
    [notifications],
  );

  const property = propertyDetails;

  const promotionMapProperties = useMemo(
    () => {
      return properties
        .filter(
          (
            item
          ): item is UserProperty & {
            id: string;
          } => Boolean(item.id)
        )
        .map((item) => {
          const propertyRecord =
            item as unknown as Record<
              string,
              unknown
            >;

          const coordinates =
            getPropertyCoordinates(
              propertyRecord
            );

          return {
            id: item.id,
            name:
              item.property_title ||
              "Untitled Property",
            location: [
              item.address,
              item.city,
              item.state,
            ]
              .filter(Boolean)
              .join(", ") ||
              "Location unavailable",
            type:
              item.property_type ||
              "Property",
            price:
              parsePropertyPrice(
                item.price
              ),
            currency:
              item.currency || "NGN",
            image:
              getImageUrl(item.images),
            bedrooms:
              Number(item.bedrooms) || 0,
            bathrooms:
              Number(item.bathrooms) || 0,
            rating:
              Number(item.avg_rating) || 0,
            verified:
              Boolean(item.is_verified),
            address:
              item.address || "",
            availabilityStatus:
              item.availability_status ||
              "available",
            latitude:
              coordinates?.lat,
            longitude:
              coordinates?.lng,
          };
        });
    },
    [properties]
  );

  const baseUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://domyheritage.com";

  const trackingLink = useMemo(() => {
    const propertyId =
      property?.id ||
      selectedPropertyId ||
      "property";

    const agentId =
      profile?.id ||
      "agent";

    return `${baseUrl}/property-details/${encodeURIComponent(
      propertyId,
    )}?agent=${encodeURIComponent(agentId)}`;
  }, [
    baseUrl,
    property?.id,
    selectedPropertyId,
    profile?.id,
  ]);

  const agentId =
    profile?.id ||
    "—";

  const commissionRate = "—";

  const estimatedEarn = "—";

  const propertyPrice = formatCurrency(
    property?.price,
    property?.currency || "NGN",
  );

  const markNotificationRead = async (
    notificationId: string,
  ) => {
    setNotificationActionLoading(
      notificationId,
    );

    try {
      await api(
        `/notification/${encodeURIComponent(
          notificationId,
        )}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((notification) =>
          notification.id ===
          notificationId
            ? {
                ...notification,
                is_read: true,
              }
            : notification,
        ),
      );
    } catch (requestError) {
      setShareMessage(
        requestError instanceof Error
          ? requestError.message
          : "Unable to mark notification as read.",
      );

      window.setTimeout(
        () => setShareMessage(""),
        3000,
      );
    } finally {
      setNotificationActionLoading(null);
    }
  };

  const markAllNotificationsRead =
    async () => {
      setNotificationsLoading(true);

      try {
        await api(
          "/notification/read-all",
          {
            method: "PATCH",
          },
        );

        setNotifications((current) =>
          current.map((notification) => ({
            ...notification,
            is_read: true,
          })),
        );

        setShareMessage(
          "All notifications marked as read.",
        );

        window.setTimeout(
          () => setShareMessage(""),
          2500,
        );
      } catch (requestError) {
        setShareMessage(
          requestError instanceof Error
            ? requestError.message
            : "Unable to update notifications.",
        );

        window.setTimeout(
          () => setShareMessage(""),
          3000,
        );
      } finally {
        setNotificationsLoading(false);
      }
    };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(
        trackingLink,
      );

      setCopied(true);
      setGenerated(true);
      setShareMessage(
        "Tracking link copied.",
      );

      window.setTimeout(
        () => setCopied(false),
        2000,
      );

      window.setTimeout(
        () => setShareMessage(""),
        2500,
      );
    } catch {
      setShareMessage(
        "Copy the link manually.",
      );

      window.setTimeout(
        () => setShareMessage(""),
        2500,
      );
    }
  };

  const generateLink = async () => {
    try {
      await navigator.clipboard.writeText(
        trackingLink,
      );

      setGenerated(true);
      setCopied(true);

      setShareMessage(
        "Your promotion link is ready and copied.",
      );

      window.setTimeout(
        () => setCopied(false),
        2000,
      );

      window.setTimeout(
        () => setShareMessage(""),
        3000,
      );
    } catch {
      setGenerated(true);

      setShareMessage(
        "Your promotion link is ready.",
      );

      window.setTimeout(
        () => setShareMessage(""),
        2500,
      );
    }
  };

  const downloadQrCode = () => {
    const qrUrl =
      `https://api.qrserver.com/v1/create-qr-code/?size=900x900&format=png&data=${encodeURIComponent(
        trackingLink,
      )}`;

    const anchor =
      document.createElement("a");

    anchor.href = qrUrl;
    anchor.target = "_blank";
    anchor.rel =
      "noopener noreferrer";
    anchor.click();

    setShareMessage(
      "QR image opened for download.",
    );

    window.setTimeout(
      () => setShareMessage(""),
      2500,
    );
  };

  const shareProperty = async (
    label: string,
  ) => {
    const message =
      `Take a look at ${
        property?.property_title ||
        "this property"
      }: ${trackingLink}`;

    if (
      label === "WhatsApp"
    ) {
      const encodedMessage =
        encodeURIComponent(message);

      window.open(
        `https://wa.me/?text=${encodedMessage}`,
        "_blank",
        "noopener,noreferrer",
      );

      return;
    }

    if (
      label === "LinkedIn"
    ) {
      const encodedUrl =
        encodeURIComponent(
          trackingLink,
        );

      window.open(
        `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
        "_blank",
        "noopener,noreferrer",
      );

      return;
    }

    if (
      label === "More" &&
      typeof navigator !== "undefined" &&
      navigator.share
    ) {
      try {
        await navigator.share({
          title:
            property?.property_title ||
            "DomyHeritage Property",
          text: message,
          url: trackingLink,
        });

        return;
      } catch {
        return;
      }
    }

    if (
      label === "Instagram"
    ) {
      await copyLink();

      setShareMessage(
        "Link copied. You can paste it into Instagram.",
      );

      window.setTimeout(
        () => setShareMessage(""),
        3000,
      );

      return;
    }

    await copyLink();
  };

  if (
    loading &&
    !dashboard &&
    !profile &&
    properties.length === 0
  ) {
    return (
      <div className="min-h-screen bg-[#f7f9fc]">
        <div className="mx-auto max-w-[1280px] px-5 py-10 sm:px-6 lg:px-12">
          <div className="mb-8 h-8 w-48 animate-pulse rounded bg-slate-200" />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <LoadingCard />
            <LoadingCard />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-24 text-slate-900 md:pb-0">
      {/* Mobile Header */}
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-5 shadow-sm md:hidden">
        <button
          type="button"
          aria-label={
            mobileMenuOpen
              ? "Close menu"
              : "Open menu"
          }
          onClick={() =>
            setMobileMenuOpen(
              (value) => !value,
            )
          }
          className="rounded-full p-2 text-blue-900 transition hover:bg-slate-100"
        >
          {mobileMenuOpen ? (
            <X size={21} />
          ) : (
            <Menu size={21} />
          )}
        </button>

        <Link
          to="/dashboard"
          className="text-lg font-bold tracking-tight text-blue-950"
        >
          DomyHeritage
        </Link>

        <div className="relative">
          <button
            type="button"
            aria-label="Notifications"
            onClick={() =>
              setNotificationOpen(
                (value) => !value,
              )
            }
            className="relative rounded-full p-2 text-blue-900 transition hover:bg-slate-100"
          >
            <Bell size={20} />

            {unreadNotifications.length >
              0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                {unreadNotifications.length >
                9
                  ? "9+"
                  : unreadNotifications.length}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="fixed inset-x-0 top-16 z-40 border-b border-slate-200 bg-white p-4 shadow-lg md:hidden">
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() =>
                    setMobileMenuOpen(
                      false,
                    )
                  }
                  className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <Icon size={18} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}

      {/* Desktop Header */}
      <header className="sticky top-0 z-50 hidden h-16 border-b border-slate-200 bg-white shadow-sm md:flex">
        <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between px-6 lg:px-12">
          <div className="flex items-center gap-10">
            <Link
              to="/dashboard"
              className="text-xl font-bold tracking-tight text-blue-950"
            >
              DomyHeritage
            </Link>

            <nav className="flex items-center gap-7">
              <Link
                to="/dashboard"
                className="border-b-2 border-transparent py-5 text-sm font-semibold text-slate-500 hover:border-blue-900 hover:text-blue-900"
              >
                Home
              </Link>

              <Link
                to="/property-search-filters"
                className="border-b-2 border-blue-900 py-5 text-sm font-semibold text-blue-900"
              >
                Explore
              </Link>

              <Link
                to="/property-owner-performance-dashboard"
                className="border-b-2 border-transparent py-5 text-sm font-semibold text-slate-500 hover:border-blue-900 hover:text-blue-900"
              >
                Performance
              </Link>

              <Link
                to="/wallet"
                className="border-b-2 border-transparent py-5 text-sm font-semibold text-slate-500 hover:border-blue-900 hover:text-blue-900"
              >
                Wallet
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() =>
                  setNotificationOpen(
                    (value) => !value,
                  )
                }
                className="relative rounded-full p-2 text-slate-600 transition hover:bg-slate-100"
              >
                <Bell size={19} />

                {unreadNotifications.length >
                  0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                    {unreadNotifications.length >
                    9
                      ? "9+"
                      : unreadNotifications.length}
                  </span>
                )}
              </button>
            </div>

            <Link
              to="/profile"
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-xs font-bold text-blue-950"
            >
              {getAvatar(profile) ? (
                <img
                  src={
                    getAvatar(profile) ||
                    ""
                  }
                  alt={
                    `${profile?.first_name || ""} ${
                      profile?.last_name || ""
                    }`.trim() ||
                    "Profile"
                  }
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(profile)
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Notifications Panel */}
      {notificationOpen && (
        <div className="fixed right-4 top-20 z-[70] w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl md:right-8">
          <div className="flex items-center justify-between border-b border-slate-200 p-4">
            <div>
              <h2 className="text-sm font-bold text-slate-950">
                Notifications
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {unreadNotifications.length} unread
              </p>
            </div>

            <button
              type="button"
              disabled={
                notificationsLoading ||
                unreadNotifications.length ===
                  0
              }
              onClick={
                markAllNotificationsRead
              }
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-bold text-blue-900 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {notificationsLoading ? (
                <Loader2
                  size={14}
                  className="animate-spin"
                />
              ) : (
                <CheckCheck size={14} />
              )}
              Read all
            </button>
          </div>

          <div className="max-h-[420px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-8 text-center">
                <Bell
                  size={24}
                  className="mx-auto text-slate-300"
                />
                <p className="mt-3 text-sm font-semibold text-slate-600">
                  No notifications
                </p>
              </div>
            ) : (
              notifications.map(
                (notification) => (
                  <div
                    key={notification.id}
                    className={`border-b border-slate-100 p-4 last:border-b-0 ${
                      notification.is_read
                        ? "bg-white"
                        : "bg-blue-50/50"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          notification.is_read
                            ? "bg-slate-100 text-slate-500"
                            : "bg-blue-100 text-blue-900"
                        }`}
                      >
                        <Bell size={15} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-bold text-slate-900">
                            {notification.title ||
                              "Notification"}
                          </p>

                          {!notification.is_read && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                          )}
                        </div>

                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          {notification.message ||
                            "You have a new notification."}
                        </p>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="text-[10px] text-slate-400">
                            {getNotificationTime(
                              notification.created_at,
                            )}
                          </span>

                          {!notification.is_read && (
                            <button
                              type="button"
                              disabled={
                                notificationActionLoading ===
                                notification.id
                              }
                              onClick={() =>
                                markNotificationRead(
                                  notification.id,
                                )
                              }
                              className="text-[11px] font-bold text-blue-900 hover:underline disabled:opacity-50"
                            >
                              {notificationActionLoading ===
                              notification.id
                                ? "Updating..."
                                : "Mark read"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ),
              )
            )}
          </div>
        </div>
      )}

      <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-5 py-6 sm:px-6 md:px-8 md:py-10 lg:px-12">
        {/* Error */}
        {error && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <p className="font-bold">
              Unable to load some promotion data
            </p>
            <p className="mt-1">
              {error}
            </p>
          </div>
        )}

        {/* Page Heading */}
        <section>
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-blue-800">
            <Share2 size={14} />
            Property promotion
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
                Promote &amp; Earn
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
                Create a trackable property
                promotion link, share it with
                prospective clients, and
                attribute qualified activity to
                your agent profile.
              </p>
            </div>

            <Link
              to="/property-owner-performance-dashboard"
              className="hidden items-center gap-2 rounded-xl border border-blue-900 px-4 py-2.5 text-sm font-semibold text-blue-900 transition hover:bg-blue-50 sm:inline-flex"
            >
              View Performance
              <ChevronRight size={16} />
            </Link>
          </div>
        </section>

        {/* Universal Google Property Map */}
        <GooglePropertyMap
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
            discoverUserLocation
          }
          properties={
            promotionMapProperties
          }
        />

        {/* Property Selector */}
        {properties.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-slate-950">
                  Select a property
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Promotion details are loaded
                  from your properties.
                </p>
              </div>

              <select
                value={selectedPropertyId}
                onChange={(event) =>
                  setSelectedPropertyId(
                    event.target.value,
                  )
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-blue-900 focus:ring-2 focus:ring-blue-100 sm:max-w-sm"
              >
                {properties.map(
                  (item) => (
                    <option
                      key={item.id}
                      value={item.id}
                    >
                      {item.property_title ||
                        "Untitled property"}
                    </option>
                  ),
                )}
              </select>
            </div>
          </section>
        )}

        {/* Main Promotion Area */}
        <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          {/* Property Context */}
          <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_25px_rgba(11,77,145,0.05)]">
            {propertyLoading ? (
              <div className="h-64 animate-pulse bg-slate-200" />
            ) : (
              <PropertyImage
                property={property || undefined}
              />
            )}

            <div className="flex flex-col gap-5 p-5 sm:p-6">
              {propertyLoading ? (
                <div className="space-y-4">
                  <div className="h-6 w-2/3 animate-pulse rounded bg-slate-200" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
                  <div className="h-5 w-1/3 animate-pulse rounded bg-slate-200" />
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <h2 className="text-xl font-bold text-slate-950">
                        {property?.property_title ||
                          "No property selected"}
                      </h2>

                      <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
                        <Building2 size={16} />

                        {[
                          property?.address,
                          property?.city,
                          property?.state,
                        ]
                          .filter(Boolean)
                          .join(", ") ||
                          "Location unavailable"}
                      </p>
                    </div>

                    <div className="sm:text-right">
                      <p className="text-xl font-bold text-blue-950">
                        {propertyPrice}
                      </p>

                      <p className="mt-1 text-xs font-medium text-slate-500">
                        Agent:
                        <span className="ml-1 font-bold text-blue-900">
                          {agentId}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="h-px bg-slate-200" />

                  <div>
                    <div className="flex items-center gap-2">
                      <BarChart3
                        size={18}
                        className="text-blue-900"
                      />

                      <h3 className="text-sm font-bold text-slate-900">
                        Agent Promotion Tools
                      </h3>
                    </div>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      Generate your unique
                      browser-side attribution
                      link and use it across
                      your digital and offline
                      marketing channels.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={!property?.id}
                    onClick={generateLink}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white shadow-sm transition active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-300 ${
                      generated
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : "bg-blue-900 hover:bg-blue-800"
                    }`}
                  >
                    {generated ? (
                      <Check size={18} />
                    ) : (
                      <Share2 size={18} />
                    )}

                    {generated
                      ? "Link Generated"
                      : "Promote & Earn"}
                  </button>
                </>
              )}
            </div>
          </article>

          {/* Attribution Assets */}
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_10px_25px_rgba(11,77,145,0.05)] sm:p-6">
            <div>
              <div className="flex items-center gap-2">
                <Link2
                  size={20}
                  className="text-blue-900"
                />

                <h2 className="text-xl font-bold text-slate-950">
                  Your Unique Link
                </h2>
              </div>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Share this link with clients.
                The property ID and your agent
                ID are encoded in the browser-side
                promotion URL.
              </p>

              <div className="mt-5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 focus-within:border-blue-900">
                <Link2
                  className="ml-2 shrink-0 text-slate-400"
                  size={18}
                />

                <input
                  aria-label="Promotion tracking link"
                  readOnly
                  value={trackingLink}
                  className="min-w-0 flex-1 border-0 bg-transparent px-1 py-2 text-xs font-medium text-slate-700 outline-none focus:ring-0 sm:text-sm"
                />

                <button
                  type="button"
                  onClick={copyLink}
                  aria-label="Copy tracking link"
                  className="flex shrink-0 items-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-bold text-blue-900 shadow-sm ring-1 ring-slate-200 transition hover:bg-blue-50"
                >
                  {copied ? (
                    <Check size={15} />
                  ) : (
                    <Copy size={15} />
                  )}

                  <span className="hidden sm:inline">
                    {copied
                      ? "Copied"
                      : "Copy"}
                  </span>
                </button>
              </div>

              <a
                href={trackingLink}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-blue-900 hover:underline"
              >
                Open promotion link
                <ExternalLink size={13} />
              </a>
            </div>

            {/* QR */}
            <div className="mt-6 flex flex-col items-center gap-5 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:flex-row sm:items-center">
              <div className="flex h-32 w-32 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=300x300&format=png&data=${encodeURIComponent(
                    trackingLink,
                  )}`}
                  alt="Promotion tracking QR code"
                  className="h-full w-full rounded-lg object-contain"
                />
              </div>

              <div className="text-center sm:text-left">
                <div className="flex items-center justify-center gap-2 sm:justify-start">
                  <QrCode
                    size={18}
                    className="text-blue-900"
                  />

                  <h3 className="text-sm font-bold text-slate-900">
                    Scannable QR Code
                  </h3>
                </div>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Ideal for open houses,
                  brochures, signage and
                  physical marketing materials.
                </p>

                <button
                  type="button"
                  onClick={downloadQrCode}
                  className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-blue-900 hover:underline"
                >
                  <Download size={15} />
                  Download Image
                </button>
              </div>
            </div>

            {/* Quick Share */}
            <div className="mt-6">
              <h3 className="text-sm font-bold text-slate-900">
                Quick Share
              </h3>

              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {shareItems.map(
                  (item) => {
                    const Icon =
                      item.icon;

                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() =>
                          shareProperty(
                            item.label,
                          )
                        }
                        className="group flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-3 transition hover:bg-slate-50"
                      >
                        <span
                          className={`flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition group-hover:scale-105 ${item.className}`}
                        >
                          <Icon size={18} />
                        </span>

                        <span className="text-xs font-semibold text-slate-500">
                          {item.label}
                        </span>
                      </button>
                    );
                  },
                )}
              </div>
            </div>
          </article>
        </section>

        {/* Agent Dashboard Summary */}
        <section>
          <div className="mb-4">
            <h2 className="text-lg font-bold text-slate-950">
              Agent Promotion Context
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Current listing activity returned by
              your agent dashboard.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Listings
              </p>

              <p className="mt-2 text-2xl font-bold text-blue-950">
                {dashboard?.summary
                  ?.total_listings ??
                  "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Approved
              </p>

              <p className="mt-2 text-2xl font-bold text-emerald-700">
                {dashboard?.summary
                  ?.approved_listings ??
                  "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Pending
              </p>

              <p className="mt-2 text-2xl font-bold text-amber-700">
                {dashboard?.summary
                  ?.pending_listings ??
                  "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Total Views
              </p>

              <p className="mt-2 text-2xl font-bold text-blue-950">
                {dashboard?.summary
                  ?.total_views?.toLocaleString() ??
                  "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Favorites
              </p>

              <p className="mt-2 text-2xl font-bold text-blue-950">
                {dashboard?.summary
                  ?.total_favorites?.toLocaleString() ??
                  "—"}
              </p>
            </div>
          </div>
        </section>

        {/* Attribution Summary */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Attribution ID
            </p>

            <p className="mt-2 break-all text-2xl font-bold text-blue-950">
              {agentId}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Logged-in agent identifier
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Commission Rate
            </p>

            <p className="mt-2 text-2xl font-bold text-blue-950">
              {commissionRate}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              No commission-rate API is currently
              exposed by the backend.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
              Estimated Earnings
            </p>

            <p className="mt-2 text-2xl font-bold text-amber-800">
              {estimatedEarn}
            </p>

            <p className="mt-1 text-xs text-amber-700/80">
              No promotion-commission calculation
              API is currently exposed.
            </p>
          </div>
        </section>

        {/* Recent Agent Listing */}
        {dashboard?.recent_listings &&
          dashboard.recent_listings.length >
            0 && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-950">
                    Recent Agent Listing
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Listing activity from the
                    agent dashboard.
                  </p>
                </div>

                <Link
                  to="/property-search-filters"
                  className="inline-flex items-center gap-2 text-sm font-bold text-blue-900 hover:underline"
                >
                  Explore properties
                  <ChevronRight size={16} />
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                {dashboard.recent_listings
                  .slice(0, 4)
                  .map((listing) => (
                    <div
                      key={listing.id}
                      className="flex items-center gap-4 rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-blue-50">
                        {getImageUrl(
                          listing.images,
                        ) ? (
                          <img
                            src={
                              getImageUrl(
                                listing.images,
                              )
                            }
                            alt={
                              listing.property_title ||
                              "Property"
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Building2
                            size={25}
                            className="text-blue-300"
                          />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {listing.property_title ||
                            "Untitled property"}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {listing.city ||
                            "Location unavailable"}
                        </p>

                        <div className="mt-2 flex flex-wrap gap-2">
                          <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold capitalize text-emerald-700">
                            {listing.status ||
                              "unknown"}
                          </span>

                          <span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] font-bold text-blue-700">
                            {listing.view_count ??
                              0}{" "}
                            views
                          </span>
                        </div>
                      </div>

                      <p className="shrink-0 text-sm font-bold text-blue-950">
                        {formatCurrency(
                          listing.price,
                          "NGN",
                        )}
                      </p>
                    </div>
                  ))}
              </div>
            </section>
          )}

        {/* Guidance */}
        <section className="rounded-2xl border border-blue-100 bg-blue-50/60 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-blue-950">
                Ready to measure your promotion?
              </p>

              <p className="mt-1 text-sm leading-6 text-blue-900/70">
                Review your listing views,
                favorites and agent activity from
                the performance dashboard.
              </p>
            </div>

            <Link
              to="/property-owner-performance-dashboard"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-blue-800"
            >
              View Analytics
              <ChevronRight size={16} />
            </Link>
          </div>
        </section>
      </main>

      {/* Status Toast */}
      {shareMessage && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-[80] flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-xs font-semibold text-white shadow-xl md:bottom-6"
        >
          <Check
            size={15}
            className="shrink-0 text-emerald-400"
          />

          <span className="truncate">
            {shareMessage}
          </span>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 px-2 py-2 shadow-[0_-5px_20px_rgba(0,0,0,0.05)] backdrop-blur-md md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.label === "Explore";

            return (
              <Link
                key={item.label}
                to={item.to}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold ${
                  active
                    ? "bg-amber-100 text-amber-800"
                    : "text-slate-500 hover:bg-slate-50"
                }`}
              >
                <Icon
                  size={18}
                  strokeWidth={
                    active ? 2.5 : 2
                  }
                />

                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
