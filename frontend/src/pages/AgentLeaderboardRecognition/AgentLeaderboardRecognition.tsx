import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Bell,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Download,
  Eye,
  FileText,
  Heart,
  Home,
  Menu,
  Medal,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Trophy,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type Period = "Daily" | "Weekly" | "Monthly";
type Category =
  | "Most Sales"
  | "Most Qualified Buyers"
  | "Highest Sales Value";

interface AgentDashboardSummary {
  total_listings: number;
  approved_listings: number;
  pending_listings: number;
  total_views: number;
  total_favorites: number;
}

interface AgentListing {
  id: string;
  property_title: string;
  status: string;
  availability_status: string;
  view_count: number;
  city: string;
  price: string | number;
  images: string[];
}

interface AgentDashboard {
  role: string;
  summary: AgentDashboardSummary;
  recent_listings: AgentListing[];
}

interface DashboardResponse {
  success: boolean;
  data: AgentDashboard;
}

interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  status: string;
  is_verified: boolean;
  kyc_status: string;
  avatar: string | null;
  phone?: string;
  agency_name?: string;
  years_experience?: number;
  license_number?: string;
}

interface UserProfileResponse {
  success: boolean;
  data: UserProfile;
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

interface ApiErrorShape {
  message?: string;
}

const formatCurrency = (value: number | string) => {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "₦0";
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatNumber = (value: number) =>
  new Intl.NumberFormat("en-NG").format(value);

const formatDate = (value: string) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Recently";
  }

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const getInitials = (firstName?: string, lastName?: string) => {
  const first = firstName?.trim().charAt(0) ?? "";
  const last = lastName?.trim().charAt(0) ?? "";

  return `${first}${last}`.toUpperCase() || "DH";
};

const getDisplayName = (profile: UserProfile | null) => {
  if (!profile) {
    return "Heritage Member";
  }

  const name = `${profile.first_name ?? ""} ${profile.last_name ?? ""}`.trim();

  return name || profile.email || "Heritage Member";
};

const getApiErrorMessage = (error: unknown) => {
  if (error && typeof error === "object") {
    const candidate = error as ApiErrorShape;

    if (candidate.message) {
      return candidate.message;
    }
  }

  return "Unable to load the requested information.";
};

export default function AgentLeaderboardRecognition() {
  const navigate = useNavigate();

  const [period, setPeriod] = useState<Period>("Monthly");
  const [category, setCategory] = useState<Category>("Most Sales");

  const [dashboard, setDashboard] = useState<AgentDashboard | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [error, setError] = useState("");

  const loadPageData = useCallback(async () => {
    setError("");

    try {
      const [dashboardResponse, profileResponse, notificationResponse, statsResponse] =
        await Promise.all([
          api<DashboardResponse>("/dashboard/agent"),
          api<UserProfileResponse>("/user/fetch-user"),
          api<NotificationItem[]>("/notification/my-notifications"),
          api<TransactionStats>("/transaction/stats/my-stat"),
        ]);

      setDashboard(dashboardResponse.data);
      setProfile(profileResponse.data);
      setNotifications(
        Array.isArray(notificationResponse) ? notificationResponse : [],
      );
      setTransactionStats(statsResponse);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadPageData();
  };

  const unreadNotifications = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );

  const agentName = getDisplayName(profile);
  const agencyName =
    profile?.agency_name?.trim() || "DomyHeritage Agent";
  const initials = getInitials(profile?.first_name, profile?.last_name);

  const dashboardSummary = dashboard?.summary ?? {
    total_listings: 0,
    approved_listings: 0,
    pending_listings: 0,
    total_views: 0,
    total_favorites: 0,
  };

  const recentListings = dashboard?.recent_listings ?? [];

  const sortedListings = useMemo(() => {
    const listings = [...recentListings];

    if (category === "Highest Sales Value") {
      return listings.sort((a, b) => Number(b.price) - Number(a.price));
    }

    if (category === "Most Qualified Buyers") {
      return listings.sort((a, b) => b.view_count - a.view_count);
    }

    return listings.sort((a, b) => b.view_count - a.view_count);
  }, [category, recentListings]);

  const markNotificationRead = async (notificationId: string) => {
    try {
      await api(`/notification/${notificationId}/read`, {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification,
        ),
      );
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  };

  const markAllNotificationsRead = async () => {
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
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  };

  const downloadReport = () => {
    const report = [
      "DOMYHERITAGE AGENT PERFORMANCE REPORT",
      "",
      `Agent: ${agentName}`,
      `Agency: ${agencyName}`,
      `Period: ${period}`,
      `Category: ${category}`,
      "",
      "LISTING SUMMARY",
      `Total Listings: ${dashboardSummary.total_listings}`,
      `Approved Listings: ${dashboardSummary.approved_listings}`,
      `Pending Listings: ${dashboardSummary.pending_listings}`,
      `Total Views: ${dashboardSummary.total_views}`,
      `Total Favorites: ${dashboardSummary.total_favorites}`,
      "",
      "RECENT LISTINGS",
      ...recentListings.map(
        (listing, index) =>
          `${index + 1}. ${listing.property_title} | ${listing.city} | ${formatCurrency(
            listing.price,
          )} | ${listing.status} | ${listing.view_count} views`,
      ),
      "",
      "TRANSACTION STATISTICS",
      `Total Transactions: ${transactionStats?.total_transactions ?? 0}`,
      `Completed: ${transactionStats?.completed ?? 0}`,
      `Pending: ${transactionStats?.pending ?? 0}`,
      `In Escrow: ${transactionStats?.in_escrow ?? 0}`,
      `Disputed: ${transactionStats?.disputed ?? 0}`,
      `Refunded: ${transactionStats?.refunded ?? 0}`,
      `Total Amount Spent: ${formatCurrency(
        transactionStats?.total_amount_spent ?? 0,
      )}`,
    ].join("\n");

    const blob = new Blob([report], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "domyheritage-agent-performance-report.txt";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  };

  const openStats = () => {
    setStatsOpen(true);
  };

  const navigationItems = [
    {
      label: "Dashboard",
      icon: Home,
      path: "/dashboard",
    },
    {
      label: "Investments",
      icon: Wallet,
      path: "/investment",
    },
    {
      label: "Properties",
      icon: Building2,
      path: "/properties",
    },
    {
      label: "Transactions",
      icon: Activity,
      path: "/transactions",
    },
    {
      label: "Leaderboard",
      icon: Trophy,
      path: "/agent-leaderboard-recognition",
      active: true,
    },
    {
      label: "Support",
      icon: Users,
      path: "/help",
    },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] text-[#00366c]">
        <div className="flex min-h-screen items-center justify-center">
          <div className="flex flex-col items-center gap-4">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#dce8f5] border-t-[#00366c]" />
            <p className="text-sm font-semibold text-[#00366c]">
              Preparing for DomyHeritage
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="fixed inset-x-0 top-0 z-40 h-16 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((current) => !current)}
              className="rounded-xl p-2 text-[#00366c] hover:bg-slate-100 lg:hidden"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>

            <Link
              to="/dashboard"
              className="flex items-center gap-2"
              aria-label="DomyHeritage dashboard"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <Building2 className="h-5 w-5" />
              </div>
              <span className="hidden text-lg font-extrabold tracking-tight text-[#00366c] sm:block">
                DomyHeritage
              </span>
            </Link>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() => navigate("/property-search-filters")}
              className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#00366c]"
              aria-label="Search properties"
            >
              <Search className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setNotificationOpen((current) => !current)}
              className="relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#00366c]"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />

              {unreadNotifications > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d4a017] px-1 text-[9px] font-bold text-white">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate("/settings")}
              className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#00366c]"
              aria-label="Settings"
            >
              <Settings className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/profile")}
              className="ml-1 flex items-center gap-3 rounded-xl px-2 py-1.5 transition hover:bg-slate-100"
            >
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt={agentName}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
                  {initials}
                </div>
              )}

              <div className="hidden text-left xl:block">
                <p className="max-w-[160px] truncate text-sm font-bold text-slate-800">
                  {agentName}
                </p>
                <p className="text-[11px] text-slate-500">
                  {profile?.is_verified ? "Verified Account" : "Account Pending"}
                </p>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-1 md:hidden">
            <button
              type="button"
              onClick={() => setNotificationOpen((current) => !current)}
              className="relative rounded-xl p-2.5 text-slate-500"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadNotifications > 0 && (
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#d4a017]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate("/profile")}
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#00366c] text-xs font-bold text-white"
              aria-label="Profile"
            >
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt={agentName}
                  className="h-full w-full object-cover"
                />
              ) : (
                initials
              )}
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-x-0 top-16 z-30 border-b border-slate-200 bg-white p-4 shadow-lg lg:hidden">
          <nav className="space-y-1">
            {navigationItems.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${
                    item.active
                      ? "bg-[#e8f0f9] text-[#00366c]"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}

      {notificationOpen && (
        <div className="fixed right-4 top-20 z-50 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
            <div>
              <h3 className="font-bold text-slate-900">Notifications</h3>
              <p className="text-xs text-slate-500">
                {unreadNotifications} unread
              </p>
            </div>

            {unreadNotifications > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="text-xs font-bold text-[#00366c] hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[420px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <Bell className="mx-auto mb-3 h-8 w-8 text-slate-300" />
                <p className="text-sm font-semibold text-slate-600">
                  No notifications
                </p>
              </div>
            ) : (
              notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => {
                    if (!notification.is_read) {
                      void markNotificationRead(notification.id);
                    }
                  }}
                  className={`w-full border-b border-slate-100 px-4 py-4 text-left transition hover:bg-slate-50 ${
                    notification.is_read ? "bg-white" : "bg-blue-50/50"
                  }`}
                >
                  <div className="flex gap-3">
                    <div className="mt-0.5 rounded-full bg-[#e8f0f9] p-2 text-[#00366c]">
                      <Bell className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-bold text-slate-800">
                          {notification.title}
                        </p>

                        {!notification.is_read && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#d4a017]" />
                        )}
                      </div>

                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {notification.message}
                      </p>

                      <p className="mt-2 text-[10px] font-medium text-slate-400">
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

      <aside className="fixed bottom-0 left-0 top-16 z-20 hidden w-20 border-r border-slate-200 bg-white lg:block xl:w-60">
        <div className="flex h-full flex-col justify-between p-3 xl:p-4">
          <nav className="space-y-1">
            {navigationItems.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  title={item.label}
                  className={`group flex items-center justify-center gap-3 rounded-xl px-3 py-3 transition xl:justify-start ${
                    item.active
                      ? "bg-[#e8f0f9] font-bold text-[#00366c]"
                      : "text-slate-500 hover:bg-slate-50 hover:text-[#00366c]"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  <span className="hidden text-sm xl:block">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => navigate("/profile")}
            className="flex items-center gap-3 rounded-xl p-2 text-left hover:bg-slate-50"
          >
            {profile?.avatar ? (
              <img
                src={profile.avatar}
                alt={agentName}
                className="h-10 w-10 shrink-0 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
                {initials}
              </div>
            )}

            <div className="hidden min-w-0 xl:block">
              <p className="truncate text-sm font-bold text-slate-800">
                {agentName}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {profile?.role || "Agent"}
              </p>
            </div>
          </button>
        </div>
      </aside>

      <main className="px-4 pb-12 pt-24 sm:px-6 lg:ml-20 lg:px-8 xl:ml-60">
        <div className="mx-auto max-w-[1280px]">
          {error && (
            <div className="mb-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-bold">Unable to complete request</p>
                <p className="mt-1 text-xs">{error}</p>
              </div>

              <button
                type="button"
                onClick={() => setError("")}
                className="rounded-lg p-1 hover:bg-red-100"
                aria-label="Dismiss error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <section className="mb-8">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#d4a017]">
                  <Trophy className="h-4 w-4" />
                  Agent Recognition
                </div>

                <h1 className="text-3xl font-extrabold tracking-tight text-[#00366c] sm:text-4xl">
                  Agent Leaderboard
                </h1>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                  Track your verified DomyHeritage agent performance,
                  listings, engagement, and transaction activity.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleRefresh()}
                  disabled={refreshing}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-sm transition hover:border-[#00366c] hover:text-[#00366c] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                  />
                  Refresh
                </button>

                <button
                  type="button"
                  onClick={downloadReport}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b4d91]"
                >
                  <Download className="h-4 w-4" />
                  Download Report
                </button>
              </div>
            </div>
          </section>

          <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div className="rounded-xl bg-[#e8f0f9] p-2.5 text-[#00366c]">
                  <Building2 className="h-5 w-5" />
                </div>
                <span className="text-xs font-bold text-emerald-600">
                  Live
                </span>
              </div>
              <p className="mt-5 text-2xl font-extrabold text-[#00366c]">
                {formatNumber(dashboardSummary.total_listings)}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                Total Listings
              </p>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <span className="text-xs font-bold text-emerald-600">
                  Approved
                </span>
              </div>
              <p className="mt-5 text-2xl font-extrabold text-[#00366c]">
                {formatNumber(dashboardSummary.approved_listings)}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                Approved Listings
              </p>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div className="rounded-xl bg-amber-50 p-2.5 text-[#d4a017]">
                  <Eye className="h-5 w-5" />
                </div>
                <span className="text-xs font-bold text-[#d4a017]">
                  Engagement
                </span>
              </div>
              <p className="mt-5 text-2xl font-extrabold text-[#00366c]">
                {formatNumber(dashboardSummary.total_views)}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                Property Views
              </p>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div className="rounded-xl bg-rose-50 p-2.5 text-rose-600">
                  <Heart className="h-5 w-5" />
                </div>
                <span className="text-xs font-bold text-rose-600">
                  Favorites
                </span>
              </div>
              <p className="mt-5 text-2xl font-extrabold text-[#00366c]">
                {formatNumber(dashboardSummary.total_favorites)}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                Property Favorites
              </p>
            </div>
          </section>

          <section className="mb-8 overflow-hidden rounded-[24px] bg-[#00366c] p-6 text-white shadow-lg sm:p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-4">
                {profile?.avatar ? (
                  <img
                    src={profile.avatar}
                    alt={agentName}
                    className="h-16 w-16 rounded-2xl object-cover ring-2 ring-white/20"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 text-lg font-extrabold">
                    {initials}
                  </div>
                )}

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold">{agentName}</h2>

                    {profile?.is_verified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wide">
                        <ShieldCheck className="h-3 w-3" />
                        Verified
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-sm text-blue-100">{agencyName}</p>

                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-blue-100">
                    <span>{profile?.role || "Agent"}</span>

                    {profile?.years_experience !== undefined && (
                      <span>
                        {profile.years_experience} years experience
                      </span>
                    )}

                    {profile?.license_number && (
                      <span>License: {profile.license_number}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:min-w-[520px]">
                <div className="rounded-2xl bg-white/10 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-blue-100">
                    Total
                  </p>
                  <p className="mt-1 text-xl font-extrabold">
                    {dashboardSummary.total_listings}
                  </p>
                  <p className="text-[10px] text-blue-100">Listings</p>
                </div>

                <div className="rounded-2xl bg-white/10 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-blue-100">
                    Approved
                  </p>
                  <p className="mt-1 text-xl font-extrabold">
                    {dashboardSummary.approved_listings}
                  </p>
                  <p className="text-[10px] text-blue-100">Listings</p>
                </div>

                <div className="rounded-2xl bg-white/10 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-blue-100">
                    Pending
                  </p>
                  <p className="mt-1 text-xl font-extrabold">
                    {dashboardSummary.pending_listings}
                  </p>
                  <p className="text-[10px] text-blue-100">Listings</p>
                </div>

                <button
                  type="button"
                  onClick={openStats}
                  className="rounded-2xl bg-[#d4a017] p-4 text-left transition hover:bg-[#e0ad24]"
                >
                  <p className="text-[10px] font-bold uppercase tracking-wide text-white/80">
                    View
                  </p>
                  <p className="mt-1 text-xl font-extrabold">Stats</p>
                  <p className="text-[10px] text-white/80">Transactions</p>
                </button>
              </div>
            </div>
          </section>

          <section className="mb-8 rounded-[20px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div>
                <h2 className="font-extrabold text-[#00366c]">
                  Performance View
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Use the controls to organize your current agent data.
                </p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex rounded-xl bg-slate-100 p-1">
                  {(["Daily", "Weekly", "Monthly"] as Period[]).map(
                    (item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setPeriod(item)}
                        className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                          period === item
                            ? "bg-white text-[#00366c] shadow-sm"
                            : "text-slate-500 hover:text-[#00366c]"
                        }`}
                      >
                        {item}
                      </button>
                    ),
                  )}
                </div>

