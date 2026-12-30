import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Download,
  FileText,
  Home,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  UserRound,
  X,
  Zap,
} from "lucide-react";
import { api } from "../../services/api";

type UserProfile = {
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
  date_of_birth?: string;
  gender?: string;
  nationality?: string;
  state_of_origin?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bio?: string;
  agency_name?: string;
  agency_address?: string;
  years_experience?: number;
  license_number?: string;
  created_at?: string;
  updated_at?: string;
};

type UserProfileResponse = {
  success: boolean;
  data: UserProfile;
};

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
};

type Bid = {
  id: string;
  vendor: string;
  tier: string;
  rating: number;
  price: number;
  eta: string;
  skills: string[];
  description: string;
  recommended?: boolean;
  warranty?: string;
};

type SortOption = "rating" | "price-low" | "price-high";

const bids: Bid[] = [
  {
    id: "thermal-dynamics",
    vendor: "Thermal Dynamics Solutions",
    tier: "Heritage Platinum",
    rating: 4.98,
    price: 1240,
    eta: "18 min",
    skills: ["HVAC", "Smart Home", "Energy Systems"],
    description:
      "Certified HVAC specialists with smart-home integration experience and rapid emergency dispatch.",
    recommended: true,
    warranty: "24 months",
  },
  {
    id: "voltline-electrical",
    vendor: "VoltLine Electrical & Air",
    tier: "Heritage Gold",
    rating: 4.85,
    price: 1150,
    eta: "26 min",
    skills: ["Electrical", "HVAC", "Diagnostics"],
    description:
      "Licensed technicians specializing in electrical systems, HVAC diagnostics, and preventive maintenance.",
    warranty: "18 months",
  },
  {
    id: "apex-smart",
    vendor: "Apex Smart Climate",
    tier: "Heritage Verified",
    rating: 4.72,
    price: 1400,
    eta: "31 min",
    skills: ["HVAC", "Automation", "IoT"],
    description:
      "Smart climate and IoT technicians focused on connected property systems and long-term reliability.",
    warranty: "36 months",
  },
];

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatNotificationTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default function VendorBiddingReputation() {
  const navigate = useNavigate();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("rating");
  const [acceptedBid, setAcceptedBid] = useState<string | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const [autoAssigned, setAutoAssigned] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [profileLoading, setProfileLoading] = useState(true);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationActionLoading, setNotificationActionLoading] =
    useState(false);
  const [notificationError, setNotificationError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadProfile = async () => {
      try {
        const response = await api<UserProfileResponse>(
          "/user/fetch-user",
        );

        if (mounted && response?.data) {
          setProfile(response.data);
        }
      } catch {
        if (mounted) {
          setProfile(null);
        }
      } finally {
        if (mounted) {
          setProfileLoading(false);
        }
      }
    };

    const loadNotifications = async () => {
      try {
        const response = await api<Notification[]>(
          "/notification/my-notifications",
        );

        if (mounted && Array.isArray(response)) {
          setNotifications(response);
        }
      } catch {
        if (mounted) {
          setNotifications([]);
        }
      } finally {
        if (mounted) {
          setNotificationsLoading(false);
        }
      }
    };

    void loadProfile();
    void loadNotifications();

    return () => {
      mounted = false;
    };
  }, []);

  const sortedBids = useMemo(() => {
    const result = [...bids];

    if (sortBy === "rating") {
      result.sort((a, b) => b.rating - a.rating);
    }

    if (sortBy === "price-low") {
      result.sort((a, b) => a.price - b.price);
    }

    if (sortBy === "price-high") {
      result.sort((a, b) => b.price - a.price);
    }

    return result;
  }, [sortBy]);

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const displayName =
    profile &&
    `${profile.first_name || ""} ${profile.last_name || ""}`.trim();

  const avatarText =
    displayName
      ?.split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "JD";

  const handleAutoAssign = () => {
    const recommended = bids.find((bid) => bid.recommended);

    if (!recommended) {
      return;
    }

    setAutoAssigned(true);
    setAcceptedBid(recommended.id);
  };

  const handleAcceptBid = (bidId: string) => {
    setAcceptedBid(bidId);
    setAutoAssigned(false);
  };

  const handleFullSpecs = () => {
    setDownloaded(true);
  };

  const handleMarkNotificationRead = async (
    notificationId: string,
  ) => {
    if (notificationActionLoading) {
      return;
    }

    setNotificationActionLoading(true);
    setNotificationError("");

    try {
      await api(`/notification/${notificationId}/read`, {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? {
                ...notification,
                is_read: true,
              }
            : notification,
        ),
      );
    } catch {
      setNotificationError(
        "Unable to mark the notification as read.",
      );
    } finally {
      setNotificationActionLoading(false);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (notificationActionLoading || unreadCount === 0) {
      return;
    }

    setNotificationActionLoading(true);
    setNotificationError("");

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
      setNotificationError(
        "Unable to mark all notifications as read.",
      );
    } finally {
      setNotificationActionLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={21} />
            </button>

            <Link
              to="/"
              className="flex items-center gap-2 text-[#00366c]"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <Home size={18} />
              </div>

              <span className="hidden text-lg font-bold sm:block">
                DomyHeritage
              </span>
            </Link>

            <nav className="hidden items-center gap-6 lg:flex">
              <Link
                to="/properties"
                className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
              >
                Properties
              </Link>

              <Link
                to="/vendor-bidding-reputation"
                className="text-sm font-semibold text-[#00366c]"
              >
                Bidding
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              className="hidden rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 sm:block"
              aria-label="Search"
              onClick={() => navigate("/property-search-filters")}
            >
              <Search size={20} />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setNotificationOpen((current) => !current)
                }
                className="relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100"
                aria-label="Notifications"
              >
                <Bell size={20} />

                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {notificationOpen && (
                <div className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                      <p className="font-semibold text-slate-900">
                        Notifications
                      </p>
                      <p className="text-xs text-slate-500">
                        {unreadCount} unread
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        void handleMarkAllNotificationsRead();
                      }}
                      disabled={
                        notificationActionLoading ||
                        unreadCount === 0
                      }
                      className="text-xs font-semibold text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Mark all read
                    </button>
                  </div>

                  {notificationError && (
                    <div className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-600">
                      {notificationError}
                    </div>
                  )}

                  <div className="max-h-[360px] overflow-y-auto">
                    {notificationsLoading ? (
                      <div className="px-4 py-8 text-center text-sm text-slate-500">
                        Loading notifications...
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center">
                        <Bell
                          size={22}
                          className="mx-auto mb-2 text-slate-300"
                        />
                        <p className="text-sm font-medium text-slate-600">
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
                              void handleMarkNotificationRead(
                                notification.id,
                              );
                            }
                          }}
                          className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition last:border-b-0 hover:bg-slate-50 ${
                            notification.is_read
                              ? "bg-white"
                              : "bg-blue-50/50"
                          }`}
                        >
                          <div className="flex gap-3">
                            <div
                              className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                                notification.is_read
                                  ? "bg-slate-100 text-slate-500"
                                  : "bg-[#00366c] text-white"
                              }`}
                            >
                              {notification.is_read ? (
                                <Check size={15} />
                              ) : (
                                <Bell size={15} />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <p className="truncate text-sm font-semibold text-slate-800">
                                  {notification.title}
                                </p>

                                {!notification.is_read && (
                                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#00366c]" />
                                )}
                              </div>

                              <p className="mt-1 text-xs leading-5 text-slate-500">
                                {notification.message}
                              </p>

                              <p className="mt-1 text-[10px] text-slate-400">
                                {formatNotificationTime(
                                  notification.created_at,
                                )}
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

            <button
              type="button"
              onClick={() => navigate("/profile")}
              className="flex items-center gap-2 rounded-full border border-slate-200 bg-white p-1 pr-2 transition hover:border-slate-300"
              aria-label="Open profile"
            >
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt={displayName || "Profile"}
                  className="h-8 w-8 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
                  {profileLoading ? "..." : avatarText}
                </div>
              )}

              <span className="hidden max-w-[120px] truncate text-sm font-medium text-slate-700 sm:block">
                {displayName || "Heritage Member"}
              </span>
            </button>
          </div>
        </div>
      </header>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/40"
            aria-label="Close menu"
            onClick={() => setDrawerOpen(false)}
          />

          <aside className="absolute left-0 top-0 flex h-full w-[290px] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2 text-[#00366c]">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
                  <Home size={18} />
                </div>
                <span className="font-bold">
                  DomyHeritage
                </span>
              </div>

              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              <div className="mb-5 rounded-2xl bg-[#00366c] p-4 text-white">
                <div className="flex items-center gap-3">
                  {profile?.avatar ? (
                    <img
                      src={profile.avatar}
                      alt={displayName || "Profile"}
                      className="h-11 w-11 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-sm font-bold">
                      {avatarText}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {displayName || "Heritage Member"}
                    </p>
                    <p className="text-xs text-blue-100">
                      {profile?.role || "Investment Grade"}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs text-blue-100">
                  <ShieldCheck size={14} />
                  <span>
                    {profile?.is_verified
                      ? "Verified account"
                      : "Account verification pending"}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <MobileDrawerLink
                  to="/dashboard"
                  icon={<Home size={18} />}
                  label="Dashboard"
                  onClick={() => setDrawerOpen(false)}
                />

                <MobileDrawerLink
                  to="/properties"
                  icon={<FileText size={18} />}
                  label="Properties"
                  onClick={() => setDrawerOpen(false)}
                />

                <MobileDrawerLink
                  to="/investment"
                  icon={<TrendingUp size={18} />}
                  label="Investments"
                  onClick={() => setDrawerOpen(false)}
                />

                <MobileDrawerLink
                  to="/transactions"
                  icon={<Clock3 size={18} />}
                  label="Transactions"
                  onClick={() => setDrawerOpen(false)}
                />

                <MobileDrawerLink
                  to="/vendor-bidding-reputation"
                  icon={<Zap size={18} />}
                  label="Vendor Bidding"
                  active
                  onClick={() => setDrawerOpen(false)}
                />

                <MobileDrawerLink
                  to="/help"
                  icon={<UserRound size={18} />}
                  label="Support"
                  onClick={() => setDrawerOpen(false)}
                />
              </div>
            </div>
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mb-5 flex items-center gap-2 text-sm text-slate-500">
          <Link
            to="/work-orders"
            className="transition hover:text-[#00366c]"
          >
            Work Orders
          </Link>

          <ChevronRight size={15} />

          <span className="font-medium text-slate-700">
            WO-4482-B
          </span>
        </div>

        <section className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-3xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#00366c]">
                <Sparkles size={13} />
                Vendor Bidding
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
                HVAC System Failure
              </h1>

              <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
                Central HVAC system is producing inconsistent cooling
                throughout the property. Vendor required for urgent
                inspection, diagnostics, and repair.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                  Priority: High
                </span>

                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                  HVAC
                </span>

                <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                  Work Order WO-4482-B
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleFullSpecs}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {downloaded ? (
                  <Check size={17} />
                ) : (
                  <Download size={17} />
                )}

                {downloaded ? "Specs Ready" : "Full Specs"}
              </button>

              <button
                type="button"
                onClick={handleAutoAssign}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
              >
                {autoAssigned ? (
                  <CheckCircle2 size={17} />
                ) : (
                  <Sparkles size={17} />
                )}

                {autoAssigned
                  ? "Vendor Assigned"
                  : "Auto-Assign"}
              </button>
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#00366c]">
                    Active Bids
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Compare available vendors for this work order.
                  </p>
                </div>

                <div className="relative">
                  <select
                    value={sortBy}
                    onChange={(event) =>
                      setSortBy(
                        event.target.value as SortOption,
                      )
                    }
                    className="appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-sm font-medium text-slate-700 outline-none focus:border-[#00366c]"
                  >
                    <option value="rating">
                      Highest Rating
                    </option>
                    <option value="price-low">
                      Lowest Price
                    </option>
                    <option value="price-high">
                      Highest Price
                    </option>
                  </select>

                  <ChevronDown
                    size={16}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {sortedBids.map((bid) => (
                  <BidCard
                    key={bid.id}
                    bid={bid}
                    accepted={acceptedBid === bid.id}
                    onAccept={() => handleAcceptBid(bid.id)}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#00366c]">
                    Proximity Map
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Nearby vendor availability.
                  </p>
                </div>

                <MapPin
                  size={20}
                  className="text-[#00366c]"
                />
              </div>

              <div className="relative mt-5 h-[270px] overflow-hidden rounded-2xl bg-slate-100">
                <div className="absolute inset-0 opacity-60">
                  <div className="absolute left-[12%] top-[25%] h-px w-[78%] rotate-[12deg] bg-slate-300" />
                  <div className="absolute left-[6%] top-[55%] h-px w-[85%] rotate-[-18deg] bg-slate-300" />
                  <div className="absolute left-[38%] top-[5%] h-[90%] w-px rotate-[14deg] bg-slate-300" />
                  <div className="absolute left-[67%] top-[2%] h-[95%] w-px rotate-[-23deg] bg-slate-300" />
                  <div className="absolute left-[25%] top-[42%] h-[2px] w-[52%] rotate-[32deg] bg-slate-300" />
                </div>

                <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border-4 border-white bg-[#00366c] text-white shadow-lg">
                    <Home size={20} />
                  </div>
                  <span className="mt-2 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#00366c] shadow">
                    Property
                  </span>
                </div>

                <MapDot
                  className="left-[23%] top-[27%]"
                  vendor="Thermal Dynamics"
                />

                <MapDot
                  className="left-[73%] top-[30%]"
                  vendor="VoltLine"
                />

                <MapDot
                  className="left-[76%] top-[72%]"
                  vendor="Apex Smart"
                />

                <div className="absolute bottom-4 left-4 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                  <div className="flex items-center gap-2">
                    <div className="h-2.5 w-2.5 rounded-full bg-[#00366c]" />
                    <span className="text-sm font-bold text-slate-800">
                      3 Vendors In-Area
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-slate-500">
                    Heritage Pinnacle, NY 10012
                  </p>
                </div>

                <div className="absolute right-4 top-4 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-sm">
                  Dispatch: 22 mins
                </div>
              </div>
            </div>
          </div>

          <aside className="space-y-6">
            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2">
                <TrendingUp
                  size={19}
                  className="text-[#00366c]"
                />

                <h2 className="font-bold text-[#00366c]">
                  Bidding Pulse
                </h2>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <PulseMetric
                  label="Average"
                  value="$1,263"
                />

                <PulseMetric
                  label="Lowest"
                  value="$1,150"
                />

                <PulseMetric
                  label="Highest"
                  value="$1,400"
                />

                <PulseMetric
                  label="Active Bids"
                  value="5"
                />
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-700">
                <Clock3 size={15} />
                Time left: 14m
              </div>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2">
                <Sparkles
                  size={19}
                  className="text-[#00366c]"
                />

                <h2 className="font-bold text-[#00366c]">
                  AI Reliability Index
                </h2>
              </div>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Existing vendor data indicates the following
                reliability signals.
              </p>

              <div className="mt-5 space-y-3">
                <Insight
                  icon={<ShieldCheck size={16} />}
                  title="Verified Credentials"
                  text="Recommended vendors have verified service profiles."
                />

                <Insight
                  icon={<Star size={16} />}
                  title="Strong Reputation"
                  text="Top-rated vendors maintain consistently high ratings."
                />

                <Insight
                  icon={<Zap size={16} />}
                  title="Fast Response"
                  text="Nearby vendors can support urgent dispatch."
                />
              </div>
            </div>

            <div className="rounded-[20px] bg-[#00366c] p-5 text-white shadow-sm sm:p-6">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                  <ShieldCheck size={20} />
                </div>

                <div>
                  <p className="font-bold">
                    DomyHeritage Verified
                  </p>

                  <p className="text-xs text-blue-100">
                    Secure vendor comparison
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-6 text-blue-100">
                Vendor information displayed here is based on the
                available bidding data for this work order.
              </p>
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}

function BidCard({
  bid,
  accepted,
  onAccept,
}: {
  bid: Bid;
  accepted: boolean;
  onAccept: () => void;
}) {
  return (
    <article
      className={`rounded-2xl border p-4 transition sm:p-5 ${
        accepted
          ? "border-[#00366c] bg-blue-50/40"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <VendorVisual vendor={bid.vendor} />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-slate-900">
                {bid.vendor}
              </h3>

              {bid.recommended && (
                <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                  Recommended
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>{bid.tier}</span>

              <span>•</span>

              <span className="flex items-center gap-1 font-semibold text-amber-600">
                <Star size={13} fill="currentColor" />
                {bid.rating.toFixed(2)}
              </span>
            </div>
          </div>
        </div>

        <p className="text-sm leading-6 text-slate-600">
          {bid.description}
        </p>

        <div className="flex flex-wrap gap-2">
          {bid.skills.map((skill) => (
            <span
              key={skill}
              className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600"
            >
              {skill}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Bid
            </p>
            <p className="mt-1 text-sm font-bold text-[#00366c]">
              {formatCurrency(bid.price)}
            </p>
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              ETA
            </p>
            <p className="mt-1 text-sm font-bold text-slate-800">
              {bid.eta}
            </p>
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Warranty
            </p>
            <p className="mt-1 text-sm font-bold text-slate-800">
              {bid.warranty || "N/A"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onAccept}
          className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            accepted
              ? "bg-emerald-600 text-white"
              : bid.recommended
                ? "bg-[#00366c] text-white hover:bg-[#0b4d91]"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {accepted ? (
            <>
              <CheckCircle2 size={17} />
              Bid Accepted
            </>
          ) : (
            <>
              Accept Bid
              <ChevronRight size={17} />
            </>
          )}
        </button>
      </div>
    </article>
  );
}

function VendorVisual({
  vendor,
}: {
  vendor: string;
}) {
  const initials = vendor
    .split(" ")
    .filter(Boolean)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-sm font-bold text-[#00366c]">
      {initials}
    </div>
  );
}

function MapDot({
  className,
  vendor,
}: {
  className: string;
  vendor: string;
}) {
  return (
    <div
      className={`absolute ${className} group`}
      title={vendor}
    >
      <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#0b4d91] shadow-md">
        <MapPin size={13} className="text-white" />
      </div>

      <span className="absolute left-1/2 top-8 hidden -translate-x-1/2 whitespace-nowrap rounded-lg bg-white px-2 py-1 text-[10px] font-semibold text-slate-700 shadow group-hover:block">
        {vendor}
      </span>
    </div>
  );
}

function PulseMetric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {label}
      </p>

      <p className="mt-1 text-lg font-bold text-[#00366c]">
        {value}
      </p>
    </div>
  );
}

function Insight({
  icon,
  title,
  text,
}: {
  icon: ReactNode;
  title: string;
  text: string;
}) {
  return (
    <div className="flex gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-[#00366c] shadow-sm">
        {icon}
      </div>

      <div>
        <p className="text-sm font-semibold text-slate-800">
          {title}
        </p>

        <p className="mt-1 text-xs leading-5 text-slate-500">
          {text}
        </p>
      </div>
    </div>
  );
}

function MobileDrawerLink({
  to,
  icon,
  label,
  active = false,
  onClick,
}: {
  to: string;
  icon: ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${
        active
          ? "bg-blue-50 text-[#00366c]"
          : "text-slate-600 hover:bg-slate-50 hover:text-[#00366c]"
      }`}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}
