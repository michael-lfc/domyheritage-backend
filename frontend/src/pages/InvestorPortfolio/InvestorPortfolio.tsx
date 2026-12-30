import {
  ArrowRight,
  Sparkles,
  RefreshCw,
  Building2,
  Wallet,
  TrendingUp,
  Receipt,
  Clock3,
  CheckCircle2,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";

import PortfolioMetricCard from "./components/PortfolioMetricCard";
import ROIProjection from "./components/ROIProjection";
import SecondaryMarketCard from "./components/SecondaryMarketCard";
import InvestmentOpportunitiesOpportunityCard, {
  type InvestmentOpportunitiesOpportunity,
} from "./components/InvestmentOpportunitiesOpportunityCard";

import { api } from "../../services/api";

/* =========================================================
 * API TYPES
 * ======================================================= */

interface PropertyImage {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
}

interface InvestorProperty {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  bedrooms?: number;
  bathrooms?: number;
  is_verified?: boolean;
  availability_status?: string;
  view_count?: number;
  avg_rating?: number;
  images?: PropertyImage[];
  created_at?: string;
}

interface TransactionProperty {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
  price?: string | number;
  images?: PropertyImage[];
}

interface Escrow {
  id?: string;
  transaction_id?: string;
  status?: string;
  created_at?: string;
  released_at?: string;
}

interface InvestorTransaction {
  id: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  type?: string;
  user_id?: string;
  property_id?: string;
  created_at?: string;
  updated_at?: string;
  property?: TransactionProperty;
  escrow?: Escrow;
}

interface Wallet {
  id?: string;
  user_id?: string;
  balance?: string | number;
  currency?: string;
  is_active?: boolean;
  created_at?: string;
}

interface SubscriptionPlan {
  id?: string;
  name?: string;
  price?: string | number;
  amount?: string | number;
  currency?: string;
}

interface Subscription {
  id?: string;
  user_id?: string;
  plan_id?: string;
  is_active?: boolean;
  expires_at?: string;
  plan?: SubscriptionPlan;
}

interface TransactionStats {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  total_amount_spent?: number | string;
}

/* =========================================================
 * RESPONSE HELPERS
 * ======================================================= */

function unwrapResponse<T>(
  response: unknown,
): T {
  let value: unknown = response;

  /*
   * Handles:
   *
   * {
   *   success: true,
   *   data: {...}
   * }
   *
   * and nested:
   *
   * {
   *   success: true,
   *   data: {
   *     success: true,
   *     data: {
   *       data: [...]
   *     }
   *   }
   * }
   */

  for (let i = 0; i < 3; i += 1) {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      "data" in value
    ) {
      value = (
        value as {
          data?: unknown;
        }
      ).data;
    } else {
      break;
    }
  }

  return value as T;
}

function unwrapList<T>(
  response: unknown,
): T[] {
  const value =
    unwrapResponse<unknown>(response);

  if (Array.isArray(value)) {
    return value as T[];
  }

  if (
    value &&
    typeof value === "object" &&
    "data" in value
  ) {
    const nested = (
      value as {
        data?: unknown;
      }
    ).data;

    if (Array.isArray(nested)) {
      return nested as T[];
    }
  }

  return [];
}

function unwrapObject<T>(
  response: unknown,
): T | null {
  const value =
    unwrapResponse<unknown>(response);

  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    return value as T;
  }

  return null;
}

/* =========================================================
 * HELPERS
 * ======================================================= */

function toNumber(
  value: unknown,
): number {
  if (typeof value === "number") {
    return Number.isFinite(value)
      ? value
      : 0;
  }

  if (typeof value === "string") {
    const parsed = Number(
      value.replace(/,/g, ""),
    );

    return Number.isFinite(parsed)
      ? parsed
      : 0;
  }

  return 0;
}

