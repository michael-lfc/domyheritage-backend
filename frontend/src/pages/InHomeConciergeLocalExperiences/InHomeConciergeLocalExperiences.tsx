import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Car,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Home,
  Heart,
  Menu,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Utensils,
  UserCircle,
  X,
} from "lucide-react";
import api from "../../services/api";

type Service = {
  title: string;
  description: string;
  icon: typeof Utensils;
  accent: string;
};

type Experience = {
  title: string;
  location: string;
  description: string;
  category: string;
  price: string;
  rating: string;
  reviews: string;
  icon: typeof Sparkles;
};

type UserProfile = {
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
  profile_image?: string | null;
  profile_picture?: string | null;
};

type NotificationItem = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

type Booking = {
  id: string;
  property_id?: string;
  check_in?: string;
  check_out?: string;
  guests?: number;
  nights?: number;
  total_amount?: number | string;
  status?: string;
  property?: {
    property_title?: string;
    city?: string;
  };
};

const services: Service[] = [
  {
    title: "Private Chef",
    description: "Bespoke culinary experiences",
    icon: Utensils,
    accent: "from-slate-950/80 via-slate-900/25 to-transparent",
  },
  {
    title: "Housekeeping",
    description: "Daily meticulous detailing",
    icon: Sparkles,
    accent: "from-slate-950/80 via-slate-900/25 to-transparent",
  },
  {
    title: "Chauffeur Service",
    description: "Seamless luxury transport",
    icon: Car,
    accent: "from-slate-950/80 via-slate-900/25 to-transparent",
  },
  {
    title: "Spa & Wellness",
    description: "In-suite rejuvenation",
    icon: Heart,
    accent: "from-slate-950/80 via-slate-900/25 to-transparent",
  },
];

const experiences: Experience[] = [
  {
    title: "Helicopter Tour",
    location: "Dubai · Palm Jumeirah",
    description:
      "Aerial views of the iconic skyline and Palm Jumeirah from a private helicopter.",
    category: "Premium",
    price: "From $420",
    rating: "4.9",
    reviews: "128 reviews",
    icon: Sparkles,
  },
  {
    title: "Private Yacht Charter",
    location: "Dubai · Arabian Gulf",
    description:
      "A half-day cruise along the Arabian Gulf coastline with a dedicated crew.",
    category: "Exclusive",
    price: "From $680",
    rating: "5.0",
    reviews: "94 reviews",
    icon: Star,
  },
  {
    title: "Desert Sunset Escape",
    location: "Dubai · Al Marmoom",
    description:
      "A private sunset journey with premium dining and a curated desert experience.",
    category: "Signature",
    price: "From $295",
    rating: "4.8",
    reviews: "76 reviews",
    icon: Sparkles,
  },
];

function ServiceCard({
  service,
  onSelect,
}: {
  service: Service;
  onSelect: (title: string) => void;
}) {
  const Icon = service.icon;

  return (
    <button
      type="button"
      onClick={() => onSelect(service.title)}
      className="group relative min-h-[270px] overflow-hidden rounded-[24px] border border-slate-200 bg-gradient-to-br from-[#0b4d91] via-[#00366c] to-slate-950 text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
    >
      <div className="absolute inset-0 opacity-20">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white blur-3xl" />
        <div className="absolute -bottom-20 -left-10 h-52 w-52 rounded-full bg-[#ffc641] blur-3xl" />
      </div>

      <div className="absolute right-6 top-6 flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-sm">
        <Icon className="h-6 w-6" />
      </div>

      <div
        className={`absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t ${service.accent}`}
      />

      <div className="absolute inset-x-0 bottom-0 p-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#d5e3ff]">
          In-home service
        </p>

        <h3 className="text-2xl font-bold tracking-tight text-white">
          {service.title}
        </h3>

        <p className="mt-1 text-sm text-slate-200">
          {service.description}
        </p>

        <div className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#ffc641]">
          Explore service
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </div>
      </div>
    </button>
  );
}

