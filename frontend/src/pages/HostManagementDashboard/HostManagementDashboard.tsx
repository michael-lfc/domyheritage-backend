import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Download,
  FileText,
  Home,
  Menu,
  MoreHorizontal,
  Search,
  Settings,
  Star,
  TrendingUp,
  Users,
  Wallet,
  X,
} from "lucide-react";
import api from "../../services/api";

type Property = {
  id: string;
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
  status?: string;
  view_count?: number;
  avg_rating?: number;
  images?: Array<{
    id?: string;
    image_url?: string;
    is_primary?: boolean;
  }>;
};

type Booking = {
  id?: string;
  property_id?: string;
  propertyId?: string;
  guest_name?: string;
  guestName?: string;
  user_name?: string;
  user?: {
    first_name?: string;
    last_name?: string;
    avatar?: string;
  };
  property?: Property & {
    property_title?: string;
  };
  check_in?: string;
  check_out?: string;
  checkIn?: string;
  checkOut?: string;
  status?: string;
  booking_status?: string;
  total_amount?: number | string;
  amount?: number | string;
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

type Review = {
  id: string;
  user_id?: string;
  property_id?: string;
  rating?: number;
  comment?: string;
  created_at?: string;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    avatar?: string;
  };
};

type DashboardData = {
  role?: string;
  summary?: {
    total_properties?: number;
    active_properties?: number;
    pending_properties?: number;
    total_tenants?: number;
    active_tenants?: number;
    total_revenue?: number;
    pending_maintenance_tickets?: number;
  };
  recent_properties?: Property[];
};

type DashboardResponse = {
  success?: boolean;
  data?: DashboardData | { data?: DashboardData };
};

type PropertiesResponse = {
  success?: boolean;
  data?:
    | {
        success?: boolean;
        data?: {
          data?: Property[];
          meta?: {
            total?: number;
            page?: number;
            limit?: number;
            total_pages?: number;
          };
        };
      }
    | Property[];
};

type ReviewsResponse = {
  data?: Review[];
  avg_rating?: number;
  total?: number;
};

const fallbackStays: Booking[] = [
  {
    id: "static-1",
    guest_name: "Sarah Jenkins",
    property: {
      id: "static-property-1",
      property_title: "The Penthouse, NY",
    },
    check_in: "Oct 12",
    check_out: "Oct 15",
    status: "Verified",
  },
  {
    id: "static-2",
    guest_name: "Marcus Wong",
    property: {
      id: "static-property-2",
      property_title: "Lakeview Villa",
    },
    check_in: "Oct 14",
    check_out: "Oct 20",
    status: "In-Progress",
  },
  {
    id: "static-3",
    guest_name: "Amanda Lee",
    property: {
      id: "static-property-3",
      property_title: "Downtown Loft",
    },
    check_in: "Oct 15",
    check_out: "Oct 17",
    status: "Pending",
  },
];

const fallbackReviews: Review[] = [
  {
    id: "static-review-1",
    rating: 5,
    comment:
      "Beautiful property and excellent location. Everything was well prepared for our stay.",
    user: {
      first_name: "Sarah",
      last_name: "Jenkins",
    },
  },
];

const fallbackNotifications: Notification[] = [
  {
    id: "static-notification-1",
    title: "Concierge Request",
    message: "You have 2 concierge requests requiring attention.",
    type: "concierge",
    is_read: false,
  },
];

function unwrapArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) {
    return value as T[];
  }

  if (
    value &&
    typeof value === "object" &&
    "data" in value
  ) {
    return unwrapArray<T>(
      (value as { data?: unknown }).data,
    );
  }

  return [];
}

function unwrapDashboard(
  response: DashboardResponse,
): DashboardData | undefined {
  if (
    response?.data &&
    typeof response.data === "object" &&
    "summary" in response.data
  ) {
    return response.data as DashboardData;
  }

  if (
    response?.data &&
    typeof response.data === "object" &&
    "data" in response.data
  ) {
    const nested = response.data.data;

    if (
      nested &&
      typeof nested === "object" &&
      "summary" in nested
    ) {
      return nested as DashboardData;
    }
  }

  return undefined;
}

