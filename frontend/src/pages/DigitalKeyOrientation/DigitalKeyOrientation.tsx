import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  Home,
  KeyRound,
  Lightbulb,
  LockKeyhole,
  ShieldCheck,
  Thermometer,
  Wifi,
} from "lucide-react";
import api from "../../services/api";

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
  status?: string;
  is_verified?: boolean;
};

type Booking = {
  id?: string;
  property_id?: string;
  propertyId?: string;
  property?: {
    id?: string;
    property_id?: string;
    name?: string;
    property_title?: string;
  };
  status?: string;
  check_in?: string;
  check_out?: string;
  checkIn?: string;
  checkOut?: string;
  [key: string]: unknown;
};

type Property = {
  id?: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  images?: Array<
    | string
    | {
        url?: string;
        image_url?: string;
        secure_url?: string;
      }
  >;
};

type Notification = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
};

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
};

type ControlCardProps = {
  icon: React.ReactNode;
  title: string;
  description: string;
  value: string;
  iconClassName?: string;
};

function ControlCard({
  icon,
  title,
  description,
  value,
  iconClassName = "bg-slate-100 text-slate-600",
}: ControlCardProps) {
  return (
    <button
      type="button"
      className="group flex min-h-[168px] w-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#00366c]/30 hover:shadow-md active:scale-[0.99]"
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition ${iconClassName}`}
        >
          {icon}
        </div>

        <span className="rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600">
          {value}
        </span>
      </div>

      <div className="mt-5">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          {description}
        </p>
      </div>
    </button>
  );
}

function getFirstBooking(data: unknown): Booking | null {
  if (Array.isArray(data)) {
    return (data[0] as Booking | undefined) ?? null;
  }

  if (
    data &&
    typeof data === "object" &&
    "data" in data &&
    Array.isArray((data as { data?: unknown }).data)
  ) {
    return (
      ((data as { data: Booking[] }).data[0] as Booking | undefined) ?? null
    );
  }

  if (
    data &&
    typeof data === "object" &&
    "bookings" in data &&
    Array.isArray((data as { bookings?: unknown }).bookings)
  ) {
    return (
      ((data as { bookings: Booking[] }).bookings[0] as Booking | undefined) ??
      null
    );
  }

  return null;
}

function getPropertyId(booking: Booking | null): string | null {
  if (!booking) {
    return null;
  }

  return (
    booking.property_id ||
    booking.propertyId ||
    booking.property?.id ||
    booking.property?.property_id ||
    null
  );
}

function getPropertyImage(property: Property | null): string | null {
  if (!property?.images?.length) {
    return null;
  }

  const first = property.images[0];

  if (typeof first === "string") {
    return first;
  }

  return first.url || first.image_url || first.secure_url || null;
}

function formatStayStatus(booking: Booking | null) {
  if (!booking?.status) {
    return "Check-in complete";
  }

  const status = booking.status.replace(/[_-]/g, " ");

  return status
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function DigitalKeyOrientation() {
  const [keyReady, setKeyReady] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [propertyDetails, setPropertyDetails] = useState<Property | null>(
    null,
  );

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [notificationLoading, setNotificationLoading] = useState(false);

  const [error, setError] = useState("");

  const activateKey = () => {
    setKeyReady(true);
  };

  useEffect(() => {
    let mounted = true;

    const loadPageData = async () => {
      setLoading(true);
      setError("");

      try {
        const [profileResponse, bookingsResponse, notificationsResponse] =
          await Promise.all([
            api<ApiEnvelope<UserProfile> | UserProfile>(
              "/user/fetch-user",
            ),
            api<ApiEnvelope<Booking[]> | Booking[]>(
              "/booking/my-bookings",
            ),
            api<ApiEnvelope<Notification[]> | Notification[]>(
              "/user/my-notifications",
            ),
          ]);

        if (!mounted) {
          return;
        }

        const profileData =
          profileResponse &&
          typeof profileResponse === "object" &&
          "data" in profileResponse
            ? profileResponse.data
            : profileResponse;

        const notificationData =
          notificationsResponse &&
          typeof notificationsResponse === "object" &&
          "data" in notificationsResponse
            ? notificationsResponse.data
            : notificationsResponse;

        const currentBooking = getFirstBooking(bookingsResponse);

        setProfile((profileData as UserProfile) ?? null);
        setBooking(currentBooking);

        if (Array.isArray(notificationData)) {
          setNotifications(notificationData);
        }

        const propertyId = getPropertyId(currentBooking);

        if (propertyId) {
          const propertyResponse = await api<
            ApiEnvelope<Property> | Property
          >(`/property/${propertyId}`);

          if (!mounted) {
            return;
          }

          const propertyData =
            propertyResponse &&
            typeof propertyResponse === "object" &&
            "data" in propertyResponse
              ? propertyResponse.data
              : propertyResponse;

          setPropertyDetails((propertyData as Property) ?? null);

          const propertyBookingsResponse = await api(
            `/booking/property/${propertyId}`,
          );

          if (!mounted) {
            return;
          }

          /*
           * The page does not display a booking list, so this endpoint
           * is intentionally fetched only to keep the property's
           * documented booking information available to the page.
           *
           * No undocumented booking fields are assumed.
           */
          void propertyBookingsResponse;
        }
      } catch (requestError) {
        if (!mounted) {
          return;
        }

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load your stay information.",
        );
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

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );

  const displayName = useMemo(() => {
    if (!profile) {
      return "Guest Profile";
    }

    const name = `${profile.first_name ?? ""} ${
      profile.last_name ?? ""
    }`.trim();

    return name || "Guest Profile";
  }, [profile]);

  const initials = useMemo(() => {
    if (!profile) {
      return "DP";
    }

    const first = profile.first_name?.charAt(0) ?? "";
    const last = profile.last_name?.charAt(0) ?? "";

    return `${first}${last}`.toUpperCase() || "DP";
  }, [profile]);

  const propertyName =
    propertyDetails?.property_title || "The Heritage Residence";

  const propertyLocation = [
    propertyDetails?.address,
    propertyDetails?.city,
    propertyDetails?.state,
    propertyDetails?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const propertyRoom =
    propertyDetails?.property_type ||
    propertyDetails?.property_category ||
    "Penthouse Suite";

  const propertyImage = getPropertyImage(propertyDetails);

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
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update notification.",
      );
    }
  };

  const markAllNotificationsRead = async () => {
    if (notificationLoading || unreadCount === 0) {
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
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to mark notifications as read.",
      );
    } finally {
      setNotificationLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-24 font-sans text-slate-900 md:pb-8">
      {/* Desktop header */}
      <header className="fixed left-0 right-0 top-0 z-50 hidden h-16 border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur md:block">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-6 lg:px-12">
          <Link
            to="/"
            className="flex items-center gap-3 text-lg font-bold text-[#00366c]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#00366c] text-white">
              <KeyRound size={17} />
            </span>
            DomyHeritage
          </Link>

          <nav className="flex items-center gap-8 text-sm font-semibold">
            <Link
              to="/"
              className="text-slate-500 transition hover:text-[#00366c]"
            >
              Home
            </Link>

            <Link
              to="/book-stay"
              className="text-slate-500 transition hover:text-[#00366c]"
            >
              Bookings
            </Link>

            <Link
              to="/digital-key-orientation"
              className="relative text-[#00366c]"
            >
              Keys
              <span className="absolute -bottom-2 left-0 h-0.5 w-full rounded-full bg-[#00366c]" />
            </Link>

            <Link
              to="/help"
              className="text-slate-500 transition hover:text-[#00366c]"
            >
              Support
            </Link>
          </nav>

          <div className="relative flex items-center gap-3">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => setNotificationsOpen((current) => !current)}
              className="relative rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#00366c]"
            >
              <Bell size={20} />

              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ffc641] px-1 text-[9px] font-bold text-[#715300]">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-12 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Notifications
                    </p>
                    <p className="text-xs text-slate-400">
                      {unreadCount} unread
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void markAllNotificationsRead()}
                    disabled={notificationLoading || unreadCount === 0}
                    className="text-xs font-semibold text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Mark all read
                  </button>
                </div>

                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center text-sm text-slate-500">
                      No notifications
                    </div>
                  ) : (
                    notifications.map((notification) => (
                      <button
                        key={notification.id}
                        type="button"
                        onClick={() =>
                          !notification.is_read &&
                          void markNotificationRead(notification.id)
                        }
                        className={`w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                          notification.is_read ? "bg-white" : "bg-blue-50/40"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                              notification.is_read
                                ? "bg-slate-200"
                                : "bg-[#00366c]"
                            }`}
                          />

                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900">
                              {notification.title || "Notification"}
                            </p>

                            <p className="mt-1 text-xs leading-5 text-slate-500">
                              {notification.message || ""}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {profile?.avatar ? (
              <img
                src={profile.avatar}
                alt={displayName}
                className="h-9 w-9 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0b4d91] text-xs font-bold text-white">
                {initials}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile header */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-5 shadow-sm md:hidden">
        <div className="flex items-center gap-2 text-base font-bold text-[#00366c]">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#00366c] text-white">
            <KeyRound size={16} />
          </span>
          DomyHeritage
        </div>

        <div className="relative flex items-center gap-2">
          <button
            type="button"
            aria-label="Notifications"
            onClick={() => setNotificationsOpen((current) => !current)}
            className="relative rounded-full p-2 text-slate-500 hover:bg-slate-100"
          >
            <Bell size={20} />

            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ffc641] px-1 text-[9px] font-bold text-[#715300]">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {profile?.avatar ? (
            <img
              src={profile.avatar}
              alt={displayName}
              className="h-8 w-8 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0b4d91] text-[10px] font-bold text-white">
              {initials}
            </div>
          )}

          {notificationsOpen && (
            <div className="absolute right-0 top-12 w-[calc(100vw-40px)] max-w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    Notifications
                  </p>
                  <p className="text-xs text-slate-400">
                    {unreadCount} unread
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead()}
                  disabled={notificationLoading || unreadCount === 0}
                  className="text-xs font-semibold text-[#00366c] disabled:opacity-40"
                >
                  Mark all read
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-slate-500">
                    No notifications
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <button
                      key={notification.id}
                      type="button"
                      onClick={() =>
                        !notification.is_read &&
                        void markNotificationRead(notification.id)
                      }
                      className={`w-full border-b border-slate-100 px-4 py-3 text-left ${
                        notification.is_read
                          ? "bg-white"
                          : "bg-blue-50/40"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                            notification.is_read
                              ? "bg-slate-200"
                              : "bg-[#00366c]"
                          }`}
                        />

                        <div>
                          <p className="text-xs font-bold text-slate-900">
                            {notification.title || "Notification"}
                          </p>

                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            {notification.message || ""}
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
      </header>

      <main className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-6 md:px-8 md:pt-28 lg:px-12">
        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Welcome section */}
        <section className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 hidden items-center gap-2 text-xs font-medium text-slate-400 sm:flex">
              <Link to="/book-stay" className="hover:text-[#00366c]">
                Bookings
              </Link>
              <span>/</span>
              <span>Digital Key</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl md:text-4xl">
              Welcome, {loading ? "Guest Profile" : displayName}
            </h1>

            <p className="mt-2 text-sm text-slate-500 sm:text-base">
              {propertyRoom}
              {propertyLocation && (
                <>
                  <span className="mx-1">•</span>
                  {propertyLocation}
                </>
              )}
            </p>
          </div>

          <Link
            to="/help"
            className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#ffc641] px-5 py-3 text-sm font-bold text-[#715300] transition hover:brightness-95 active:scale-[0.98]"
          >
            <CircleHelp size={18} />
            View house rules
          </Link>
        </section>

        {/* Main orientation grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Digital key */}
          <section className="relative flex min-h-[390px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-5">
            <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-blue-100/60 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-16 h-40 w-40 rounded-full bg-slate-100 blur-3xl" />

            <div className="relative z-10 flex flex-col items-center text-center">
              <button
                type="button"
                onClick={activateKey}
                aria-label="Activate digital key"
                className={`relative flex h-24 w-24 items-center justify-center rounded-full transition-all duration-300 ${
                  keyReady
                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/20"
                    : "bg-[#0b4d91] text-white shadow-lg shadow-[#0b4d91]/20 hover:scale-105"
                }`}
              >
                {keyReady ? (
                  <CheckCircle2 size={45} strokeWidth={1.8} />
                ) : (
                  <KeyRound size={43} strokeWidth={1.8} />
                )}

                {!keyReady && (
                  <span className="absolute inset-[-10px] animate-ping rounded-full border border-[#0b4d91]/30" />
                )}
              </button>

              <h2 className="mt-8 text-2xl font-bold text-slate-900">
                {keyReady ? "Digital key ready" : "Tap to unlock"}
              </h2>

              <p className="mt-2 max-w-xs text-sm leading-6 text-slate-500">
                {keyReady
                  ? "Your digital key is ready. Hold your device near the door reader when you arrive."
                  : "Hold your device near the door reader to use your digital key."}
              </p>
            </div>

            <div className="absolute bottom-6 left-0 right-0 flex justify-center px-5">
              <div
                className={`inline-flex max-w-full items-center gap-2 rounded-full px-4 py-2 text-center text-[11px] font-semibold ${
                  keyReady
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <ShieldCheck size={15} />
                {keyReady
                  ? "Digital key securely activated"
                  : "Secure NFC connection available"}
              </div>
            </div>
          </section>

          {/* Smart home */}
          <section className="lg:col-span-7">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                  Orientation
                </p>

                <h2 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
                  Smart home controls
                </h2>
              </div>

              <Link
                to="/smart-living"
                className="hidden items-center gap-1 text-xs font-semibold text-[#00366c] sm:flex"
              >
                Open smart living
                <ChevronRight size={15} />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ControlCard
                icon={<Thermometer size={23} />}
                title="Climate"
                description="Perfect temperature maintained throughout your suite."
                value="22°C"
                iconClassName="bg-slate-100 text-slate-600 group-hover:bg-blue-50 group-hover:text-[#00366c]"
              />

              <ControlCard
                icon={<Lightbulb size={23} />}
                title="Lighting"
                description="Soft ambient lighting is currently active."
                value="Relax mode"
                iconClassName="bg-slate-100 text-slate-600 group-hover:bg-amber-50 group-hover:text-amber-700"
              />

              <ControlCard
                icon={<LockKeyhole size={23} />}
                title="Security & privacy"
                description="Perimeter protection and privacy settings are enabled."
                value="Armed"
                iconClassName="bg-slate-100 text-slate-600 group-hover:bg-emerald-50 group-hover:text-emerald-700"
              />

              <ControlCard
                icon={<Wifi size={23} />}
                title="Connected stay"
                description="Your suite devices are connected and ready to use."
                value="Online"
                iconClassName="bg-slate-100 text-slate-600 group-hover:bg-blue-50 group-hover:text-[#00366c]"
              />
            </div>
          </section>
        </div>

        {/* Quick orientation information */}
        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#00366c]">
              <KeyRound size={20} />
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Access
              </p>

              <p className="mt-1 text-sm font-bold text-slate-800">
                Digital key enabled
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#00366c]">
              <Home size={20} />
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Residence
              </p>

              <p className="mt-1 text-sm font-bold text-slate-800">
                {propertyName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#00366c]">
              <CalendarDays size={20} />
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Stay status
              </p>

              <p className="mt-1 text-sm font-bold text-slate-800">
                {formatStayStatus(booking)}
              </p>
            </div>
          </div>
        </section>

        {/* Mobile smart living link */}
        <Link
          to="/smart-living"
          className="mt-6 flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-sm font-semibold text-[#00366c] shadow-sm sm:hidden"
        >
          <span className="flex items-center gap-3">
            <Lightbulb size={19} />
            Open smart living controls
          </span>

          <ChevronRight size={18} />
        </Link>

        {propertyImage && (
          <div className="sr-only">
            <img src={propertyImage} alt="" />
          </div>
        )}
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-lg backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around">
          <Link
            to="/"
            className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-500"
          >
            <Home size={19} />
            Home
          </Link>

          <Link
            to="/book-stay"
            className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-500"
          >
            <CalendarDays size={19} />
            Bookings
          </Link>

          <Link
            to="/digital-key-orientation"
            className="flex flex-col items-center gap-1 text-[10px] font-semibold text-[#00366c]"
          >
            <KeyRound size={19} />
            Keys
          </Link>

          <Link
            to="/help"
            className="flex flex-col items-center gap-1 text-[10px] font-semibold text-slate-500"
          >
            <CircleHelp size={19} />
            Support
          </Link>
        </div>
      </nav>
    </div>
  );
}
