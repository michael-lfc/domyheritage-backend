import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Bell,
  Brain,
  CheckCircle2,
  ChevronRight,
  Heart,
  Loader2,
  Home,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  User,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type FilterKey = "best" | "yield" | "security" | "location";

interface AIResponse {
  success: boolean;
  message?: string;
  data?: {
    response?: string;
  };
}

interface PropertyImage {
  id?: string;
  image_url?: string;
  is_primary?: boolean;
}

interface Property {
  id: string;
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
  created_at?: string;
}

interface UserProfile {
  first_name?: string;
  last_name?: string;
  role?: string;
  kyc_status?: string;
  is_verified?: boolean;
}

interface Notification {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
}

interface PropertyMatch extends Property {
  match: number;
  roi: number;
  thesis: string;
  highlighted?: boolean;
}

const fallbackImages = [
  "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80",
];

const filters: {
  key: FilterKey;
  label: string;
  icon: typeof Sparkles;
}[] = [
  { key: "best", label: "Best Match", icon: Sparkles },
  { key: "yield", label: "Yield Focus", icon: TrendingUp },
  { key: "security", label: "Security Focus", icon: ShieldCheck },
  { key: "location", label: "Location", icon: MapPin },
];

function getResponseData<T>(response: unknown): T {
  const value = response as {
    data?: unknown;
  };

  return (value?.data ?? response) as T;
}

