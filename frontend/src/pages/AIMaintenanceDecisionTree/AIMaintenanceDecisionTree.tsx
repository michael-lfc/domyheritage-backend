import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock3,
  Home,
  Loader2,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "../../services/api";

interface PropertyImage {
  id?: string;
  url?: string;
  image_url?: string;
  image?: string;
}

interface Property {
  id?: string;
  _id?: string;
  property_title?: string;
  title?: string;
  name?: string;
  property_description?: string;
  description?: string;
  property_type?: string;
  property_category?: string;
  type?: string;
  status?: string;
  availability_status?: string;
  address?: string;
  location?: string;
  city?: string;
  state?: string;
  country?: string;
  price?: number | string;
  currency?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;
  interior_features?: string[];
  images?: PropertyImage[];
  amenities?: string[];
  verification?: {
    status?: string;
    verified?: boolean;
  };
  is_verified?: boolean;
  avg_rating?: number;
  view_count?: number;
  reviews?: unknown[];
  user?: {
    id?: string;
    name?: string;
    email?: string;
  };
  created_at?: string;
}

interface User {
  id?: string;
  _id?: string;
  first_name?: string;
  last_name?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  avatar?: string;
  profile_image?: string;
  profile_picture?: string;
}

interface NotificationItem {
  id?: string;
  _id?: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  read?: boolean;
  created_at?: string;
  createdAt?: string;
  updated_at?: string;
  updatedAt?: string;
}

interface ApiResponse<T> {
  success?: boolean;
  data?: T | { data?: T; items?: T };
  message?: string;
}

const maintenanceSteps = [
  {
    id: "condition",
    title: "Asset condition",
    description:
      "What best describes the current condition of the asset?",
    options: [
      {
        value: "excellent",
        label: "Excellent",
        description:
          "No visible issues or immediate maintenance concerns.",
        level: "low",
      },
      {
        value: "good",
        label: "Good",
        description:
          "Minor wear, but the asset remains fully functional.",
        level: "low",
      },
      {
        value: "attention",
        label: "Needs attention",
        description:
          "There are visible issues that should be investigated.",
        level: "medium",
      },
      {
        value: "critical",
        label: "Critical",
        description:
          "A significant issue may require immediate intervention.",
        level: "high",
      },
    ],
  },
  {
    id: "issue",
    title: "Primary issue",
    description:
      "Which area requires the most attention?",
    options: [
      {
        value: "structural",
        label: "Structural",
        description:
          "Walls, foundation, roof, doors or other structural elements.",
        level: "high",
      },
      {
        value: "electrical",
        label: "Electrical",
        description:
          "Power, lighting, wiring, sockets or electrical equipment.",
        level: "high",
      },
      {
        value: "plumbing",
        label: "Plumbing",
        description:
          "Water supply, drainage, leaks or fixtures.",
        level: "medium",
      },
      {
        value: "hvac",
        label: "HVAC / Climate",
        description:
          "Cooling, ventilation or climate-control systems.",
        level: "medium",
      },
      {
        value: "general",
        label: "General maintenance",
        description:
          "Cleaning, painting, fixtures or routine maintenance.",
        level: "low",
      },
    ],
  },
  {
    id: "urgency",
    title: "Urgency",
    description:
      "How quickly should the maintenance issue be addressed?",
    options: [
      {
        value: "routine",
        label: "Routine",
        description:
          "Can be handled during normal maintenance planning.",
        level: "low",
      },
      {
        value: "soon",
        label: "Within 7 days",
        description:
          "Should be scheduled soon to prevent deterioration.",
        level: "medium",
      },
      {
        value: "urgent",
        label: "Within 24 hours",
        description:
          "Requires prompt attention from a qualified professional.",
        level: "high",
      },
      {
        value: "emergency",
        label: "Emergency",
        description:
          "Immediate action may be necessary to protect people or property.",
        level: "critical",
      },
    ],
  },
];