function ExperienceCard({
  experience,
  onBook,
}: {
  experience: Experience;
  onBook: (title: string) => void;
}) {
  const Icon = experience.icon;

  return (
    <article className="min-w-[290px] flex-1 snap-start overflow-hidden rounded-[22px] border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg sm:min-w-[320px]">
      <div className="relative flex h-44 items-center justify-center overflow-hidden bg-gradient-to-br from-[#d5e3ff] via-[#eef5ff] to-[#ffc641]/30">
        <div className="absolute -right-8 -top-10 h-36 w-36 rounded-full bg-[#0b4d91]/20 blur-2xl" />
        <div className="absolute -bottom-12 -left-8 h-40 w-40 rounded-full bg-[#ffc641]/30 blur-2xl" />

        <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-white/80 text-[#00366c] shadow-lg backdrop-blur">
          <Icon className="h-9 w-9" />
        </div>

        <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-[#00366c] shadow-sm">
          {experience.category}
        </span>
      </div>

      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {experience.title}
            </h3>

            <p className="mt-1 text-xs font-medium text-slate-500">
              {experience.location}
            </p>
          </div>

          <span className="whitespace-nowrap text-sm font-bold text-[#00366c]">
            {experience.price}
          </span>
        </div>

        <p className="mt-3 min-h-[48px] text-sm leading-6 text-slate-600">
          {experience.description}
        </p>

        <div className="mt-4 flex items-center gap-1 text-sm">
          <Star className="h-4 w-4 fill-[#f6be39] text-[#f6be39]" />
          <span className="font-bold text-slate-800">
            {experience.rating}
          </span>
          <span className="text-slate-500">· {experience.reviews}</span>
        </div>

        <button
          type="button"
          onClick={() => onBook(experience.title)}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-[#0b4d91] px-4 py-2.5 text-sm font-bold text-[#0b4d91] transition hover:bg-[#0b4d91] hover:text-white"
        >
          Book Experience
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </article>
  );
}

export default function InHomeConciergeLocalExperiences() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [bookingsOpen, setBookingsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");

  const [user, setUser] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);

  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [loadingBookings, setLoadingBookings] = useState(false);

  const [notificationError, setNotificationError] = useState("");
  const [bookingError, setBookingError] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadUser = async () => {
      try {
        const response = await api<{
          success?: boolean;
          data?: UserProfile;
        }>("/user/fetch-user");

        if (mounted) {
          setUser(response?.data ?? null);
        }
      } catch (error) {
        console.error("Failed to load user profile:", error);
      }
    };

    void loadUser();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadNotifications = async () => {
      setLoadingNotifications(true);
      setNotificationError("");

      try {
        const response = await api<
          NotificationItem[] | { success?: boolean; data?: NotificationItem[] }
        >("/notification/my-notifications");

        const data = Array.isArray(response)
          ? response
          : Array.isArray(response?.data)
            ? response.data
            : [];

        if (mounted) {
          setNotifications(data);
        }
      } catch (error) {
        console.error("Failed to load notifications:", error);

        if (mounted) {
          setNotificationError("Unable to load notifications.");
        }
      } finally {
        if (mounted) {
          setLoadingNotifications(false);
        }
      }
    };

    void loadNotifications();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadBookings = async () => {
      setLoadingBookings(true);
      setBookingError("");

      try {
        const response = await api<
          Booking[] | { success?: boolean; data?: Booking[] }
        >("/booking/my-bookings");

        const data = Array.isArray(response)
          ? response
          : Array.isArray(response?.data)
            ? response.data
            : [];

        if (mounted) {
          setBookings(data);
        }
      } catch (error) {
        console.error("Failed to load bookings:", error);

        if (mounted) {
          setBookingError("Unable to load bookings.");
        }
      } finally {
        if (mounted) {
          setLoadingBookings(false);
        }
      }
    };

    void loadBookings();

    return () => {
      mounted = false;
    };
  }, []);

  const filteredExperiences = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return experiences;
    }

    return experiences.filter((experience) =>
      `${experience.title} ${experience.location} ${experience.category}`
        .toLowerCase()
        .includes(query),
    );
  }, [search]);

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const profileName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    "Profile";

  const profileImage =
    user?.avatar || user?.profile_image || user?.profile_picture || null;

  const handleBook = (title: string) => {
    setNotice(
      `${title} selected. Our concierge team can arrange this experience.`,
    );

    window.setTimeout(() => setNotice(""), 4000);
  };

  const handleService = (title: string) => {
    setNotice(
      `${title} selected. Our concierge team can arrange this service.`,
    );

    window.setTimeout(() => setNotice(""), 4000);
  };

  const formatBookingDate = (value?: string) => {
    if (!value) {
      return "Date not available";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return date.toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-24 font-sans text-slate-900">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="flex items-center gap-3"
              aria-label="Go to dashboard"
            >
              <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-[#0b4d91] text-white">
                {profileImage ? (
                  <img
                    src={profileImage}
                    alt={profileName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserCircle className="h-5 w-5" />
                )}
              </span>

              <span className="text-xl font-bold tracking-tight text-[#00366c]">
                DomyHeritage
              </span>
            </Link>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            {searchOpen && (
              <div className="flex items-center rounded-full border border-slate-200 bg-slate-50 px-4 py-2">
                <Search className="mr-2 h-4 w-4 text-slate-400" />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search experiences..."
                  className="w-48 bg-transparent text-sm outline-none placeholder:text-slate-400"
                  autoFocus
                />

                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setSearchOpen(false);
                  }}
                  className="ml-2 text-slate-400 hover:text-slate-700"
                  aria-label="Close search"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSearchOpen((value) => !value)}
              className="rounded-full p-2.5 text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c]"
              aria-label="Search"
            >
              <Search className="h-5 w-5" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((value) => !value);
                  setBookingsOpen(false);
                }}
                className="relative rounded-full p-2.5 text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c]"
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
              >
                <Bell className="h-5 w-5" />

                {unreadNotifications > 0 && (
                  <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d4a017] px-1 text-[9px] font-bold text-white">
                    {unreadNotifications > 9 ? "9+" : unreadNotifications}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Notifications
                      </h3>
                      <p className="text-xs text-slate-500">
                        {unreadNotifications} unread
                      </p>
                    </div>

                    <Bell className="h-4 w-4 text-[#0b4d91]" />
                  </div>

                  <div className="max-h-80 overflow-y-auto">
                    {loadingNotifications ? (
                      <div className="px-4 py-6 text-center text-sm text-slate-500">
                        Loading notifications...
                      </div>
                    ) : notificationError ? (
                      <div className="px-4 py-6 text-center text-sm text-red-600">
                        {notificationError}
                      </div>
                    ) : notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-sm text-slate-500">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.slice(0, 8).map((notification) => (
                        <div
                          key={notification.id}
                          className={`border-b border-slate-100 px-4 py-3 last:border-b-0 ${
                            notification.is_read ? "bg-white" : "bg-blue-50/50"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <span
                              className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                                notification.is_read
                                  ? "bg-slate-300"
                                  : "bg-[#0b4d91]"
                              }`}
                            />

                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900">
                                {notification.title || "Notification"}
                              </p>

                              <p className="mt-1 text-xs leading-5 text-slate-600">
                                {notification.message ||
                                  "You have a new notification."}
                              </p>

                              {notification.created_at && (
                                <p className="mt-1 text-[10px] text-slate-400">
                                  {formatBookingDate(notification.created_at)}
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

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setBookingsOpen((value) => !value);
                  setNotificationsOpen(false);
                }}
                className="relative rounded-full p-2.5 text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c]"
                aria-label="Bookings"
                aria-expanded={bookingsOpen}
              >
                <CalendarDays className="h-5 w-5" />

                {bookings.length > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#00366c] px-1 text-[9px] font-bold text-white">
                    {bookings.length > 9 ? "9+" : bookings.length}
                  </span>
                )}
              </button>

              {bookingsOpen && (
                <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        My Bookings
                      </h3>
                      <p className="text-xs text-slate-500">
                        {bookings.length} booking
                        {bookings.length === 1 ? "" : "s"}
                      </p>
                    </div>

                    <CalendarDays className="h-4 w-4 text-[#0b4d91]" />
                  </div>

                  <div className="max-h-80 overflow-y-auto">
                    {loadingBookings ? (
                      <div className="px-4 py-6 text-center text-sm text-slate-500">
                        Loading bookings...
                      </div>
                    ) : bookingError ? (
                      <div className="px-4 py-6 text-center text-sm text-red-600">
                        {bookingError}
                      </div>
                    ) : bookings.length === 0 ? (
                      <div className="px-4 py-6 text-center text-sm text-slate-500">
                        No bookings found.
                      </div>
                    ) : (
                      bookings.slice(0, 8).map((booking) => (
                        <div
                          key={booking.id}
                          className="border-b border-slate-100 px-4 py-3 last:border-b-0"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {booking.property?.property_title ||
                                  "Property booking"}
                              </p>

                              {booking.property?.city && (
                                <p className="mt-1 text-xs text-slate-500">
                                  {booking.property.city}
                                </p>
                              )}

                              <p className="mt-1 text-xs text-slate-500">
                                {formatBookingDate(booking.check_in)} –{" "}
                                {formatBookingDate(booking.check_out)}
                              </p>
                            </div>

                            {booking.status && (
                              <span className="shrink-0 rounded-full bg-blue-50 px-2 py-1 text-[10px] font-bold capitalize text-[#0b4d91]">
                                {booking.status}
                              </span>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <Link
                    to="/book-stay"
                    onClick={() => setBookingsOpen(false)}
                    className="flex items-center justify-center gap-2 border-t border-slate-100 px-4 py-3 text-xs font-bold text-[#0b4d91] hover:bg-slate-50"
                  >
                    Open bookings
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              )}
            </div>

            <Link
              to="/investment"
              className="rounded-full bg-[#00366c] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              Invest Now
            </Link>

            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-full px-2 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#d5e3ff] text-[#00366c]">
                {profileImage ? (
                  <img
                    src={profileImage}
                    alt={profileName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <UserCircle className="h-5 w-5" />
                )}
              </span>

              <span className="max-w-[120px] truncate">{profileName}</span>
            </Link>
          </div>

          <div className="flex items-center gap-1 md:hidden">
            <button
              type="button"
              onClick={() => setSearchOpen((value) => !value)}
              className="rounded-full p-2.5 text-slate-600"
              aria-label="Search"
            >
              <Search className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((value) => !value)}
              className="rounded-full p-2.5 text-slate-600"
              aria-label="Open navigation"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-slate-100 px-5 py-3 md:hidden">
            <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <Search className="mr-2 h-4 w-4 text-slate-400" />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search experiences..."
                className="w-full bg-transparent text-sm outline-none"
                autoFocus
              />
            </div>
          </div>
        )}

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-5 py-4 md:hidden">
            <div className="space-y-1">
              <Link
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Home className="h-5 w-5" />
                Dashboard
              </Link>

              <button
                type="button"
                onClick={() => {
                  setBookingsOpen((value) => !value);
                  setNotificationsOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span className="flex items-center gap-3">
                  <CalendarDays className="h-5 w-5" />
                  Bookings
                </span>

                {bookings.length > 0 && (
                  <span className="rounded-full bg-[#d5e3ff] px-2 py-0.5 text-[10px] font-bold text-[#00366c]">
                    {bookings.length}
                  </span>
                )}
              </button>

              {bookingsOpen && (
                <div className="mx-2 mb-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  {loadingBookings ? (
                    <p className="text-xs text-slate-500">
                      Loading bookings...
                    </p>
                  ) : bookingError ? (
                    <p className="text-xs text-red-600">{bookingError}</p>
                  ) : bookings.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No bookings found.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {bookings.slice(0, 3).map((booking) => (
                        <div
                          key={booking.id}
                          className="rounded-lg bg-white p-2.5"
                        >
                          <p className="truncate text-xs font-bold text-slate-800">
                            {booking.property?.property_title ||
                              "Property booking"}
                          </p>

                          <p className="mt-1 text-[10px] text-slate-500">
                            {formatBookingDate(booking.check_in)} –{" "}
                            {formatBookingDate(booking.check_out)}
                          </p>
                        </div>
                      ))}

                      <Link
                        to="/book-stay"
                        onClick={() => setMobileMenuOpen(false)}
                        className="flex items-center justify-center gap-1 rounded-lg bg-[#00366c] px-3 py-2 text-xs font-bold text-white"
                      >
                        Open bookings
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((value) => !value);
                  setBookingsOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span className="flex items-center gap-3">
                  <Bell className="h-5 w-5" />
                  Notifications
                </span>

                {unreadNotifications > 0 && (
                  <span className="rounded-full bg-[#ffc641] px-2 py-0.5 text-[10px] font-bold text-[#795900]">
                    {unreadNotifications}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="mx-2 mb-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  {loadingNotifications ? (
                    <p className="text-xs text-slate-500">
                      Loading notifications...
                    </p>
                  ) : notificationError ? (
                    <p className="text-xs text-red-600">
                      {notificationError}
                    </p>
                  ) : notifications.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No notifications yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {notifications.slice(0, 3).map((notification) => (
                        <div
                          key={notification.id}
                          className="rounded-lg bg-white p-2.5"
                        >
                          <p className="text-xs font-bold text-slate-800">
                            {notification.title || "Notification"}
                          </p>

                          <p className="mt-1 text-[10px] leading-4 text-slate-500">
                            {notification.message ||
                              "You have a new notification."}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <Link
                to="/investment"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Sparkles className="h-5 w-5" />
                Investments
              </Link>

              <Link
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <UserCircle className="h-5 w-5" />
                Profile
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-5 pb-12 pt-24 sm:px-6 md:pt-28 lg:px-8">
        <section className="space-y-3 pt-2 text-center md:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#d5e3ff] bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#0b4d91]">
            <ShieldCheck className="h-4 w-4" />
            Premium guest services
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl lg:text-[40px]">
            Concierge Services
          </h1>

          <p className="mx-auto max-w-2xl text-base leading-7 text-slate-600 md:mx-0 md:text-lg">
            Elevate your stay with bespoke in-home services and carefully
            curated local experiences, arranged by the DomyHeritage concierge
            team.
          </p>
        </section>

        {notice && (
          <div className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {services.map((service) => (
            <ServiceCard
              key={service.title}
              service={service}
              onSelect={handleService}
            />
          ))}
        </section>

        <section className="mt-12 border-t border-slate-200 pt-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-[#795900]">
                Curated for you
              </p>

              <h2 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
                Local Experiences
              </h2>

              <p className="mt-1 text-sm text-slate-600 sm:text-base">
                Discover premium experiences selected around your destination.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-1 self-start text-sm font-bold text-[#0b4d91] transition hover:text-[#00366c] sm:self-auto"
            >
              View All
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-6 flex snap-x gap-4 overflow-x-auto pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {filteredExperiences.length > 0 ? (
              filteredExperiences.map((experience) => (
                <ExperienceCard
                  key={experience.title}
                  experience={experience}
                  onBook={handleBook}
                />
              ))
            ) : (
              <div className="w-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <Search className="mx-auto h-8 w-8 text-slate-400" />

                <p className="mt-3 font-semibold text-slate-800">
                  No experiences found
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Try another search term.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#d5e3ff] text-[#00366c]">
              <Clock3 className="h-5 w-5" />
            </div>

            <h3 className="mt-4 font-bold text-slate-900">
              24/7 Assistance
            </h3>

            <p className="mt-1 text-sm leading-6 text-slate-600">
              Get support with reservations, transport and in-home requests at
              any time.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ffdfa0] text-[#795900]">
              <ShieldCheck className="h-5 w-5" />
            </div>

            <h3 className="mt-4 font-bold text-slate-900">
              Trusted Partners
            </h3>

            <p className="mt-1 text-sm leading-6 text-slate-600">
              Every recommended provider is reviewed for quality and service
              standards.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e0e3e6] text-[#303643]">
              <MessageCircle className="h-5 w-5" />
            </div>

            <h3 className="mt-4 font-bold text-slate-900">
              Personalized Help
            </h3>

            <p className="mt-1 text-sm leading-6 text-slate-600">
              Tell us what you need and our concierge team will coordinate the
              details.
            </p>
          </div>
        </section>
      </main>

      <button
        type="button"
        onClick={() =>
          setNotice(
            "Your concierge request has been opened. Tell us what you need.",
          )
        }
        className="fixed bottom-20 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#d4a017] px-5 py-3.5 text-sm font-bold text-white shadow-xl transition hover:-translate-y-1 hover:shadow-2xl sm:bottom-6 sm:right-6"
      >
        <Sparkles className="h-5 w-5" />
        <span className="hidden xs:inline">Request Service</span>
        <span className="sm:hidden">Request</span>
      </button>
    </div>
  );
}
