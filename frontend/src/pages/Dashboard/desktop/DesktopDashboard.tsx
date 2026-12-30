import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link } from "react-router-dom";
import { api } from "../../../services/api";

/* =========================================================
 * TYPES
 * ======================================================= */

interface DashboardProfile {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  kyc_status?: string;
  is_verified?: boolean;
  [key: string]: unknown;
}

interface DashboardProperty {
  id?: string;
  property_title?: string;
  title?: string;
  city?: string;
  state?: string;
  country?: string;
  price?: number | string;
  currency?: string;
  status?: string;
  [key: string]: unknown;
}

interface DashboardTransaction {
  id?: string;
  reference?: string;
  amount?: number | string;
  currency?: string;
  status?: string;
  property?: {
    id?: string;
    property_title?: string;
    title?: string;
  };
  escrow?: {
    status?: string;
    release_status?: string;
  };
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
}

interface DashboardStats {
  total_amount_spent?: number | string;
  total_transactions?: number | string;
  completed?: number | string;
  pending?: number | string;
  [key: string]: unknown;
}

interface DashboardWallet {
  balance?: number | string;
  currency?: string;
  [key: string]: unknown;
}

interface DashboardSubscription {
  is_active?: boolean;
  plan?: {
    name?: string;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

interface UserFetchResponse {
  user?: DashboardProfile;
  data?: DashboardProfile;
  profile?: DashboardProfile;
  role?: string;
  [key: string]: unknown;
}

/* =========================================================
 * ICONS
 * ======================================================= */

type IconName =
  | "building"
  | "trend"
  | "wallet"
  | "arrowUp"
  | "arrowDown"
  | "sparkles"
  | "eye"
  | "check"
  | "clock"
  | "search"
  | "file"
  | "plus"
  | "minus"
  | "external"
  | "shield"
  | "globe"
  | "refresh";

const Icon = ({
  name,
  size = 20,
}: {
  name: IconName;
  size?: number;
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (name) {
    case "building":
      return (
        <svg {...common}>
          <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
          <path d="M16 8h4a1 1 0 0 1 1 1v12" />
          <path d="M8 7h4M8 11h4M8 15h4M8 19h4" />
          <path d="M2 21h20" />
        </svg>
      );

    case "trend":
      return (
        <svg {...common}>
          <path d="M3 17l6-6 4 4 7-8" />
          <path d="M15 7h5v5" />
        </svg>
      );

    case "wallet":
      return (
        <svg {...common}>
          <path d="M4 5h14a2 2 0 0 1 2 2v12H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
          <path d="M3 8h15" />
          <path d="M16 13h4" />
        </svg>
      );

    case "arrowUp":
      return (
        <svg {...common}>
          <path d="M12 19V5" />
          <path d="m6 11 6-6 6 6" />
        </svg>
      );

    case "arrowDown":
      return (
        <svg {...common}>
          <path d="M12 5v14" />
          <path d="m18 13-6 6-6-6" />
        </svg>
      );

    case "sparkles":
      return (
        <svg {...common}>
          <path d="m12 3-1.2 3.8L7 8l3.8 1.2L12 13l1.2-3.8L17 8l-3.8-1.2L12 3Z" />
          <path d="m19 13-.7 2.3L16 16l2.3.7L19 19l.7-2.3L22 16l-2.3-.7L19 13Z" />
          <path d="m5 14-.6 1.9-1.9.6 1.9.6L5 19l.6-1.9 1.9-.6-1.9-.6L5 14Z" />
        </svg>
      );

    case "eye":
      return (
        <svg {...common}>
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
      );

    case "check":
      return (
        <svg {...common}>
          <path d="m5 12 4 4L19 6" />
        </svg>
      );

    case "clock":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );

    case "search":
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-4-4" />
        </svg>
      );

    case "file":
      return (
        <svg {...common}>
          <path d="M6 3h8l4 4v14H6z" />
          <path d="M14 3v5h5M9 13h6M9 17h6" />
        </svg>
      );

    case "plus":
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );

    case "minus":
      return (
        <svg {...common}>
          <path d="M5 12h14" />
        </svg>
      );

    case "external":
      return (
        <svg {...common}>
          <path d="M14 5h5v5" />
          <path d="M19 5l-8 8" />
          <path d="M18 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
        </svg>
      );

    case "shield":
      return (
        <svg {...common}>
          <path d="M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3Z" />
          <path d="m8.5 12 2.2 2.2 4.8-5" />
        </svg>
      );

    case "globe":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3c2.5 2.5 3.5 5.5 3.5 9S14.5 18.5 12 21c-2.5-2.5-3.5-5.5-3.5-9S9.5 5 12 3Z" />
        </svg>
      );

    case "refresh":
      return (
        <svg {...common}>
          <path d="M20 11a8 8 0 0 0-14.7-4L3 9" />
          <path d="M3 4v5h5" />
          <path d="M4 13a8 8 0 0 0 14.7 4L21 15" />
          <path d="M21 20v-5h-5" />
        </svg>
      );