                <select
                  value={category}
                  onChange={(event) =>
                    setCategory(event.target.value as Category)
                  }
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 outline-none focus:border-[#00366c]"
                >
                  <option>Most Sales</option>
                  <option>Most Qualified Buyers</option>
                  <option>Highest Sales Value</option>
                </select>
              </div>
            </div>
          </section>

          <section className="mb-8 grid gap-6 lg:grid-cols-[1fr_360px]">
            <div className="rounded-[24px] border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-extrabold text-[#00366c]">
                    Current Agent Performance
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {period} · {category}
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-xl bg-[#e8f0f9] px-3 py-2 text-xs font-bold text-[#00366c]">
                  <Medal className="h-4 w-4" />
                  Live dashboard
                </div>
              </div>

              {sortedListings.length === 0 ? (
                <div className="px-5 py-14 text-center">
                  <Building2 className="mx-auto mb-4 h-10 w-10 text-slate-300" />
                  <h3 className="font-bold text-slate-700">
                    No recent listings
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Your agent dashboard has no recent listings to display.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {sortedListings.map((listing, index) => (
                    <div
                      key={listing.id}
                      className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-center gap-3 sm:w-10">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-xs font-extrabold text-slate-600">
                          {index + 1}
                        </span>
                      </div>

                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        {listing.images?.[0] ? (
                          <img
                            src={listing.images[0]}
                            alt={listing.property_title}
                            className="h-14 w-14 shrink-0 rounded-xl object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#e8f0f9] text-[#00366c]">
                            <Building2 className="h-6 w-6" />
                          </div>
                        )}

                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-extrabold text-slate-800">
                            {listing.property_title}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {listing.city || "Location unavailable"}
                          </p>
                          <p className="mt-1 text-xs font-bold text-[#00366c]">
                            {formatCurrency(listing.price)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-5 text-xs">
                        <div>
                          <p className="flex items-center gap-1 font-bold text-slate-700">
                            <Eye className="h-3.5 w-3.5" />
                            {formatNumber(listing.view_count)}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            Views
                          </p>
                        </div>

                        <div>
                          <p className="font-bold capitalize text-slate-700">
                            {listing.status}
                          </p>
                          <p className="mt-1 text-[10px] text-slate-400">
                            Status
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => navigate(`/property/${listing.id}`)}
                          className="rounded-xl p-2 text-[#00366c] hover:bg-[#e8f0f9]"
                          aria-label={`View ${listing.property_title}`}
                        >
                          <ChevronRight className="h-5 w-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-6">
              <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="font-extrabold text-[#00366c]">
                      Recognition
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Verified performance indicators
                    </p>
                  </div>

                  <Trophy className="h-6 w-6 text-[#d4a017]" />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                    <div className="rounded-lg bg-emerald-50 p-2 text-emerald-600">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-700">
                        Approved Listings
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {dashboardSummary.approved_listings} currently approved
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                    <div className="rounded-lg bg-blue-50 p-2 text-[#00366c]">
                      <Eye className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-700">
                        Property Reach
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatNumber(dashboardSummary.total_views)} total views
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                    <div className="rounded-lg bg-rose-50 p-2 text-rose-600">
                      <Heart className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-700">
                        Buyer Interest
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatNumber(dashboardSummary.total_favorites)} favorites
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-[24px] border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-5 flex items-center gap-3">
                  <div className="rounded-xl bg-[#e8f0f9] p-2.5 text-[#00366c]">
                    <Activity className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-extrabold text-[#00366c]">
                      Transactions
                    </h2>
                    <p className="text-xs text-slate-500">
                      Account activity
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-slate-50 p-3">
                    <p className="text-lg font-extrabold text-[#00366c]">
                      {transactionStats?.total_transactions ?? 0}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500">
                      Total
                    </p>
                  </div>

                  <div className="rounded-xl bg-emerald-50 p-3">
                    <p className="text-lg font-extrabold text-emerald-700">
                      {transactionStats?.completed ?? 0}
                    </p>
                    <p className="text-[10px] font-semibold text-emerald-600">
                      Completed
                    </p>
                  </div>

                  <div className="rounded-xl bg-amber-50 p-3">
                    <p className="text-lg font-extrabold text-[#d4a017]">
                      {transactionStats?.pending ?? 0}
                    </p>
                    <p className="text-[10px] font-semibold text-[#d4a017]">
                      Pending
                    </p>
                  </div>

                  <div className="rounded-xl bg-blue-50 p-3">
                    <p className="text-lg font-extrabold text-[#00366c]">
                      {transactionStats?.in_escrow ?? 0}
                    </p>
                    <p className="text-[10px] font-semibold text-[#00366c]">
                      In Escrow
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={openStats}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#00366c] px-4 py-2.5 text-xs font-bold text-[#00366c] transition hover:bg-[#e8f0f9]"
                >
                  View Full Stats
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>

          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => navigate("/properties")}
              className="group rounded-[20px] border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#00366c]"
            >
              <Building2 className="h-6 w-6 text-[#00366c]" />
              <h3 className="mt-4 font-extrabold text-slate-800">
                Manage Properties
              </h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                View and manage your property listings.
              </p>
              <ChevronRight className="mt-4 h-5 w-5 text-[#00366c] transition group-hover:translate-x-1" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/transactions")}
              className="group rounded-[20px] border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#00366c]"
            >
              <Activity className="h-6 w-6 text-[#00366c]" />
              <h3 className="mt-4 font-extrabold text-slate-800">
                Transactions
              </h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Review your transaction history and activity.
              </p>
              <ChevronRight className="mt-4 h-5 w-5 text-[#00366c] transition group-hover:translate-x-1" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/document-vault")}
              className="group rounded-[20px] border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#00366c]"
            >
              <FileText className="h-6 w-6 text-[#00366c]" />
              <h3 className="mt-4 font-extrabold text-slate-800">
                Document Vault
              </h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Access your secure property documents.
              </p>
              <ChevronRight className="mt-4 h-5 w-5 text-[#00366c] transition group-hover:translate-x-1" />
            </button>

            <button
              type="button"
              onClick={() => navigate("/help")}
              className="group rounded-[20px] border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#00366c]"
            >
              <Users className="h-6 w-6 text-[#00366c]" />
              <h3 className="mt-4 font-extrabold text-slate-800">
                Agent Support
              </h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Get help with your DomyHeritage account.
              </p>
              <ChevronRight className="mt-4 h-5 w-5 text-[#00366c] transition group-hover:translate-x-1" />
            </button>
          </section>
        </div>
      </main>

      {statsOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setStatsOpen(false);
            }
          }}
        >
          <div className="w-full max-w-lg rounded-[24px] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <div className="mb-2 inline-flex rounded-xl bg-[#e8f0f9] p-2.5 text-[#00366c]">
                  <Activity className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-extrabold text-[#00366c]">
                  Transaction Statistics
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Live statistics for your authenticated account.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setStatsOpen(false)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close statistics"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-2xl font-extrabold text-[#00366c]">
                  {transactionStats?.total_transactions ?? 0}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Total Transactions
                </p>
              </div>

              <div className="rounded-2xl bg-emerald-50 p-4">
                <p className="text-2xl font-extrabold text-emerald-700">
                  {transactionStats?.completed ?? 0}
                </p>
                <p className="mt-1 text-xs font-semibold text-emerald-600">
                  Completed
                </p>
              </div>

              <div className="rounded-2xl bg-amber-50 p-4">
                <p className="text-2xl font-extrabold text-[#d4a017]">
                  {transactionStats?.pending ?? 0}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#d4a017]">
                  Pending
                </p>
              </div>

              <div className="rounded-2xl bg-blue-50 p-4">
                <p className="text-2xl font-extrabold text-[#00366c]">
                  {transactionStats?.in_escrow ?? 0}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#00366c]">
                  In Escrow
                </p>
              </div>

              <div className="rounded-2xl bg-red-50 p-4">
                <p className="text-2xl font-extrabold text-red-700">
                  {transactionStats?.disputed ?? 0}
                </p>
                <p className="mt-1 text-xs font-semibold text-red-600">
                  Disputed
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-2xl font-extrabold text-slate-700">
                  {transactionStats?.refunded ?? 0}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  Refunded
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-[#00366c] p-5 text-white">
              <p className="text-xs font-semibold text-blue-100">
                Total Amount Spent
              </p>
              <p className="mt-1 text-2xl font-extrabold">
                {formatCurrency(transactionStats?.total_amount_spent ?? 0)}
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate("/transactions")}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              Open Transactions
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl lg:hidden">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="rounded-xl p-3 text-slate-500 hover:bg-slate-100 hover:text-[#00366c]"
          aria-label="Dashboard"
        >
          <Home className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/property-search-filters")}
          className="rounded-xl p-3 text-slate-500 hover:bg-slate-100 hover:text-[#00366c]"
          aria-label="Search"
        >
          <Search className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/wallet")}
          className="rounded-xl p-3 text-slate-500 hover:bg-slate-100 hover:text-[#00366c]"
          aria-label="Wallet"
        >
          <Wallet className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="rounded-xl bg-[#e8f0f9] p-3 text-[#00366c]"
          aria-label="Profile"
        >
          <User className="h-5 w-5" />
        </button>
      </div>

      <div className="hidden">
        <ArrowDown />
        <ArrowUp />
        <Clock3 />
      </div>
    </div>
  );
}