function formatPrice(
  price: string | number | undefined,
  currency = "NGN",
): string {
  const numericPrice = Number(price ?? 0);

  if (!Number.isFinite(numericPrice)) {
    return `${currency} 0`;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(numericPrice);
}

function getPropertyImage(property: Property, index: number): string {
  const primaryImage = property.images?.find(
    (image) => image?.is_primary && image?.image_url,
  );

  const firstImage = property.images?.find((image) => image?.image_url);

  return (
    primaryImage?.image_url ||
    firstImage?.image_url ||
    fallbackImages[index % fallbackImages.length]
  );
}

function calculateMatch(property: Property): number {
  let score = 70;

  if (property.is_verified) score += 10;
  if (property.avg_rating && property.avg_rating >= 4) score += 6;
  if (property.availability_status === "available") score += 6;
  if ((property.bedrooms ?? 0) >= 3) score += 4;
  if ((property.bathrooms ?? 0) >= 2) score += 2;

  return Math.min(score, 98);
}

function calculateRoi(property: Property): number {
  const category = String(property.property_category || "").toLowerCase();

  if (category === "invest") {
    return 10;
  }

  if (category === "rent" || category === "shortlet") {
    return 9.5;
  }

  if (category === "lease") {
    return 8.5;
  }

  return 8;
}

function buildThesis(property: Property): string {
  const reasons: string[] = [];

  if (property.is_verified) {
    reasons.push("verified property");
  }

  if (property.avg_rating && property.avg_rating >= 4) {
    reasons.push("strong ratings");
  }

  if (property.availability_status === "available") {
    reasons.push("currently available");
  }

  if (property.city || property.state) {
    reasons.push(
      `located in ${[property.city, property.state]
        .filter(Boolean)
        .join(", ")}`,
    );
  }

  if (!reasons.length) {
    return "Aligned with your investment profile and current property preferences.";
  }

  return `Selected for ${reasons.slice(0, 2).join(" and ")}.`;
}

export default function HeritageAIPersonalizedMatching() {
  const [activeFilter, setActiveFilter] = useState<FilterKey>("best");
  const [properties, setProperties] = useState<PropertyMatch[]>([]);
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [favoriteLoading, setFavoriteLoading] = useState<
    Record<string, boolean>
  >({});
  const [error, setError] = useState("");
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiResponse, setAiResponse] = useState("");
  const [aiError, setAiError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const aiRequestTimes = useRef<number[]>([]);
  const lastAiRequestAt = useRef(0);

  const loadPageData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [propertiesResponse, profileResponse, notificationsResponse] =
        await Promise.allSettled([
          api(
            "/property/fetch-approve-property?page=1&limit=10&order=desc&sort=newest",
          ),
          api("/user/fetch-user"),
          api("/notification/my-notifications"),
        ]);

      if (propertiesResponse.status === "fulfilled") {
        const rawData = getResponseData<unknown>(propertiesResponse.value);

        let propertyList: Property[] = [];

        if (Array.isArray(rawData)) {
          propertyList = rawData as Property[];
        } else if (
          rawData &&
          typeof rawData === "object" &&
          Array.isArray((rawData as { data?: Property[] }).data)
        ) {
          propertyList = (rawData as { data: Property[] }).data;
        }

        const mappedProperties: PropertyMatch[] = propertyList.map(
          (property) => ({
            ...property,
            id: String(property.id),
            match: calculateMatch(property),
            roi: calculateRoi(property),
            thesis: buildThesis(property),
          }),
        );

        setProperties(mappedProperties);

        const favoriteEntries = await Promise.allSettled(
          mappedProperties.map(async (property) => {
            const favoriteResponse = await api(
              `/favorite/${encodeURIComponent(property.id)}`,
            );

            const favoriteData = getResponseData<{
              is_favorite?: boolean;
            }>(favoriteResponse);

            return {
              id: property.id,
              isFavorite: Boolean(favoriteData?.is_favorite),
            };
          }),
        );

        const favoriteState: Record<string, boolean> = {};

        favoriteEntries.forEach((result) => {
          if (result.status === "fulfilled") {
            favoriteState[result.value.id] = result.value.isFavorite;
          }
        });

        setFavorites(favoriteState);
      } else {
        setProperties([]);
        setError("Unable to load properties right now.");
      }

      if (profileResponse.status === "fulfilled") {
        const profileData = getResponseData<UserProfile>(
          profileResponse.value,
        );

        setProfile(profileData);
      }

      if (notificationsResponse.status === "fulfilled") {
        const notificationData = getResponseData<unknown>(
          notificationsResponse.value,
        );

        if (Array.isArray(notificationData)) {
          setNotifications(notificationData as Notification[]);
        } else {
          setNotifications([]);
        }
      }
    } catch {
      setError("Unable to load your personalized matches.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData]);

  const askHeritageAI = async () => {
    const prompt = aiPrompt.trim();

    if (!prompt) {
      setAiError("Enter a property question before sending.");
      return;
    }

    if (prompt.length > 4000) {
      setAiError("Your question must be 4,000 characters or fewer.");
      return;
    }

    if (aiLoading) return;

    const now = Date.now();
    const recentRequests = aiRequestTimes.current.filter(
      (timestamp) => now - timestamp < 60_000,
    );
    aiRequestTimes.current = recentRequests;

    if (
      lastAiRequestAt.current > 0 &&
      now - lastAiRequestAt.current < 2000
    ) {
      setAiError("Please wait at least 2 seconds before asking another question.");
      return;
    }

    if (recentRequests.length >= 15) {
      setAiError("You've reached the 15-requests-per-minute limit. Please try again shortly.");
      return;
    }

    lastAiRequestAt.current = now;
    aiRequestTimes.current = [...recentRequests, now];
    setAiLoading(true);
    setAiError("");
    setAiResponse("");

    try {
      const result = await api<AIResponse>("/ai/assistant", {
        method: "POST",
        body: JSON.stringify({ prompt }),
      });

      if (result?.success !== true) {
        throw new Error(
          result?.message || "Heritage AI could not answer that question.",
        );
      }

      const answer = result?.data?.response;

      if (typeof answer !== "string" || !answer.trim()) {
        throw new Error("Heritage AI returned an empty response. Please try again.");
      }

      setAiResponse(answer.trim());
    } catch (requestError) {
      const err =
        requestError && typeof requestError === "object"
          ? requestError as {
              status?: number;
              message?: string;
              data?: { message?: string };
            }
          : undefined;

      const status = err?.status;
      const message = err?.data?.message || err?.message;

      if (status === 400) {
        setAiError(message || "Please check your question and try again.");
      } else if (status === 401 || status === 403) {
        setAiError("Your session may have expired. Please sign in again.");
      } else if (status === 429) {
        setAiError(message || "Too many requests. Please wait before trying again.");
      } else if (status === 503) {
        setAiError(message || "Heritage AI is temporarily unavailable. Please try again shortly.");
      } else {
        setAiError(message || "Unable to reach Heritage AI. Please try again.");
      }
    } finally {
      setAiLoading(false);
    }
  };

  const toggleFavorite = async (propertyId: string) => {
    if (favoriteLoading[propertyId]) return;

    const nextValue = !favorites[propertyId];

    setFavoriteLoading((current) => ({
      ...current,
      [propertyId]: true,
    }));

    setFavorites((current) => ({
      ...current,
      [propertyId]: nextValue,
    }));

    try {
      await api("/favorite/add", {
        method: "POST",
        body: JSON.stringify({
          property_id: propertyId,
          is_favorite: nextValue,
        }),
      });
    } catch {
      setFavorites((current) => ({
        ...current,
        [propertyId]: !nextValue,
      }));
    } finally {
      setFavoriteLoading((current) => ({
        ...current,
        [propertyId]: false,
      }));
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    try {
      await api(
        `/notification/${encodeURIComponent(notificationId)}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification,
        ),
      );
    } catch {
      // Keep the existing notification state when the request fails.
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
    } catch {
      // Keep the existing notification state when the request fails.
    }
  };

  const filteredProperties = useMemo(() => {
    const sorted = [...properties];

    switch (activeFilter) {
      case "yield":
        return sorted.sort((a, b) => b.roi - a.roi);

      case "security":
        return sorted.sort((a, b) => {
          const verificationDifference =
            Number(Boolean(b.is_verified)) - Number(Boolean(a.is_verified));

          if (verificationDifference !== 0) {
            return verificationDifference;
          }

          return b.match - a.match;
        });

      case "location":
        return sorted.sort((a, b) =>
          `${a.city || ""}, ${a.state || ""}`.localeCompare(
            `${b.city || ""}, ${b.state || ""}`,
          ),
        );

      case "best":
      default:
        return sorted.sort((a, b) => b.match - a.match);
    }
  }, [activeFilter, properties]);

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const confidence = profile?.is_verified
    ? 96
    : profile?.kyc_status === "pending"
      ? 91
      : 94;

  const profileName = [profile?.first_name, profile?.last_name]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((current) => !current)}
              className="rounded-xl p-2 text-slate-700 hover:bg-slate-100 md:hidden"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>

            <Link to="/" className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <Brain size={20} />
              </div>

              <div className="hidden sm:block">
                <p className="text-sm font-bold leading-none text-[#00366c]">
                  Heritage AI™
                </p>
                <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-slate-400">
                  Intelligent property matching
                </p>
              </div>
            </Link>
          </div>

          <nav className="hidden items-center gap-7 md:flex">
            <Link
              to="/"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Home
            </Link>

            <Link
              to="/properties"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Properties
            </Link>

            <Link
              to="/investment"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Investment
            </Link>

            <Link
              to="/wallet"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Wallet
            </Link>

            <Link
              to="/profile"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Profile
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setNotificationOpen((current) => !current)
                }
                className="relative rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100"
                aria-label="Notifications"
              >
                <Bell size={20} />

                {unreadNotifications > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#ffc641]" />
                )}
              </button>

              {notificationOpen && (
                <div className="absolute right-0 top-12 w-[320px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                      <p className="text-sm font-bold text-[#00366c]">
                        Notifications
                      </p>
                      <p className="text-xs text-slate-500">
                        {unreadNotifications} unread
                      </p>
                    </div>

                    {unreadNotifications > 0 && (
                      <button
                        type="button"
                        onClick={() => void markAllNotificationsRead()}
                        className="text-xs font-semibold text-[#0b4d91] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-[360px] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center">
                        <Bell
                          size={24}
                          className="mx-auto mb-2 text-slate-300"
                        />

                        <p className="text-sm font-medium text-slate-600">
                          No notifications
                        </p>
                      </div>
                    ) : (
                      notifications.map((notification) => (
                        <button
                          type="button"
                          key={notification.id}
                          onClick={() =>
                            !notification.is_read &&
                            void markNotificationRead(notification.id)
                          }
                          className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                            notification.is_read
                              ? "bg-white"
                              : "bg-blue-50/40"
                          }`}
                        >
                          <div className="flex gap-3">
                            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#00366c]/10 text-[#00366c]">
                              <Bell size={15} />
                            </div>

                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-800">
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

            <Link
              to="/profile"
              className="hidden h-9 w-9 items-center justify-center rounded-full bg-[#00366c] text-white sm:flex"
              aria-label="Profile"
            >
              <User size={18} />
            </Link>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white md:hidden">
            <nav className="mx-auto flex max-w-[1280px] flex-col px-4 py-3">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="border-b border-slate-100 py-3 text-sm font-medium text-slate-700"
              >
                Home
              </Link>

              <Link
                to="/properties"
                onClick={() => setMobileMenuOpen(false)}
                className="border-b border-slate-100 py-3 text-sm font-medium text-slate-700"
              >
                Properties
              </Link>

              <Link
                to="/investment"
                onClick={() => setMobileMenuOpen(false)}
                className="border-b border-slate-100 py-3 text-sm font-medium text-slate-700"
              >
                Investment
              </Link>

              <Link
                to="/wallet"
                onClick={() => setMobileMenuOpen(false)}
                className="border-b border-slate-100 py-3 text-sm font-medium text-slate-700"
              >
                Wallet
              </Link>

              <Link
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="py-3 text-sm font-medium text-slate-700"
              >
                Profile
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pb-28 pt-8 sm:px-6 lg:px-8 lg:pb-12">
        <section className="mb-8">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#00366c]/10 bg-[#00366c]/5 px-3 py-1.5 text-xs font-semibold text-[#00366c]">
                <Sparkles size={14} />
                Personalized by Heritage AI™
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
                AI Portfolio Match
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
                Discover properties aligned with your investment profile,
                preferences, and the opportunities currently available on
                Heritage.
              </p>
            </div>

            <Link
              to="/profile"
              className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] shadow-sm transition hover:border-[#00366c]/20 hover:bg-slate-50"
            >
              <User size={17} />
              View my profile
              <ArrowRight size={16} />
            </Link>
          </div>
        </section>

        <section className="mb-8 overflow-hidden rounded-[20px] border border-[#00366c]/10 bg-white shadow-sm">
          <div className="flex flex-col gap-6 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#00366c] text-white">
                <Brain size={23} />
              </div>

              <div>
                <p className="text-sm font-bold text-[#00366c]">
                  Your AI investment profile
                </p>

                <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
                  {profileName
                    ? `${profileName}, your current property matches are based on your available profile information and the latest approved listings.`
                    : "Medium-term investor seeking strong appreciation, reliable yield, and secure locations."}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                    Medium-term
                  </span>

                  <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                    Capital appreciation
                  </span>

                  <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                    Security focused
                  </span>

                  <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                    Yield target: 10%+
                  </span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3 rounded-2xl bg-[#f7f9fc] px-4 py-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#00366c] text-sm font-bold text-white">
                {confidence}%
              </div>

              <div>
                <p className="text-xs font-medium text-slate-400">
                  AI confidence
                </p>

                <p className="text-sm font-bold text-[#00366c]">
                  Strong match
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mb-8">
          <div className="flex flex-wrap gap-2">
            {filters.map((filter) => {
              const Icon = filter.icon;
              const active = activeFilter === filter.key;

              return (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => setActiveFilter(filter.key)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    active
                      ? "bg-[#00366c] text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-[#00366c]/20 hover:text-[#00366c]"
                  }`}
                >
                  <Icon size={16} />
                  {filter.label}
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#00366c]">
                Recommended properties
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {loading
                  ? "Finding properties that match your profile..."
                  : `${filteredProperties.length} ${
                      filteredProperties.length === 1
                        ? "property"
                        : "properties"
                    } matched`}
              </p>
            </div>

            <Link
              to="/properties"
              className="hidden items-center gap-1 text-sm font-semibold text-[#0b4d91] sm:flex"
            >
              Browse all
              <ChevronRight size={16} />
            </Link>
          </div>

          {error && (
            <div className="mb-5 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="overflow-hidden rounded-[20px] border border-slate-200 bg-white"
                >
                  <div className="h-56 animate-pulse bg-slate-100" />

                  <div className="space-y-3 p-5">
                    <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
                    <div className="h-6 w-3/4 animate-pulse rounded bg-slate-100" />
                    <div className="h-4 w-1/2 animate-pulse rounded bg-slate-100" />
                    <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProperties.length === 0 ? (
            <div className="rounded-[20px] border border-slate-200 bg-white px-6 py-14 text-center">
              <Search
                size={30}
                className="mx-auto mb-3 text-slate-300"
              />

              <h3 className="text-lg font-bold text-[#00366c]">
                No matching properties
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                There are no approved properties available for this
                personalized match right now.
              </p>

              <Link
                to="/properties"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Browse properties
                <ArrowRight size={16} />
              </Link>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProperties.map((property, index) => {
                const isFavorite = Boolean(favorites[property.id]);
                const isFavoriteLoading = Boolean(
                  favoriteLoading[property.id],
                );

                return (
                  <article
                    key={property.id}
                    className="group overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
                  >
                    <div className="relative h-56 overflow-hidden">
                      <img
                        src={getPropertyImage(property, index)}
                        alt={property.property_title || "Property"}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />

                      <div className="absolute left-4 top-4 flex items-center gap-2">
                        <span className="rounded-full bg-[#00366c] px-3 py-1.5 text-xs font-bold text-white">
                          {property.match}% Match
                        </span>

                        {property.is_verified && (
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#00366c] shadow-sm">
                            <CheckCircle2 size={16} />
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => void toggleFavorite(property.id)}
                        disabled={isFavoriteLoading}
                        className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-slate-600 shadow-sm transition hover:text-red-500 disabled:cursor-wait disabled:opacity-60"
                        aria-label={
                          isFavorite
                            ? "Remove from favorites"
                            : "Add to favorites"
                        }
                      >
                        <Heart
                          size={18}
                          className={
                            isFavorite
                              ? "fill-red-500 text-red-500"
                              : ""
                          }
                        />
                      </button>
                    </div>

                    <div className="p-5">
                      <div className="mb-3 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <MapPin size={14} className="text-[#0b4d91]" />

                        <span className="truncate">
                          {[property.city, property.state]
                            .filter(Boolean)
                            .join(", ") ||
                            property.address ||
                            "Location unavailable"}
                        </span>
                      </div>

                      <h3 className="line-clamp-2 min-h-[48px] text-lg font-bold text-[#00366c]">
                        {property.property_title || "Heritage Property"}
                      </h3>

                      <div className="mt-3 flex items-end justify-between gap-3">
                        <div>
                          <p className="text-lg font-bold text-slate-900">
                            {formatPrice(
                              property.price,
                              property.currency || "NGN",
                            )}
                          </p>

                          {property.property_type && (
                            <p className="mt-1 text-xs text-slate-400">
                              {property.property_type}
                            </p>
                          )}
                        </div>

                        <div className="rounded-xl bg-emerald-50 px-3 py-2 text-right">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-600">
                            Est. yield
                          </p>

                          <p className="text-sm font-bold text-emerald-700">
                            {property.roi}%
                          </p>
                        </div>
                      </div>

                      {(property.bedrooms || property.bathrooms) && (
                        <div className="mt-4 flex items-center gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
                          {property.bedrooms ? (
                            <span>{property.bedrooms} Beds</span>
                          ) : null}

                          {property.bathrooms ? (
                            <span>{property.bathrooms} Baths</span>
                          ) : null}

                          {property.availability_status ? (
                            <span className="capitalize">
                              {property.availability_status}
                            </span>
                          ) : null}
                        </div>
                      )}

                      <div className="mt-4 rounded-xl bg-[#f7f9fc] p-3">
                        <div className="flex items-start gap-2">
                          <Sparkles
                            size={15}
                            className="mt-0.5 shrink-0 text-[#D4A017]"
                          />

                          <p className="text-xs leading-5 text-slate-500">
                            {property.thesis}
                          </p>
                        </div>
                      </div>

                      <Link
                        to={`/property-details/${property.id}`}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                      >
                        View Details
                        <ArrowRight size={16} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="mb-10 overflow-hidden rounded-[20px] border border-[#00366c]/10 bg-white shadow-sm">
          <div className="border-b border-slate-100 bg-[#00366c]/[0.03] p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <Sparkles size={21} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-[#00366c]">Ask Heritage AI</h2>
                <p className="mt-1 text-sm leading-6 text-slate-500">
                  Ask about real estate, approved property listings, locations, and property features.
                  Each question is handled independently.
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void askHeritageAI();
              }}
            >
              <label htmlFor="heritage-ai-prompt" className="mb-2 block text-sm font-semibold text-slate-700">
                Your property question
              </label>
              <textarea
                id="heritage-ai-prompt"
                value={aiPrompt}
                onChange={(event) => setAiPrompt(event.target.value)}
                maxLength={4000}
                rows={3}
                placeholder="e.g. What should I consider when choosing a verified property in Lekki?"
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0b4d91] focus:ring-2 focus:ring-[#0b4d91]/10"
                disabled={aiLoading}
              />

              <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-xs text-slate-400">{aiPrompt.length}/4000 characters</span>
                <button
                  type="submit"
                  disabled={aiLoading || !aiPrompt.trim()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Thinking...
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      Ask Heritage AI
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>
            </form>

            {aiError && (
              <div role="alert" className="mt-4 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
                {aiError}
              </div>
            )}

            {aiResponse && (
              <div aria-live="polite" className="mt-5 rounded-2xl border border-[#00366c]/10 bg-[#f7f9fc] p-4 sm:p-5">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[#00366c]">
                  <Sparkles size={16} />
                  Heritage AI response
                </div>
                <p className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
                  {aiResponse}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="mt-10 rounded-[20px] border border-[#00366c]/10 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                <Sparkles size={21} />
              </div>

              <div>
                <h2 className="text-lg font-bold text-[#00366c]">
                  Why these properties?
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                  Heritage AI™ uses the information available in your
                  profile together with approved property characteristics
                  such as location, verification, availability, ratings,
                  and property details to surface relevant opportunities.
                </p>
              </div>
            </div>

            <Link
              to="/ai-assistant"
              className="inline-flex shrink-0 items-center gap-2 text-sm font-bold text-[#0b4d91]"
            >
              Learn more
              <ArrowRight size={16} />
            </Link>
          </div>
        </section>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-2 py-2 backdrop-blur md:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around">
          <Link
            to="/"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-slate-500"
          >
            <Home size={19} />
            <span className="text-[10px] font-medium">Home</span>
          </Link>

          <Link
            to="/properties"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[#00366c]"
          >
            <Search size={19} />
            <span className="text-[10px] font-semibold">Properties</span>
          </Link>

          <Link
            to="/investment"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-slate-500"
          >
            <TrendingUp size={19} />
            <span className="text-[10px] font-medium">Invest</span>
          </Link>

          <Link
            to="/wallet"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-slate-500"
          >
            <Wallet size={19} />
            <span className="text-[10px] font-medium">Wallet</span>
          </Link>

          <Link
            to="/profile"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-slate-500"
          >
            <User size={19} />
            <span className="text-[10px] font-medium">Profile</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