    default:
      return null;
  }
};

/* =========================================================
 * HELPERS
 * ======================================================= */

function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  if (typeof value === "string") {
    const parsed = Number(value.replace(/,/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
}

function formatMoney(
  value: unknown,
  currency = "NGN",
  compact = false,
): string {
  const amount = toNumber(value);

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: compact ? 1 : 0,
      ...(compact
        ? { notation: "compact" as const }
        : {}),
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

function getTransactionAmount(
  transaction: DashboardTransaction,
): number {
  return toNumber(transaction.amount);
}

function getTransactionStatus(
  transaction: DashboardTransaction,
): string {
  return String(transaction.status || "").toLowerCase();
}

function getTransactionName(
  transaction: DashboardTransaction,
): string {
  return (
    transaction.property?.property_title ||
    transaction.property?.title ||
    "Property Transaction"
  );
}

function getTransactionId(
  transaction: DashboardTransaction,
): string {
  return (
    transaction.reference ||
    transaction.id ||
    "Transaction"
  );
}

function getEscrowLabel(
  transaction: DashboardTransaction,
): {
  label: string;
  type: "secured" | "released" | "pending";
} {
  const escrowStatus = String(
    transaction.escrow?.status ||
      transaction.escrow?.release_status ||
      "",
  ).toLowerCase();

  const transactionStatus = getTransactionStatus(
    transaction,
  );

  const status = escrowStatus || transactionStatus;

  if (
    status.includes("release") ||
    status.includes("complete") ||
    status.includes("success")
  ) {
    return {
      label: "Released",
      type: "released",
    };
  }

  if (
    status.includes("secure") ||
    status.includes("escrow") ||
    status.includes("paid")
  ) {
    return {
      label: "Secured",
      type: "secured",
    };
  }

  return {
    label: "Pending",
    type: "pending",
  };
}

function getVerificationLabel(
  transaction: DashboardTransaction,
): string {
  const status = getTransactionStatus(transaction);

  if (
    status.includes("success") ||
    status.includes("complete") ||
    status.includes("paid")
  ) {
    return "Verified";
  }

  if (
    status.includes("pending") ||
    status.includes("processing") ||
    status.includes("review")
  ) {
    return "Reviewing";
  }

  return "Pending";
}

function getProgress(
  transaction: DashboardTransaction,
): number {
  const status = getTransactionStatus(transaction);

  if (
    status.includes("complete") ||
    status.includes("success") ||
    status.includes("paid")
  ) {
    return 100;
  }

  if (
    status.includes("pending") ||
    status.includes("processing") ||
    status.includes("escrow")
  ) {
    return 33;
  }

  return 0;
}

function getGreeting(firstName?: string): string {
  const hour = new Date().getHours();

  if (hour < 12) {
    return `Good morning${firstName ? `, ${firstName}` : ""}`;
  }

  if (hour < 17) {
    return `Good afternoon${firstName ? `, ${firstName}` : ""}`;
  }

  return `Good evening${firstName ? `, ${firstName}` : ""}`;
}

/* =========================================================
 * API NORMALIZERS
 * ======================================================= */

function unwrapArray<T>(
  response: unknown,
): T[] {
  if (Array.isArray(response)) {
    return response as T[];
  }

  if (
    response &&
    typeof response === "object"
  ) {
    const value = response as Record<string, unknown>;

    if (Array.isArray(value.data)) {
      return value.data as T[];
    }

    if (Array.isArray(value.results)) {
      return value.results as T[];
    }

    if (Array.isArray(value.items)) {
      return value.items as T[];
    }
  }

  return [];
}

function unwrapObject<T>(
  response: unknown,
): T | null {
  if (
    !response ||
    typeof response !== "object"
  ) {
    return null;
  }

  const value = response as Record<string, unknown>;

  if (
    value.data &&
    typeof value.data === "object" &&
    !Array.isArray(value.data)
  ) {
    return value.data as T;
  }

  return value as T;
}

/* =========================================================
 * COMPONENT
 * ======================================================= */

export default function DesktopDashboard() {
  const [distributionView, setDistributionView] =
    useState<"map" | "list">("map");

  const [period, setPeriod] =
    useState<"1Y" | "5Y" | "Max">("5Y");

  const [profile, setProfile] =
    useState<DashboardProfile | null>(null);

  const [properties, setProperties] =
    useState<DashboardProperty[]>([]);

  const [transactions, setTransactions] =
    useState<DashboardTransaction[]>([]);

  const [stats, setStats] =
    useState<DashboardStats | null>(null);

  const [wallet, setWallet] =
    useState<DashboardWallet | null>(null);

  const [subscription, setSubscription] =
    useState<DashboardSubscription | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  /* =======================================================
   * LOAD USER DASHBOARD
   *
   * IMPORTANT:
   * This dashboard does NOT use the Investor API.
   *
   * The authenticated user is first loaded through:
   *
   * GET /api/v1/user/fetch-user
   *
   * The role returned by this endpoint belongs to the
   * authenticated backend user.
   *
   * Other dashboard information comes from the generic
   * authenticated /user/* endpoints.
   * ===================================================== */

  const loadDashboard = useCallback(
    async (silent = false) => {
      try {
        if (silent) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError(null);

        /*
         * 1. AUTHENTICATED USER
         *
         * This is the source of truth for the dashboard
         * profile and role.
         */
        const userResponse =
          await api("/user/fetch-user", {
            method: "GET",
          });

        const userData =
          unwrapObject<UserFetchResponse>(
            userResponse,
          );

        const fetchedUser =
          userData?.user ||
          userData?.data ||
          userData?.profile ||
          userData;

        /*
         * Do not determine the user role from localStorage,
         * SelectRole, or an investor API.
         *
         * The backend fetch-user response is authoritative.
         */
        setProfile(
          fetchedUser || null,
        );

        /*
         * 2. GENERIC USER DASHBOARD DATA
         *
         * These endpoints belong to the authenticated user.
         * None of them are investor-dashboard-specific.
         */

        const [
          propertiesResponse,
          transactionsResponse,
          statsResponse,
          walletResponse,
          subscriptionResponse,
        ] = await Promise.allSettled([
          api("/user/my-properties", {
            method: "GET",
          }),

          api("/user/my-transactions", {
            method: "GET",
          }),

          api("/transaction/stats/my-stat", {
            method: "GET",
          }),

          api("/user/my-wallet", {
            method: "GET",
          }),

          api("/user/my-subscription", {
            method: "GET",
          }),
        ]);

        if (
          propertiesResponse.status ===
          "fulfilled"
        ) {
          setProperties(
            unwrapArray<DashboardProperty>(
              propertiesResponse.value,
            ),
          );
        }

        if (
          transactionsResponse.status ===
          "fulfilled"
        ) {
          setTransactions(
            unwrapArray<DashboardTransaction>(
              transactionsResponse.value,
            ),
          );
        }

        if (
          statsResponse.status ===
          "fulfilled"
        ) {
          setStats(
            unwrapObject<DashboardStats>(
              statsResponse.value,
            ),
          );
        }

        if (
          walletResponse.status ===
          "fulfilled"
        ) {
          setWallet(
            unwrapObject<DashboardWallet>(
              walletResponse.value,
            ),
          );
        }

        if (
          subscriptionResponse.status ===
          "fulfilled"
        ) {
          setSubscription(
            unwrapObject<DashboardSubscription>(
              subscriptionResponse.value,
            ),
          );
        }

        /*
         * If fetch-user worked, the dashboard itself remains
         * usable even when one of the optional dashboard
         * endpoints fails.
         */
      } catch (err) {
        console.error(
          "Dashboard loading error:",
          err,
        );

        setError(
          err instanceof Error
            ? err.message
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

  /* =========================================================
   * RESPONSE-DERIVED STATS
   * ======================================================= */

  const totalSpent = useMemo(
    () =>
      toNumber(
        stats?.total_amount_spent ?? 0,
      ),
    [stats],
  );

  const totalTransactions = useMemo(
    () =>
      toNumber(
        stats?.total_transactions ??
          transactions.length,
      ),
    [stats, transactions.length],
  );

  const completedTransactions = useMemo(
    () =>
      toNumber(
        stats?.completed ?? 0,
      ),
    [stats],
  );

  const pendingTransactions = useMemo(
    () =>
      toNumber(
        stats?.pending ?? 0,
      ),
    [stats],
  );

  const walletBalance =
    toNumber(wallet?.balance);

  const walletCurrency =
    wallet?.currency || "NGN";

  const displayTransactions =
    useMemo(
      () =>
        transactions.slice(0, 5),
      [transactions],
    );

  /* =========================================================
   * PROPERTY DISTRIBUTION
   * ======================================================= */

  const locationData = useMemo(() => {
    const groups = new Map<
      string,
      {
        city: string;
        value: number;
        assets: number;
      }
    >();

    properties.forEach((property) => {
      const city =
        property.city ||
        property.state ||
        "Other";

      const current =
        groups.get(city) || {
          city,
          value: 0,
          assets: 0,
        };

      current.value += toNumber(
        property.price,
      );

      current.assets += 1;

      groups.set(city, current);
    });

    return Array.from(groups.values())
      .sort((a, b) => b.value - a.value)
      .slice(0, 4);
  }, [properties]);

  /* =========================================================
   * LOADING
   * ======================================================= */

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#f7f9fc]">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl bg-[#00366c] text-xl font-black text-white">
            DH
          </div>

          <div className="text-center">
            <p className="font-bold text-[#00366c]">
              Preparing your dashboard
            </p>

            <p className="mt-1 text-xs text-[#737782]">
              Loading your account data...
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* =========================================================
   * FULL ERROR
   * ======================================================= */

  if (
    error &&
    !profile &&
    transactions.length === 0
  ) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#f7f9fc] p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#c2c6d2] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
            <Icon
              name="refresh"
              size={24}
            />
          </div>

          <h2 className="mt-5 text-xl font-bold text-[#00366c]">
            Unable to load dashboard
          </h2>

          <p className="mt-2 text-sm leading-relaxed text-[#737782]">
            {error}
          </p>

          <button
            type="button"
            onClick={() =>
              void loadDashboard()
            }
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
          >
            <Icon
              name="refresh"
              size={16}
            />
            Try Again
          </button>
        </div>
      </div>
    );
  }

  /* =========================================================
   * DASHBOARD
   * ======================================================= */

  return (
    <div className="min-h-full bg-[#f7f9fc] text-[#191c1e]">
      <div className="mx-auto w-full max-w-[1440px] space-y-6 p-6 xl:p-8">

        {/* HEADING */}

        <section className="flex items-end justify-between gap-6">
          <div>
            <p className="mb-1 text-sm font-semibold text-[#737782]">
              {getGreeting(
                profile?.first_name,
              )}
            </p>

            <h1 className="text-3xl font-bold tracking-tight text-[#00366c]">
              Portfolio Dashboard
            </h1>

            <p className="mt-2 text-sm text-[#424751]">
              Monitor your properties,
              transactions and account
              activity.
            </p>
          </div>

          <div className="hidden items-center gap-3 xl:flex">
            <button
              type="button"
              onClick={() =>
                void loadDashboard(true)
              }
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-[#c2c6d2] bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-[#f2f4f7] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Icon
                name="refresh"
                size={15}
              />

              {refreshing
                ? "Refreshing..."
                : "Refresh"}
            </button>

            <Link
              to="/notifications"
              className="rounded-xl border border-[#c2c6d2] bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-[#f2f4f7]"
            >
              Notifications
            </Link>

            <Link
              to="/properties"
              className="rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              Explore Properties
            </Link>
          </div>
        </section>

        {/* PARTIAL ERROR */}

        {error && (
          <div className="rounded-xl border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            Some dashboard information could
            not be refreshed. Showing the
            available data.
          </div>
        )}

        {/* KPI CARDS */}

        <section className="grid grid-cols-3 gap-6">

          {/* TOTAL ACTIVITY */}

          <article className="relative overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white p-6 shadow-sm">
            <div className="absolute right-5 top-5 text-[#00366c]/10">
              <Icon
                name="wallet"
                size={58}
              />
            </div>

            <p className="text-xs font-bold uppercase tracking-wider text-[#737782]">
              Total Amount Spent
            </p>

            <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#00366c]">
              {formatMoney(
                totalSpent,
                walletCurrency,
              )}
            </h2>

            <div className="mt-4 flex items-center gap-1.5 text-xs font-bold text-green-600">
              <Icon
                name="arrowUp"
                size={15}
              />

              <span>
                {totalTransactions}{" "}
                transaction
                {totalTransactions === 1
                  ? ""
                  : "s"}
              </span>
            </div>
          </article>

          {/* WALLET */}

          <article className="rounded-2xl border border-[#c2c6d2] bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#737782]">
                  Wallet Balance
                </p>

                <h2 className="mt-3 text-3xl font-bold tracking-tight text-[#00366c]">
                  {formatMoney(
                    walletBalance,
                    walletCurrency,
                    true,
                  )}
                </h2>
              </div>

              <div className="rounded-xl bg-[#f2f4f7] p-3 text-[#795900]">
                <Icon
                  name="trend"
                  size={22}
                />
              </div>
            </div>

            <div className="mt-6 h-2 overflow-hidden rounded-full bg-[#eceef1]">
              <div
                className="h-full rounded-full bg-[#ffc641]"
                style={{
                  width: `${
                    Math.min(
                      100,
                      Math.max(
                        5,
                        totalTransactions > 0
                          ? (completedTransactions /
                              totalTransactions) *
                              100
                          : 5,
                      ),
                    )
                  }%`,
                }}
              />
            </div>

            <p className="mt-2 text-[11px] font-medium text-[#737782]">
              {completedTransactions}{" "}
              completed ·{" "}
              {pendingTransactions}{" "}
              pending
            </p>
          </article>

          {/* ACCOUNT STATUS */}

          <article className="relative overflow-hidden rounded-2xl bg-[#00366c] p-6 text-white shadow-lg">
            <div className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#ffc641]/10" />

            <p className="text-xs font-bold uppercase tracking-wider text-[#99c0ff]">
              Account Status
            </p>

            <div className="mt-3 flex items-center gap-3">
              <h2 className="text-3xl font-bold">
                {profile?.is_verified
                  ? "Verified"
                  : "Active"}
              </h2>

              <span className="rounded-lg bg-green-400/15 px-2 py-1 text-xs font-bold text-green-300">
                {String(
                  profile?.kyc_status ||
                    profile?.status ||
                    "Active",
                )}
              </span>
            </div>

            <p className="mt-4 text-xs text-[#99c0ff]">
              {profile?.email ||
                "Authenticated account"}
            </p>

            <p className="mt-2 text-xs font-bold uppercase tracking-wider text-[#ffc641]">
              {profile?.role || "User"}
            </p>
          </article>
        </section>

        {/* DISTRIBUTION + AI */}

        <section className="grid grid-cols-[minmax(0,2fr)_minmax(320px,1fr)] gap-6">

          {/* DISTRIBUTION */}

          <article className="rounded-2xl border border-[#c2c6d2] bg-white p-6 shadow-sm">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-[#00366c]">
                  Property Distribution
                </h2>

                <p className="mt-1 text-sm text-[#737782]">
                  Property exposure based on
                  your authenticated account.
                </p>
              </div>

              <div className="flex rounded-xl bg-[#eceef1] p-1">
                <button
                  type="button"
                  onClick={() =>
                    setDistributionView(
                      "map",
                    )
                  }
                  className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                    distributionView ===
                    "map"
                      ? "bg-white text-[#00366c] shadow-sm"
                      : "text-[#737782]"
                  }`}
                >
                  Map
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setDistributionView(
                      "list",
                    )
                  }
                  className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                    distributionView ===
                    "list"
                      ? "bg-white text-[#00366c] shadow-sm"
                      : "text-[#737782]"
                  }`}
                >
                  List
                </button>
              </div>
            </div>

            {locationData.length > 0 ? (
              <div className="grid grid-cols-4 gap-4">
                {locationData.map(
                  (location) => (
                    <div
                      key={location.city}
                      className="rounded-xl border border-[#c2c6d2]/50 bg-[#f2f4f7] p-4"
                    >
                      <p className="text-xs font-semibold text-[#737782]">
                        {location.city}
                      </p>

                      <p className="mt-1 text-xl font-bold text-[#191c1e]">
                        {formatMoney(
                          location.value,
                          "NGN",
                          true,
                        )}
                      </p>

                      <div className="mt-2 flex justify-between gap-2 text-[10px] font-bold uppercase">
                        <span className="text-[#737782]">
                          {location.assets}{" "}
                          {location.assets ===
                          1
                            ? "Asset"
                            : "Assets"}
                        </span>

                        <span className="text-green-600">
                          Active
                        </span>
                      </div>
                    </div>
                  ),
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#c2c6d2] bg-[#f7f9fc] p-8 text-center">
                <Icon
                  name="building"
                  size={28}
                />

                <p className="mt-3 text-sm font-bold text-[#00366c]">
                  No property distribution
                  yet
                </p>

                <p className="mt-1 text-xs text-[#737782]">
                  Your property locations
                  will appear here when
                  available.
                </p>
              </div>
            )}

            {distributionView === "map" ? (
              <div className="relative mt-5 h-[300px] overflow-hidden rounded-2xl bg-[#e6e8eb]">
                <div className="absolute inset-0 opacity-50">
                  <div className="absolute left-[12%] top-[28%] h-32 w-44 rounded-[50%] border border-[#00366c]/20" />
                  <div className="absolute left-[28%] top-[42%] h-20 w-32 rounded-[50%] border border-[#00366c]/20" />
                  <div className="absolute left-[55%] top-[24%] h-40 w-48 rounded-[50%] border border-[#00366c]/20" />
                  <div className="absolute left-[68%] top-[54%] h-24 w-36 rounded-[50%] border border-[#00366c]/20" />
                  <div className="absolute left-[18%] top-[52%] h-px w-[65%] rotate-12 bg-[#00366c]/20" />
                  <div className="absolute left-[20%] top-[35%] h-px w-[58%] -rotate-6 bg-[#00366c]/20" />
                </div>

                <div className="absolute inset-0 bg-[#00366c]/[0.035]" />

                {locationData
                  .slice(0, 4)
                  .map(
                    (
                      location,
                      index,
                    ) => {
                      const positions = [
                        "left-[27%] top-[38%]",
                        "left-[61%] top-[52%]",
                        "left-[74%] top-[34%]",
                        "left-[13%] top-[45%]",
                      ];

                      return (
                        <div
                          key={
                            location.city
                          }
                          className={`absolute ${positions[index]}`}
                        >
                          <div
                            className={`h-4 w-4 rounded-full border-4 border-white shadow-lg ${
                              index === 1
                                ? "bg-[#ffc641]"
                                : index === 3
                                  ? "bg-red-500"
                                  : "bg-[#00366c]"
                            }`}
                          />

                          <div className="mt-1 rounded-md bg-white px-2 py-1 text-[10px] font-bold text-[#00366c] shadow">
                            {location.city}
                          </div>
                        </div>
                      );
                    },
                  )}

                <div className="absolute right-4 top-4 flex flex-col gap-2">
                  <button
                    type="button"
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#00366c] shadow-md"
                    aria-label="Zoom in"
                  >
                    <Icon name="plus" />
                  </button>

                  <button
                    type="button"
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#00366c] shadow-md"
                    aria-label="Zoom out"
                  >
                    <Icon name="minus" />
                  </button>
                </div>

                <div className="absolute bottom-4 left-4 rounded-xl bg-white/90 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-[#737782] shadow">
                  {locationData.length}{" "}
                  active market
                  {locationData.length ===
                  1
                    ? ""
                    : "s"}{" "}
                  · {properties.length}{" "}
                  assets
                </div>
              </div>
            ) : (
              <div className="mt-5 overflow-hidden rounded-xl border border-[#c2c6d2]">
                {locationData.map(
                  (location) => (
                    <div
                      key={location.city}
                      className="flex items-center justify-between border-b border-[#c2c6d2]/50 px-5 py-4 last:border-0"
                    >
                      <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-[#f2f4f7] p-2 text-[#00366c]">
                          <Icon
                            name="globe"
                            size={18}
                          />
                        </div>

                        <div>
                          <p className="text-sm font-bold">
                            {location.city}
                          </p>

                          <p className="text-xs text-[#737782]">
                            {location.assets}{" "}
                            {location.assets ===
                            1
                              ? "Asset"
                              : "Assets"}
                          </p>
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="text-sm font-bold">
                          {formatMoney(
                            location.value,
                            "NGN",
                          )}
                        </p>

                        <p className="text-xs font-bold text-green-600">
                          Active
                        </p>
                      </div>
                    </div>
                  ),
                )}
              </div>
            )}
          </article>

          {/* AI */}

          <article className="rounded-2xl border border-[#c2c6d2] bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#00366c] text-white">
                <Icon name="sparkles" />
              </div>

              <div>
                <h2 className="text-lg font-bold leading-tight text-[#00366c]">
                  Account Insights
                </h2>

                <p className="text-xs text-[#737782]">
                  Heritage AI
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-4">

              <div className="rounded-xl border-l-4 border-[#ffc641] bg-[#f7f9fc] p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-bold text-[#00366c]">
                    Account Activity
                  </h3>

                  <span className="text-sm font-bold text-[#795900]">
                    {totalTransactions}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#424751]">
                  Your account currently
                  has{" "}
                  {totalTransactions}{" "}
                  recorded transaction
                  {totalTransactions ===
                  1
                    ? ""
                    : "s"}.
                </p>
              </div>

              <div className="rounded-xl border-l-4 border-[#00366c] bg-[#f7f9fc] p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-bold text-[#00366c]">
                    Property Portfolio
                  </h3>

                  <span className="text-sm font-bold text-[#00366c]">
                    {properties.length}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#424751]">
                  You currently have{" "}
                  {properties.length}{" "}
                  listed asset
                  {properties.length ===
                  1
                    ? ""
                    : "s"} associated
                  with your account.
                </p>
              </div>

              <div className="rounded-xl border-l-4 border-[#737782] bg-[#f7f9fc] p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-bold text-[#00366c]">
                    Account Verification
                  </h3>

                  <span
                    className={`text-sm font-bold ${
                      profile?.is_verified
                        ? "text-green-600"
                        : "text-[#795900]"
                    }`}
                  >
                    {profile?.is_verified
                      ? "Verified"
                      : "Pending"}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#424751]">
                  {profile?.is_verified
                    ? "Your account identity verification is complete."
                    : "Complete your account verification to unlock all available features."}
                </p>
              </div>
            </div>

            <Link
              to="/ai-assistant"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#00366c] py-3 text-sm font-bold text-[#00366c] transition hover:bg-[#00366c]/5"
            >
              <Icon
                name="sparkles"
                size={17}
              />
              Open Portfolio AI
            </Link>
          </article>
        </section>

        {/* TRANSACTIONS */}

        <section className="rounded-2xl border border-[#c2c6d2] bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#00366c]">
                Recent Transactions
              </h2>

              <p className="mt-1 text-sm text-[#737782]">
                Latest activity across your
                authenticated account.
              </p>
            </div>

            <Link
              to="/transactions"
              className="flex items-center gap-1 text-sm font-bold text-[#00366c] hover:underline"
            >
              View Ledger
              <Icon
                name="external"
                size={15}
              />
            </Link>
          </div>

          {displayTransactions.length >
          0 ? (
            <div className="overflow-hidden rounded-xl border border-[#c2c6d2]/60">
              <table className="w-full border-collapse text-left">
                <thead className="bg-[#f7f9fc]">
                  <tr className="border-b border-[#c2c6d2] text-[10px] uppercase tracking-widest text-[#737782]">
                    <th className="px-5 py-4 font-bold">
                      Asset / Transaction ID
                    </th>

                    <th className="px-5 py-4 font-bold">
                      Value
                    </th>

                    <th className="px-5 py-4 font-bold">
                      Escrow Status
                    </th>

                    <th className="px-5 py-4 font-bold">
                      Verification
                    </th>

                    <th className="px-5 py-4 font-bold">
                      Fund Release
                    </th>

                    <th className="px-5 py-4 text-right font-bold">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {displayTransactions.map(
                    (transaction) => {
                      const escrow =
                        getEscrowLabel(
                          transaction,
                        );

                      const verification =
                        getVerificationLabel(
                          transaction,
                        );

                      const progress =
                        getProgress(
                          transaction,
                        );

                      return (
                        <tr
                          key={
                            transaction.id ||
                            transaction.reference
                          }
                          className="border-b border-[#c2c6d2]/40 transition hover:bg-[#f7f9fc] last:border-0"
                        >
                          <td className="px-5 py-5">
                            <p className="text-sm font-bold text-[#00366c]">
                              {getTransactionName(
                                transaction,
                              )}
                            </p>

                            <p className="mt-1 font-mono text-[11px] text-[#737782]">
                              {getTransactionId(
                                transaction,
                              )}
                            </p>
                          </td>

                          <td className="px-5 py-5 text-sm font-bold">
                            {formatMoney(
                              getTransactionAmount(
                                transaction,
                              ),
                              transaction.currency ||
                                "NGN",
                            )}
                          </td>

                          <td className="px-5 py-5">
                            <span
                              className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ${
                                escrow.type ===
                                "secured"
                                  ? "bg-blue-50 text-blue-700"
                                  : escrow.type ===
                                      "released"
                                    ? "bg-green-50 text-green-700"
                                    : "bg-yellow-50 text-yellow-800"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  escrow.type ===
                                  "secured"
                                    ? "bg-blue-700"
                                    : escrow.type ===
                                        "released"
                                      ? "bg-green-700"
                                      : "bg-yellow-700"
                                }`}
                              />

                              {escrow.label}
                            </span>
                          </td>

                          <td className="px-5 py-5">
                            <div
                              className={`flex items-center gap-1.5 text-xs font-bold ${
                                verification ===
                                  "Reviewing" ||
                                verification ===
                                  "Pending"
                                  ? "text-[#737782]"
                                  : "text-green-600"
                              }`}
                            >
                              {verification ===
                                "Reviewing" ||
                              verification ===
                                "Pending" ? (
                                <Icon
                                  name="clock"
                                  size={15}
                                />
                              ) : (
                                <Icon
                                  name="check"
                                  size={15}
                                />
                              )}

                              {verification}
                            </div>
                          </td>

                          <td className="px-5 py-5">
                            <p className="text-xs font-medium">
                              {progress === 100
                                ? "Completed"
                                : progress > 0
                                  ? "In Progress"
                                  : "On Hold"}
                            </p>

                            <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-[#eceef1]">
                              <div
                                className={`h-full rounded-full ${
                                  progress ===
                                  100
                                    ? "bg-green-600"
                                    : progress > 0
                                      ? "bg-[#00366c]"
                                      : "bg-[#737782]"
                                }`}
                                style={{
                                  width: `${progress}%`,
                                }}
                              />
                            </div>
                          </td>

                          <td className="px-5 py-5 text-right">
                            {transaction.id ? (
                              <Link
                                to={`/transactions/${transaction.id}`}
                                aria-label={`View ${getTransactionName(transaction)}`}
                                className="inline-flex rounded-lg p-2 text-[#00366c] transition hover:bg-[#eceef1]"
                              >
                                <Icon
                                  name="eye"
                                  size={19}
                                />
                              </Link>
                            ) : (
                              <button
                                type="button"
                                aria-label={`View ${getTransactionName(transaction)}`}
                                className="inline-flex rounded-lg p-2 text-[#00366c] transition hover:bg-[#eceef1]"
                              >
                                <Icon
                                  name="eye"
                                  size={19}
                                />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    },
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#c2c6d2] bg-[#f7f9fc] p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#00366c] shadow-sm">
                <Icon
                  name="file"
                  size={22}
                />
              </div>

              <p className="mt-4 text-sm font-bold text-[#00366c]">
                No transactions yet
              </p>

              <p className="mt-1 text-xs text-[#737782]">
                Your account transactions
                will appear here.
              </p>
            </div>
          )}
        </section>

        {/* PERFORMANCE */}

        <section className="rounded-2xl border border-[#c2c6d2] bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#00366c]">
                Account Performance
              </h2>

              <p className="mt-1 text-sm text-[#737782]">
                Transaction activity across
                your selected period.
              </p>
            </div>

            <div className="flex gap-2">
              {(
                ["1Y", "5Y", "Max"] as const
              ).map((option) => (
                <button
                  type="button"
                  key={option}
                  onClick={() =>
                    setPeriod(option)
                  }
                  className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
                    period === option
                      ? "border-[#00366c] bg-[#00366c] text-white"
                      : "border-[#c2c6d2] bg-white text-[#424751] hover:bg-[#f2f4f7]"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div className="relative h-[280px]">
            <div className="absolute inset-0 flex flex-col justify-between">
              {[50, 25, 0].map(
                (value) => (
                  <div
                    key={value}
                    className="flex items-center gap-3 border-t border-dashed border-[#c2c6d2]/40"
                  >
                    <span className="w-12 text-right text-[10px] font-bold text-[#737782]">
                      {value}%
                    </span>

                    <div className="h-px flex-1" />
                  </div>
                ),
              )}
            </div>

            <div className="absolute bottom-0 left-[64px] right-0 top-0 flex items-end gap-2 px-2">
              {Array.from({
                length: Math.max(
                  5,
                  Math.min(
                    12,
                    transactions.length ||
                      5,
                  ),
                ),
              }).map(
                (_, index, array) => {
                  const transactionCount =
                    Math.max(
                      1,
                      transactions.length,
                    );

                  const completed =
                    completedTransactions;

                  const height =
                    index ===
                    array.length - 1
                      ? Math.min(
                          95,
                          Math.max(
                            20,
                            (completed /
                              transactionCount) *
                              100,
                          ),
                        )
                      : Math.min(
                          85,
                          Math.max(
                            12,
                            ((index + 1) /
                              array.length) *
                              70,
                          ),
                        );

                  return (
                    <div
                      key={index}
                      className="group relative flex h-full flex-1 items-end"
                    >
                      <div
                        className={`w-full rounded-t-md transition-all duration-300 group-hover:-translate-y-1 ${
                          index ===
                          array.length - 1
                            ? "bg-[#ffc641]"
                            : "bg-[#00366c]/20 group-hover:bg-[#00366c]/40"
                        }`}
                        style={{
                          height: `${height}%`,
                        }}
                      />

                      {index ===
                        array.length - 1 && (
                        <div className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#00366c] px-2 py-1 text-[10px] font-bold text-white">
                          {
                            completedTransactions
                          }{" "}
                          completed
                        </div>
                      )}
                    </div>
                  );
                },
              )}
            </div>
          </div>

          <div className="ml-[64px] mt-4 flex justify-between text-[10px] font-bold uppercase tracking-wider text-[#737782]">
            <span>Activity</span>
            <span>{period}</span>
            <span>Current</span>
          </div>
        </section>

        {/* SECURITY */}

        <section className="grid grid-cols-3 gap-6 pb-4">

          <div className="flex items-center gap-4 rounded-2xl border border-[#c2c6d2] bg-white p-5">
            <div
              className={`rounded-xl p-3 ${
                profile?.is_verified
                  ? "bg-green-50 text-green-600"
                  : "bg-yellow-50 text-yellow-600"
              }`}
            >
              <Icon name="shield" />
            </div>

            <div>
              <p className="text-xs font-semibold text-[#737782]">
                Account Security
              </p>

              <p className="mt-1 text-sm font-bold text-[#00366c]">
                {profile?.is_verified
                  ? "Fully Protected"
                  : "Verification Required"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-[#c2c6d2] bg-white p-5">
            <div className="rounded-xl bg-[#f2f4f7] p-3 text-[#00366c]">
              <Icon name="building" />
            </div>

            <div>
              <p className="text-xs font-semibold text-[#737782]">
                Active Properties
              </p>

              <p className="mt-1 text-sm font-bold text-[#00366c]">
                {properties.length}{" "}
                {properties.length === 1
                  ? "Asset"
                  : "Assets"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-2xl border border-[#c2c6d2] bg-white p-5">
            <div className="rounded-xl bg-[#fff8e5] p-3 text-[#795900]">
              <Icon name="globe" />
            </div>

            <div>
              <p className="text-xs font-semibold text-[#737782]">
                Subscription
              </p>

              <p className="mt-1 text-sm font-bold text-[#00366c]">
                {subscription?.plan?.name ||
                  (subscription?.is_active
                    ? "Active Plan"
                    : "No Active Plan")}
              </p>
            </div>
          </div>
        </section>

        {/* ACCOUNT FOOTER */}

        <section className="pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c2c6d2] bg-white px-5 py-4">
            <div>
              <p className="text-xs font-semibold text-[#737782]">
                Signed in as
              </p>

              <p className="mt-1 text-sm font-bold text-[#00366c]">
                {profile?.first_name}{" "}
                {profile?.last_name}
              </p>
            </div>

            <div className="text-right">
              <p className="text-xs text-[#737782]">
                {profile?.email}
              </p>

              <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-[#737782]">
                {profile?.role || "User"}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
