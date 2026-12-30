import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Bell,
  BookOpen,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  FileText,
  Home,
  LayoutDashboard,
  Medal,
  Menu,
  Percent,
  Search,
  ShieldCheck,
  Star,
  TrendingUp,
  UserRound,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type Metric =
  | "Listings"
  | "Approved"
  | "Views"
  | "Favorites";

interface RecentListing {
  id: string;
  property_title: string;
  status: string;
  availability_status: string;
  view_count: number;
  city: string;
  price: string | number;
  images?: string[];
}

interface AgentDashboard {
  role: string;
  summary: {
    total_listings: number;
    approved_listings: number;
    pending_listings: number;
    total_views: number;
    total_favorites: number;
  };
  recent_listings: RecentListing[];
}

interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  status: string;
  is_verified: boolean;
  avatar: string | null;
  phone?: string;
  agency_name?: string;
  years_experience?: number;
  license_number?: string;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
}

interface TransactionStats {
  total_transactions: number;
  completed: number;
  pending: number;
  in_escrow: number;
  disputed: number;
  refunded: number;
  total_amount_spent: number;
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

const sidebarItems = [
  {
    label: "Dashboard",
    path: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Training",
    path: "/help",
    icon: BookOpen,
  },
  {
    label: "Resources",
    path: "/explore-properties",
    icon: FileText,
  },
  {
    label: "Support",
    path: "/help",
    icon: CircleHelp,
  },
  {
    label: "Profile",
    path: "/profile",
    icon: UserRound,
  },
];

const metricItems: {
  label: Metric;
  icon: typeof BriefcaseBusiness;
}[] = [
  { label: "Listings", icon: BriefcaseBusiness },
  { label: "Approved", icon: CheckCircle2 },
  { label: "Views", icon: TrendingUp },
  { label: "Favorites", icon: Star },
];

function getInitials(firstName?: string, lastName?: string) {
  const first = firstName?.trim().charAt(0) ?? "";
  const last = lastName?.trim().charAt(0) ?? "";
  return `${first}${last}`.toUpperCase() || "DP";
}

function formatCurrency(value: string | number) {
  const numericValue =
    typeof value === "number"
      ? value
      : Number(String(value).replace(/[^0-9.-]+/g, ""));

  if (!Number.isFinite(numericValue)) {
    return "₦0";
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(numericValue);
}

function formatDate(date: string) {
  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "";
  }

  return parsed.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatCompactNumber(value: number) {
  return new Intl.NumberFormat("en-NG", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function Avatar({
  profile,
  size = "md",
}: {
  profile: UserProfile | null;
  size?: "sm" | "md" | "lg";
}) {
  const initials = getInitials(profile?.first_name, profile?.last_name);

  const sizeClass =
    size === "lg"
      ? "h-16 w-16 text-lg"
      : size === "sm"
        ? "h-9 w-9 text-xs"
        : "h-11 w-11 text-sm";

  if (profile?.avatar) {
    return (
      <img
        src={profile.avatar}
        alt={`${profile.first_name} ${profile.last_name}`}
        className={`${sizeClass} rounded-full object-cover ring-2 ring-white`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-[#0b4d91] font-bold text-white ring-2 ring-white`}
    >
      {initials}
    </div>
  );
}

function BuildingIcon() {
  return (
    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white shadow-sm">
      <Home className="h-5 w-5" />
    </div>
  );
}

export default function AgentLeaderboardRecognitionTwo() {
  const navigate = useNavigate();

  const [dashboard, setDashboard] = useState<AgentDashboard | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);

  const [activeMetric, setActiveMetric] = useState<Metric>("Listings");
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingStats, setLoadingStats] = useState(false);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [error, setError] = useState("");

  const loadPageData = useCallback(async () => {
    setLoading(true);
    setError("");

    const [dashboardResult, profileResult, notificationsResult] =
      await Promise.allSettled([
        api<ApiEnvelope<AgentDashboard>>("/dashboard/agent"),
        api<ApiEnvelope<UserProfile>>("/user/fetch-user"),
        api<NotificationItem[]>("/notification/my-notifications"),
      ]);

    let hasError = false;

    if (dashboardResult.status === "fulfilled") {
      const result = dashboardResult.value;
      setDashboard(result.data ?? null);

      if (!result.data) {
        hasError = true;
      }
    } else {
      hasError = true;
    }

    if (profileResult.status === "fulfilled") {
      const result = profileResult.value;
      setProfile(result.data ?? null);
    } else {
      hasError = true;
    }

    if (notificationsResult.status === "fulfilled") {
      const result = notificationsResult.value;
      setNotifications(Array.isArray(result) ? result : []);
    } else {
      hasError = true;
    }

    if (hasError) {
      setError("Some dashboard information could not be loaded.");
    }

    setLoading(false);
  }, []);

  const loadTransactionStats = useCallback(async () => {
    setLoadingStats(true);

    try {
      const result = await api<TransactionStats>("/transaction/stats/my-stat");
      setTransactionStats(result);
      setStatsOpen(true);
    } catch {
      setError("Unable to load transaction statistics.");
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData]);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );

  const filteredListings = useMemo(() => {
    const listings = dashboard?.recent_listings ?? [];
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return listings;
    }

    return listings.filter((listing) =>
      [
        listing.property_title,
        listing.city,
        listing.status,
        listing.availability_status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [dashboard?.recent_listings, searchQuery]);

  const metricValue = useMemo(() => {
    if (!dashboard) {
      return "0";
    }

    const summary = dashboard.summary;

    switch (activeMetric) {
      case "Approved":
        return String(summary.approved_listings);
      case "Views":
        return formatCompactNumber(summary.total_views);
      case "Favorites":
        return formatCompactNumber(summary.total_favorites);
      case "Listings":
      default:
        return String(summary.total_listings);
    }
  }, [activeMetric, dashboard]);

  const metricDescription = useMemo(() => {
    if (!dashboard) {
      return "Loading performance data";
    }

    switch (activeMetric) {
      case "Approved":
        return `${dashboard.summary.pending_listings} pending review`;
      case "Views":
        return "Total property views";
      case "Favorites":
        return "Total property favorites";
      case "Listings":
      default:
        return "Total properties listed";
    }
  }, [activeMetric, dashboard]);

  const displayName = useMemo(() => {
    if (!profile) {
      return "Agent";
    }

    return `${profile.first_name} ${profile.last_name}`.trim() || "Agent";
  }, [profile]);

  const markNotificationRead = useCallback(async (id: string) => {
    try {
      await api(`/notification/${id}/read`, {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === id
            ? { ...notification, is_read: true }
            : notification,
        ),
      );
    } catch {
      setError("Unable to mark notification as read.");
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    if (unreadCount === 0) {
      return;
    }

    setNotificationLoading(true);

    try {
      await api("/notification/read-all", {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
        })),
      );
    } catch {
      setError("Unable to mark all notifications as read.");
    } finally {
      setNotificationLoading(false);
    }
  }, [unreadCount]);

  const handleNotificationClick = useCallback(
    async (notification: NotificationItem) => {
      if (!notification.is_read) {
        await markNotificationRead(notification.id);
      }
    },
    [markNotificationRead],
  );

  const handleViewRanking = useCallback(() => {
    if (dashboard?.recent_listings?.length) {
      setSearchQuery("");
      setActiveMetric("Listings");
      window.scrollTo({
        top: document.body.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [dashboard?.recent_listings?.length]);

  const summary = dashboard?.summary;

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-sans text-slate-900">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/40 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 transform bg-white shadow-xl transition-transform duration-200 md:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col border-r border-slate-200">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5">
            <Link
              to="/dashboard"
              className="flex items-center gap-3"
              onClick={() => setMobileMenuOpen(false)}
            >
              <BuildingIcon />
              <div>
                <p className="text-base font-extrabold tracking-tight text-[#00366c]">
                  AgentPortal
                </p>
                <p className="text-xs text-slate-500">DomyHeritage</p>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="border-b border-slate-100 px-5 py-5">
            <div className="flex items-center gap-3">
              <Avatar profile={profile} size="lg" />
              <div className="min-w-0">
                <p className="truncate font-bold text-slate-900">{displayName}</p>
                <p className="truncate text-xs text-slate-500">
                  {profile?.agency_name || "Real Estate Professional"}
                </p>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-medium text-slate-500">
                  Agent verification
                </span>
                <span
                  className={`font-bold ${
                    profile?.is_verified
                      ? "text-emerald-600"
                      : "text-amber-600"
                  }`}
                >
                  {profile?.is_verified ? "Verified" : "Pending"}
                </span>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${
                    profile?.is_verified ? "w-full bg-[#0b4d91]" : "w-1/2 bg-[#d4a017]"
                  }`}
                />
              </div>
            </div>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto p-4">
            {sidebarItems.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={`${item.label}-${item.path}`}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-[#eef5fb] hover:text-[#00366c]"
                >
                  <Icon className="h-5 w-5" />
                  {item.label}
                  <ChevronRight className="ml-auto h-4 w-4 opacity-50" />
                </Link>
              );
            })}
          </nav>

          <div className="m-4 rounded-2xl bg-[#00366c] p-4 text-white">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#ffc641]" />
              <span className="text-sm font-bold">Verified Agent</span>
            </div>
            <p className="text-xs leading-5 text-blue-100">
              Keep your profile and property information accurate for a trusted
              marketplace experience.
            </p>
            <Link
              to="/profile"
              className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#ffc641]"
            >
              View profile
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </aside>

      <div className="md:pl-72">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-6 w-6" />
            </button>

            <div className="hidden md:block">
              <p className="text-sm font-semibold text-slate-500">
                Agent performance
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((current) => !current)}
                  className="relative rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100"
                  aria-label="Notifications"
                  aria-expanded={notificationsOpen}
                >
                  <Bell className="h-5 w-5" />

                  {unreadCount > 0 && (
                    <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Notifications
                        </h3>
                        <p className="text-xs text-slate-500">
                          {unreadCount} unread
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        disabled={
                          unreadCount === 0 || notificationLoading
                        }
                        className="text-xs font-bold text-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {notificationLoading ? "Updating..." : "Mark all read"}
                      </button>
                    </div>

                    <div className="max-h-96 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="px-5 py-10 text-center">
                          <Bell className="mx-auto h-8 w-8 text-slate-300" />
                          <p className="mt-2 text-sm font-semibold text-slate-600">
                            No notifications
                          </p>
                        </div>
                      ) : (
                        notifications.map((notification) => (
                          <button
                            key={notification.id}
                            type="button"
                            onClick={() =>
                              void handleNotificationClick(notification)
                            }
                            className={`w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                              !notification.is_read ? "bg-blue-50/50" : ""
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div
                                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                                  notification.is_read
                                    ? "bg-slate-100 text-slate-500"
                                    : "bg-[#00366c] text-white"
                                }`}
                              >
                                <Bell className="h-4 w-4" />
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-2">
                                  <p className="text-xs font-bold text-slate-900">
                                    {notification.title}
                                  </p>

                                  {!notification.is_read && (
                                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#0b4d91]" />
                                  )}
                                </div>

                                <p className="mt-1 text-xs leading-5 text-slate-600">
                                  {notification.message}
                                </p>

                                <p className="mt-1 text-[10px] text-slate-400">
                                  {formatDate(notification.created_at)}
                                </p>
                              </div>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="hidden h-8 w-px bg-slate-200 sm:block" />

              <div className="hidden items-center gap-2 sm:flex">
                <Avatar profile={profile} size="sm" />
                <span className="max-w-32 truncate text-sm font-bold text-slate-700">
                  {displayName}
                </span>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {error && (
            <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <p className="text-sm font-medium">{error}</p>
            </div>
          )}

          <section className="mb-7">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#0b4d91]">
                  <Medal className="h-4 w-4" />
                  Recognition &amp; Performance
                </div>

                <h1 className="text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                  Agent Dashboard
                </h1>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                  Monitor your real property activity, approved listings,
                  property views, favorites, and recent listings.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void loadTransactionStats()}
                  disabled={loadingStats}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:border-[#0b4d91] hover:text-[#0b4d91] disabled:cursor-wait disabled:opacity-60"
                >
                  <Percent className="h-4 w-4" />
                  {loadingStats ? "Loading..." : "View Stats"}
                </button>

                <span className="hidden rounded-xl bg-[#eef5fb] px-4 py-2.5 text-xs font-bold text-[#00366c] sm:inline-flex">
                  Live profile
                </span>
              </div>
            </div>
          </section>

          <section className="mb-6 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
            <div className="rounded-[20px] bg-[#00366c] p-5 text-white shadow-lg sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <Avatar profile={profile} size="lg" />

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200">
                      Current Agent
                    </p>
                    <h2 className="mt-1 text-xl font-extrabold">
                      {loading ? "Loading..." : displayName}
                    </h2>
                    <p className="mt-1 text-sm text-blue-100">
                      {profile?.agency_name || "Real Estate Professional"}
                    </p>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Link
                    to="/profile"
                    className="inline-flex items-center justify-center rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#00366c] transition hover:bg-blue-50"
                  >
                    View Profile
                  </Link>

                  <button
                    type="button"
                    onClick={() => navigate("/messages")}
                    className="inline-flex items-center justify-center rounded-xl border border-white/30 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/10"
                  >
                    Contact
                  </button>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-white/10 p-4">
                  <p className="text-xs text-blue-200">Listings</p>
                  <p className="mt-1 text-2xl font-extrabold">
                    {summary?.total_listings ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl bg-white/10 p-4">
                  <p className="text-xs text-blue-200">Approved</p>
                  <p className="mt-1 text-2xl font-extrabold">
                    {summary?.approved_listings ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl bg-white/10 p-4">
                  <p className="text-xs text-blue-200">Views</p>
                  <p className="mt-1 text-2xl font-extrabold">
                    {formatCompactNumber(summary?.total_views ?? 0)}
                  </p>
                </div>

                <div className="rounded-2xl bg-white/10 p-4">
                  <p className="text-xs text-blue-200">Favorites</p>
                  <p className="mt-1 text-2xl font-extrabold">
                    {formatCompactNumber(summary?.total_favorites ?? 0)}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.15em] text-slate-400">
                    Performance
                  </p>
                  <h2 className="mt-1 text-lg font-extrabold text-slate-900">
                    Real activity
                  </h2>
                </div>

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eef5fb] text-[#0b4d91]">
                  <TrendingUp className="h-5 w-5" />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {metricItems.map((metric) => {
                  const Icon = metric.icon;
                  const active = activeMetric === metric.label;

                  return (
                    <button
                      key={metric.label}
                      type="button"
                      onClick={() => setActiveMetric(metric.label)}
                      className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition ${
                        active
                          ? "bg-[#00366c] text-white shadow-sm"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {metric.label}
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 rounded-2xl bg-[#f7f9fc] p-5">
                <p className="text-xs font-semibold text-slate-500">
                  {activeMetric}
                </p>
                <p className="mt-1 text-3xl font-extrabold text-[#00366c]">
                  {loading ? "—" : metricValue}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {metricDescription}
                </p>
              </div>
            </div>
          </section>

          <section
            id="agent-listings"
            className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm"
          >
            <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-950">
                    Recent Property Activity
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Listings returned from your agent dashboard.
                  </p>
                </div>

                <div className="relative w-full lg:max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search listings..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[#0b4d91] focus:bg-white focus:ring-2 focus:ring-[#0b4d91]/10"
                  />
                </div>
              </div>
            </div>

            {loading ? (
              <div className="space-y-3 p-5 sm:p-6">
                {[1, 2, 3].map((item) => (
                  <div
                    key={item}
                    className="h-20 animate-pulse rounded-2xl bg-slate-100"
                  />
                ))}
              </div>
            ) : filteredListings.length === 0 ? (
              <div className="px-5 py-14 text-center sm:px-6">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <BriefcaseBusiness className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-slate-800">
                  No listings found
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {searchQuery
                    ? "Try a different search."
                    : "No recent listings were returned for this account."}
                </p>
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[760px]">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-left">
                        <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                          Property
                        </th>
                        <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                          Status
                        </th>
                        <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                          Availability
                        </th>
                        <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                          Views
                        </th>
                        <th className="px-6 py-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                          Price
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredListings.map((listing) => (
                        <tr
                          key={listing.id}
                          className="border-b border-slate-100 last:border-0"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#eef5fb] text-[#0b4d91]">
                                {listing.images?.[0] ? (
                                  <img
                                    src={listing.images[0]}
                                    alt={listing.property_title}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <Home className="h-5 w-5" />
                                )}
                              </div>

                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-slate-900">
                                  {listing.property_title}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {listing.city}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-6 py-4">
                            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold capitalize text-emerald-700">
                              {listing.status}
                            </span>
                          </td>

                          <td className="px-6 py-4 text-sm font-medium capitalize text-slate-600">
                            {listing.availability_status}
                          </td>

                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                              <TrendingUp className="h-4 w-4 text-[#0b4d91]" />
                              {formatCompactNumber(listing.view_count)}
                            </div>
                          </td>

                          <td className="px-6 py-4 text-sm font-extrabold text-[#00366c]">
                            {formatCurrency(listing.price)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="divide-y divide-slate-100 md:hidden">
                  {filteredListings.map((listing) => (
                    <div key={listing.id} className="p-5">
                      <div className="flex gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#eef5fb] text-[#0b4d91]">
                          {listing.images?.[0] ? (
                            <img
                              src={listing.images[0]}
                              alt={listing.property_title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Home className="h-5 w-5" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="truncate text-sm font-bold text-slate-900">
                                {listing.property_title}
                              </h3>
                              <p className="mt-1 text-xs text-slate-500">
                                {listing.city}
                              </p>
                            </div>

                            <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold capitalize text-emerald-700">
                              {listing.status}
                            </span>
                          </div>

                          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                            <span className="flex items-center gap-1">
                              <TrendingUp className="h-3.5 w-3.5 text-[#0b4d91]" />
                              {formatCompactNumber(listing.view_count)} views
                            </span>
                            <span className="capitalize">
                              {listing.availability_status}
                            </span>
                            <span className="font-bold text-[#00366c]">
                              {formatCurrency(listing.price)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-xs text-slate-500">
                Showing {filteredListings.length} of{" "}
                {dashboard?.recent_listings?.length ?? 0} recent listings
              </p>

              <button
                type="button"
                onClick={handleViewRanking}
                disabled={!dashboard?.recent_listings?.length}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-40"
              >
                View Full Ranking
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </section>

          <section className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Current Leader
                </p>
                <Medal className="h-5 w-5 text-[#d4a017]" />
              </div>
              <p className="mt-3 text-lg font-extrabold text-slate-900">
                {displayName}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Your current agent dashboard
              </p>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Property Reach
                </p>
                <TrendingUp className="h-5 w-5 text-[#0b4d91]" />
              </div>
              <p className="mt-3 text-lg font-extrabold text-slate-900">
                {formatCompactNumber(summary?.total_views ?? 0)} views
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Across your dashboard listings
              </p>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Recognition
                </p>
                <Star className="h-5 w-5 text-[#d4a017]" />
              </div>
              <p className="mt-3 text-lg font-extrabold text-slate-900">
                {formatCompactNumber(summary?.total_favorites ?? 0)} favorites
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Engagement with your properties
              </p>
            </div>
          </section>
        </main>
      </div>

      {statsOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setStatsOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-[24px] bg-white p-5 shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
                  Transaction statistics
                </p>
                <h2 className="mt-1 text-2xl font-extrabold text-slate-950">
                  My Stats
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Statistics returned for your authenticated account.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStatsOpen(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close statistics"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {transactionStats ? (
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-[#f7f9fc] p-4">
                  <p className="text-xs text-slate-500">Transactions</p>
                  <p className="mt-1 text-xl font-extrabold text-[#00366c]">
                    {transactionStats.total_transactions}
                  </p>
                </div>

                <div className="rounded-2xl bg-emerald-50 p-4">
                  <p className="text-xs text-emerald-700">Completed</p>
                  <p className="mt-1 text-xl font-extrabold text-emerald-700">
                    {transactionStats.completed}
                  </p>
                </div>

                <div className="rounded-2xl bg-amber-50 p-4">
                  <p className="text-xs text-amber-700">Pending</p>
                  <p className="mt-1 text-xl font-extrabold text-amber-700">
                    {transactionStats.pending}
                  </p>
                </div>

                <div className="rounded-2xl bg-blue-50 p-4">
                  <p className="text-xs text-blue-700">In Escrow</p>
                  <p className="mt-1 text-xl font-extrabold text-blue-700">
                    {transactionStats.in_escrow}
                  </p>
                </div>

                <div className="rounded-2xl bg-red-50 p-4">
                  <p className="text-xs text-red-700">Disputed</p>
                  <p className="mt-1 text-xl font-extrabold text-red-700">
                    {transactionStats.disputed}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-100 p-4">
                  <p className="text-xs text-slate-500">Refunded</p>
                  <p className="mt-1 text-xl font-extrabold text-slate-700">
                    {transactionStats.refunded}
                  </p>
                </div>

                <div className="col-span-2 rounded-2xl bg-[#00366c] p-4 text-white sm:col-span-3">
                  <p className="text-xs text-blue-200">Total Amount Spent</p>
                  <p className="mt-1 text-2xl font-extrabold">
                    {formatCurrency(transactionStats.total_amount_spent)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-sm text-slate-500">
                No transaction statistics available.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