function formatCurrency(
  value: number | string | undefined,
) {
  const amount = Number(value || 0);

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value?: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function getGuestName(booking: Booking) {
  if (booking.guest_name) return booking.guest_name;
  if (booking.guestName) return booking.guestName;
  if (booking.user_name) return booking.user_name;

  const first = booking.user?.first_name || "";
  const last = booking.user?.last_name || "";

  const fullName = `${first} ${last}`.trim();

  return fullName || "Guest";
}

function getPropertyName(booking: Booking) {
  return (
    booking.property?.property_title ||
    "Property"
  );
}

function getBookingStatus(booking: Booking) {
  return (
    booking.booking_status ||
    booking.status ||
    "Pending"
  );
}

function statusClasses(status: string) {
  const normalized = status.toLowerCase();

  if (
    normalized.includes("verified") ||
    normalized.includes("approved") ||
    normalized.includes("confirmed") ||
    normalized.includes("completed")
  ) {
    return "bg-emerald-50 text-emerald-700";
  }

  if (
    normalized.includes("progress") ||
    normalized.includes("active")
  ) {
    return "bg-blue-50 text-blue-700";
  }

  return "bg-amber-50 text-amber-700";
}

function getInitials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "DP"
  );
}

export default function HostManagementDashboard() {
  const [dashboard, setDashboard] =
    useState<DashboardData>();

  const [bookings, setBookings] =
    useState<Booking[]>([]);

  const [notifications, setNotifications] =
    useState<Notification[]>([]);

  const [properties, setProperties] =
    useState<Property[]>([]);

  const [reviews, setReviews] =
    useState<Review[]>([]);

  const [selectedPeriod, setSelectedPeriod] =
    useState("This Month");

  const [search, setSearch] = useState("");

  const [showNotifications, setShowNotifications] =
    useState(false);

  const [showMobileMenu, setShowMobileMenu] =
    useState(false);

  const [selectedBooking, setSelectedBooking] =
    useState<string | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadDashboard = async () => {
      setLoading(true);
      setError("");

      try {
        const [
          dashboardResponse,
          bookingResponse,
          notificationResponse,
          propertyResponse,
        ] = await Promise.all([
          api<DashboardResponse>(
            "/dashboard/landlord",
          ),
          api<unknown>("/booking/my-bookings"),
          api<unknown>(
            "/notification/my-notifications",
          ),
          api<PropertiesResponse>(
            "/property/fetch-approve-property?page=1&limit=10&order=desc&sort=newest",
          ),
        ]);

        if (!mounted) return;

        const dashboardData =
          unwrapDashboard(dashboardResponse);

        setDashboard(dashboardData);

        const bookingData =
          unwrapArray<Booking>(bookingResponse);

        const notificationData =
          unwrapArray<Notification>(
            notificationResponse,
          );

        let propertyData =
          unwrapArray<Property>(propertyResponse);

        if (
          propertyData.length === 0 &&
          dashboardData?.recent_properties
        ) {
          propertyData =
            dashboardData.recent_properties;
        }

        setBookings(
          bookingData.length > 0
            ? bookingData
            : fallbackStays,
        );

        setNotifications(
          notificationData.length > 0
            ? notificationData
            : fallbackNotifications,
        );

        setProperties(propertyData);

        const propertyIds = Array.from(
          new Set(
            propertyData
              .map((property) => property.id)
              .filter(Boolean),
          ),
        ).slice(0, 5);

        if (propertyIds.length > 0) {
          const reviewResults =
            await Promise.allSettled(
              propertyIds.map((propertyId) =>
                api<ReviewsResponse>(
                  `/review/property/${encodeURIComponent(
                    propertyId,
                  )}`,
                ),
              ),
            );

          if (!mounted) return;

          const allReviews: Review[] = [];

          reviewResults.forEach((result) => {
            if (result.status !== "fulfilled") {
              return;
            }

            const resultReviews =
              unwrapArray<Review>(result.value);

            allReviews.push(...resultReviews);
          });

          setReviews(
            allReviews.length > 0
              ? allReviews
              : fallbackReviews,
          );
        } else {
          setReviews(fallbackReviews);
        }
      } catch (requestError) {
        if (!mounted) return;

        console.error(
          "Failed to load host management dashboard:",
          requestError,
        );

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load dashboard data.",
        );

        setBookings(fallbackStays);
        setNotifications(fallbackNotifications);
        setReviews(fallbackReviews);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void loadDashboard();

    return () => {
      mounted = false;
    };
  }, []);

  const summary = dashboard?.summary;

  const occupancyRate = useMemo(() => {
    const total =
      Number(summary?.total_properties || 0);

    const active =
      Number(summary?.active_properties || 0);

    if (total <= 0) return 0;

    return Math.round((active / total) * 100);
  }, [summary]);

  const filteredBookings = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return bookings;
    }

    return bookings.filter((booking) => {
      const guest = getGuestName(booking);
      const property = getPropertyName(booking);

      return `${guest} ${property}`
        .toLowerCase()
        .includes(query);
    });
  }, [bookings, search]);

  const averageRating = useMemo(() => {
    if (reviews.length === 0) {
      return properties.length > 0
        ? Number(
            properties[0]?.avg_rating || 0,
          )
        : 0;
    }

    const total = reviews.reduce(
      (sum, review) =>
        sum + Number(review.rating || 0),
      0,
    );

    return total / reviews.length;
  }, [reviews, properties]);

  const latestReview =
    reviews[0] || fallbackReviews[0];

  const unreadNotifications =
    notifications.filter(
      (notification) => !notification.is_read,
    ).length;

  const handleExportReport = () => {
    const report = [
      "DomyHeritage Host Management Report",
      `Period: ${selectedPeriod}`,
      "",
      "Summary",
      `Total Properties: ${
        summary?.total_properties ?? 0
      }`,
      `Active Properties: ${
        summary?.active_properties ?? 0
      }`,
      `Pending Properties: ${
        summary?.pending_properties ?? 0
      }`,
      `Total Tenants: ${
        summary?.total_tenants ?? 0
      }`,
      `Active Tenants: ${
        summary?.active_tenants ?? 0
      }`,
      `Total Revenue: ${formatCurrency(
        summary?.total_revenue,
      )}`,
      `Pending Maintenance Tickets: ${
        summary?.pending_maintenance_tickets ?? 0
      }`,
      "",
      "Upcoming Guest Stays",
      ...filteredBookings.map(
        (booking) =>
          `${getGuestName(
            booking,
          )} - ${getPropertyName(
            booking,
          )} - ${formatDate(
            booking.check_in || booking.checkIn,
          )} to ${formatDate(
            booking.check_out || booking.checkOut,
          )} - ${getBookingStatus(booking)}`,
      ),
    ].join("\n");

    const blob = new Blob([report], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);

    const anchor =
      document.createElement("a");

    anchor.href = url;
    anchor.download =
      "domyheritage-host-management-report.txt";

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  };

  const navItems = [
    {
      label: "Dashboard",
      href: "/dashboard",
      icon: Home,
    },
    {
      label: "Hospitality",
      href: "/host-management-dashboard",
      icon: Building2,
    },
    {
      label: "Portfolio",
      href: "/investment",
      icon: Wallet,
    },
    {
      label: "Transactions",
      href: "/transactions",
      icon: Activity,
    },
    {
      label: "Documents",
      href: "/shared-documents",
      icon: FileText,
    },
    {
      label: "Analytics",
      href: "/digital-deed-analytics-desktop",
      icon: BarChart3,
    },
    {
      label: "Settings",
      href: "/settings",
      icon: Settings,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-slate-200 bg-white lg:block">
        <div className="flex h-20 items-center border-b border-slate-100 px-6">
          <Link
            to="/dashboard"
            className="text-xl font-extrabold tracking-tight text-[#00366c]"
          >
            Domy<span className="text-[#D4A017]">Heritage</span>
          </Link>
        </div>

        <nav className="space-y-1 p-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href ===
              "/host-management-dashboard";

            return (
              <Link
                key={item.label}
                to={item.href}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  active
                    ? "bg-[#00366c] text-white"
                    : "text-slate-600 hover:bg-slate-50 hover:text-[#00366c]"
                }`}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-5 left-4 right-4">
          <Link
            to="/investment"
            className="flex items-center justify-center gap-2 rounded-xl bg-[#D4A017] px-4 py-3 text-sm font-bold text-white transition hover:opacity-90"
          >
            New Investment
            <ArrowRight size={16} />
          </Link>
        </div>
      </aside>

      {showMobileMenu && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-slate-950/40"
            onClick={() => setShowMobileMenu(false)}
          />

          <aside className="relative z-10 h-full w-72 bg-white shadow-xl">
            <div className="flex h-20 items-center justify-between border-b border-slate-100 px-5">
              <Link
                to="/dashboard"
                onClick={() =>
                  setShowMobileMenu(false)
                }
                className="text-xl font-extrabold tracking-tight text-[#00366c]"
              >
                Domy
                <span className="text-[#D4A017]">
                  Heritage
                </span>
              </Link>

              <button
                type="button"
                onClick={() =>
                  setShowMobileMenu(false)
                }
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="space-y-1 p-4">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href ===
                  "/host-management-dashboard";

                return (
                  <Link
                    key={item.label}
                    to={item.href}
                    onClick={() =>
                      setShowMobileMenu(false)
                    }
                    className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${
                      active
                        ? "bg-[#00366c] text-white"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Icon size={19} />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-20 items-center gap-4 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() =>
                setShowMobileMenu(true)
              }
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>

            <div className="relative hidden max-w-md flex-1 md:block">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search guests or properties..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[#00366c] focus:bg-white"
              />
            </div>

            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setShowNotifications(
                      (current) => !current,
                    )
                  }
                  className="relative rounded-xl p-2.5 text-slate-600 hover:bg-slate-100"
                  aria-label="Notifications"
                >
                  <Bell size={20} />

                  {unreadNotifications > 0 && (
                    <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                      {unreadNotifications}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 mt-3 w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <div>
                        <p className="font-bold text-slate-900">
                          Notifications
                        </p>
                        <p className="text-xs text-slate-500">
                          Your latest updates
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setShowNotifications(false)
                        }
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                      >
                        <X size={16} />
                      </button>
                    </div>

                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-sm text-slate-500">
                          No notifications.
                        </div>
                      ) : (
                        notifications
                          .slice(0, 5)
                          .map((notification) => (
                            <div
                              key={notification.id}
                              className={`border-b border-slate-100 px-4 py-4 last:border-0 ${
                                notification.is_read
                                  ? ""
                                  : "bg-blue-50/40"
                              }`}
                            >
                              <div className="flex gap-3">
                                <div className="mt-0.5 rounded-lg bg-[#00366c]/10 p-2 text-[#00366c]">
                                  <Bell size={15} />
                                </div>

                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-slate-900">
                                    {notification.title ||
                                      "Notification"}
                                  </p>

                                  <p className="mt-1 text-xs leading-5 text-slate-500">
                                    {notification.message ||
                                      "You have a new notification."}
                                  </p>

                                  {notification.created_at && (
                                    <p className="mt-1 text-[11px] text-slate-400">
                                      {formatDate(
                                        notification.created_at,
                                      )}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <Link
                to="/help"
                className="hidden rounded-xl p-2.5 text-slate-600 hover:bg-slate-100 sm:block"
                aria-label="Help"
              >
                <CircleHelp size={20} />
              </Link>

              <Link
                to="/investment"
                className="hidden rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b4d91] sm:flex sm:items-center sm:gap-2"
              >
                Invest Now
                <ArrowRight size={16} />
              </Link>

              <Link
                to="/profile"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white"
                aria-label="Profile"
              >
                DP
              </Link>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {error && (
            <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              <AlertCircle
                size={19}
                className="mt-0.5 shrink-0"
              />
              <div>
                <p className="font-semibold">
                  Some dashboard data could not be
                  loaded.
                </p>
                <p className="mt-0.5 text-xs">
                  {error}
                </p>
              </div>
            </div>
          )}

          <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
                <span>Hospitality</span>
                <ChevronRight size={15} />
                <span className="text-[#00366c]">
                  Management
                </span>
              </div>

              <h1 className="text-2xl font-extrabold tracking-tight text-[#00366c] sm:text-3xl">
                Host Management Dashboard
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Manage your properties, guests and
                hospitality operations.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <select
                  value={selectedPeriod}
                  onChange={(event) =>
                    setSelectedPeriod(
                      event.target.value,
                    )
                  }
                  className="appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-4 pr-10 text-sm font-semibold text-slate-700 outline-none focus:border-[#00366c]"
                >
                  <option>This Month</option>
                  <option>Last Month</option>
                  <option>This Quarter</option>
                </select>

                <ChevronDown
                  size={16}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>

              <button
                type="button"
                onClick={handleExportReport}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-[#00366c] hover:text-[#00366c]"
              >
                <Download size={17} />
                Export Report
              </button>
            </div>
          </div>

          <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div className="rounded-xl bg-blue-50 p-3 text-[#00366c]">
                  <TrendingUp size={21} />
                </div>

                <span className="text-xs font-semibold text-slate-400">
                  Active / Total
                </span>
              </div>

              <p className="text-sm font-medium text-slate-500">
                Occupancy Rate
              </p>

              <div className="mt-1 flex items-end gap-2">
                <p className="text-2xl font-extrabold text-slate-900">
                  {loading ? "—" : `${occupancyRate}%`}
                </p>

                <span className="mb-1 text-xs font-semibold text-slate-400">
                  properties
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
                  <Wallet size={21} />
                </div>

                <span className="text-xs font-semibold text-emerald-600">
                  Revenue
                </span>
              </div>

              <p className="text-sm font-medium text-slate-500">
                Total Revenue
              </p>

              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {loading
                  ? "—"
                  : formatCurrency(
                      summary?.total_revenue,
                    )}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div className="rounded-xl bg-violet-50 p-3 text-violet-700">
                  <Users size={21} />
                </div>

                <span className="text-xs font-semibold text-slate-400">
                  Tenants
                </span>
              </div>

              <p className="text-sm font-medium text-slate-500">
                Active Check-ins
              </p>

              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {loading
                  ? "—"
                  : summary?.active_tenants ??
                    bookings.filter((booking) =>
                      getBookingStatus(
                        booking,
                      )
                        .toLowerCase()
                        .includes("active"),
                    ).length}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div className="rounded-xl bg-amber-50 p-3 text-amber-700">
                  <AlertCircle size={21} />
                </div>

                <span className="text-xs font-semibold text-amber-600">
                  Attention
                </span>
              </div>

              <p className="text-sm font-medium text-slate-500">
                Pending Maintenance
              </p>

              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {loading
                  ? "—"
                  : summary
                      ?.pending_maintenance_tickets ??
                    0}
              </p>
            </div>
          </section>

          <section className="mb-8 grid gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)]">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-bold text-slate-900">
                    Upcoming Guest Stays
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Your latest booking activity
                  </p>
                </div>

                <Link
                  to="/transactions"
                  className="flex items-center gap-1 text-sm font-bold text-[#00366c]"
                >
                  View All
                  <ArrowRight size={15} />
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px]">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/70 text-left text-xs font-bold uppercase tracking-wide text-slate-400">
                      <th className="px-5 py-4">
                        Guest
                      </th>
                      <th className="px-5 py-4">
                        Property
                      </th>
                      <th className="px-5 py-4">
                        Stay
                      </th>
                      <th className="px-5 py-4">
                        Status
                      </th>
                      <th className="px-5 py-4 text-right">
                        Action
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredBookings.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-5 py-12 text-center text-sm text-slate-500"
                        >
                          No guest stays found.
                        </td>
                      </tr>
                    ) : (
                      filteredBookings
                        .slice(0, 8)
                        .map((booking, index) => {
                          const guest =
                            getGuestName(booking);

                          const property =
                            getPropertyName(
                              booking,
                            );

                          const status =
                            getBookingStatus(
                              booking,
                            );

                          const checkIn =
                            booking.check_in ||
                            booking.checkIn;

                          const checkOut =
                            booking.check_out ||
                            booking.checkOut;

                          return (
                            <tr
                              key={
                                booking.id ||
                                `booking-${index}`
                              }
                              className="border-b border-slate-100 last:border-0"
                            >
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#00366c]/10 text-xs font-bold text-[#00366c]">
                                    {getInitials(
                                      guest,
                                    )}
                                  </div>

                                  <span className="text-sm font-semibold text-slate-800">
                                    {guest}
                                  </span>
                                </div>
                              </td>

                              <td className="px-5 py-4 text-sm text-slate-600">
                                {property}
                              </td>

                              <td className="px-5 py-4">
                                <div className="flex items-center gap-2 text-sm text-slate-600">
                                  <CalendarDays
                                    size={15}
                                    className="text-slate-400"
                                  />

                                  <span>
                                    {formatDate(
                                      checkIn,
                                    )}{" "}
                                    -{" "}
                                    {formatDate(
                                      checkOut,
                                    )}
                                  </span>
                                </div>
                              </td>

                              <td className="px-5 py-4">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${statusClasses(
                                    status,
                                  )}`}
                                >
                                  {status}
                                </span>
                              </td>

                              <td className="px-5 py-4 text-right">
                                <div className="relative inline-block">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedBooking(
                                        (
                                          current,
                                        ) =>
                                          current ===
                                          (booking.id ||
                                            String(
                                              index,
                                            ))
                                            ? null
                                            : booking.id ||
                                              String(
                                                index,
                                              ),
                                      )
                                    }
                                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                    aria-label="Booking actions"
                                  >
                                    <MoreHorizontal
                                      size={18}
                                    />
                                  </button>

                                  {selectedBooking ===
                                    (booking.id ||
                                      String(
                                        index,
                                      )) && (
                                    <div className="absolute right-0 z-20 mt-1 w-36 rounded-xl border border-slate-200 bg-white p-1 text-left shadow-lg">
                                      <Link
                                        to="/transactions"
                                        className="block rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                        onClick={() =>
                                          setSelectedBooking(
                                            null,
                                          )
                                        }
                                      >
                                        View details
                                      </Link>

                                      <Link
                                        to="/messages"
                                        className="block rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                                        onClick={() =>
                                          setSelectedBooking(
                                            null,
                                          )
                                        }
                                      >
                                        Contact guest
                                      </Link>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-slate-900">
                    Live Feedback
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Recent guest feedback
                  </p>
                </div>

                <div className="flex items-center gap-1 text-sm font-bold text-[#D4A017]">
                  <Star
                    size={16}
                    fill="currentColor"
                  />
                  {averageRating
                    ? averageRating.toFixed(1)
                    : "—"}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
                      {getInitials(
                        `${latestReview.user?.first_name || "G"} ${
                          latestReview.user?.last_name || "uest"
                        }`,
                      )}
                    </div>

                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {`${latestReview.user?.first_name || "Guest"} ${
                          latestReview.user?.last_name || ""
                        }`.trim()}
                      </p>

                      <div className="mt-0.5 flex gap-0.5">
                        {Array.from({
                          length: 5,
                        }).map((_, index) => (
                          <Star
                            key={index}
                            size={12}
                            className={
                              index <
                              Number(
                                latestReview.rating ||
                                  0,
                              )
                                ? "text-[#D4A017]"
                                : "text-slate-300"
                            }
                            fill={
                              index <
                              Number(
                                latestReview.rating ||
                                  0,
                              )
                                ? "currentColor"
                                : "none"
                            }
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {latestReview.created_at && (
                    <span className="text-[11px] text-slate-400">
                      {formatDate(
                        latestReview.created_at,
                      )}
                    </span>
                  )}
                </div>

                <p className="text-sm leading-6 text-slate-600">
                  “
                  {latestReview.comment ||
                    "No written feedback available."}
                  ”
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-100 p-3">
                  <p className="text-xs text-slate-400">
                    Reviews
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900">
                    {reviews.length}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 p-3">
                  <p className="text-xs text-slate-400">
                    Rating
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900">
                    {averageRating
                      ? averageRating.toFixed(1)
                      : "—"}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="mb-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-slate-900">
                    Concierge Requests
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Requests requiring your attention
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
                  <Bell size={18} />
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-4">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Concierge requests
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Check your latest notifications for
                      active guest requests.
                    </p>
                  </div>

                  <Link
                    to="/notifications"
                    className="shrink-0 rounded-lg bg-[#00366c] px-3 py-2 text-xs font-bold text-white hover:bg-[#0b4d91]"
                  >
                    Review
                  </Link>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-4">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Guest activity
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {unreadNotifications} unread notification
                      {unreadNotifications === 1
                        ? ""
                        : "s"}
                    </p>
                  </div>

                  <Link
                    to="/notifications"
                    className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    View
                  </Link>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-slate-900">
                    Operational Snapshot
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Quick access to your management tools
                  </p>
                </div>

                <Activity
                  size={20}
                  className="text-[#00366c]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                <Link
                  to="/properties"
                  className="group rounded-xl border border-slate-100 p-4 transition hover:border-[#00366c]/20 hover:bg-blue-50/40"
                >
                  <Building2
                    size={20}
                    className="text-[#00366c]"
                  />
                  <p className="mt-3 text-sm font-bold text-slate-900">
                    Properties
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {summary?.total_properties ?? 0} total
                  </p>
                  <ArrowRight
                    size={15}
                    className="mt-3 text-slate-400 transition group-hover:translate-x-1 group-hover:text-[#00366c]"
                  />
                </Link>

                <Link
                  to="/transactions"
                  className="group rounded-xl border border-slate-100 p-4 transition hover:border-[#00366c]/20 hover:bg-blue-50/40"
                >
                  <Wallet
                    size={20}
                    className="text-[#00366c]"
                  />
                  <p className="mt-3 text-sm font-bold text-slate-900">
                    Transactions
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Revenue and payments
                  </p>
                  <ArrowRight
                    size={15}
                    className="mt-3 text-slate-400 transition group-hover:translate-x-1 group-hover:text-[#00366c]"
                  />
                </Link>

                <Link
                  to="/digital-deed-analytics-desktop"
                  className="group rounded-xl border border-slate-100 p-4 transition hover:border-[#00366c]/20 hover:bg-blue-50/40"
                >
                  <BarChart3
                    size={20}
                    className="text-[#00366c]"
                  />
                  <p className="mt-3 text-sm font-bold text-slate-900">
                    Analytics
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Performance insights
                  </p>
                  <ArrowRight
                    size={15}
                    className="mt-3 text-slate-400 transition group-hover:translate-x-1 group-hover:text-[#00366c]"
                  />
                </Link>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold text-slate-900">
                  Property Overview
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Recently approved properties associated
                  with your dashboard.
                </p>
              </div>

              <Link
                to="/properties"
                className="flex items-center gap-1 text-sm font-bold text-[#00366c]"
              >
                Manage Properties
                <ArrowRight size={15} />
              </Link>
            </div>

            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {properties.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 md:col-span-2 xl:col-span-3">
                  No approved properties found.
                </div>
              ) : (
                properties.slice(0, 6).map((property) => (
                  <div
                    key={property.id}
                    className="rounded-xl border border-slate-100 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="rounded-xl bg-blue-50 p-2.5 text-[#00366c]">
                          <Home size={18} />
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {property.property_title ||
                              "Untitled Property"}
                          </p>

                          <p className="mt-1 truncate text-xs text-slate-500">
                            {property.city ||
                              property.address ||
                              "Location unavailable"}
                          </p>
                        </div>
                      </div>

                      {property.is_verified && (
                        <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">
                          <Check size={11} />
                          Verified
                        </span>
                      )}
                    </div>

                    <div className="mt-4 flex items-end justify-between">
                      <div>
                        <p className="text-xs text-slate-400">
                          Price
                        </p>
                        <p className="mt-1 text-sm font-extrabold text-[#00366c]">
                          {formatCurrency(
                            property.price,
                          )}
                        </p>
                      </div>

                      <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-bold capitalize text-slate-500">
                        {(
                          property.availability_status ||
                          property.status ||
                          "available"
                        ).replace(
                          /_/g,
                          " ",
                        )}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