function formatMoney(
  value: unknown,
  currency = "NGN",
): string {
  const amount = toNumber(value);

  try {
    return new Intl.NumberFormat(
      "en-NG",
      {
        style: "currency",
        currency,
        maximumFractionDigits: 0,
      },
    ).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString(
      "en-NG",
    )}`;
  }
}

function getPrimaryImage(
  property: InvestorProperty,
): string {
  const primary =
    property.images?.find(
      (image) => image.is_primary,
    ) ??
    property.images?.[0];

  return (
    primary?.image_url ||
    primary?.url ||
    ""
  );
}

function getStatusLabel(
  status?: string,
): string {
  const normalized =
    String(status || "").toLowerCase();

  if (
    normalized.includes("complete") ||
    normalized.includes("success") ||
    normalized.includes("paid")
  ) {
    return "Completed";
  }

  if (
    normalized.includes("escrow")
  ) {
    return "In Escrow";
  }

  if (
    normalized.includes("pending") ||
    normalized.includes("processing")
  ) {
    return "Pending";
  }

  if (
    normalized.includes("refund")
  ) {
    return "Refunded";
  }

  if (
    normalized.includes("disput")
  ) {
    return "Disputed";
  }

  if (
    normalized.includes("fail")
  ) {
    return "Failed";
  }

  return status || "Pending";
}

function getOpportunityBadge(
  property: InvestorProperty,
): {
  badge: string;
  badgeType:
    | "premium"
    | "growth"
    | "new";
} {
  if (property.is_verified) {
    return {
      badge: "Verified Property",
      badgeType: "premium",
    };
  }

  if (
    property.created_at &&
    Date.now() -
      new Date(
        property.created_at,
      ).getTime() <
      30 * 24 * 60 * 60 * 1000
  ) {
    return {
      badge: "New Release",
      badgeType: "new",
    };
  }

  return {
    badge: "InvestmentOpportunities Opportunity",
    badgeType: "growth",
  };
}

/* =========================================================
 * COMPONENT
 * ======================================================= */

export default function InvestorPortfolio() {
  const navigate = useNavigate();

  const [properties, setProperties] =
    useState<InvestorProperty[]>([]);

  const [transactions, setTransactions] =
    useState<InvestorTransaction[]>([]);

  const [stats, setStats] =
    useState<TransactionStats | null>(
      null,
    );

  const [wallet, setWallet] =
    useState<Wallet | null>(null);

  const [subscription, setSubscription] =
    useState<Subscription | null>(
      null,
    );

  const [opportunities, setOpportunities] =
    useState<InvestorProperty[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [refreshing, setRefreshing] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  /* =======================================================
   * LOAD PORTFOLIO
   * ===================================================== */

  const loadPortfolio = useCallback(
    async (silent = false) => {
      try {
        if (silent) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError(null);

        const [
          propertiesResponse,
          transactionsResponse,
          statsResponse,
          walletResponse,
          subscriptionResponse,
          opportunitiesResponse,
        ] = await Promise.all([
          api<unknown>(
            "/user/my-properties",
          ),

          api<unknown>(
            "/user/my-transactions",
          ),

          api<unknown>(
            "/transaction/stats/my-stat",
          ),

          api<unknown>(
            "/user/my-wallet",
          ),

          api<unknown>(
            "/user/my-subscription",
          ),

          api<unknown>(
            "/property/fetch-approve-property?category=invest&limit=6&sort=newest",
          ),
        ]);

        setProperties(
          unwrapList<InvestorProperty>(
            propertiesResponse,
          ),
        );

        setTransactions(
          unwrapList<InvestorTransaction>(
            transactionsResponse,
          ),
        );

        setStats(
          unwrapObject<TransactionStats>(
            statsResponse,
          ),
        );

        setWallet(
          unwrapObject<Wallet>(
            walletResponse,
          ),
        );

        setSubscription(
          unwrapObject<Subscription>(
            subscriptionResponse,
          ),
        );

        setOpportunities(
          unwrapList<InvestorProperty>(
            opportunitiesResponse,
          ),
        );
      } catch (err) {
        console.error(
          "Investor portfolio loading error:",
          err,
        );

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load investor portfolio.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadPortfolio();
  }, [loadPortfolio]);

  /* =======================================================
   * REAL API VALUES
   * ===================================================== */

  const totalProperties =
    properties.length;

  const totalTransactions =
    stats?.total_transactions ??
    transactions.length;

  const completedTransactions =
    stats?.completed ?? 0;

  const pendingTransactions =
    stats?.pending ?? 0;

  const escrowTransactions =
    stats?.in_escrow ?? 0;

  const totalAmountSpent =
    toNumber(
      stats?.total_amount_spent,
    );

  const walletBalance =
    toNumber(wallet?.balance);

  const walletCurrency =
    wallet?.currency || "NGN";

  /*
   * The API currently gives us total amount spent,
   * but does not expose a separate "current portfolio
   * market value" field.
   *
   * Therefore the displayed portfolio value is based
   * on authenticated transaction investment data rather
   * than summing property listing prices.
   */
  const portfolioValue =
    totalAmountSpent;

  /*
   * There is no backend ROI field in the supplied API.
   * Keep the growth calculation conservative.
   */
  const estimatedGrowth = 0;

  const displayTransactions =
    useMemo(
      () =>
        transactions.slice(0, 5),
      [transactions],
    );

  /* =======================================================
   * METRICS
   * ===================================================== */

  const portfolioMetrics =
    useMemo(
      () => [
        {
          label: "Portfolio Value",
          value: formatMoney(
            portfolioValue,
            walletCurrency,
          ),
          change: "Based on invested capital",
          changeType:
            "neutral" as const,
          icon: Building2,
        },
        {
          label: "Total Invested",
          value: formatMoney(
            totalAmountSpent,
            walletCurrency,
          ),
          change: "Lifetime",
          changeType:
            "neutral" as const,
          icon: TrendingUp,
        },
        {
          label: "Transactions",
          value: String(
            totalTransactions,
          ),
          change: "All activity",
          changeType:
            "neutral" as const,
          icon: Receipt,
        },
        {
          label: "Wallet Balance",
          value: formatMoney(
            walletBalance,
            walletCurrency,
          ),
          change: wallet?.is_active
            ? "Active"
            : "Inactive",
          changeType:
            "neutral" as const,
          icon: Wallet,
        },
      ],
      [
        portfolioValue,
        totalAmountSpent,
        totalTransactions,
        walletBalance,
        walletCurrency,
        wallet?.is_active,
      ],
    );

  /* =======================================================
   * OPPORTUNITIES
   * ===================================================== */

  const mappedOpportunities =
    useMemo<InvestmentOpportunitiesOpportunity[]>(
      () =>
        opportunities.map(
          (property) => {
            const badge =
              getOpportunityBadge(
                property,
              );

            const rating =
              typeof property.avg_rating ===
              "number"
                ? `★ ${property.avg_rating.toFixed(
                    1,
                  )}`
                : "Rating unavailable";

            return {
              id: property.id,

              name:
                property.property_title ||
                "InvestmentOpportunities Property",

              location: [
                property.city,
                property.state,
              ]
                .filter(Boolean)
                .join(", "),

              price: formatMoney(
                property.price,
                property.currency ||
                  "NGN",
              ),

              /*
               * The API does not expose an investment
               * yield. We display the available rating
               * instead of incorrectly calling it yield.
               */
              yieldLabel: rating,

              /*
               * The API does not expose funding progress,
               * so we intentionally omit it.
               */
              progress: undefined,

              badge: badge.badge,
              badgeType:
                badge.badgeType,

              image:
                getPrimaryImage(
                  property,
                ),

              propertyType:
                property.property_type,

              verified:
                property.is_verified,
            };
          },
        ),
      [opportunities],
    );

  /* =======================================================
   * LOADING
   * ===================================================== */

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f7f9fc]">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl bg-[#00366c] text-xl font-black text-white">
            DH
          </div>

          <div className="text-center">
            <p className="font-bold text-[#00366c]">
              Preparing your portfolio
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Loading your investment data...
            </p>
          </div>
        </div>
      </main>
    );
  }

  /* =======================================================
   * PAGE
   * ===================================================== */

  return (
    <main className="min-h-screen bg-[#f7f9fc] px-4 py-6 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1280px]">
        {/* HEADER */}

        <header className="mb-8 md:mb-10">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#00366c]/10 px-3 py-1.5 text-xs font-bold text-[#00366c]">
                <Sparkles size={14} />
                Heritage Investor
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
                Investor Portfolio
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
                Overview of your real estate portfolio
                performance, investment activity, wallet,
                and new investment opportunities.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  void loadPortfolio(true)
                }
                disabled={refreshing}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-[#00366c] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw
                  size={16}
                  className={
                    refreshing
                      ? "animate-spin"
                      : ""
                  }
                />

                {refreshing
                  ? "Refreshing..."
                  : "Refresh"}
              </button>

              <button
                type="button"
                onClick={() =>
                  navigate("/invest")
                }
                className="flex w-fit items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white shadow-sm transition-all hover:bg-[#0b4d91] active:scale-95"
              >
                Explore InvestmentOpportunitiess
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
        </header>

        {/* ERROR */}

        {error && (
          <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm font-medium text-yellow-800">
            <span>
              Some portfolio information could not be
              refreshed.
            </span>

            <button
              type="button"
              onClick={() =>
                void loadPortfolio()
              }
              className="font-bold underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* PORTFOLIO SUMMARY */}

        <section
          aria-label="Portfolio summary"
          className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {portfolioMetrics.map(
            (metric) => (
              <PortfolioMetricCard
                key={metric.label}
                label={metric.label}
                value={metric.value}
                change={metric.change}
                changeType={
                  metric.changeType
                }
                icon={metric.icon}
              />
            ),
          )}
        </section>

        {/* QUICK STATUS */}

        <section className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-[#00366c]">
              <CheckCircle2 size={18} />

              <span className="text-xs font-bold uppercase tracking-wide">
                Completed
              </span>
            </div>

            <p className="text-2xl font-bold text-[#00366c]">
              {completedTransactions}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-[#795900]">
              <Clock3 size={18} />

              <span className="text-xs font-bold uppercase tracking-wide">
                Pending
              </span>
            </div>

            <p className="text-2xl font-bold text-[#00366c]">
              {pendingTransactions}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-[#00366c]">
              <Wallet size={18} />

              <span className="text-xs font-bold uppercase tracking-wide">
                In Escrow
              </span>
            </div>

            <p className="text-2xl font-bold text-[#00366c]">
              {escrowTransactions}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center gap-2 text-[#00366c]">
              <Building2 size={18} />

              <span className="text-xs font-bold uppercase tracking-wide">
                Properties
              </span>
            </div>

            <p className="text-2xl font-bold text-[#00366c]">
              {totalProperties}
            </p>
          </div>
        </section>

        {/* ROI + SECONDARY MARKET */}

        <section className="mb-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <ROIProjection
              portfolioValue={
                portfolioValue
              }
              totalInvested={
                totalAmountSpent
              }
              transactionCount={
                totalTransactions
              }
              growth={estimatedGrowth}
            />
          </div>

          <SecondaryMarketCard
            properties={properties}
          />
        </section>

        {/* FEATURED OPPORTUNITIES */}

        <section>
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-[#00366c] sm:text-2xl">
                Featured InvestmentOpportunities Opportunities
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Approved investment properties currently
                available on the platform.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate("/invest")
              }
              className="flex w-fit items-center gap-1 text-sm font-bold text-[#00366c] hover:underline"
            >
              View All
              <ArrowRight size={17} />
            </button>
          </div>

          {mappedOpportunities.length >
          0 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {mappedOpportunities.map(
                (opportunity) => (
                  <InvestmentOpportunitiesOpportunityCard
                    key={opportunity.id}
                    opportunity={
                      opportunity
                    }
                  />
                ),
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00366c]/10 text-[#00366c]">
                <Building2 size={25} />
              </div>

              <h3 className="mt-4 text-sm font-bold text-[#00366c]">
                No investment opportunities available
              </h3>

              <p className="mt-1 text-xs text-slate-500">
                Approved investment properties will appear
                here when available.
              </p>
            </div>
          )}
        </section>

        {/* RECENT TRANSACTIONS */}

        <section className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-[#00366c]">
                Recent InvestmentOpportunities Activity
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Your latest transactions from the platform.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate(
                  "/transactions",
                )
              }
              className="flex items-center gap-1 text-sm font-bold text-[#00366c] hover:underline"
            >
              View All
              <ArrowRight size={16} />
            </button>
          </div>

          {displayTransactions.length >
          0 ? (
            <div className="space-y-3">
              {displayTransactions.map(
                (transaction) => (
                  <button
                    type="button"
                    key={transaction.id}
                    onClick={() =>
                      navigate(
                        `/transactions/${transaction.id}`,
                      )
                    }
                    className="flex w-full items-center justify-between gap-4 rounded-xl border border-slate-100 p-4 text-left transition hover:border-[#00366c]/20 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#00366c]">
                        {transaction
                          .property
                          ?.property_title ||
                          "Property Transaction"}
                      </p>

                      <p className="mt-1 truncate font-mono text-[10px] text-slate-400">
                        {transaction.reference ||
                          transaction.id}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-800">
                        {formatMoney(
                          transaction.amount,
                          transaction.currency ||
                            walletCurrency,
                        )}
                      </p>

                      <p className="mt-1 text-xs font-semibold text-slate-500">
                        {getStatusLabel(
                          transaction.status,
                        )}
                      </p>
                    </div>
                  </button>
                ),
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-[#f7f9fc] p-8 text-center">
              <Receipt
                size={24}
                className="mx-auto text-[#00366c]"
              />

              <p className="mt-3 text-sm font-bold text-[#00366c]">
                No transactions yet
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Your investment transactions will appear
                here.
              </p>
            </div>
          )}
        </section>

        {/* SUBSCRIPTION */}

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Subscription
              </p>

              <p className="mt-1 text-sm font-bold text-[#00366c]">
                {subscription?.plan
                  ?.name ||
                  (subscription?.is_active
                    ? "Active Plan"
                    : "No Active Plan")}
              </p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-xs text-slate-500">
                {subscription?.is_active
                  ? "Active"
                  : "Inactive"}
              </p>

              {subscription?.expires_at && (
                <p className="mt-1 text-[11px] text-slate-400">
                  Expires{" "}
                  {new Date(
                    subscription.expires_at,
                  ).toLocaleDateString(
                    "en-NG",
                  )}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* DISCLAIMER */}

        <div className="mt-8 rounded-xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-500">
          Portfolio figures are calculated from the
          investment and transaction data currently exposed
          by the backend. The API does not currently provide
          a separate market-value, ROI-yield, or funding-
          progress field, so those values are not fabricated
          by the frontend.
        </div>
      </div>
    </main>
  );
}
