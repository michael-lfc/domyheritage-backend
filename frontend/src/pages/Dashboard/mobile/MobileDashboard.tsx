import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../../services/api";

interface ApiResponse<T> {
  success?: boolean;
  data: T;
}

interface User {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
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
}

interface Wallet {
  id?: string;
  user_id?: string;
  balance?: string | number;
  currency?: string;
  is_active?: boolean;
  created_at?: string;
}

interface PropertyImage {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
}

interface Transaction {
  id?: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  type?: string;
  created_at?: string;
  updated_at?: string;
  user_id?: string;
  property_id?: string;
  property?: {
    id?: string;
    property_title?: string;
    title?: string;
    city?: string;
    state?: string;
    price?: string | number;
    images?: PropertyImage[];
  };
  escrow?: {
    id?: string;
    transaction_id?: string;
    status?: string;
    created_at?: string;
    released_at?: string;
  };
}

interface TransactionStats {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  total_amount_spent?: number;
}

interface Property {
  id?: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  latitude?: number | string | null;
  longitude?: number | string | null;
  lat?: number | string | null;
  lng?: number | string | null;
  location?: {
    latitude?: number | string | null;
    longitude?: number | string | null;
    lat?: number | string | null;
    lng?: number | string | null;
  } | null;
  coordinates?: {
    latitude?: number | string | null;
    longitude?: number | string | null;
    lat?: number | string | null;
    lng?: number | string | null;
  } | null;
  bedrooms?: number;
  bathrooms?: number;
  is_verified?: boolean;
  availability_status?: string;
  view_count?: number;
  avg_rating?: number;
  images?: PropertyImage[];
  created_at?: string;
}

interface Favorite {
  id?: string;
  user_id?: string;
  property_id?: string;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    property_type?: string;
    price?: string | number;
    availability_status?: string;
    images?: PropertyImage[];
  };
}

interface Notification {
  id?: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
}

interface SubscriptionPlan {
  name?: string;
  plan_name?: string;
}

interface Subscription {
  id?: string;
  user_id?: string;
  plan_id?: string;
  is_active?: boolean;
  expires_at?: string;
  plan?: SubscriptionPlan;
}

interface PaginationMeta {
  total?: number;
  page?: number;
  limit?: number;
  total_pages?: number;
}

interface MyPropertiesData {
  data: Property[];
  meta?: PaginationMeta;
}

interface MyFavoritesData {
  data: Favorite[];
  meta?: PaginationMeta;
}

interface DashboardState {
  user: User | null;
  wallet: Wallet | null;
  transactions: Transaction[];
  stats: TransactionStats | null;
  properties: Property[];
  favorites: Favorite[];
  notifications: Notification[];
  subscription: Subscription | null;
}

const initialDashboard: DashboardState = {
  user: null,
  wallet: null,
  transactions: [],
  stats: null,
  properties: [],
  favorites: [],
  notifications: [],
  subscription: null,
};

function formatCurrency(
  value: number | string | undefined,
  currency = "NGN",
): string {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount)) {
    return "₦0";
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `₦${amount.toLocaleString("en-NG")}`;
  }
}

function formatDate(value?: string): string {
  if (!value) {
    return "Recently";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-NG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getInitials(user: User | null): string {
  if (!user) {
    return "DH";
  }

  const first = user.first_name?.charAt(0) ?? "";
  const last = user.last_name?.charAt(0) ?? "";

  return `${first}${last}`.toUpperCase() || "DH";
}

function getTransactionTitle(transaction: Transaction): string {
  if (transaction.property) {
    return (
      transaction.property.property_title ||
      transaction.property.title ||
      "Property Transaction"
    );
  }

  return (
    transaction.type ||
    transaction.reference ||
    "Property Transaction"
  );
}

function getTransactionIcon(transaction: Transaction): string {
  const value =
    `${transaction.type ?? ""} ${transaction.reference ?? ""}`.toLowerCase();

  if (
    value.includes("yield") ||
    value.includes("return") ||
    value.includes("investment")
  ) {
    return "currency_exchange";
  }

  if (
    value.includes("property") ||
    value.includes("estate")
  ) {
    return "domain";
  }

  if (
    value.includes("wallet") ||
    value.includes("deposit") ||
    value.includes("fund")
  ) {
    return "account_balance_wallet";
  }

  return "receipt_long";
}

function getStatusClass(status?: string): string {
  const value = status?.toLowerCase() ?? "";

  if (
    value.includes("success") ||
    value.includes("complete") ||
    value.includes("released") ||
    value.includes("approved")
  ) {
    return "bg-green-100 text-green-700";
  }

  if (
    value.includes("pending") ||
    value.includes("processing") ||
    value.includes("escrow")
  ) {
    return "bg-[#ffdfa0] text-[#5c4300]";
  }

  if (
    value.includes("failed") ||
    value.includes("cancel") ||
    value.includes("reject") ||
    value.includes("dispute")
  ) {
    return "bg-red-100 text-red-700";
  }

  return "bg-blue-100 text-blue-700";
}

function parseCoordinate(
  value: unknown,
): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value.trim());

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return undefined;
}

