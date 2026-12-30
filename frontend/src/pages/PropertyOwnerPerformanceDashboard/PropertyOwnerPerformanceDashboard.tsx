import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Bell,
  Building2,
  ChevronRight,
  CircleDollarSign,
  Eye,
  Home,
  KeyRound,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  User,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

type DashboardSummary = {
  total_properties?: number;
  active_properties?: number;
  pending_properties?: number;
  total_tenants?: number;
  active_tenants?: number;
  total_revenue?: number | string;
  pending_maintenance_tickets?: number;
};

type PropertyImage = {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
};

type DashboardProperty = {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  status?: string;
  availability_status?: string;
  city?: string;
  state?: string;
  price?: number | string;
  currency?: string;
  bedrooms?: number;
  bathrooms?: number;
  is_verified?: boolean;
  view_count?: number;
  avg_rating?: number;
  images?: PropertyImage[];
  created_at?: string;
};

type LandlordDashboard = {
  role?: string;
  summary?: DashboardSummary;
  recent_properties?: DashboardProperty[];
};

type UserProfile = {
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
};

type UserProperty = {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: number | string;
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
  images?: PropertyImage[];
  created_at?: string;
};

type WalletData = {
  id?: string;
  user_id?: string;
  balance?: number | string;
  currency?: string;
  is_active?: boolean;
};

type Transaction = {
  id?: string;
  reference?: string;
  amount?: number | string;
  currency?: string;
  status?: string;
  type?: string;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
  };
};

type NotificationItem = {
  id?: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
};

