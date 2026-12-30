import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Bolt,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleUserRound,
  Clock3,
  Droplets,
  Gauge,
  Home,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Thermometer,
  TrendingUp,
  Wallet,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { api } from "../../services/api";

type Asset = {
  name: string;
  icon: typeof Thermometer;
  status: string;
  metric: string;
  value: number;
  detail: string;
  tone: "normal" | "warning" | "danger";
};

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
  role?: string;
};

type Notification = {
  id: string;
  title: string;
  message: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

type PropertyImage = {
  id?: string;
  image_url?: string;
  is_primary?: boolean;
};

type Property = {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string;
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
  user?: unknown;
  created_at?: string;
};

type PropertyListResponse = {
  success?: boolean;
  data?: {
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
  };
};

type NotificationResponse = Notification[];

type ScheduleViewingResponse = {
  message?: string;
  viewing?: {
    id?: string;
    status?: string;
    scheduled_date?: string;
    property_id?: string;
  };
};

const fallbackAssets: Asset[] = [
  {
    name: "HVAC Systems",
    icon: Thermometer,
    status: "3 Units",
    metric: "Efficiency",
    value: 88,
    detail: "Time to Failure: 42 Days",
    tone: "warning",
  },
  {
    name: "Plumbing & Water",
    icon: Droplets,
    status: "Normal Flow",
    metric: "Efficiency",
    value: 96,
    detail: "Time to Failure: 184 Days",
    tone: "normal",
  },
  {
    name: "Electrical Grid",
    icon: Bolt,
    status: "Surge Warning",
    metric: "Stability",
    value: 74,
    detail: "Time to Failure: 11 Days",
    tone: "danger",
  },
];

const chartPoints = [
  58, 56, 59, 54, 57, 55, 52, 54, 51, 53, 49, 52, 48, 51, 46, 49, 45,
  47, 43, 46, 42, 44, 40, 43, 41, 45, 42, 44, 39, 42, 38, 41, 37, 40,
  36, 39, 35, 38, 34, 37, 35, 39, 34, 37, 33, 36, 34, 38, 35, 37,
];

function buildPath(points: number[], width: number, height: number) {
  if (points.length === 0) return "";

  const max = Math.max(...points);
  const min = Math.min(...points);
  const range = max - min || 1;

  return points
    .map((point, index) => {
      const x =
        points.length === 1
          ? width / 2
          : (index / (points.length - 1)) * width;

      const y = height - ((point - min) / range) * (height - 24) - 12;

      return `${index === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function unwrapResponse<T>(response: unknown): T {
  if (
    response &&
    typeof response === "object" &&
    "data" in response
  ) {
    const outer = response as { data?: unknown };

    if (
      outer.data &&
      typeof outer.data === "object" &&
      "data" in outer.data
    ) {
      const middle = outer.data as { data?: unknown };

      if (
        middle.data &&
        typeof middle.data === "object" &&
        "data" in middle.data
      ) {
        return (middle.data as { data: T }).data;
      }

      return middle.data as T;
    }

    return outer.data as T;
  }

  return response as T;
}

function getInitials(profile: UserProfile | null) {
  const first = profile?.first_name?.trim()?.[0] ?? "";
  const last = profile?.last_name?.trim()?.[0] ?? "";

  const initials = `${first}${last}`.toUpperCase();

  return initials || "DH";
}

function getDisplayName(profile: UserProfile | null) {
  const name = [profile?.first_name, profile?.last_name]
    .filter(Boolean)
    .join(" ")
    .trim();

  return name || "Heritage Member";
}

function formatRelativeTime(date?: string) {
  if (!date) return "";

  const timestamp = new Date(date).getTime();

  if (Number.isNaN(timestamp)) return "";

  const seconds = Math.max(
    0,
    Math.floor((Date.now() - timestamp) / 1000),
  );

  if (seconds < 60) return "Just now";

  const minutes = Math.floor(seconds / 60);

  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours}h ago`;
  }

  const days = Math.floor(hours / 24);

  return `${days}d ago`;
}

export default function PredictiveMaintenanceAnalytics() {
  const navigate = useNavigate();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [reportGenerated, setReportGenerated] = useState(false);
  const [selectedRange, setSelectedRange] = useState("24H");

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);

  const [properties, setProperties] = useState<Property[]>([]);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(
    null,
  );
  const [propertyLoading, setPropertyLoading] = useState(false);

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleNotes, setScheduleNotes] = useState("");
  const [scheduleSubmitting, setScheduleSubmitting] = useState(false);
  const [scheduleMessage, setScheduleMessage] = useState("");

  const baselinePath = useMemo(
    () => buildPath(chartPoints, 1000, 250),
    [],
  );

  const anomalyPoints = useMemo(() => {
    const points = [...chartPoints];

    points[20] = 65;
    points[21] = 91;
    points[22] = 66;
    points[23] = 57;
    points[24] = 50;

    return points;
  }, []);

  const anomalyPath = useMemo(
    () => buildPath(anomalyPoints, 1000, 250),
    [anomalyPoints],
  );

  const loadProfile = async () => {
    try {
      const response = await api<UserProfile | { data: UserProfile }>(
        "/user/fetch-user",
      );

      setProfile(unwrapResponse<UserProfile>(response));
    } catch (error) {
      console.error("Failed to load user profile:", error);
    }
  };

  const loadNotifications = async () => {
    setNotificationsLoading(true);

    try {
      const response = await api<NotificationResponse>(
        "/notification/my-notifications",
      );

      const data = unwrapResponse<NotificationResponse>(response);

      setNotifications(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load notifications:", error);
      setNotifications([]);
    } finally {
      setNotificationsLoading(false);
    }
  };

  const loadProperties = async () => {
    setPropertyLoading(true);

    try {
      const response = await api<PropertyListResponse>(
        "/property/fetch-approve-property?page=1&limit=10&order=desc&sort=newest",
      );

      const data = unwrapResponse<Property[]>(response);
      const propertyList = Array.isArray(data) ? data : [];

      setProperties(propertyList);

      if (propertyList.length > 0) {
        setSelectedProperty(propertyList[0]);
      }
    } catch (error) {
      console.error("Failed to load approved properties:", error);
      setProperties([]);
    } finally {
      setPropertyLoading(false);
    }
  };

  useEffect(() => {
    void loadProfile();
    void loadNotifications();
    void loadProperties();
  }, []);

  const markNotificationAsRead = async (notificationId: string) => {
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
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  };

  const markAllNotificationsAsRead = async () => {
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
    } catch (error) {
      console.error("Failed to mark all notifications as read:", error);
    }
  };

  const openPropertyDiagnostics = async () => {
    if (!selectedProperty?.id) {
      navigate("/property-details");
      return;
    }

    try {
      await api<Property>(`/property/${selectedProperty.id}`);
    } catch (error) {
      console.error("Failed to load property details:", error);
    }

    navigate(`/property-details/${selectedProperty.id}`);
  };

  const openScheduleInspection = () => {
    setScheduleMessage("");

    const now = new Date();
    now.setHours(now.getHours() + 1);

    const localDate = new Date(
      now.getTime() - now.getTimezoneOffset() * 60000,
    )
      .toISOString()
      .slice(0, 16);

    setScheduleDate(localDate);
    setScheduleOpen(true);
  };

  const scheduleInspection = async () => {
    if (!selectedProperty?.id) {
      setScheduleMessage("Please select a property first.");
      return;
    }

    if (!scheduleDate) {
      setScheduleMessage("Please select a date and time.");
      return;
    }

    setScheduleSubmitting(true);
    setScheduleMessage("");

    try {
      const response = await api<ScheduleViewingResponse>(
        "/viewing/schedule",
        {
          method: "POST",
          body: JSON.stringify({
            property_id: selectedProperty.id,
            scheduled_date: new Date(scheduleDate).toISOString(),
            notes:
              scheduleNotes.trim() ||
              "Predictive maintenance inspection requested.",
          }),
        },
      );

      const result = unwrapResponse<ScheduleViewingResponse>(response);

      setScheduleMessage(
        result?.message || "Viewing scheduled successfully.",
      );

      setScheduleNotes("");

      window.setTimeout(() => {
        setScheduleOpen(false);
        setScheduleMessage("");
      }, 1800);
    } catch (error) {
      console.error("Failed to schedule inspection:", error);

      const message =
        error instanceof Error
          ? error.message
          : "Unable to schedule the inspection.";

      setScheduleMessage(message);
    } finally {
      setScheduleSubmitting(false);
    }
  };

  const generateReport = () => {
    setReportGenerated(true);

    window.setTimeout(() => {
      setReportGenerated(false);
    }, 3000);
  };

  const displayProperty = selectedProperty;

  const propertyTitle =
    displayProperty?.property_title || "Heritage Towers One";

  const propertyLocation = [
    displayProperty?.address,
    displayProperty?.city,
    displayProperty?.state,
  ]
    .filter(Boolean)
    .join(", ");

  const formattedLocation =
    propertyLocation || "Central Business District";

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const visibleNotifications = notifications.slice(0, 5);

  const propertyImage =
    displayProperty?.images?.find((image) => image.is_primary)?.image_url ||
    displayProperty?.images?.[0]?.image_url;

  const assets = fallbackAssets;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top navigation */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c] lg:hidden"
            >
              <Menu size={22} />
            </button>

            <Link
              to="/"
              className="flex items-center gap-2 font-bold tracking-tight text-[#00366c]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <Building2 size={19} />
              </span>
              <span className="text-lg sm:text-xl">DomyHeritage</span>
            </Link>
          </div>

          <nav className="hidden items-center gap-8 lg:flex">
            <Link
              to="/dashboard"
              className="text-sm font-semibold text-[#00366c]"
            >
              Dashboard
            </Link>

            <Link
              to="/properties"
              className="text-sm font-medium text-slate-500 transition hover:text-[#00366c]"
            >
              Properties
            </Link>

            <Link
              to="/maintenance-governance-rules"
              className="text-sm font-medium text-slate-500 transition hover:text-[#00366c]"
            >
              Maintenance
            </Link>
          </nav>

          <div className="relative flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() =>
                setNotificationsOpen((value) => !value)
              }
              className="relative rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#00366c]"
            >
              <Bell size={20} />

              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
              )}
            </button>

            <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#0b4d91] text-xs font-bold text-white">
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt={getDisplayName(profile)}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(profile)
              )}
            </div>

            {notificationsOpen && (
              <div className="absolute right-0 top-12 w-[min(360px,calc(100vw-32px))] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="font-semibold text-slate-900">
                    Notifications
                  </h3>

                  <div className="flex items-center gap-2">
                    {unreadCount > 0 && (
                      <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-semibold text-red-600">
                        {unreadCount} new
                      </span>
                    )}

                    {notifications.length > 0 && unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsAsRead()}
                        className="text-xs font-semibold text-[#00366c] hover:underline"
                      >
                        Read all
                      </button>
                    )}
                  </div>
                </div>

                {notificationsLoading ? (
                  <div className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
                    Loading notifications...
                  </div>
                ) : visibleNotifications.length > 0 ? (
                  <div className="max-h-[360px] space-y-3 overflow-y-auto">
                    {visibleNotifications.map((notification) => (
                      <button
                        key={notification.id}
                        type="button"
                        onClick={() => {
                          if (!notification.is_read) {
                            void markNotificationAsRead(notification.id);
                          }
                        }}
                        className={`w-full rounded-xl p-3 text-left transition hover:shadow-sm ${
                          notification.is_read
                            ? "bg-slate-50"
                            : "bg-blue-50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-semibold text-slate-800">
                            {notification.title}
                          </p>

                          {!notification.is_read && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#00366c]" />
                          )}
                        </div>

                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          {notification.message}
                        </p>

                        {notification.created_at && (
                          <p className="mt-2 text-[11px] font-medium text-slate-400">
                            {formatRelativeTime(
                              notification.created_at,
                            )}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-500">
                    No notifications yet.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <button
            type="button"
            aria-label="Close navigation overlay"
            className="absolute inset-0 bg-slate-950/40"
            onClick={() => setDrawerOpen(false)}
          />

          <aside className="relative flex h-full w-[290px] max-w-[85vw] flex-col bg-white p-5 shadow-2xl">
            <div className="mb-8 flex items-center justify-between">
              <Link
                to="/"
                onClick={() => setDrawerOpen(false)}
                className="font-bold text-[#00366c]"
              >
                DomyHeritage
              </Link>

              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mb-7 flex items-center gap-3 rounded-2xl bg-slate-50 p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#0b4d91] text-sm font-bold text-white">
                {profile?.avatar ? (
                  <img
                    src={profile.avatar}
                    alt={getDisplayName(profile)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  getInitials(profile)
                )}
              </div>

              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {getDisplayName(profile)}
                </p>

                <p className="truncate text-xs text-slate-500">
                  {profile?.role
                    ? `${profile.role.charAt(0).toUpperCase()}${profile.role.slice(1)}`
                    : "Heritage Member"}
                </p>
              </div>
            </div>

            <nav className="space-y-1">
              <Link
                to="/dashboard"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-3 rounded-xl bg-[#e6f0ff] px-4 py-3 text-sm font-semibold text-[#00366c]"
              >
                <BarChart3 size={19} />
                Dashboard
              </Link>

              <Link
                to="/properties"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                <Building2 size={19} />
                Properties
              </Link>

              <Link
                to="/investment"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                <TrendingUp size={19} />
                Investments
              </Link>

              <Link
                to="/transactions"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                <Activity size={19} />
                Transactions
              </Link>

              <Link
                to="/settings"
                onClick={() => setDrawerOpen(false)}
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                <Settings size={19} />
                Settings
              </Link>
            </nav>
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-7 pb-28 sm:px-6 sm:py-10 lg:px-10 lg:py-12 lg:pb-12">
        {/* Page heading */}
        <section className="mb-8 sm:mb-10">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#00366c]">
                <Activity size={14} />
                Live predictive monitoring
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl lg:text-[40px]">
                Predictive Analytics
              </h1>

              <p className="mt-2 max-w-2xl text-base leading-7 text-slate-500 sm:text-lg">
                High-fidelity asset monitoring and anomaly detection
                for institutional-grade property management.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {["24H", "7D", "30D"].map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setSelectedRange(range)}
                  className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                    selectedRange === range
                      ? "border-[#00366c] bg-[#00366c] text-white"
                      : "border-slate-200 bg-white text-slate-600 hover:border-[#00366c] hover:text-[#00366c]"
                  }`}
                >
                  {range}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Property selector */}
        <section className="mb-5 rounded-[20px] border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                Monitoring property
              </p>

              <p className="mt-1 text-sm font-semibold text-[#00366c]">
                {propertyLoading
                  ? "Loading approved properties..."
                  : displayProperty?.property_title ||
                    "No approved property selected"}
              </p>
            </div>

            {properties.length > 0 && (
              <select
                value={selectedProperty?.id || ""}
                onChange={(event) => {
                  const property = properties.find(
                    (item) => item.id === event.target.value,
                  );

                  setSelectedProperty(property || null);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 outline-none transition focus:border-[#00366c] sm:max-w-xs"
              >
                {properties.map((property) => (
                  <option key={property.id} value={property.id}>
                    {property.property_title || property.id}
                  </option>
                ))}
              </select>
            )}
          </div>
        </section>

        {/* Bento dashboard */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Performance chart */}
          <article className="overflow-hidden rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <h2 className="text-xl font-semibold text-[#00366c] sm:text-2xl">
                  System Performance Monitoring
                </h2>

                <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                  Predictive baseline vs real-time anomaly detection ·{" "}
                  {selectedRange}
                </p>
              </div>

              <div className="flex gap-4 text-xs font-medium text-slate-500">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#00366c]" />
                  Baseline
                </span>

                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
                  Anomaly
                </span>
              </div>
            </div>

            <div
              className="relative mt-5 h-[260px] overflow-hidden rounded-2xl border border-slate-100 bg-slate-50/70"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 1px 1px, rgba(0,54,108,0.07) 1px, transparent 0)",
                backgroundSize: "24px 24px",
              }}
            >
              <svg
                viewBox="0 0 1000 250"
                preserveAspectRatio="none"
                className="absolute inset-0 h-full w-full"
                aria-label="Predictive maintenance performance chart"
                role="img"
              >
                <rect
                  x="390"
                  y="20"
                  width="120"
                  height="210"
                  fill="rgba(186,26,26,0.06)"
                />

                <path
                  d={baselinePath}
                  fill="none"
                  stroke="#00366c"
                  strokeWidth="3"
                  vectorEffect="non-scaling-stroke"
                />

                <path
                  d={anomalyPath}
                  fill="none"
                  stroke="#ba1a1a"
                  strokeWidth="2.5"
                  strokeDasharray="6 6"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              <div className="absolute left-[40%] top-[17%] max-w-[230px] rounded-xl bg-red-100 px-3 py-2 text-xs font-semibold text-red-800 shadow-lg">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={15} />
                  Anomaly: HVAC Unit 4
                </div>
              </div>

              <div className="absolute inset-x-0 bottom-3 flex justify-between px-3 text-[10px] font-medium text-slate-400 sm:text-xs">
                <span>00:00</span>
                <span>06:00</span>
                <span>12:00</span>
                <span>18:00</span>
                <span>23:59</span>
              </div>
            </div>
          </article>

          {/* Health score */}
          <article className="relative overflow-hidden rounded-[20px] bg-[#00366c] p-6 text-white shadow-sm sm:p-7 lg:col-span-4">
            <div className="absolute -bottom-20 -right-12 h-56 w-56 rounded-full bg-[#0b4d91]/50 blur-3xl" />

            <div className="relative z-10 flex h-full flex-col justify-between">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-100/80">
                    Asset Health Score
                  </p>

                  <ShieldCheck size={20} className="text-blue-200" />
                </div>

                <div className="text-6xl font-extrabold leading-none tracking-tight sm:text-7xl">
                  92
                  <span className="text-2xl font-normal text-blue-200">
                    /100
                  </span>
                </div>

                <p className="mt-5 max-w-sm text-sm leading-6 text-blue-50/90">
                  Overall portfolio health remains high. 3 assets
                  require optimization within 14 days.
                </p>
              </div>

              <button
                type="button"
                onClick={generateReport}
                className="mt-8 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3.5 text-sm font-bold text-[#00366c] transition hover:bg-blue-50"
              >
                {reportGenerated
                  ? "Risk Report Ready"
                  : "Generate Risk Report"}

                {reportGenerated ? (
                  <CheckCircle2 size={18} />
                ) : (
                  <BarChart3 size={18} />
                )}
              </button>
            </div>
          </article>

          {/* Asset cards */}
          {assets.map((asset) => {
            const Icon = asset.icon;

            const tone =
              asset.tone === "danger"
                ? {
                    badge: "bg-red-50 text-red-700",
                    icon: "bg-red-50 text-red-700",
                    progress: "bg-red-600",
                    detail: "text-red-600",
                  }
                : asset.tone === "warning"
                  ? {
                      badge: "bg-amber-50 text-amber-700",
                      icon: "bg-amber-50 text-amber-700",
                      progress: "bg-[#00366c]",
                      detail: "text-amber-700",
                    }
                  : {
                      badge: "bg-amber-50 text-amber-700",
                      icon: "bg-slate-100 text-[#303643]",
                      progress: "bg-[#00366c]",
                      detail: "text-[#00366c]",
                    };

            return (
              <article
                key={asset.name}
                className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg sm:p-6 md:col-span-1 lg:col-span-4"
              >
                <div className="mb-6 flex items-center gap-3">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tone.icon}`}
                  >
                    <Icon size={23} />
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-slate-800">
                      {asset.name}
                    </h3>

                    <span
                      className={`mt-1 inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${tone.badge}`}
                    >
                      {asset.status}
                    </span>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-500">
                      {asset.metric}
                    </span>

                    <span className="text-sm font-bold text-slate-800">
                      {asset.value}%
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${tone.progress}`}
                      style={{ width: `${asset.value}%` }}
                    />
                  </div>

                  <div
                    className={`flex items-center gap-2 border-t border-slate-100 pt-4 text-xs font-medium ${tone.detail}`}
                  >
                    {asset.tone === "danger" ? (
                      <AlertTriangle size={16} />
                    ) : (
                      <Clock3 size={16} />
                    )}

                    <span>
                      {asset.detail.split(":")[0]}:
                      <strong className="ml-1">
                        {asset.detail
                          .split(":")
                          .slice(1)
                          .join(":")
                          .trim()}
                      </strong>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}

          {/* Property preview */}
          <article className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm lg:col-span-12">
            <div className="grid lg:grid-cols-12">
              <div className="relative min-h-[240px] overflow-hidden bg-[#082d54] lg:col-span-4">
                {propertyImage ? (
                  <img
                    src={propertyImage}
                    alt={propertyTitle}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <>
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(59,130,246,0.35),transparent_34%),linear-gradient(135deg,#071b33,#0b4d91)]" />

                    <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/50 to-transparent" />

                    <div className="absolute inset-0 flex items-center justify-center px-8 pt-5">
                      <div className="relative h-44 w-32 rounded-t-lg border-x border-white/20 bg-white/10 shadow-2xl backdrop-blur-[2px]">
                        <div className="absolute inset-3 grid grid-cols-4 gap-2 opacity-70">
                          {Array.from({ length: 28 }).map(
                            (_, index) => (
                              <span
                                key={index}
                                className="rounded-sm bg-blue-100/70"
                              />
                            ),
                          )}
                        </div>

                        <div className="absolute -left-6 bottom-0 h-20 w-5 bg-white/10" />

                        <div className="absolute -right-5 bottom-0 h-28 w-6 bg-white/10" />
                      </div>
                    </div>
                  </>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />

                <div className="absolute bottom-5 left-5 flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md">
                  <Activity size={14} />
                  1,248 sensors reporting
                </div>
              </div>

              <div className="flex flex-col justify-between p-5 sm:p-7 lg:col-span-8">
                <div>
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div>
                      <h2 className="text-xl font-semibold text-[#00366c] sm:text-2xl">
                        {propertyTitle}
                      </h2>

                      <p className="mt-1 text-sm text-slate-500">
                        {formattedLocation}
                      </p>
                    </div>

                    <span className="inline-flex w-fit items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-[#00366c]">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                      Active Monitoring
                    </span>
                  </div>

                  <div className="mt-7 grid grid-cols-2 gap-5 sm:grid-cols-4">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Sensors
                      </span>

                      <p className="mt-1 text-xl font-bold text-slate-800">
                        1,248
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Maintenance ROI
                      </span>

                      <p className="mt-1 text-xl font-bold text-slate-800">
                        +14.2%
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Downtime Prev.
                      </span>

                      <p className="mt-1 text-xl font-bold text-slate-800">
                        312 Hrs
                      </p>
                    </div>

                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Last Update
                      </span>

                      <p className="mt-1 text-xl font-bold text-slate-800">
                        2m ago
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-7 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => void openPropertyDiagnostics()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
                  >
                    View Full Diagnostics
                    <ChevronRight size={17} />
                  </button>

                  <button
                    type="button"
                    onClick={openScheduleInspection}
                    disabled={!selectedProperty}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00366c] px-6 py-3 text-sm font-bold text-[#00366c] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Wrench size={17} />
                    Schedule Inspection
                  </button>
                </div>
              </div>
            </div>
          </article>

          {/* Additional analytics strip */}
          <article className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[#00366c]">
                  Maintenance Forecast
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Predicted interventions over the next 90 days
                </p>
              </div>

              <Gauge className="text-[#00366c]" size={24} />
            </div>

            <div className="mt-6 space-y-4">
              {[
                ["Electrical Grid", "11 days", 86],
                ["HVAC Systems", "42 days", 58],
                ["Water Pumps", "184 days", 22],
              ].map(([name, days, risk]) => (
                <div key={name as string}>
                  <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-700">
                      {name as string}
                    </span>

                    <span className="font-semibold text-slate-500">
                      {days as string}
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        (risk as number) > 75
                          ? "bg-red-500"
                          : (risk as number) > 40
                            ? "bg-amber-500"
                            : "bg-[#00366c]"
                      }`}
                      style={{ width: `${risk}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-[#00366c]">
                  Model Confidence
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Current predictive accuracy
                </p>
              </div>

              <Zap className="text-amber-500" size={23} />
            </div>

            <div className="mt-6 flex items-end gap-3">
              <span className="text-4xl font-extrabold text-slate-900">
                96.8%
              </span>

              <span className="mb-1 flex items-center gap-1 text-sm font-semibold text-emerald-600">
                <TrendingUp size={15} />
                +2.4%
              </span>
            </div>

            <div className="mt-5 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full w-[96.8%] rounded-full bg-[#00366c]" />
            </div>

            <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
              <CheckCircle2
                size={15}
                className="text-emerald-600"
              />
              Model operating within approved confidence threshold.
            </div>
          </article>
        </section>
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-slate-200 bg-white/95 px-2 pb-safe pt-2 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around">
          <Link
            to="/dashboard"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[#00366c]"
          >
            <Home size={19} />
            <span className="text-[10px] font-semibold">Home</span>
          </Link>

          <Link
            to="/search"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-slate-400"
          >
            <Search size={19} />
            <span className="text-[10px] font-medium">Explore</span>
          </Link>

          <Link
            to="/investment"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-slate-400"
          >
            <TrendingUp size={19} />
            <span className="text-[10px] font-medium">Invest</span>
          </Link>

          <Link
            to="/wallet"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-slate-400"
          >
            <Wallet size={19} />
            <span className="text-[10px] font-medium">Wallet</span>
          </Link>

          <Link
            to="/profile"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-slate-400"
          >
            <CircleUserRound size={19} />
            <span className="text-[10px] font-medium">Profile</span>
          </Link>
        </div>
      </nav>

      {/* Schedule inspection modal */}
      {scheduleOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-[24px] bg-white p-5 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                  <Wrench size={20} />
                </div>

                <h2 className="text-xl font-bold text-[#00366c]">
                  Schedule Inspection
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {propertyTitle}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close inspection dialog"
                onClick={() => setScheduleOpen(false)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="inspection-date"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Date and time
                </label>

                <input
                  id="inspection-date"
                  type="datetime-local"
                  value={scheduleDate}
                  min={new Date().toISOString().slice(0, 16)}
                  onChange={(event) =>
                    setScheduleDate(event.target.value)
                  }
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="inspection-notes"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Notes
                </label>

                <textarea
                  id="inspection-notes"
                  value={scheduleNotes}
                  onChange={(event) =>
                    setScheduleNotes(event.target.value)
                  }
                  rows={4}
                  placeholder="Add inspection instructions or notes..."
                  className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700 outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              {scheduleMessage && (
                <div
                  className={`rounded-xl px-4 py-3 text-sm font-medium ${
                    scheduleMessage.toLowerCase().includes("success")
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {scheduleMessage}
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setScheduleOpen(false)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={scheduleSubmitting || !selectedProperty}
                onClick={() => void scheduleInspection()}
                className="rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {scheduleSubmitting
                  ? "Scheduling..."
                  : "Schedule Inspection"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report confirmation */}
      {reportGenerated && (
        <div className="fixed bottom-24 right-4 z-[60] flex max-w-[calc(100vw-32px)] items-center gap-3 rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-2xl lg:bottom-6 lg:right-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 size={19} />
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-800">
              Risk report generated
            </p>

            <p className="text-xs text-slate-500">
              Predictive insights are ready for review.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