function getPropertyCoordinates(
  property: Property,
): { lat: number; lng: number } | null {
  const latitude =
    parseCoordinate(property.latitude) ??
    parseCoordinate(property.lat);

  const longitude =
    parseCoordinate(property.longitude) ??
    parseCoordinate(property.lng);

  if (
    latitude !== undefined &&
    longitude !== undefined
  ) {
    return {
      lat: latitude,
      lng: longitude,
    };
  }

  const location = property.location;

  if (location) {
    const nestedLatitude =
      parseCoordinate(location.latitude) ??
      parseCoordinate(location.lat);

    const nestedLongitude =
      parseCoordinate(location.longitude) ??
      parseCoordinate(location.lng);

    if (
      nestedLatitude !== undefined &&
      nestedLongitude !== undefined
    ) {
      return {
        lat: nestedLatitude,
        lng: nestedLongitude,
      };
    }
  }

  const coordinates = property.coordinates;

  if (coordinates) {
    const coordinateLatitude =
      parseCoordinate(coordinates.latitude) ??
      parseCoordinate(coordinates.lat);

    const coordinateLongitude =
      parseCoordinate(coordinates.longitude) ??
      parseCoordinate(coordinates.lng);

    if (
      coordinateLatitude !== undefined &&
      coordinateLongitude !== undefined
    ) {
      return {
        lat: coordinateLatitude,
        lng: coordinateLongitude,
      };
    }
  }

  return null;
}