const getResponseData = <T,>(
  response: ApiResponse<T> | null | undefined,
): T | null => {
  if (!response) {
    return null;
  }

  const data = response.data;

  if (data && typeof data === "object" && "data" in data) {
    return (data.data as T) ?? null;
  }

  if (data && typeof data === "object" && "items" in data) {
    return (data.items as T) ?? null;
  }

  return (data as T) ?? null;
};

const getPropertyIdFromResponse = (
  property: Property | null,
) => property?.id || property?._id || "";

const getUserName = (user: User | null) => {
  if (!user) {
    return "User";
  }

  if (user.name) {
    return user.name;
  }

  return (
    [
      user.first_name || user.firstName,
      user.last_name || user.lastName,
    ]
      .filter(Boolean)
      .join(" ") ||
    user.email?.split("@")[0] ||
    "User"
  );
};

const getInitials = (user: User | null) => {
  const name = getUserName(user);

  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
};

const getImageUrl = (image?: PropertyImage) =>
  image?.url || image?.image_url || image?.image || "";

const formatLocation = (property: Property | null) => {
  if (!property) {
    return "Property location unavailable";
  }

  return (
    property.address ||
    property.location ||
    [property.city, property.state, property.country]
      .filter(Boolean)
      .join(", ") ||
    "Property location unavailable"
  );
};

const formatPropertyType = (property: Property | null) =>
  property?.property_type ||
  property?.property_category ||
  property?.type ||
  "Property";

