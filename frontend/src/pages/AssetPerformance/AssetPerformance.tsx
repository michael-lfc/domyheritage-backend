import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../../services/api";
import PerformanceBarChart from "./components/PerformanceBarChart";

type PerformancePeriod = "6M" | "1Y";

type InvestmentOpportunities = {
  id?: string;
  property_id?: string;
  propertyId?: string;
  property?: {
    id?: string;
    property_title?: string;
    title?: string;
    city?: string;
    state?: string;
    country?: string;
    price?: string | number;
    images?: Array<{
      id?: string;
      url?: string;
      is_primary?: boolean;
    }>;
  };
  shares?: number | string;
  purchased_shares?: number | string;
  quantity?: number | string;
  amount?: number | string;
  invested_amount?: number | string;
  total_invested?: number | string;
  price_per_share?: number | string;
  status?: string;
  created_at?: string;
  updated_at?: string;
  [key: string]: unknown;
};

type InvestmentOpportunitiesResponse = {
  success?: boolean;
  data?: {
    data?: InvestmentOpportunities[];
    summary?: {
      total_investments?: number;
      total_invested?: number | string;
    };
  };
};

type PropertyInvestmentOpportunities = {
  id?: string;
  property_title?: string;
  total_shares?: number | string;
  price_per_share?: number | string;
  purchased_shares?: number | string;
  available_shares?: number | string;
  total_investors?: number | string;
  percentage_sold?: number | string;
};

type PropertyInvestmentOpportunitiesResponse = {
  success?: boolean;
  data?: PropertyInvestmentOpportunities;
};

type Transaction = {
  id: string;
  reference?: string;
  amount: string | number;
  currency?: string;
  status: string;
  type?: string;
  user_id?: string;
  property_id?: string;
  created_at: string;
  updated_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price?: string | number;
    images?: Array<{
      id?: string;
      url?: string;
      is_primary?: boolean;
    }>;
  };
  escrow?: {
    id?: string;
    transaction_id?: string;
    status?: string;
    created_at?: string;
    released_at?: string;
  };
};

type TransactionResponse = {
  data: Transaction[];
  meta?: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
};

type UserResponse = {
  success?: boolean;
  data?: {
    id: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    avatar?: string | null;
  };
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

type ChartPoint = {
  month: string;
  roi: number;
  appreciation: number;
  rentalIncome: number;
  assetValue: number;
};

const toNumber = (value: unknown): number => {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  if (typeof value === "string") {
    const parsed = Number(value.replace(/,/g, ""));

    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
};

const formatCurrency = (
  value: number,
  currency = "NGN",
) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);

const formatCompactCurrency = (
  value: number,
  currency = "NGN",
) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);


const formatDateTime = (value?: string) => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getInvestmentOpportunitiesPropertyId = (investment?: InvestmentOpportunities) =>
  investment?.property_id ||
  investment?.propertyId ||
  investment?.property?.id ||
  "";

const getInvestmentOpportunitiesShares = (investment?: InvestmentOpportunities) =>
  toNumber(
    investment?.purchased_shares ??
      investment?.shares ??
      investment?.quantity,
  );

const getInvestmentOpportunitiesAmount = (investment?: InvestmentOpportunities) => {
  const directAmount = toNumber(
    investment?.invested_amount ??
      investment?.total_invested ??
      investment?.amount,
  );

  if (directAmount > 0) {
    return directAmount;
  }

  const shares = getInvestmentOpportunitiesShares(investment);

  const pricePerShare = toNumber(
    investment?.price_per_share ??
      investment?.property?.price,
  );

  return shares * pricePerShare;
};