export default function MobileDashboard() {
  const [dashboard, setDashboard] =
    useState<DashboardState>(initialDashboard);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadDashboard() {
      setLoading(true);
      setError("");

      const results = await Promise.allSettled([
        // GET /api/v1/user/fetch-user
        api<ApiResponse<User>>("/user/fetch-user"),

        // GET /api/v1/user/my-wallet
        api<ApiResponse<Wallet>>("/user/my-wallet"),

        // GET /api/v1/user/my-transactions
        api<
          ApiResponse<
            | Transaction
            | Transaction[]
            | {
                data?: Transaction[];
              }
          >
        >("/user/my-transactions"),

        // GET /api/v1/transaction/stats/my-stat
        api<ApiResponse<TransactionStats>>(
          "/transaction/stats/my-stat",
        ),

        // GET /api/v1/user/my-properties
        api<
          ApiResponse<{
            success?: boolean;
            data: MyPropertiesData;
          }>
        >("/user/my-properties"),

        // GET /api/v1/user/my-favorites
        api<ApiResponse<MyFavoritesData>>(
          "/user/my-favorites",
        ),

        // GET /api/v1/user/my-notifications
        api<
          ApiResponse<
            Notification | Notification[]
          >
        >("/user/my-notifications"),

        // GET /api/v1/user/my-subscription
        api<ApiResponse<Subscription>>(
          "/user/my-subscription",
        ),
      ]);

      if (!mounted) {
        return;
      }

      const [
        userResult,
        walletResult,
        transactionsResult,
        statsResult,
        propertiesResult,
        favoritesResult,
        notificationsResult,
        subscriptionResult,
      ] = results;

      /*
       * USER
       */
      const user =
        userResult.status === "fulfilled"
          ? userResult.value.data
          : null;

      /*
       * WALLET
       */
      const wallet =
        walletResult.status === "fulfilled"
          ? walletResult.value.data
          : null;

      /*
       * TRANSACTIONS
       *
       * Normalize all supported response shapes
       * into Transaction[].
       */
      let transactions: Transaction[] = [];

      if (transactionsResult.status === "fulfilled") {
        const responseData =
          transactionsResult.value.data;

        if (Array.isArray(responseData)) {
          transactions = responseData;
        } else if (
          responseData &&
          typeof responseData === "object" &&
          "data" in responseData &&
          Array.isArray(responseData.data)
        ) {
          transactions = responseData.data;
        } else if (
          responseData &&
          typeof responseData === "object"
        ) {
          transactions = [
            responseData as Transaction,
          ];
        }
      }

      /*
       * TRANSACTION STATS
       *
       * Correctly unwrap:
       *
       * {
       *   success: true,
       *   data: {
       *     total_transactions,
       *     completed,
       *     pending,
       *     ...
       *   }
       * }
       */
      const stats =
        statsResult.status === "fulfilled"
          ? statsResult.value.data
          : null;

      /*
       * PROPERTIES
       */
      let properties: Property[] = [];

      if (propertiesResult.status === "fulfilled") {
        const propertyResponse =
          propertiesResult.value.data;

        properties =
          propertyResponse?.data?.data ?? [];
      }

      /*
       * FAVORITES
       */
      let favorites: Favorite[] = [];

      if (favoritesResult.status === "fulfilled") {
        const favoriteResponse =
          favoritesResult.value.data;

        favorites =
          favoriteResponse?.data ?? [];
      }

      /*
       * NOTIFICATIONS
       *
       * Normalize both:
       *
       * data: Notification
       *
       * and:
       *
       * data: Notification[]
       */
      let notifications: Notification[] = [];

      if (notificationsResult.status === "fulfilled") {
        const notificationResponse =
          notificationsResult.value.data;

        if (Array.isArray(notificationResponse)) {
          notifications = notificationResponse;
        } else if (
          notificationResponse &&
          typeof notificationResponse === "object"
        ) {
          notifications = [notificationResponse];
        }
      }

      /*
       * SUBSCRIPTION
       */
      const subscription =
        subscriptionResult.status === "fulfilled"
          ? subscriptionResult.value.data
          : null;

      const nextDashboard: DashboardState = {
        user,
        wallet,
        transactions,
        stats,
        properties,
        favorites,
        notifications,
        subscription,
      };

      setDashboard(nextDashboard);

      /*
       * Only show a dashboard-level error when
       * all three critical APIs fail.
       */
      const criticalFailures = [
        userResult,
        walletResult,
        transactionsResult,
      ].filter(
        (result) => result.status === "rejected",
      );

      if (criticalFailures.length === 3) {
        setError(
          "Unable to load dashboard data. Please check your connection.",
        );
      }

      setLoading(false);
    }

    loadDashboard().catch(() => {
      if (mounted) {
        setError(
          "Unable to load dashboard data. Please try again.",
        );
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
    };
  }, []);

  const user = dashboard.user;

  const walletBalance = useMemo(() => {
    return Number(
      dashboard.wallet?.balance ?? 0,
    );
  }, [dashboard.wallet]);

  const walletCurrency =
    dashboard.wallet?.currency || "NGN";

  const stats = dashboard.stats;

  const totalAmountSpent = Number(
    stats?.total_amount_spent ?? 0,
  );

  const unreadNotifications =
    dashboard.notifications.filter(
      (notification) =>
        notification.is_read === false,
    ).length;

  const subscriptionName =
    dashboard.subscription?.plan?.name ||
    dashboard.subscription?.plan?.plan_name ||
    "Member";

  /*
   * Asset distribution.
   *
   * The dashboard keeps its current visual
   * representation for now. Real coordinates
   * are preserved on Property for future Google
   * Maps integration without inventing locations.
   */
  const locations = dashboard.properties
    .slice(0, 4)
    .map((property, index) => {
      const coordinates =
        getPropertyCoordinates(property);

      return {
        name:
          property.city ||
          property.state ||
          property.property_title ||
          `Property ${index + 1}`,

        amount: formatCurrency(
          property.price ?? 0,
          property.currency || "NGN",
        ),

        width: `${Math.min(
          90,
          35 + index * 15,
        )}%`,

        latitude: coordinates?.lat,
        longitude: coordinates?.lng,
      };
    });

  const displayLocations =
    locations.length > 0
      ? locations
      : [
          {
            name: "Wallet",
            amount: formatCurrency(
              walletBalance,
              walletCurrency,
            ),
            width: "70%",
            latitude: undefined,
            longitude: undefined,
          },
        ];

  const recentTransactions =
    dashboard.transactions.slice(0, 3);

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-24 font-[Inter,sans-serif] text-[#191c1e]">
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-[#c2c6d2] bg-white/90 px-4 backdrop-blur-md">
        <Link
          to="/dashboard"
          className="flex items-center gap-2"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#00366c] text-xs font-bold text-white">
            DH
          </div>

          <span className="font-bold text-[#00366c]">
            Dashboard
          </span>
        </Link>

        <div className="flex items-center gap-1">
          <Link
            to="/search/results"
            aria-label="Search"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#424751]"
          >
            <span className="material-symbols-outlined">
              search
            </span>
          </Link>

          <Link
            to="/notifications"
            aria-label="Notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#424751]"
          >
            <span className="material-symbols-outlined">
              notifications
            </span>

            {unreadNotifications > 0 && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />
            )}
          </Link>
        </div>
      </header>

      <main className="space-y-5 px-4 py-5">
        {loading && (
          <section className="rounded-[18px] border border-[#c2c6d2] bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 animate-pulse rounded-full bg-[#e0e3e6]" />

              <div className="flex-1">
                <div className="h-3 w-24 animate-pulse rounded bg-[#e0e3e6]" />
                <div className="mt-2 h-5 w-40 animate-pulse rounded bg-[#e0e3e6]" />
              </div>
            </div>
          </section>
        )}

        {error && (
          <section className="rounded-[18px] border border-red-200 bg-red-50 p-4">
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-red-600">
                error
              </span>

              <div>
                <p className="text-sm font-bold text-red-700">
                  Dashboard unavailable
                </p>

                <p className="mt-1 text-xs text-red-600">
                  {error}
                </p>
              </div>
            </div>
          </section>
        )}

        <section>
          <p className="text-xs font-medium text-[#424751]">
            Welcome back
          </p>

          <div className="mt-1 flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-[#00366c]">
                {user
                  ? `${user.first_name ?? ""} ${
                      user.last_name ?? ""
                    }`.trim() || "Welcome"
                  : loading
                    ? "Loading..."
                    : "Welcome"}
              </h1>

              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#795900]">
                {user?.role || subscriptionName}
              </p>
            </div>

            {user?.avatar ? (
              <img
                src={user.avatar}
                alt="Profile"
                className="h-11 w-11 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0b4d91] font-bold text-white">
                {getInitials(user)}
              </div>
            )}
          </div>
        </section>

        <section className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#00366c] to-[#0b4d91] p-5 text-white shadow-lg">
          <div className="relative z-10">
            <p className="text-[10px] font-bold uppercase tracking-widest text-white/70">
              Total Wallet Balance
            </p>

            <div className="mt-2">
              <span className="text-[36px] font-bold leading-none">
                {formatCurrency(
                  walletBalance,
                  walletCurrency,
                )}
              </span>
            </div>

            <div className="mt-6 flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold text-[#99c0ff]">
                  {subscriptionName}
                </p>

                <p className="mt-1 text-[10px] text-white/60">
                  {dashboard.properties.length}{" "}
                  {dashboard.properties.length === 1
                    ? "property"
                    : "properties"}{" "}
                  in portfolio
                </p>
              </div>

              <Link
                to="/wallet"
                className="rounded-xl bg-[#ffc641] px-3 py-2 text-xs font-bold text-[#5c4300]"
              >
                Deposit
              </Link>
            </div>
          </div>

          <span className="material-symbols-outlined absolute -bottom-7 -right-5 text-[130px] text-white/10">
            account_balance
          </span>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-[18px] border border-[#c2c6d2] bg-white p-4 shadow-sm">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-[#795900]/10">
              <span className="material-symbols-outlined text-[#795900]">
                analytics
              </span>
            </div>

            <p className="text-[11px] font-semibold text-[#424751]">
              Transactions
            </p>

            <p className="mt-1 text-2xl font-bold text-[#00366c]">
              {stats?.total_transactions ??
                dashboard.transactions.length}
            </p>

            <p className="mt-1 text-[10px] font-bold text-green-600">
              Portfolio Activity
            </p>
          </div>

          <div className="rounded-[18px] border border-[#c2c6d2] bg-white p-4 shadow-sm">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-[#00366c]/10">
              <span className="material-symbols-outlined text-[#00366c]">
                trending_up
              </span>
            </div>

            <p className="text-[11px] font-semibold text-[#424751]">
              Total Spent
            </p>

            <p className="mt-1 text-2xl font-bold text-[#00366c]">
              {formatCurrency(
                totalAmountSpent,
                walletCurrency,
              )}
            </p>

            <p className="mt-1 text-[10px] font-bold text-green-600">
              Transaction Statistics
            </p>
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#00366c]">
              Quick Actions
            </h2>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <Link
              to="/property-search-filters"
              className="flex flex-col items-center rounded-xl border border-[#c2c6d2] bg-white p-3 text-center shadow-sm"
            >
              <span className="material-symbols-outlined text-[#00366c]">
                domain
              </span>

              <span className="mt-1 text-[10px] font-semibold">
                Properties
              </span>
            </Link>

            <Link
              to="/invest"
              className="flex flex-col items-center rounded-xl border border-[#c2c6d2] bg-white p-3 text-center shadow-sm"
            >
              <span className="material-symbols-outlined text-[#00366c]">
                trending_up
              </span>

              <span className="mt-1 text-[10px] font-semibold">
                Invest
              </span>
            </Link>

            <Link
              to="/wallet"
              className="flex flex-col items-center rounded-xl border border-[#c2c6d2] bg-white p-3 text-center shadow-sm"
            >
              <span className="material-symbols-outlined text-[#00366c]">
                account_balance_wallet
              </span>

              <span className="mt-1 text-[10px] font-semibold">
                Wallet
              </span>
            </Link>

            <Link
              to="/transactions"
              className="flex flex-col items-center rounded-xl border border-[#c2c6d2] bg-white p-3 text-center shadow-sm"
            >
              <span className="material-symbols-outlined text-[#00366c]">
                receipt_long
              </span>

              <span className="mt-1 text-[10px] font-semibold">
                Activity
              </span>
            </Link>
          </div>
        </section>

        <section className="overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white shadow-sm">
          <div className="flex items-center justify-between p-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#00366c]">
              <span className="material-symbols-outlined">
                public
              </span>
              Asset Distribution
            </h2>

            <Link
              to="/properties"
              className="text-xs font-bold text-[#00366c]"
            >
              View
            </Link>
          </div>

          <div className="relative h-[190px] overflow-hidden bg-gradient-to-br from-blue-50 via-white to-blue-100">
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="material-symbols-outlined text-[130px] text-[#00366c]/5">
                public
              </span>
            </div>

            <div className="absolute left-[18%] top-[30%] h-3 w-3 rounded-full bg-[#00366c]" />
            <div className="absolute left-[47%] top-[43%] h-3 w-3 rounded-full bg-[#795900]" />
            <div className="absolute left-[72%] top-[35%] h-3 w-3 rounded-full bg-[#00366c]" />
            <div className="absolute left-[82%] top-[62%] h-3 w-3 rounded-full bg-[#0b4d91]" />

            <div className="absolute bottom-3 left-3 right-3 flex gap-2 overflow-x-auto pb-1">
              {displayLocations.map((location) => (
                <div
                  key={location.name}
                  className="min-w-[125px] rounded-xl border border-[#c2c6d2] bg-white/90 p-3 shadow-sm backdrop-blur"
                >
                  <p className="text-[9px] font-bold uppercase text-[#424751]">
                    {location.name}
                  </p>

                  <p className="text-sm font-bold text-[#00366c]">
                    {location.amount}
                  </p>

                  <div className="mt-2 h-1 overflow-hidden rounded-full bg-[#c2c6d2]">
                    <div
                      className="h-full bg-[#00366c]"
                      style={{
                        width: location.width,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-[20px] border border-[#c2c6d2] bg-[#e0e3e6] p-4 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
              <span className="material-symbols-outlined">
                auto_awesome
              </span>
            </div>

            <div>
              <h2 className="font-bold text-[#00366c]">
                Heritage AI
              </h2>

              <p className="text-[10px] font-bold uppercase tracking-wider text-[#424751]">
                Market Intelligence
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-[#00366c]/10 bg-white p-3">
              <p className="text-[11px] text-[#424751]">
                Portfolio Transactions
              </p>

              <div className="mt-1 flex items-center justify-between">
                <p className="text-lg font-bold text-[#00366c]">
                  {stats?.total_transactions ??
                    dashboard.transactions.length}
                </p>

                <span className="rounded-full bg-green-50 px-2 py-1 text-[9px] font-bold text-green-600">
                  Live Data
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#00366c]/10 bg-white p-3">
              <p className="text-[11px] text-[#424751]">
                Saved Properties
              </p>

              <div className="mt-1 flex items-center justify-between">
                <p className="text-lg font-bold text-[#00366c]">
                  {dashboard.favorites.length}
                </p>

                <span className="rounded-full bg-blue-50 px-2 py-1 text-[9px] font-bold text-[#00366c]">
                  Favorites
                </span>
              </div>
            </div>

            <Link
              to="/ai-assistant"
              className="block w-full rounded-xl bg-[#00366c] py-3 text-center text-xs font-bold text-white"
            >
              View Full AI Analysis
            </Link>
          </div>
        </section>

        <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-4 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#00366c]">
                Performance
              </h2>

              <p className="text-[10px] text-[#424751]">
                Transaction performance
              </p>
            </div>

            <span className="text-lg font-bold text-green-600">
              {stats?.completed ?? 0} completed
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-lg bg-green-50 p-2 text-center">
              <p className="text-lg font-bold text-green-700">
                {stats?.completed ?? 0}
              </p>

              <p className="text-[8px] font-bold uppercase">
                Completed
              </p>
            </div>

            <div className="rounded-lg bg-yellow-50 p-2 text-center">
              <p className="text-lg font-bold text-yellow-700">
                {stats?.pending ?? 0}
              </p>

              <p className="text-[8px] font-bold uppercase">
                Pending
              </p>
            </div>

            <div className="rounded-lg bg-blue-50 p-2 text-center">
              <p className="text-lg font-bold text-blue-700">
                {stats?.in_escrow ?? 0}
              </p>

              <p className="text-[8px] font-bold uppercase">
                Escrow
              </p>
            </div>

            <div className="rounded-lg bg-red-50 p-2 text-center">
              <p className="text-lg font-bold text-red-700">
                {stats?.disputed ?? 0}
              </p>

              <p className="text-[8px] font-bold uppercase">
                Disputed
              </p>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#00366c]">
              Recent Transactions
            </h2>

            <Link
              to="/transactions"
              className="text-xs font-bold text-[#00366c]"
            >
              See All
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="rounded-[16px] border border-[#c2c6d2] bg-white p-5 text-center shadow-sm">
              <span className="material-symbols-outlined text-3xl text-[#00366c]/40">
                receipt_long
              </span>

              <p className="mt-2 text-xs font-semibold text-[#424751]">
                No transactions yet
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentTransactions.map(
                (transaction, index) => {
                  const status =
                    transaction.status ||
                    "Completed";

                  const amount = Number(
                    transaction.amount ?? 0,
                  );

                  return (
                    <Link
                      key={
                        transaction.id ||
                        transaction.reference ||
                        index
                      }
                      to="/transactions"
                      className="flex items-center justify-between rounded-[16px] border border-[#c2c6d2] bg-white p-3 shadow-sm"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f2f4f7]">
                          <span className="material-symbols-outlined text-[#00366c]">
                            {getTransactionIcon(
                              transaction,
                            )}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">
                            {getTransactionTitle(
                              transaction,
                            )}
                          </p>

                          <p className="mt-1 text-[9px] text-[#424751]">
                            {formatDate(
                              transaction.created_at,
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="ml-2 text-right">
                        <p className="text-xs font-bold text-[#00366c]">
                          {formatCurrency(
                            amount,
                            transaction.currency ||
                              walletCurrency,
                          )}
                        </p>

                        <span
                          className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[8px] font-bold uppercase ${getStatusClass(
                            status,
                          )}`}
                        >
                          {status}
                        </span>
                      </div>
                    </Link>
                  );
                },
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