const formatStatus = (value?: string) => {
  if (!value) {
    return "Unknown";
  }

  return value
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getRiskLevel = (
  answers: Record<string, string>,
) => {
  const values = Object.values(answers);

  if (
    values.includes("critical") ||
    values.includes("emergency") ||
    values.includes("structural")
  ) {
    return "high";
  }

  if (
    values.includes("attention") ||
    values.includes("soon") ||
    values.includes("urgent") ||
    values.includes("electrical") ||
    values.includes("plumbing") ||
    values.includes("hvac")
  ) {
    return "medium";
  }

  return "low";
};

const getRecommendation = (
  answers: Record<string, string>,
) => {
  const risk = getRiskLevel(answers);

  if (risk === "high") {
    return {
      title: "Priority maintenance recommended",
      description:
        "The selected conditions indicate that this asset should be inspected by an appropriately qualified professional before the issue worsens.",
      action: "Arrange professional inspection",
    };
  }

  if (risk === "medium") {
    return {
      title: "Maintenance should be scheduled",
      description:
        "The selected conditions suggest that the issue deserves attention soon. Schedule an inspection and monitor the asset for changes.",
      action: "Schedule maintenance",
    };
  }

  return {
    title: "Routine maintenance recommended",
    description:
      "The selected conditions do not indicate an immediate high-risk issue. Continue routine inspections and preventive maintenance.",
    action: "Add to maintenance plan",
  };
};

export default function AIMaintenanceDecisionTree() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams();

  const [property, setProperty] =
    useState<Property | null>(null);

  const [user, setUser] =
    useState<User | null>(null);

  const [notifications, setNotifications] =
    useState<NotificationItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [propertyLoading, setPropertyLoading] =
    useState(false);

  const [error, setError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);
  const [notificationOpen, setNotificationOpen] =
    useState(false);

  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] =
    useState<Record<string, string>>({});
  const [showResult, setShowResult] =
    useState(false);

  const queryPropertyId = useMemo(() => {
    const searchParams = new URLSearchParams(
      location.search,
    );

    return (
      params.id ||
      params.propertyId ||
      searchParams.get("propertyId") ||
      searchParams.get("id") ||
      ""
    );
  }, [
    location.search,
    params.id,
    params.propertyId,
  ]);

  const propertyId = useMemo(
    () =>
      queryPropertyId ||
      getPropertyIdFromResponse(property),
    [queryPropertyId, property],
  );

  const unreadCount = useMemo(
    () =>
      notifications.filter(
        (notification) =>
          notification.is_read === false ||
          notification.read === false,
      ).length,
    [notifications],
  );

  const currentStep =
    maintenanceSteps[stepIndex];

  const currentAnswer =
    currentStep
      ? answers[currentStep.id]
      : undefined;

  const riskLevel = getRiskLevel(answers);
  const recommendation =
    getRecommendation(answers);

  /*
   * Swagger:
   * GET /api/v1/user/fetch-user
   */
  const loadUser = useCallback(async () => {
    try {
      const response =
        (await api(
          "/user/fetch-user",
        )) as ApiResponse<User>;

      const data =
        getResponseData<User>(response);

      if (data) {
        setUser(data);
      }
    } catch {
      /*
       * Profile data is supplementary to the
       * maintenance decision tree, so the page
       * remains usable when this request fails.
       */
    }
  }, []);

  /*
   * Swagger:
   * GET /api/v1/notification/my-notifications
   */
  const loadNotifications =
    useCallback(async () => {
      try {
        const response =
          (await api(
            "/notification/my-notifications",
          )) as ApiResponse<
            NotificationItem[]
          >;

        const data =
          getResponseData<
            NotificationItem[]
          >(response);

        if (Array.isArray(data)) {
          setNotifications(data);
        } else {
          setNotifications([]);
        }
      } catch {
        setNotifications([]);
      }
    }, []);

  /*
   * Swagger:
   * GET /api/v1/property/:id
   */
  const loadProperty = useCallback(
    async (id: string) => {
      if (!id) {
        return;
      }

      setPropertyLoading(true);

      try {
        const response =
          (await api(
            `/property/${encodeURIComponent(id)}`,
          )) as ApiResponse<Property>;

        const data =
          getResponseData<Property>(response);

        if (!data) {
          throw new Error(
            "Property information could not be loaded.",
          );
        }

        setProperty(data);
        setError("");
      } catch {
        setProperty(null);
        setError(
          "We could not load this property. Please check the property ID and try again.",
        );
      } finally {
        setPropertyLoading(false);
      }
    },
    [],
  );

  const loadPage = useCallback(async () => {
    setLoading(true);
    setError("");

    await Promise.all([
      loadUser(),
      loadNotifications(),
      propertyId
        ? loadProperty(propertyId)
        : Promise.resolve(),
    ]);

    setLoading(false);
  }, [
    loadNotifications,
    loadProperty,
    loadUser,
    propertyId,
  ]);

  useEffect(() => {
    void loadPage();
  }, [loadPage]);

  const handleSelect = (value: string) => {
    if (!currentStep) {
      return;
    }

    setAnswers((previous) => ({
      ...previous,
      [currentStep.id]: value,
    }));
  };

  const handleNext = () => {
    if (!currentAnswer) {
      return;
    }

    if (
      stepIndex <
      maintenanceSteps.length - 1
    ) {
      setStepIndex(
        (previous) => previous + 1,
      );
      return;
    }

    setShowResult(true);
  };

  const handleBack = () => {
    if (showResult) {
      setShowResult(false);
      return;
    }

    if (stepIndex > 0) {
      setStepIndex(
        (previous) => previous - 1,
      );
    } else {
      navigate(-1);
    }
  };

  const handleRestart = () => {
    setAnswers({});
    setStepIndex(0);
    setShowResult(false);
  };

  /*
   * Swagger:
   * PATCH /api/v1/notification/:id/read
   */
  const handleNotificationRead = async (
    notification: NotificationItem,
  ) => {
    const id =
      notification.id ||
      notification._id;

    if (!id) {
      return;
    }

    const wasUnread =
      notification.is_read === false ||
      notification.read === false;

    try {
      await api(
        `/notification/${encodeURIComponent(id)}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((previous) =>
        previous.map((item) => {
          const itemId =
            item.id || item._id;

          return itemId === id
            ? {
                ...item,
                is_read: true,
                read: true,
              }
            : item;
        }),
      );

      /*
       * Keep the notification panel open after
       * reading a notification so the user can
       * continue reviewing the list.
       */
      if (wasUnread) {
        setNotificationOpen(true);
      }
    } catch {
      /*
       * Do not mark the notification locally if
       * the backend request failed.
       */
    }
  };

  /*
   * Swagger:
   * PATCH /api/v1/notification/read-all
   */
  const handleReadAll = async () => {
    if (unreadCount === 0) {
      return;
    }

    try {
      await api(
        "/notification/read-all",
        {
          method: "PATCH",
        },
      );

      setNotifications((previous) =>
        previous.map(
          (notification) => ({
            ...notification,
            is_read: true,
            read: true,
          }),
        ),
      );
    } catch {
      /*
       * Preserve the existing notification state
       * when the backend operation fails.
       */
    }
  };

  const goToProperty = () => {
    if (propertyId) {
      navigate(
        `/property/${encodeURIComponent(propertyId)}`,
      );
      return;
    }

    navigate("/property-search-filters");
  };

  const handleRetry = () => {
    if (propertyId) {
      void loadProperty(propertyId);
      return;
    }

    void loadPage();
  };

  const profileImage =
    user?.avatar ||
    user?.profile_image ||
    user?.profile_picture ||
    "";

  const propertyImage =
    property?.images?.find((image) =>
      Boolean(getImageUrl(image)),
    );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] font-['Inter',sans-serif] text-[#10233d]">
        <div className="flex min-h-screen items-center justify-center px-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00366c] text-white shadow-lg">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>

            <div>
              <p className="text-lg font-semibold">
                Preparing for DomyHeritage
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Loading your asset maintenance
                workspace...
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-['Inter',sans-serif] text-[#10233d]">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c]"
              aria-label="Go back"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() =>
                navigate("/dashboard")
              }
              className="flex items-center gap-2"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <Home className="h-5 w-5" />
              </div>

              <span className="hidden text-base font-bold text-[#00366c] sm:block">
                DomyHeritage
              </span>
            </button>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() =>
                navigate("/dashboard")
              }
              className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c]"
            >
              Dashboard
            </button>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/property-search-filters",
                )
              }
              className="rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c]"
            >
              Properties
            </button>

            <button
              type="button"
              onClick={() =>
                navigate("/settings")
              }
              className="rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c]"
              aria-label="Settings"
            >
              <Settings className="h-5 w-5" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setNotificationOpen(
                    (previous) =>
                      !previous,
                  )
                }
                className="relative rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c]"
                aria-label="Notifications"
                aria-expanded={
                  notificationOpen
                }
              >
                <Bell className="h-5 w-5" />

                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d4a017] px-1 text-[9px] font-bold text-white">
                    {unreadCount > 9
                      ? "9+"
                      : unreadCount}
                  </span>
                )}
              </button>

              {notificationOpen && (
                <div className="absolute right-0 top-12 w-[320px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        Notifications
                      </p>

                      <p className="text-xs text-slate-500">
                        {unreadCount} unread
                      </p>
                    </div>

                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleReadAll}
                        className="text-xs font-semibold text-[#00366c] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-[360px] overflow-y-auto">
                    {notifications.length ===
                    0 ? (
                      <div className="px-5 py-8 text-center">
                        <Bell className="mx-auto h-7 w-7 text-slate-300" />

                        <p className="mt-2 text-sm text-slate-500">
                          No notifications
                        </p>
                      </div>
                    ) : (
                      notifications
                        .slice(0, 8)
                        .map(
                          (
                            notification,
                            index,
                          ) => {
                            const notificationId =
                              notification.id ||
                              notification._id ||
                              String(index);

                            const unread =
                              notification.is_read ===
                                false ||
                              notification.read ===
                                false;

                            return (
                              <button
                                key={
                                  notificationId
                                }
                                type="button"
                                onClick={() =>
                                  void handleNotificationRead(
                                    notification,
                                  )
                                }
                                className={`w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                                  unread
                                    ? "bg-blue-50/40"
                                    : ""
                                }`}
                              >
                                <div className="flex gap-3">
                                  <div className="mt-1 h-2 w-2 shrink-0 rounded-full">
                                    {unread ? (
                                      <span className="block h-2 w-2 rounded-full bg-[#00366c]" />
                                    ) : (
                                      <span className="block h-2 w-2 rounded-full bg-slate-200" />
                                    )}
                                  </div>

                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-semibold text-slate-800">
                                      {notification.title ||
                                        "Notification"}
                                    </p>

                                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                                      {notification.message ||
                                        "New update available."}
                                    </p>

                                    {notification.created_at && (
                                      <p className="mt-1 text-[10px] text-slate-400">
                                        {new Date(
                                          notification.created_at,
                                        ).toLocaleString()}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              </button>
                            );
                          },
                        )
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                navigate("/profile")
              }
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-[#00366c] text-xs font-bold text-white"
              aria-label="Profile"
            >
              {profileImage ? (
                <img
                  src={profileImage}
                  alt={getUserName(user)}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(user)
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              setMobileMenuOpen(
                (previous) => !previous,
              )
            }
            className="rounded-xl p-2 text-slate-600 md:hidden"
            aria-label="Open menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={() =>
                  navigate("/dashboard")
                }
                className="rounded-xl px-3 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Dashboard
              </button>

              <button
                type="button"
                onClick={() =>
                  navigate(
                    "/property-search-filters",
                  )
                }
                className="rounded-xl px-3 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Properties
              </button>

              <button
                type="button"
                onClick={() =>
                  navigate("/profile")
                }
                className="rounded-xl px-3 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Profile
              </button>

              <button
                type="button"
                onClick={() =>
                  navigate("/settings")
                }
                className="rounded-xl px-3 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Settings
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {error && (
          <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />

              <div>
                <p className="font-semibold text-red-800">
                  Unable to load property
                </p>

                <p className="mt-1 text-sm text-red-700">
                  {error}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRetry}
              disabled={propertyLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-red-700 shadow-sm ring-1 ring-red-200 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  propertyLoading
                    ? "animate-spin"
                    : ""
                }`}
              />
              Retry
            </button>
          </div>
        )}

        <div className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm text-slate-500">
              <button
                type="button"
                onClick={() =>
                  navigate("/dashboard")
                }
                className="hover:text-[#00366c]"
              >
                Dashboard
              </button>

              <ChevronRight className="h-4 w-4" />

              <span>AI Maintenance</span>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#00366c] text-white shadow-sm">
                <Bot className="h-6 w-6" />
              </div>

              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  AI Maintenance Decision Tree
                </h1>

                <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
                  Evaluate an asset condition and
                  receive a maintenance
                  recommendation based on the
                  information you provide.
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-[#00366c] hover:text-[#00366c]"
          >
            <RefreshCw className="h-4 w-4" />
            Start over
          </button>
        </div>

        {property && (
          <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col sm:flex-row">
              <div className="h-36 w-full shrink-0 bg-slate-100 sm:h-auto sm:w-48">
                {propertyImage ? (
                  <img
                    src={getImageUrl(
                      propertyImage,
                    )}
                    alt={
                      property.property_title ||
                      property.title ||
                      property.name ||
                      "Property"
                    }
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full min-h-36 items-center justify-center bg-[#eaf1f8] text-[#00366c]">
                    <Home className="h-10 w-10" />
                  </div>
                )}
              </div>

              <div className="flex min-w-0 flex-1 items-center justify-between gap-4 p-5">
                <div className="min-w-0">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-[#00366c]">
                      {formatPropertyType(
                        property,
                      )}
                    </span>

                    {(property.verification
                      ?.verified ||
                      property.is_verified) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Verified
                      </span>
                    )}
                  </div>

                  <h2 className="truncate text-lg font-bold text-slate-900">
                    {property.property_title ||
                      property.title ||
                      property.name ||
                      "Selected property"}
                  </h2>

                  <p className="mt-1 truncate text-sm text-slate-500">
                    {formatLocation(property)}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                    <span>
                      Status:{" "}
                      <strong className="text-slate-700">
                        {formatStatus(
                          property.status,
                        )}
                      </strong>
                    </span>

                    {property.availability_status && (
                      <span>
                        Availability:{" "}
                        <strong className="text-slate-700">
                          {formatStatus(
                            property.availability_status,
                          )}
                        </strong>
                      </span>
                    )}

                    {property.avg_rating !==
                      undefined && (
                      <span>
                        Rating:{" "}
                        <strong className="text-slate-700">
                          {property.avg_rating.toFixed(
                            1,
                          )}
                        </strong>
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={goToProperty}
                  className="hidden shrink-0 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50 sm:inline-flex"
                >
                  View asset
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {!property && !propertyId && (
          <section className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <div className="flex items-start gap-3">
              <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />

              <div>
                <p className="font-semibold text-amber-900">
                  No property selected
                </p>

                <p className="mt-1 text-sm leading-6 text-amber-800">
                  You can still use the decision
                  tree, but this assessment is not
                  linked to a specific property.
                </p>
              </div>
            </div>
          </section>
        )}

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            {!showResult ? (
              <>
                <div className="mb-8">
                  <div className="mb-3 flex items-center justify-between gap-4">
                    <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#00366c]">
                      Step {stepIndex + 1} of{" "}
                      {maintenanceSteps.length}
                    </span>

                    <span className="text-xs font-medium text-slate-400">
                      {Math.round(
                        ((stepIndex + 1) /
                          maintenanceSteps.length) *
                          100,
                      )}
                      %
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#00366c] transition-all duration-300"
                      style={{
                        width: `${
                          ((stepIndex + 1) /
                            maintenanceSteps.length) *
                          100
                        }%`,
                      }}
                    />
                  </div>
                </div>

                <div className="mb-7">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#eaf1f8] text-[#00366c]">
                    {stepIndex === 0 ? (
                      <Home className="h-5 w-5" />
                    ) : stepIndex === 1 ? (
                      <Wrench className="h-5 w-5" />
                    ) : (
                      <Clock3 className="h-5 w-5" />
                    )}
                  </div>

                  <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                    {currentStep.title}
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {currentStep.description}
                  </p>
                </div>

                <div className="space-y-3">
                  {currentStep.options.map(
                    (option) => {
                      const selected =
                        currentAnswer ===
                        option.value;

                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() =>
                            handleSelect(
                              option.value,
                            )
                          }
                          className={`group flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition ${
                            selected
                              ? "border-[#00366c] bg-[#f1f6fb] ring-1 ring-[#00366c]"
                              : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                              selected
                                ? "border-[#00366c] bg-[#00366c]"
                                : "border-slate-300"
                            }`}
                          >
                            {selected && (
                              <span className="h-2 w-2 rounded-full bg-white" />
                            )}
                          </span>

                          <span className="min-w-0">
                            <span className="block font-semibold text-slate-800">
                              {option.label}
                            </span>

                            <span className="mt-1 block text-sm leading-5 text-slate-500">
                              {option.description}
                            </span>
                          </span>
                        </button>
                      );
                    },
                  )}
                </div>

                <div className="mt-8 flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
                  <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>

                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={!currentAnswer}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {stepIndex ===
                    maintenanceSteps.length - 1
                      ? "Generate recommendation"
                      : "Continue"}

                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </>
            ) : (
              <div>
                <div className="mb-7 flex flex-col items-center text-center">
                  <div
                    className={`flex h-16 w-16 items-center justify-center rounded-2xl ${
                      riskLevel === "high"
                        ? "bg-red-50 text-red-600"
                        : riskLevel ===
                            "medium"
                          ? "bg-amber-50 text-amber-600"
                          : "bg-emerald-50 text-emerald-600"
                    }`}
                  >
                    {riskLevel === "high" ? (
                      <CircleAlert className="h-8 w-8" />
                    ) : (
                      <CheckCircle2 className="h-8 w-8" />
                    )}
                  </div>

                  <span className="mt-4 text-xs font-bold uppercase tracking-[0.15em] text-[#00366c]">
                    AI assessment complete
                  </span>

                  <h2 className="mt-2 text-2xl font-bold text-slate-900">
                    {recommendation.title}
                  </h2>

                  <p className="mt-3 max-w-xl text-sm leading-6 text-slate-500">
                    {recommendation.description}
                  </p>
                </div>

                <div
                  className={`rounded-2xl border p-5 ${
                    riskLevel === "high"
                      ? "border-red-200 bg-red-50"
                      : riskLevel === "medium"
                        ? "border-amber-200 bg-amber-50"
                        : "border-emerald-200 bg-emerald-50"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[#00366c]" />

                    <div>
                      <p className="font-bold text-slate-900">
                        Recommended next action
                      </p>

                      <p className="mt-1 text-sm font-medium text-slate-700">
                        {recommendation.action}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 rounded-2xl border border-slate-200">
                  <div className="border-b border-slate-100 px-5 py-4">
                    <h3 className="font-bold text-slate-900">
                      Assessment summary
                    </h3>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {maintenanceSteps.map(
                      (step) => {
                        const answer =
                          answers[step.id];

                        const option =
                          step.options.find(
                            (item) =>
                              item.value ===
                              answer,
                          );

                        return (
                          <div
                            key={step.id}
                            className="flex items-center justify-between gap-4 px-5 py-4"
                          >
                            <span className="text-sm text-slate-500">
                              {step.title}
                            </span>

                            <span className="text-right text-sm font-semibold text-slate-800">
                              {option?.label ||
                                "Not selected"}
                            </span>
                          </div>
                        );
                      },
                    )}
                  </div>
                </div>

                <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Run again
                  </button>

                  {propertyId && (
                    <button
                      type="button"
                      onClick={goToProperty}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                    >
                      View property
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf1f8] text-[#00366c]">
                  <Sparkles className="h-5 w-5" />
                </div>

                <div>
                  <h3 className="font-bold text-slate-900">
                    AI guidance
                  </h3>

                  <p className="text-xs text-slate-500">
                    Decision support
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-6 text-slate-500">
                This assessment helps organize
                maintenance priorities from the
                information you provide. It does
                not replace an inspection by a
                qualified professional.
              </p>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-slate-900">
                    Assessment status
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    Current decision tree progress
                  </p>
                </div>

                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-[#00366c]">
                  {showResult
                    ? "Complete"
                    : `${stepIndex + 1}/3`}
                </span>
              </div>

              <div className="space-y-3">
                {maintenanceSteps.map(
                  (step, index) => {
                    const completed =
                      Boolean(answers[step.id]);

                    const active =
                      !showResult &&
                      stepIndex === index;

                    return (
                      <div
                        key={step.id}
                        className="flex items-center gap-3"
                      >
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            completed
                              ? "bg-[#00366c] text-white"
                              : active
                                ? "bg-[#eaf1f8] text-[#00366c]"
                                : "bg-slate-100 text-slate-400"
                          }`}
                        >
                          {completed ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            index + 1
                          )}
                        </div>

                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold ${
                              active
                                ? "text-[#00366c]"
                                : "text-slate-700"
                            }`}
                          >
                            {step.title}
                          </p>

                          <p className="text-xs text-slate-400">
                            {completed
                              ? "Completed"
                              : active
                                ? "In progress"
                                : "Pending"}
                          </p>
                        </div>
                      </div>
                    );
                  },
                )}
              </div>
            </section>

            <section className="rounded-2xl bg-[#00366c] p-5 text-white shadow-sm">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-blue-200">
                    Need more help?
                  </p>

                  <h3 className="mt-2 text-lg font-bold">
                    Review your property
                  </h3>
                </div>

                <ShieldCheck className="h-6 w-6 text-[#ffc641]" />
              </div>

              <p className="mt-3 text-sm leading-6 text-blue-100">
                Open the asset record to review
                available property details,
                verification information and
                other recorded data.
              </p>

              <button
                type="button"
                onClick={goToProperty}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#00366c] transition hover:bg-blue-50"
              >
                Open property
                <ArrowRight className="h-4 w-4" />
              </button>
            </section>

            <button
              type="button"
              onClick={() =>
                navigate("/settings")
              }
              className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-[#00366c]"
            >
              <span className="flex items-center gap-3">
                <Settings className="h-5 w-5 text-slate-500" />

                <span>
                  <span className="block text-sm font-semibold text-slate-800">
                    Settings
                  </span>

                  <span className="block text-xs text-slate-500">
                    Manage your account
                  </span>
                </span>
              </span>

              <ChevronDown className="h-4 w-4 -rotate-90 text-slate-400" />
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
}