export default function AssetPerformance() {
  const navigate = useNavigate();
  const { propertyId: routePropertyId } = useParams<{
    propertyId?: string;
  }>();

  const [period, setPeriod] = useState<PerformancePeriod>("1Y");

  const [investments, setInvestmentOpportunitiess] = useState<InvestmentOpportunities[]>([]);
  const [investmentSummary, setInvestmentOpportunitiesSummary] = useState<{
    total_investments: number;
    total_invested: number;
  }>({
    total_investments: 0,
    total_invested: 0,
  });

  const [propertyInvestmentOpportunities, setPropertyInvestmentOpportunities] =
    useState<PropertyInvestmentOpportunities | null>(null);

  const [transactions, setTransactions] = useState<Transaction[]>(
    [],
  );

  const [user, setUser] = useState<UserResponse["data"]>(undefined);

  const [, setNotifications] = useState<Notification[]>([]);


  const [loading, setLoading] = useState(true);
  const [loadingProperty, setLoadingProperty] = useState(false);
  const [error, setError] = useState("");

  const loadPortfolio = useCallback(async () => {
    const response = await api<InvestmentOpportunitiesResponse>(
      "/investment/my-investments",
    );

    const portfolio = response?.data;

    const portfolioInvestmentOpportunitiess = Array.isArray(portfolio?.data)
      ? portfolio.data
      : [];

    setInvestmentOpportunitiess(portfolioInvestmentOpportunitiess);

    setInvestmentOpportunitiesSummary({
      total_investments:
        toNumber(portfolio?.summary?.total_investments) ||
        portfolioInvestmentOpportunitiess.length,
      total_invested: toNumber(
        portfolio?.summary?.total_invested,
      ),
    });

    return portfolioInvestmentOpportunitiess;
  }, []);

  const loadTransactions = useCallback(async () => {
    const response = await api<TransactionResponse>(
      "/transaction/my-history?page=1&limit=50&order=desc",
    );

    setTransactions(
      Array.isArray(response?.data) ? response.data : [],
    );
  }, []);

  const loadUser = useCallback(async () => {
    const response = await api<UserResponse>("/user/fetch-user");

    setUser(response?.data);
  }, []);

  const loadNotifications = useCallback(async () => {
    const response = await api<Notification[]>(
      "/notification/my-notifications",
    );

    setNotifications(Array.isArray(response) ? response : []);
  }, []);

  const loadPropertyInvestmentOpportunities = useCallback(
    async (id: string) => {
      if (!id) {
        setPropertyInvestmentOpportunities(null);
        return;
      }

      try {
        setLoadingProperty(true);

        const response = await api<PropertyInvestmentOpportunitiesResponse>(
          `/investment/property/${encodeURIComponent(id)}`,
        );

        setPropertyInvestmentOpportunities(response?.data || null);
      } catch (err) {
        console.warn(
          "Unable to load property investment details:",
          err,
        );

        setPropertyInvestmentOpportunities(null);
      } finally {
        setLoadingProperty(false);
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;

    const loadPage = async () => {
      try {
        setLoading(true);
        setError("");

        const [portfolio] = await Promise.all([
          loadPortfolio(),
          loadTransactions(),
          loadUser(),
          loadNotifications(),
        ]);

        if (cancelled) {
          return;
        }

        const firstInvestmentOpportunities = portfolio[0];

        const selectedPropertyId =
          routePropertyId ||
          getInvestmentOpportunitiesPropertyId(firstInvestmentOpportunities);

        if (selectedPropertyId) {
          await loadPropertyInvestmentOpportunities(selectedPropertyId);
        }
      } catch (err) {
        console.error(
          "Failed to load asset performance data:",
          err,
        );

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load investment information.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadPage();

    return () => {
      cancelled = true;
    };
  }, [
    loadNotifications,
    loadPortfolio,
    loadPropertyInvestmentOpportunities,
    loadTransactions,
    loadUser,
    routePropertyId,
  ]);

  const selectedInvestmentOpportunities = useMemo(() => {
    if (routePropertyId) {
      return (
        investments.find(
          (investment) =>
            getInvestmentOpportunitiesPropertyId(investment) === routePropertyId,
        ) || investments[0]
      );
    }

    return investments[0];
  }, [investments, routePropertyId]);

  const selectedPropertyId = useMemo(
    () =>
      routePropertyId ||
      getInvestmentOpportunitiesPropertyId(selectedInvestmentOpportunities),
    [routePropertyId, selectedInvestmentOpportunities],
  );

  useEffect(() => {
    if (selectedPropertyId) {
      void loadPropertyInvestmentOpportunities(selectedPropertyId);
    }
  }, [loadPropertyInvestmentOpportunities, selectedPropertyId]);

  const propertyTransactions = useMemo(() => {
    if (!selectedPropertyId) {
      return transactions;
    }

    return transactions.filter(
      (transaction) =>
        transaction.property_id === selectedPropertyId,
    );
  }, [selectedPropertyId, transactions]);

  const currency = useMemo(() => {
    const transactionCurrency = propertyTransactions.find(
      (transaction) => transaction.currency,
    )?.currency;

    return transactionCurrency || "NGN";
  }, [propertyTransactions]);

  const investedAmount = useMemo(() => {
    if (
      selectedInvestmentOpportunities &&
      getInvestmentOpportunitiesAmount(selectedInvestmentOpportunities) > 0
    ) {
      return getInvestmentOpportunitiesAmount(selectedInvestmentOpportunities);
    }

    if (propertyInvestmentOpportunities) {
      return (
        toNumber(propertyInvestmentOpportunities.price_per_share) *
        toNumber(propertyInvestmentOpportunities.purchased_shares)
      );
    }

    return propertyTransactions
      .filter(
        (transaction) =>
          transaction.status === "completed" ||
          transaction.status === "in_escrow",
      )
      .reduce(
        (total, transaction) =>
          total + toNumber(transaction.amount),
        0,
      );
  }, [
    propertyInvestmentOpportunities,
    propertyTransactions,
    selectedInvestmentOpportunities,
  ]);

  const purchasedShares = useMemo(
    () =>
      toNumber(
        propertyInvestmentOpportunities?.purchased_shares ??
          selectedInvestmentOpportunities?.purchased_shares ??
          selectedInvestmentOpportunities?.shares ??
          selectedInvestmentOpportunities?.quantity,
      ),
    [propertyInvestmentOpportunities, selectedInvestmentOpportunities],
  );

  const totalShares = useMemo(
    () => toNumber(propertyInvestmentOpportunities?.total_shares),
    [propertyInvestmentOpportunities],
  );

  const ownershipPercentage = useMemo(() => {
    if (totalShares <= 0) {
      return toNumber(propertyInvestmentOpportunities?.percentage_sold);
    }

    return (purchasedShares / totalShares) * 100;
  }, [
    purchasedShares,
    propertyInvestmentOpportunities?.percentage_sold,
    totalShares,
  ]);

  const availableShares = toNumber(
    propertyInvestmentOpportunities?.available_shares,
  );

  const pricePerShare = toNumber(
    propertyInvestmentOpportunities?.price_per_share,
  );

  const propertyTitle =
    propertyInvestmentOpportunities?.property_title ||
    selectedInvestmentOpportunities?.property?.property_title ||
    selectedInvestmentOpportunities?.property?.title ||
    "My InvestmentOpportunities";

  const propertyLocation = [
    selectedInvestmentOpportunities?.property?.city,
    selectedInvestmentOpportunities?.property?.state,
    selectedInvestmentOpportunities?.property?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const propertyImage =
    selectedInvestmentOpportunities?.property?.images?.find(
      (image) => image.is_primary,
    )?.url ||
    selectedInvestmentOpportunities?.property?.images?.[0]?.url ||
    "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1800&q=85";

  const chartData = useMemo<ChartPoint[]>(() => {
    const now = Date.now();

    const periodMilliseconds =
      period === "6M"
        ? 1000 * 60 * 60 * 24 * 30 * 6
        : 1000 * 60 * 60 * 24 * 365;

    const cutoff = now - periodMilliseconds;

    const filtered = propertyTransactions
      .filter((transaction) => {
        const created = new Date(transaction.created_at).getTime();

        return (
          Number.isFinite(created) &&
          created >= cutoff &&
          (transaction.status === "completed" ||
            transaction.status === "in_escrow")
        );
      })
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() -
          new Date(b.created_at).getTime(),
      );

    if (filtered.length === 0) {
      if (investedAmount > 0) {
        return [
          {
            month: period === "6M" ? "6M" : "1Y",
            roi: 0,
            appreciation: 0,
            rentalIncome: 0,
            assetValue: investedAmount,
          },
        ];
      }

      return [];
    }

    let cumulative = 0;

    return filtered.map((transaction) => {
      cumulative += toNumber(transaction.amount);

      const roi =
        investedAmount > 0
          ? ((cumulative - investedAmount) / investedAmount) * 100
          : 0;

      return {
        month: new Date(
          transaction.created_at,
        ).toLocaleDateString("en-NG", {
          month: "short",
        }),
        roi,
        appreciation: roi,
        rentalIncome: 0,
        assetValue: cumulative,
      };
    });
  }, [investedAmount, period, propertyTransactions]);

  const chartStats = useMemo(() => {
    const first = chartData[0];
    const last = chartData[chartData.length - 1];

    const growth =
      first && last && first.assetValue > 0
        ? ((last.assetValue - first.assetValue) /
            first.assetValue) *
          100
        : 0;

    return {
      startValue: first?.assetValue || 0,
      endValue: last?.assetValue || 0,
      growth,
    };
  }, [chartData]);

  const completedTransactions = propertyTransactions.filter(
    (transaction) => transaction.status === "completed",
  );

  const inEscrowTransactions = propertyTransactions.filter(
    (transaction) => transaction.status === "in_escrow",
  );

  const visibleTransactions = propertyTransactions.slice(0, 5);

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">

      {error && (
        <div className="mx-auto mt-4 max-w-7xl px-5 md:px-8 lg:px-10">
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        </div>
      )}

      {loading ? (
        <main className="flex min-h-[70vh] items-center justify-center">
          <div className="text-center">
            <span className="material-symbols-outlined animate-spin text-4xl text-[#00366c]">
              progress_activity
            </span>

            <p className="mt-3 text-sm text-slate-500">
              Loading your investment...
            </p>
          </div>
        </main>
      ) : (
        <main className="mx-auto max-w-7xl pb-16">
          {/* Asset Hero */}
          <section className="relative h-[330px] w-full overflow-hidden md:h-[420px]">
            <img
              src={propertyImage}
              alt={propertyTitle}
              className="h-full w-full object-cover"
            />

            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

            <div className="absolute bottom-7 left-5 right-5 md:bottom-10 md:left-10 md:right-10">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#795900] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                  InvestmentOpportunities
                </span>

                {propertyInvestmentOpportunities && (
                  <span className="rounded-full bg-[#0b4d91] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">
                    {ownershipPercentage.toFixed(1)}% Ownership
                  </span>
                )}
              </div>

              <h1 className="max-w-3xl text-2xl font-bold tracking-tight text-white md:text-4xl">
                {propertyTitle}
              </h1>

              <p className="mt-2 flex items-center gap-1 text-sm text-white/85 md:text-base">
                <span className="material-symbols-outlined text-base">
                  location_on
                </span>

                {propertyLocation || "Property investment"}
              </p>
            </div>
          </section>

          <div className="px-5 md:px-8 lg:px-10">
            {/* Key Metrics */}
            <section className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label="Total Invested"
                value={formatCurrency(
                  investedAmount,
                  currency,
                )}
                caption={`${investmentSummary.total_investments} investment${investmentSummary.total_investments === 1 ? "" : "s"} in portfolio`}
                icon="account_balance"
              />

              <MetricCard
                label="Purchased Shares"
                value={purchasedShares.toLocaleString("en-NG")}
                caption={
                  totalShares > 0
                    ? `${totalShares.toLocaleString("en-NG")} total shares`
                    : "Shares purchased"
                }
                icon="pie_chart"
              />

              <MetricCard
                label="Ownership"
                value={`${ownershipPercentage.toFixed(1)}%`}
                caption={
                  availableShares > 0
                    ? `${availableShares.toLocaleString("en-NG")} shares available`
                    : "Current property position"
                }
                icon="percent"
              />

              <MetricCard
                label="Price Per Share"
                value={
                  pricePerShare > 0
                    ? formatCurrency(pricePerShare, currency)
                    : "—"
                }
                caption={
                  propertyInvestmentOpportunities
                    ? `${toNumber(propertyInvestmentOpportunities.total_investors)} investors`
                    : "Property share pricing"
                }
                icon="sell"
              />
            </section>

            {/* Portfolio Summary */}
            <section className="mt-6 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm md:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-bold text-[#00366c]">
                    Investment Activity
                  </h2>

                  <p className="mt-1 text-sm text-[#424751]">
                    Transaction activity for this investment
                  </p>
                </div>

                <div className="flex w-fit rounded-lg bg-[#eceef1] p-1">
                  {(["6M", "1Y"] as PerformancePeriod[]).map(
                    (option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setPeriod(option)}
                        className={`rounded-md px-4 py-2 text-xs font-semibold transition ${
                          period === option
                            ? "bg-[#00366c] text-white shadow-sm"
                            : "text-[#424751] hover:bg-white"
                        }`}
                      >
                        {option}
                      </button>
                    ),
                  )}
                </div>
              </div>

              {chartData.length > 0 ? (
                <>
                  <div className="mt-5">
                    <PerformanceBarChart data={chartData} />
                  </div>

                  <div className="mt-3 rounded-xl bg-[#f7f9fc] p-3">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-lg text-[#00366c]">
                        insights
                      </span>

                      <p className="text-xs font-medium text-[#424751]">
                        Transaction-based investment activity moved
                        from{" "}
                        <strong className="text-[#00366c]">
                          {formatCompactCurrency(
                            chartStats.startValue,
                            currency,
                          )}
                        </strong>{" "}
                        to{" "}
                        <strong className="text-[#00366c]">
                          {formatCompactCurrency(
                            chartStats.endValue,
                            currency,
                          )}
                        </strong>
                        .
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <div className="mt-5 rounded-xl bg-slate-50 p-8 text-center">
                  <span className="material-symbols-outlined text-4xl text-slate-400">
                    show_chart
                  </span>

                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    No investment activity for this period
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Transaction history will appear here when available.
                  </p>
                </div>
              )}

              <div className="mt-5 grid grid-cols-1 divide-y divide-slate-200 border-t border-slate-200 pt-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                <SummaryItem
                  label="Completed"
                  value={String(completedTransactions.length)}
                />

                <SummaryItem
                  label="In Escrow"
                  value={String(inEscrowTransactions.length)}
                />

                <SummaryItem
                  label="Portfolio Total"
                  value={formatCompactCurrency(
                    investmentSummary.total_invested,
                    currency,
                  )}
                />
              </div>
            </section>

            {/* Property InvestmentOpportunities Details */}
            {propertyInvestmentOpportunities && (
              <section className="mt-7">
                <div className="mb-4 flex items-center justify-between px-1">
                  <h2 className="text-xl font-bold text-[#00366c]">
                    Property InvestmentOpportunities Details
                  </h2>

                  {loadingProperty && (
                    <span className="text-xs text-slate-500">
                      Updating...
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <DetailCard
                    label="Total Shares"
                    value={toNumber(
                      propertyInvestmentOpportunities.total_shares,
                    ).toLocaleString("en-NG")}
                  />

                  <DetailCard
                    label="Purchased"
                    value={toNumber(
                      propertyInvestmentOpportunities.purchased_shares,
                    ).toLocaleString("en-NG")}
                  />

                  <DetailCard
                    label="Available"
                    value={toNumber(
                      propertyInvestmentOpportunities.available_shares,
                    ).toLocaleString("en-NG")}
                  />

                  <DetailCard
                    label="Investors"
                    value={toNumber(
                      propertyInvestmentOpportunities.total_investors,
                    ).toLocaleString("en-NG")}
                  />
                </div>
              </section>
            )}

            {/* Transaction History */}
            <section className="mt-7">
              <div className="mb-4 flex items-center justify-between px-1">
                <h2 className="text-xl font-bold text-[#00366c]">
                  Transaction History
                </h2>

                <span className="text-xs font-medium text-slate-500">
                  {propertyTransactions.length} transaction
                  {propertyTransactions.length === 1 ? "" : "s"}
                </span>
              </div>

              {visibleTransactions.length > 0 ? (
                <div className="space-y-3">
                  {visibleTransactions.map((transaction) => (
                    <TransactionCard
                      key={transaction.id}
                      transaction={transaction}
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-[20px] border border-slate-200 bg-white p-8 text-center shadow-sm">
                  <span className="material-symbols-outlined text-4xl text-slate-400">
                    receipt_long
                  </span>

                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    No transactions found
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Transactions associated with this investment will
                    appear here.
                  </p>
                </div>
              )}
            </section>

            {/* Account Information */}
            <section className="mt-7">
              <div className="rounded-[20px] border border-dashed border-slate-300 bg-[#474d5b]/5 p-5 md:p-6">
                <div className="mb-5 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#303643]">
                    person
                  </span>

                  <h2 className="text-xl font-bold text-[#303643]">
                    Investor Account
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Info
                    label="Investor"
                    value={
                      user
                        ? `${user.first_name || ""} ${user.last_name || ""}`.trim() ||
                          "—"
                        : "—"
                    }
                  />

                  <Info
                    label="Email"
                    value={user?.email || "—"}
                  />

                  <Info
                    label="Portfolio InvestmentOpportunitiess"
                    value={String(
                      investmentSummary.total_investments,
                    )}
                  />

                  <Info
                    label="Portfolio Invested"
                    value={formatCurrency(
                      investmentSummary.total_invested,
                      currency,
                    )}
                  />
                </div>
              </div>
            </section>

            {/* API-supported actions */}
            <section className="mt-7">
              <div className="relative overflow-hidden rounded-[24px] bg-[#00366c] p-6 text-white shadow-xl md:p-8">
                <div className="relative z-10 max-w-2xl">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="material-symbols-outlined text-[#ffc641]">
                      support_agent
                    </span>

                    <span className="text-xs font-bold uppercase tracking-wider text-[#ffdfa0]">
                      InvestmentOpportunities Support
                    </span>
                  </div>

                  <h2 className="text-2xl font-bold">
                    Need help with this investment?
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-white/85">
                    Contact support if you have questions about your
                    investment, transaction status, or property position.
                  </p>

                  <button
                    type="button"
                    onClick={() => navigate("/help")}
                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#ffc641] px-5 py-4 text-sm font-bold text-[#261a00] transition hover:scale-[1.01] hover:bg-[#ffcf5b] active:scale-[0.98] sm:w-auto"
                  >
                    <span className="material-symbols-outlined">
                      help
                    </span>

                    Contact Support
                  </button>
                </div>

                <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/5 blur-3xl" />

                <div className="absolute -bottom-24 right-24 h-40 w-40 rounded-full bg-[#ffc641]/10 blur-3xl" />
              </div>
            </section>
          </div>
        </main>
      )}

      {/* Current account / notification helper */}
      {user && (
        <div className="sr-only" aria-hidden="true">
          {user.email}
        </div>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
  caption,
  icon,
}: {
  label: string;
  value: string;
  caption: string;
  icon: string;
}) {
  return (
    <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-[#424751]">
          {label}
        </p>

        <span className="material-symbols-outlined text-slate-400">
          {icon}
        </span>
      </div>

      <h2 className="mt-2 text-2xl font-bold text-[#00366c]">
        {value}
      </h2>

      <p className="mt-1 text-xs text-slate-500">
        {caption}
      </p>
    </div>
  );
}

function SummaryItem({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="py-3 text-center sm:py-0">
      <p className="text-xs font-medium text-[#424751]">
        {label}
      </p>

      <p className="mt-1 text-lg font-bold text-[#00366c]">
        {value}
      </p>
    </div>
  );
}

function DetailCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs text-slate-500">{label}</p>

      <p className="mt-1 text-lg font-bold text-[#00366c]">
        {value}
      </p>
    </div>
  );
}

function TransactionCard({
  transaction,
}: {
  transaction: Transaction;
}) {
  const status = transaction.status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

  const statusClass =
    transaction.status === "completed"
      ? "bg-emerald-50 text-emerald-700"
      : transaction.status === "in_escrow"
        ? "bg-blue-50 text-blue-700"
        : transaction.status === "failed"
          ? "bg-red-50 text-red-700"
          : "bg-amber-50 text-amber-700";

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ffdfa0]/40 text-[#795900]">
          <span className="material-symbols-outlined">
            payments
          </span>
        </div>

        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[#191c1e]">
            {transaction.type
              ? transaction.type
                  .replace(/_/g, " ")
                  .replace(/\b\w/g, (letter) =>
                    letter.toUpperCase(),
                  )
              : "InvestmentOpportunities Transaction"}
          </p>

          <p className="mt-0.5 truncate text-xs text-[#424751]">
            {transaction.reference || transaction.id} •{" "}
            {formatDateTime(transaction.created_at)}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 sm:justify-end">
        <span
          className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${statusClass}`}
        >
          {status}
        </span>

        <p className="font-bold text-[#00366c]">
          {formatCurrency(
            toNumber(transaction.amount),
            transaction.currency || "NGN",
          )}
        </p>
      </div>
    </div>
  );
}

function Info({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-white/70 p-4">
      <p className="text-xs text-slate-500">{label}</p>

      <p className="mt-1 truncate text-sm font-semibold text-slate-900">
        {value}
      </p>
    </div>
  );
}