type TransactionHistoryResponse = {
  data?: Transaction[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

function unwrap<T>(
  response: T | ApiEnvelope<T>,
): T | undefined {
  if (
    response &&
    typeof response === "object" &&
    "data" in (response as Record<string, unknown>)
  ) {
    return (response as ApiEnvelope<T>).data;
  }

  return response as T;
}

function unwrapNested<T>(
  response: unknown,
): T | undefined {
  let current: unknown = response;

  for (let index = 0; index < 4; index += 1) {
    if (
      current &&
      typeof current === "object" &&
      "data" in (current as Record<string, unknown>)
    ) {
      current = (
        current as { data?: unknown }
      ).data;
    } else {
      break;
    }
  }

  return current as T | undefined;
}

function formatCurrency(
  amount: number | string | undefined,
  currency = "NGN",
) {
  const numericAmount =
    typeof amount === "number"
      ? amount
      : Number.parseFloat(
          String(amount ?? 0),
        );

  if (!Number.isFinite(numericAmount)) {
    return `${currency} 0`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(numericAmount);
  } catch {
    return `${currency} ${numericAmount.toLocaleString(
      "en-NG",
    )}`;
  }
}

function formatDate(value?: string) {
  if (!value) return "No date";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "No date";
  }

  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getImageUrl(images?: PropertyImage[]) {
  if (!images?.length) return "";

  const primary = images.find(
    (image) => image.is_primary,
  );

  return (
    primary?.image_url ||
    primary?.url ||
    images[0]?.image_url ||
    images[0]?.url ||
    ""
  );
}

function getPropertyStatus(
  property: UserProperty | DashboardProperty,
) {
  return (
    property.availability_status ||
    property.status ||
    "available"
  )
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase(),
    );
}

function getNotificationCount(
  notifications: NotificationItem[],
) {
  return notifications.filter(
    (notification) => !notification.is_read,
  ).length;
}



export default function PropertyOwnerPerformanceDashboard() {
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] =
    useState(false);
  const [loading, setLoading] =
    useState(true);
  const [refreshing, setRefreshing] =
    useState(false);
  const [error, setError] =
    useState("");

  const [profile, setProfile] =
    useState<UserProfile | null>(null);

  const [dashboard, setDashboard] =
    useState<LandlordDashboard | null>(
      null,
    );

  const [properties, setProperties] =
    useState<UserProperty[]>([]);

  const [wallet, setWallet] =
    useState<WalletData | null>(null);

  const [transactions, setTransactions] =
    useState<Transaction[]>([]);

  const [
    transactionHistory,
    setTransactionHistory,
  ] =
    useState<TransactionHistoryResponse | null>(
      null,
    );

  const [notifications, setNotifications] =
    useState<NotificationItem[]>([]);

  const loadDashboard = useCallback(
    async () => {
      setError("");

      try {
        /*
         * Load the authenticated profile first.
         *
         * JwtStrategy loads the current user from the database,
         * therefore profile.role reflects the backend's current
         * authorization role rather than relying on a potentially
         * stale JWT role stored in the browser.
         */
        const profileResponse =
          await api<ApiEnvelope<UserProfile>>(
            "/user/fetch-user",
          );

        const profileData =
          unwrap<UserProfile>(
            profileResponse,
          );

        setProfile(
          profileData ?? null,
        );

        /*
         * The frontend role selected through SelectRoleTwo
         * is stored in localStorage.
         *
         * SelectRoleTwo intentionally controls the frontend
         * experience/navigation role and does not update the
         * backend user role.
         *
         * Therefore this dashboard uses the selected frontend
         * role to determine whether the landlord dashboard
         * request should be made.
         */
        const selectedFrontendRole =
          localStorage
            .getItem("domyheritage_role")
            ?.trim()
            .toLowerCase();

        const canLoadLandlordDashboard =
          selectedFrontendRole === "landlord" ||
          selectedFrontendRole === "admin";

        /*
         * Only the selected landlord/admin frontend role should
         * request /dashboard/landlord.
         */
        const [
          dashboardResponse,
          propertiesResponse,
          walletResponse,
          transactionsResponse,
          historyResponse,
          notificationsResponse,
        ] = await Promise.allSettled([
          canLoadLandlordDashboard
            ? api<ApiEnvelope<LandlordDashboard>>(
                "/dashboard/landlord",
              )
            : Promise.resolve(null),

          api<ApiEnvelope<unknown>>(
            "/user/my-properties",
          ),

          api<ApiEnvelope<WalletData>>(
            "/user/my-wallet",
          ),

          api<ApiEnvelope<Transaction[]>>(
            "/user/my-transactions",
          ),

          api<TransactionHistoryResponse>(
            "/transaction/my-history?page=1&limit=10&order=desc",
          ),

          api<NotificationItem[]>(
            "/notification/my-notifications",
          ),
        ]);

        if (
          dashboardResponse.status ===
            "fulfilled" &&
          dashboardResponse.value
        ) {
          const dashboardData =
            unwrap<LandlordDashboard>(
              dashboardResponse.value,
            );

          setDashboard(
            dashboardData ?? null,
          );
        } else if (
          canLoadLandlordDashboard &&
          dashboardResponse.status ===
            "rejected"
        ) {
          console.error(
            "Landlord dashboard request failed:",
            dashboardResponse.reason,
          );
        }

        if (
          propertiesResponse.status ===
          "fulfilled"
        ) {
          const propertyData =
            unwrapNested<UserProperty[]>(
              propertiesResponse.value,
            );

          setProperties(
            Array.isArray(propertyData)
              ? propertyData
              : [],
          );
        }

        if (
          walletResponse.status ===
          "fulfilled"
        ) {
          const walletData =
            unwrap<WalletData>(
              walletResponse.value,
            );

          setWallet(
            walletData ?? null,
          );
        }

        if (
          transactionsResponse.status ===
          "fulfilled"
        ) {
          const transactionData =
            unwrap<Transaction[]>(
              transactionsResponse.value,
            );

          setTransactions(
            Array.isArray(
              transactionData,
            )
              ? transactionData
              : [],
          );
        }

        if (
          historyResponse.status ===
          "fulfilled"
        ) {
          setTransactionHistory(
            historyResponse.value ?? null,
          );
        }

        if (
          notificationsResponse.status ===
          "fulfilled"
        ) {
          const notificationData =
            unwrap<NotificationItem[]>(
              notificationsResponse.value,
            );

          setNotifications(
            Array.isArray(
              notificationData,
            )
              ? notificationData
              : [],
          );
        }

        /*
         * Do not report "Landlord dashboard" as failed when the
         * authenticated backend role is simply "user".
         *
         * In that situation the request is intentionally skipped.
         */
        const requestResults = [
          ...(canLoadLandlordDashboard
            ? [
                {
                  name: "Landlord dashboard",
                  endpoint:
                    "/dashboard/landlord",
                  response:
                    dashboardResponse,
                },
              ]
            : []),

          {
            name: "User profile",
            endpoint:
              "/user/fetch-user",
            response: {
              status:
                "fulfilled" as const,
              value:
                profileResponse,
            },
          },

          {
            name: "My properties",
            endpoint:
              "/user/my-properties",
            response:
              propertiesResponse,
          },

          {
            name: "Wallet",
            endpoint:
              "/user/my-wallet",
            response:
              walletResponse,
          },

          {
            name: "Transactions",
            endpoint:
              "/user/my-transactions",
            response:
              transactionsResponse,
          },

          {
            name: "Transaction history",
            endpoint:
              "/transaction/my-history",
            response:
              historyResponse,
          },

          {
            name: "Notifications",
            endpoint:
              "/notification/my-notifications",
            response:
              notificationsResponse,
          },
        ];

        const failedRequests =
          requestResults.filter(
            ({ response }) =>
              response.status ===
              "rejected",
          );

        if (
          failedRequests.length > 0
        ) {
          const failureDetails =
            failedRequests.map(
              ({
                name,
                endpoint,
                response,
              }) => {
                const reason =
                  response.status ===
                  "rejected"
                    ? response.reason
                    : undefined;

                return {
                  name,
                  endpoint,
                  reason,
                  message:
                    reason instanceof Error
                      ? reason.message
                      : String(reason),
                };
              },
            );

          console.error(
            "Property owner dashboard failed requests:",
            failureDetails,
          );

          const failedNames =
            failedRequests
              .map(
                ({ name }) =>
                  name,
              )
              .join(", ");

          setError(
            `Some dashboard data could not be loaded: ${failedNames}. Available information is still displayed.`,
          );
        } else {
          setError("");
        }
      } catch (requestError) {
        console.error(
          "Failed to load property owner dashboard:",
          requestError,
        );

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load dashboard data.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const summary = dashboard?.summary;

  const activeListings =
    summary?.active_properties ??
    properties.filter((property) =>
      [
        "available",
        "rented",
        "active",
      ].includes(
        String(
          property.availability_status ||
            property.status ||
            "",
        ).toLowerCase(),
      ),
    ).length;

  const totalProperties =
    summary?.total_properties ??
    properties.length;

  const pendingListings =
    summary?.pending_properties ?? 0;

  const portfolioValue = useMemo(() => {
    return properties.reduce(
      (total, property) => {
        const price =
          typeof property.price === "number"
            ? property.price
            : Number.parseFloat(
                String(
                  property.price ?? 0,
                ),
              );

        return Number.isFinite(price)
          ? total + price
          : total;
      },
      0,
    );
  }, [properties]);

  const totalViews = useMemo(() => {
    return properties.reduce(
      (total, property) =>
        total + (property.view_count ?? 0),
      0,
    );
  }, [properties]);

  const averageRating = useMemo(() => {
    const ratedProperties =
      properties.filter(
        (property) =>
          typeof property.avg_rating ===
          "number",
      );

    if (!ratedProperties.length) {
      return 0;
    }

    return (
      ratedProperties.reduce(
        (total, property) =>
          total +
          Number(
            property.avg_rating ?? 0,
          ),
        0,
      ) / ratedProperties.length
    );
  }, [properties]);

  const unreadNotifications =
    getNotificationCount(
      notifications,
    );

  const recentProperties = useMemo(() => {
    if (properties.length) {
      return properties.slice(0, 3);
    }

    return (
      dashboard?.recent_properties?.slice(
        0,
        3,
      ) ?? []
    );
  }, [properties, dashboard]);

  const recentTransactions =
    useMemo(() => {
      if (
        transactionHistory?.data?.length
      ) {
        return transactionHistory.data.slice(
          0,
          5,
        );
      }

      return transactions.slice(0, 5);
    }, [
      transactionHistory,
      transactions,
    ]);

  const ownerName = useMemo(() => {
    const firstName =
      profile?.first_name?.trim() || "";

    const lastName =
      profile?.last_name?.trim() || "";

    return (
      `${firstName} ${lastName}`.trim() ||
      "Property Owner"
    );
  }, [profile]);

  const markAllNotificationsRead =
    async () => {
      try {
        await api(
          "/notification/read-all",
          {
            method: "PATCH",
          },
        );

        setNotifications(
          (current) =>
            current.map(
              (notification) => ({
                ...notification,
                is_read: true,
              }),
            ),
        );
      } catch (requestError) {
        console.error(
          "Failed to mark notifications as read:",
          requestError,
        );
      }
    };

  const refreshDashboard = async () => {
    setRefreshing(true);
    await loadDashboard();
  };

  const handleNotificationClick =
    async () => {
      if (unreadNotifications > 0) {
        await markAllNotificationsRead();
      }

      navigate("/notifications");
    };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label={
                menuOpen
                  ? "Close navigation menu"
                  : "Open navigation menu"
              }
              onClick={() =>
                setMenuOpen(
                  (current) => !current,
                )
              }
              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
            >
              {menuOpen ? (
                <X size={22} />
              ) : (
                <Menu size={22} />
              )}
            </button>

            <Link
              to="/"
              className="flex items-center gap-2"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <Home size={18} />
              </div>

              <span className="hidden text-lg font-bold tracking-tight text-[#00366c] sm:block">
                DomyHeritage
              </span>
            </Link>
          </div>

          <nav className="hidden items-center gap-7 lg:flex">
            <Link
              to="/dashboard"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Home
            </Link>

            <Link
              to="/explore-properties"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Explore
            </Link>

            <Link
              to="/property-owner-performance-dashboard"
              className="text-sm font-semibold text-[#00366c]"
            >
              Performance
            </Link>

            <Link
              to="/wallet"
              className="text-sm font-medium text-slate-600 transition hover:text-[#00366c]"
            >
              Wallet
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() =>
                void handleNotificationClick()
              }
              className="relative rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100"
            >
              <Bell size={20} />

              {unreadNotifications >
                0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#00366c] px-1 text-[9px] font-bold text-white">
                  {unreadNotifications >
                  9
                    ? "9+"
                    : unreadNotifications}
                </span>
              )}
            </button>

            <Link
              to="/profile"
              className="flex items-center gap-2 rounded-xl p-1.5 transition hover:bg-slate-100"
            >
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt={ownerName}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00366c] text-white">
                  <User size={18} />
                </div>
              )}

              <span className="hidden max-w-32 truncate text-sm font-semibold text-slate-700 xl:block">
                {ownerName}
              </span>
            </Link>
          </div>
        </div>

        {menuOpen && (
          <div className="border-t border-slate-200 bg-white lg:hidden">
            <nav className="mx-auto flex max-w-[1280px] flex-col px-4 py-3 sm:px-6">
              <Link
                to="/"
                onClick={() =>
                  setMenuOpen(false)
                }
                className="rounded-xl px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Home
              </Link>

              <Link
                to="/explore-properties"
                onClick={() =>
                  setMenuOpen(false)
                }
                className="rounded-xl px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Explore
              </Link>

              <Link
                to="/property-owner-performance-dashboard"
                onClick={() =>
                  setMenuOpen(false)
                }
                className="rounded-xl bg-blue-50 px-4 py-3 text-sm font-semibold text-[#00366c]"
              >
                Performance
              </Link>

              <Link
                to="/wallet"
                onClick={() =>
                  setMenuOpen(false)
                }
                className="rounded-xl px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Wallet
              </Link>

              <Link
                to="/profile"
                onClick={() =>
                  setMenuOpen(false)
                }
                className="rounded-xl px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Profile
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pb-28 pt-8 sm:px-6 lg:px-8 lg:pb-12">
        {error && (
          <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-800 sm:flex-row sm:items-center sm:justify-between">
            <p>{error}</p>

            <button
              type="button"
              onClick={() =>
                void refreshDashboard()
              }
              className="w-fit rounded-xl bg-white px-4 py-2 font-semibold text-[#00366c] shadow-sm ring-1 ring-amber-200"
            >
              Retry
            </button>
          </div>
        )}

        <section className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-[#0b4d91]">
              <Activity size={16} />
              <span>Property Owner</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
              Performance Dashboard
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Monitor your property portfolio,
              listings, financial activity and
              property engagement.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                void refreshDashboard()
              }
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Activity
                size={17}
                className={
                  refreshing
                    ? "animate-spin"
                    : ""
                }
              />
              Refresh
            </button>

            <Link
              to="/create-property"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91]"
            >
              <Building2 size={17} />
              Add Listing
            </Link>
          </div>
        </section>

        {loading ? (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map(
                (item) => (
                  <div
                    key={item}
                    className="h-36 animate-pulse rounded-2xl bg-white shadow-sm"
                  />
                ),
              )}
            </div>

            <div className="h-72 animate-pulse rounded-2xl bg-white shadow-sm" />

            <div className="h-80 animate-pulse rounded-2xl bg-white shadow-sm" />
          </div>
        ) : (
          <>
            <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">
                      Active Listings
                    </p>

                    <p className="mt-2 text-3xl font-bold text-[#00366c]">
                      {activeListings}
                    </p>
                  </div>

                  <div className="rounded-xl bg-blue-50 p-3 text-[#00366c]">
                    <Building2 size={21} />
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                  <span>
                    {totalProperties} total
                    properties
                  </span>

                  {pendingListings >
                    0 && (
                    <>
                      <span>•</span>

                      <span>
                        {pendingListings}{" "}
                        pending
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">
                      Portfolio Value
                    </p>

                    <p className="mt-2 text-2xl font-bold text-[#00366c]">
                      {formatCurrency(
                        portfolioValue,
                        properties[0]
                          ?.currency ||
                          "NGN",
                      )}
                    </p>
                  </div>

                  <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
                    <CircleDollarSign
                      size={21}
                    />
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                  <BarChart3 size={14} />

                  <span>
                    Based on listed property
                    prices
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">
                      Property Views
                    </p>

                    <p className="mt-2 text-3xl font-bold text-[#00366c]">
                      {totalViews.toLocaleString(
                        "en-NG",
                      )}
                    </p>
                  </div>

                  <div className="rounded-xl bg-violet-50 p-3 text-violet-700">
                    <Eye size={21} />
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                  <TrendingUp size={14} />

                  <span>
                    Total views across your
                    properties
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-slate-500">
                      Wallet Balance
                    </p>

                    <p className="mt-2 text-2xl font-bold text-[#00366c]">
                      {formatCurrency(
                        wallet?.balance,
                        wallet?.currency ||
                          "NGN",
                      )}
                    </p>
                  </div>

                  <div className="rounded-xl bg-amber-50 p-3 text-amber-700">
                    <Wallet size={21} />
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
                  <span>
                    {wallet?.is_active
                      ? "Wallet active"
                      : "Wallet status unavailable"}
                  </span>
                </div>
              </div>
            </section>

            <section className="mb-8 grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-[#00366c]">
                      Portfolio Overview
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Current property portfolio
                      activity
                    </p>
                  </div>

                  <Link
                    to="/manage-listing"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-[#0b4d91]"
                  >
                    Manage Listings
                    <ArrowRight size={15} />
                  </Link>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl bg-[#f7f9fc] p-5">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#00366c] shadow-sm">
                      <Building2
                        size={19}
                      />
                    </div>

                    <p className="text-sm text-slate-500">
                      Total Properties
                    </p>

                    <p className="mt-1 text-2xl font-bold text-slate-900">
                      {totalProperties}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#f7f9fc] p-5">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm">
                      <KeyRound
                        size={19}
                      />
                    </div>

                    <p className="text-sm text-slate-500">
                      Active Properties
                    </p>

                    <p className="mt-1 text-2xl font-bold text-slate-900">
                      {activeListings}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-[#f7f9fc] p-5">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-violet-700 shadow-sm">
                      <Users size={19} />
                    </div>

                    <p className="text-sm text-slate-500">
                      Active Tenants
                    </p>

                    <p className="mt-1 text-2xl font-bold text-slate-900">
                      {summary?.active_tenants ??
                        0}
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-100 p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-slate-500">
                          Total Revenue
                        </p>

                        <p className="mt-1 text-xl font-bold text-slate-900">
                          {formatCurrency(
                            summary?.total_revenue,
                            properties[0]
                              ?.currency ||
                              "NGN",
                          )}
                        </p>
                      </div>

                      <CircleDollarSign
                        size={22}
                        className="text-[#00366c]"
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-100 p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-slate-500">
                          Maintenance Tickets
                        </p>

                        <p className="mt-1 text-xl font-bold text-slate-900">
                          {summary?.pending_maintenance_tickets ??
                            0}
                        </p>
                      </div>

                      <Settings
                        size={22}
                        className="text-[#00366c]"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-[#00366c]">
                      Portfolio Insights
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Data available from your
                      listings
                    </p>
                  </div>

                  <BarChart3
                    size={21}
                    className="text-[#00366c]"
                  />
                </div>

                <div className="space-y-5">
                  <div>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span className="text-slate-500">
                        Average Rating
                      </span>

                      <span className="font-bold text-slate-900">
                        {averageRating
                          ? averageRating.toFixed(
                              1,
                            )
                          : "—"}
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#00366c]"
                        style={{
                          width: `${
                            averageRating
                              ? Math.min(
                                  (averageRating /
                                    5) *
                                    100,
                                  100,
                                )
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between text-sm">
                      <span className="text-slate-500">
                        Active Listing Ratio
                      </span>

                      <span className="font-bold text-slate-900">
                        {totalProperties
                          ? Math.round(
                              (activeListings /
                                totalProperties) *
                                100,
                            )
                          : 0}
                        %
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#0b4d91]"
                        style={{
                          width: `${
                            totalProperties
                              ? Math.min(
                                  (activeListings /
                                    totalProperties) *
                                    100,
                                  100,
                                )
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl bg-blue-50 p-4">
                    <div className="flex gap-3">
                      <Eye
                        size={19}
                        className="mt-0.5 shrink-0 text-[#00366c]"
                      />

                      <div>
                        <p className="text-sm font-semibold text-[#00366c]">
                          Property engagement
                        </p>

                        <p className="mt-1 text-xs leading-5 text-slate-600">
                          Your properties have
                          received{" "}
                          <strong>
                            {totalViews.toLocaleString(
                              "en-NG",
                            )}
                          </strong>{" "}
                          recorded views.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="mb-8 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
              <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#00366c]">
                    Property Performance
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Performance data available from
                    your property listings
                  </p>
                </div>

                <Link
                  to="/properties"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[#0b4d91]"
                >
                  View all
                  <ArrowRight size={15} />
                </Link>
              </div>

              {recentProperties.length ===
              0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 px-6 py-12 text-center">
                  <Building2
                    size={34}
                    className="mx-auto text-slate-300"
                  />

                  <h3 className="mt-4 font-semibold text-slate-800">
                    No properties found
                  </h3>

                  <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
                    Add your first property
                    listing to start tracking its
                    performance.
                  </p>

                  <Link
                    to="/create-property"
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    Add Listing
                    <ArrowRight size={16} />
                  </Link>
                </div>
              ) : (
                <div className="grid gap-4 lg:grid-cols-3">
                  {recentProperties.map(
                    (property) => {
                      const image =
                        getImageUrl(
                          property.images,
                        );

                      return (
                        <div
                          key={property.id}
                          className="overflow-hidden rounded-2xl border border-slate-100"
                        >
                          <div className="relative h-48 bg-slate-100">
                            {image ? (
                              <img
                                src={image}
                                alt={
                                  property.property_title ||
                                  "Property"
                                }
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-slate-300">
                                <Building2
                                  size={42}
                                />
                              </div>
                            )}

                            <div className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-[#00366c] shadow-sm">
                              {getPropertyStatus(
                                property,
                              )}
                            </div>
                          </div>

                          <div className="p-5">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <h3 className="truncate font-bold text-slate-900">
                                  {property.property_title ||
                                    "Untitled Property"}
                                </h3>

                                <p className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500">
                                  <Search size={12} />

                                  {property.city
                                    ? `${property.city}${
                                        property.state
                                          ? `, ${property.state}`
                                          : ""
                                      }`
                                    : "Location unavailable"}
                                </p>
                              </div>

                              <button
                                type="button"
                                aria-label="More property options"
                                className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                              >
                                <span className="text-lg leading-none">
                                  ⋯
                                </span>
                              </button>
                            </div>

                            <div className="mt-5 grid grid-cols-2 gap-3">
                              <div className="rounded-xl bg-[#f7f9fc] p-3">
                                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                  <Eye size={13} />
                                  Views
                                </div>

                                <p className="mt-1 font-bold text-slate-900">
                                  {property.view_count ??
                                    0}
                                </p>
                              </div>

                              <div className="rounded-xl bg-[#f7f9fc] p-3">
                                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                  <BarChart3
                                    size={13}
                                  />
                                  Rating
                                </div>

                                <p className="mt-1 font-bold text-slate-900">
                                  {typeof property.avg_rating ===
                                  "number"
                                    ? property.avg_rating.toFixed(
                                        1,
                                      )
                                    : "—"}
                                </p>
                              </div>
                            </div>

                            <div className="mt-5 flex items-center justify-between gap-3">
                              <div>
                                <p className="text-xs text-slate-500">
                                  Listed price
                                </p>

                                <p className="mt-1 text-sm font-bold text-[#00366c]">
                                  {formatCurrency(
                                    property.price,
                                    property.currency ||
                                      "NGN",
                                  )}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  navigate(
                                    `/property-details?id=${encodeURIComponent(
                                      property.id,
                                    )}`,
                                  )
                                }
                                className="inline-flex items-center gap-1 text-sm font-semibold text-[#0b4d91]"
                              >
                                Details
                                <ChevronRight
                                  size={16}
                                />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
              )}
            </section>

            <section className="mb-8 grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-[#00366c]">
                      Financial Activity
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Your latest transaction activity
                    </p>
                  </div>

                  <Link
                    to="/transactions"
                    className="inline-flex items-center gap-1 text-sm font-semibold text-[#0b4d91]"
                  >
                    View all
                    <ArrowRight size={15} />
                  </Link>
                </div>

                {recentTransactions.length ===
                0 ? (
                  <div className="rounded-2xl bg-[#f7f9fc] px-5 py-8 text-center">
                    <CircleDollarSign
                      size={30}
                      className="mx-auto text-slate-300"
                    />

                    <p className="mt-3 text-sm text-slate-500">
                      No transaction activity
                      available.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {recentTransactions.map(
                      (
                        transaction,
                        index,
                      ) => (
                        <div
                          key={
                            transaction.id ||
                            transaction.reference ||
                            index
                          }
                          className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 p-4"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                              <CircleDollarSign
                                size={18}
                              />
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-800">
                                {transaction
                                  .property
                                  ?.property_title ||
                                  transaction.type ||
                                  "Transaction"}
                              </p>

                              <p className="mt-1 text-xs text-slate-500">
                                {formatDate(
                                  transaction.created_at,
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <p className="text-sm font-bold text-slate-900">
                              {formatCurrency(
                                transaction.amount,
                                transaction.currency ||
                                  "NGN",
                              )}
                            </p>

                            <p className="mt-1 text-xs capitalize text-slate-500">
                              {String(
                                transaction.status ||
                                  "pending",
                              ).replace(
                                /_/g,
                                " ",
                              )}
                            </p>
                          </div>
                        </div>
                      ),
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-[#00366c]">
                      Notifications
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Recent account activity
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void markAllNotificationsRead()
                    }
                    disabled={
                      unreadNotifications ===
                      0
                    }
                    className="text-xs font-semibold text-[#0b4d91] disabled:cursor-not-allowed disabled:text-slate-300"
                  >
                    Mark all read
                  </button>
                </div>

                {notifications.length ===
                0 ? (
                  <div className="rounded-2xl bg-[#f7f9fc] px-5 py-8 text-center">
                    <Bell
                      size={30}
                      className="mx-auto text-slate-300"
                    />

                    <p className="mt-3 text-sm text-slate-500">
                      No notifications available.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {notifications
                      .slice(0, 5)
                      .map(
                        (
                          notification,
                          index,
                        ) => (
                          <div
                            key={
                              notification.id ||
                              index
                            }
                            className={`rounded-xl border p-4 ${
                              notification.is_read
                                ? "border-slate-100 bg-white"
                                : "border-blue-100 bg-blue-50/50"
                            }`}
                          >
                            <div className="flex gap-3">
                              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#00366c] shadow-sm">
                                <Bell
                                  size={16}
                                />
                              </div>

                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-800">
                                  {notification.title ||
                                    "Notification"}
                                </p>

                                <p className="mt-1 text-xs leading-5 text-slate-500">
                                  {notification.message ||
                                    "You have a new notification."}
                                </p>

                                <p className="mt-2 text-[11px] text-slate-400">
                                  {formatDate(
                                    notification.created_at,
                                  )}
                                </p>
                              </div>
                            </div>
                          </div>
                        ),
                      )}
                  </div>
                )}
              </div>
            </section>

            <section className="mb-8 grid gap-6 md:grid-cols-3">
              <Link
                to="/properties"
                className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="rounded-xl bg-blue-50 p-3 text-[#00366c]">
                    <Building2 size={21} />
                  </div>

                  <ArrowRight
                    size={18}
                    className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#00366c]"
                  />
                </div>

                <h3 className="mt-5 font-bold text-slate-900">
                  Manage Listings
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  View, create and manage your
                  property listings.
                </p>
              </Link>

              <Link
                to="/transactions"
                className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
                    <CircleDollarSign
                      size={21}
                    />
                  </div>

                  <ArrowRight
                    size={18}
                    className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#00366c]"
                  />
                </div>

                <h3 className="mt-5 font-bold text-slate-900">
                  Financial Activity
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Review your transactions and
                  financial history.
                </p>
              </Link>

              <Link
                to="/settings"
                className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <div className="rounded-xl bg-violet-50 p-3 text-violet-700">
                    <Settings size={21} />
                  </div>

                  <ArrowRight
                    size={18}
                    className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#00366c]"
                  />
                </div>

                <h3 className="mt-5 font-bold text-slate-900">
                  Dashboard Settings
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Manage your profile and account
                  preferences.
                </p>
              </Link>
            </section>

            <section className="rounded-2xl border border-[#00366c]/10 bg-[#00366c] p-6 text-white shadow-sm sm:p-8">
              <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
                    <ShieldCheck size={25} />
                  </div>

                  <div>
                    <h2 className="text-lg font-bold">
                      Your property data is
                      protected
                    </h2>

                    <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-100">
                      DomyHeritage keeps your
                      account and property
                      information protected while
                      you manage your real estate
                      portfolio.
                    </p>
                  </div>
                </div>

                <Link
                  to="/security"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#00366c] transition hover:bg-blue-50"
                >
                  Security Center
                  <ArrowRight size={16} />
                </Link>
              </div>
            </section>
          </>
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-3 py-2 backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          <Link
            to="/dashboard"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-slate-500"
          >
            <Home size={19} />
            <span className="text-[10px] font-medium">
              Home
            </span>
          </Link>

          <Link
            to="/explore-properties"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-slate-500"
          >
            <Search size={19} />
            <span className="text-[10px] font-medium">
              Explore
            </span>
          </Link>

          <Link
            to="/property-owner-performance-dashboard"
            className="flex flex-col items-center gap-1 rounded-xl bg-blue-50 px-2 py-2 text-[#00366c]"
          >
            <BarChart3 size={19} />
            <span className="text-[10px] font-semibold">
              Performance
            </span>
          </Link>

          <Link
            to="/wallet"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-slate-500"
          >
            <Wallet size={19} />
            <span className="text-[10px] font-medium">
              Wallet
            </span>
          </Link>

          <Link
            to="/profile"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-slate-500"
          >
            <User size={19} />
            <span className="text-[10px] font-medium">
              Profile
            </span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
