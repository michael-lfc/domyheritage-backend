import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Download,
  FileCheck2,
  FileText,
  Layers3,
  MapPin,
  Percent,
  Printer,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import { api } from "../../services/api";

type ReportPeriod = "Q4 2024" | "Full Year";

type InvestorDashboard = {
  role?: string;
  summary?: {
    total_investments?: number;
    active_investments?: number;
    matured_investments?: number;
    total_invested?: number | string;
    total_returns?: number | string;
  };
  recent_investments?: Investment[];
};

type Investment = {
  id?: string;
  shares?: number;
  amount?: number | string;
  status?: string;
  returns?: number | string | null;
  maturity_date?: string;
  created_at?: string;
  updated_at?: string;
  property_id?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price_per_share?: number | string;
    title?: string;
    price?: number | string;
    category?: string;
    type?: string;
  };
};

type Transaction = {
  id?: string;
  reference?: string;
  amount?: number | string;
  currency?: string;
  status?: string;
  type?: string;
  property_id?: string;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price?: number | string;
    images?: Array<{
      id?: string;
      url?: string;
      is_primary?: boolean;
    }>;
  };
};

type TransactionStats = {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  total_amount_spent?: number | string;
};

type UserProfile = {
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string;
  profile_image?: string;
  profile_picture?: string;
};

type Wallet = {
  balance?: number | string;
  currency?: string;
  is_active?: boolean;
};

type AssetCategory = "Residential" | "Commercial" | "Hospitality";

type AssetPerformance = {
  id: string;
  name: string;
  location: string;
  returns: number;
  yield: number;
  value: number;
  category: AssetCategory;
  status: string;
};

type ApiEnvelope<T> = {
  success?: boolean;
  message?: string;
  data?: T;
};

type ApiResult<T> = T | ApiEnvelope<T>;

const numberValue = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatCurrency = (
  value: number,
  currency = "NGN",
  compact = false,
): string => {
  if (!Number.isFinite(value)) return "—";

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      notation: compact ? "compact" : "standard",
      maximumFractionDigits: compact ? 2 : 0,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("en-NG")}`;
  }
};

const formatDate = (value?: string): string => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const getEnvelopeData = <T,>(
  response: ApiResult<T>,
): T | undefined => {
  if (
    response &&
    typeof response === "object" &&
    "data" in response &&
    response.data !== undefined
  ) {
    return response.data as T;
  }

  return response as T;
};

const getArrayData = <T,>(
  response: ApiResult<T[] | { data?: T[] }>,
): T[] => {
  const data = getEnvelopeData(response);

  if (Array.isArray(data)) {
    return data;
  }

  if (
    data &&
    typeof data === "object" &&
    "data" in data &&
    Array.isArray(data.data)
  ) {
    return data.data;
  }

  return [];
};

const getInvestmentCategory = (
  investment: Investment,
): AssetCategory => {
  const source = `${investment.property?.category ?? ""} ${
    investment.property?.type ?? ""
  }`.toLowerCase();

  if (
    source.includes("commercial") ||
    source.includes("office") ||
    source.includes("retail")
  ) {
    return "Commercial";
  }

  if (
    source.includes("hotel") ||
    source.includes("hospitality") ||
    source.includes("shortlet")
  ) {
    return "Hospitality";
  }

  return "Residential";
};

const getInvestmentValue = (
  investment: Investment,
): number => {
  const amount = numberValue(investment.amount);

  if (amount > 0) return amount;

  const shares = numberValue(investment.shares);
  const pricePerShare = numberValue(
    investment.property?.price_per_share,
  );

  return shares * pricePerShare;
};

const getInvestmentName = (
  investment: Investment,
): string =>
  investment.property?.property_title ||
  investment.property?.title ||
  "Investment Asset";

const getTransactionDate = (
  transaction: Transaction,
): number => {
  if (!transaction.created_at) return 0;

  const date = new Date(transaction.created_at).getTime();

  return Number.isFinite(date) ? date : 0;
};

const escapeCsv = (value: unknown): string => {
  const text = String(value ?? "");

  return `"${text.replace(/"/g, '""')}"`;
};

const downloadCsv = (
  filename: string,
  rows: string[][],
): void => {
  const csv = rows
    .map((row) => row.map(escapeCsv).join(","))
    .join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  anchor.click();

  URL.revokeObjectURL(url);
};

const getMonthKey = (value?: string): string | null => {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return `${date.getFullYear()}-${String(
    date.getMonth() + 1,
  ).padStart(2, "0")}`;
};

const getMonthLabel = (monthKey: string): string => {
  const date = new Date(`${monthKey}-01T00:00:00`);

  if (Number.isNaN(date.getTime())) {
    return monthKey;
  }

  return new Intl.DateTimeFormat("en-NG", {
    month: "short",
  }).format(date);
};

const PerformanceChart = ({
  values,
  labels,
}: {
  values: number[];
  labels: string[];
}) => {
  if (!values.length) {
    return (
      <div className="flex h-[250px] items-center justify-center rounded-xl bg-slate-50 text-sm font-medium text-slate-400">
        No dated transaction data is available for this period.
      </div>
    );
  }

  const width = 760;
  const height = 280;
  const paddingX = 28;
  const paddingY = 24;

  const safeValues = values.map((value) =>
    Number.isFinite(value) ? value : 0,
  );

  const minValue = Math.min(...safeValues);
  const maxValue = Math.max(...safeValues);

  const range =
    maxValue - minValue > 0 ? maxValue - minValue : 1;

  const min = minValue - range * 0.1;
  const max = maxValue + range * 0.1;

  const getX = (index: number) =>
    safeValues.length === 1
      ? width / 2
      : paddingX +
        (index / (safeValues.length - 1)) *
          (width - paddingX * 2);

  const getY = (value: number) =>
    height -
    paddingY -
    ((value - min) / (max - min)) *
      (height - paddingY * 2);

  const buildPoints = (series: number[]) =>
    series
      .map(
        (value, index) =>
          `${getX(index)},${getY(value)}`,
      )
      .join(" ");

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[250px] w-full min-w-[620px]"
        role="img"
        aria-label="Cumulative transaction activity for the selected reporting period"
      >
        {[0, 1, 2, 3].map((line) => {
          const y =
            paddingY +
            (line / 3) *
              (height - paddingY * 2);

          return (
            <line
              key={line}
              x1={paddingX}
              x2={width - paddingX}
              y1={y}
              y2={y}
              stroke="currentColor"
              className="text-slate-200"
              strokeWidth="1"
            />
          );
        })}

        <polyline
          points={buildPoints(safeValues)}
          fill="none"
          stroke="currentColor"
          className="text-blue-800"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {safeValues.map((value, index) => (
          <circle
            key={`${labels[index] ?? index}-${value}`}
            cx={getX(index)}
            cy={getY(value)}
            r="4"
            className="fill-white stroke-blue-800"
            strokeWidth="3"
          />
        ))}
      </svg>

      <div className="mt-1 flex min-w-[620px] justify-between px-5 text-[11px] font-medium text-slate-400">
        {labels.map((label, index) => (
          <span key={`${label}-${index}`}>
            {label}
          </span>
        ))}
      </div>
    </div>
  );
};

const AllocationRing = ({
  allocation,
}: {
  allocation: Array<{
    label: string;
    value: number;
    icon: typeof Building2;
  }>;
}) => {
  const radius = 68;
  const circumference = 2 * Math.PI * radius;

  const segments = [
    {
      value: allocation[0]?.value ?? 0,
      className: "text-blue-800",
    },
    {
      value: allocation[1]?.value ?? 0,
      className: "text-amber-500",
    },
    {
      value: allocation[2]?.value ?? 0,
      className: "text-slate-300",
    },
  ];

  let offset = 0;

  const total = segments.reduce(
    (sum, segment) => sum + segment.value,
    0,
  );

  return (
    <div className="relative mx-auto h-52 w-52">
      <svg
        viewBox="0 0 180 180"
        className="h-full w-full -rotate-90"
        aria-label="Portfolio allocation chart"
        role="img"
      >
        <circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          stroke="currentColor"
          className="text-slate-100"
          strokeWidth="20"
        />

        {total > 0 &&
          segments.map((segment, index) => {
            if (segment.value <= 0) return null;

            const dash =
              (segment.value / 100) *
              circumference;

            const currentOffset = offset;

            offset += dash;

            return (
              <circle
                key={`${segment.value}-${index}`}
                cx="90"
                cy="90"
                r={radius}
                fill="none"
                stroke="currentColor"
                className={segment.className}
                strokeWidth="20"
                strokeDasharray={`${dash} ${
                  circumference - dash
                }`}
                strokeDashoffset={-currentOffset}
              />
            );
          })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
          Total
        </span>

        <span className="mt-1 text-2xl font-extrabold text-slate-900">
          {total > 0 ? "100%" : "—"}
        </span>
      </div>
    </div>
  );
};

const MetricCard = ({
  label,
  value,
  change,
  icon: Icon,
  accent = "blue",
}: {
  label: string;
  value: string;
  change: string;
  icon: typeof WalletCards;
  accent?: "blue" | "gold";
}) => {
  const isGold = accent === "gold";

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-6">
      <div
        className={`mb-5 flex h-11 w-11 items-center justify-center rounded-xl ${
          isGold
            ? "bg-amber-50 text-amber-600"
            : "bg-blue-50 text-blue-800"
        }`}
      >
        <Icon size={21} />
      </div>

      <p className="text-sm font-semibold text-slate-500">
        {label}
      </p>

      <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
        {value}
      </p>

      <div className="mt-4 flex items-center gap-1.5 text-sm font-bold text-emerald-600">
        <ArrowUpRight size={16} />
        <span>{change}</span>
      </div>

      <div className="absolute -right-7 -top-7 h-20 w-20 rounded-full bg-slate-50 transition group-hover:scale-125" />
    </article>
  );
};

export default function AnnualPerformanceReport() {
  const [period, setPeriod] =
    useState<ReportPeriod>("Full Year");

  const [selectedCategory, setSelectedCategory] =
    useState<"All" | AssetCategory>("All");

  const [dashboard, setDashboard] =
    useState<InvestorDashboard | null>(null);

  const [investments, setInvestments] =
    useState<Investment[]>([]);

  const [transactions, setTransactions] =
    useState<Transaction[]>([]);

  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);

  const [profile, setProfile] =
    useState<UserProfile | null>(null);

  const [wallet, setWallet] =
    useState<Wallet | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadReportData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const [
          dashboardResponse,
          investmentsResponse,
          transactionsResponse,
          statsResponse,
          profileResponse,
          walletResponse,
        ] = await Promise.all([
          api("/dashboard/investor"),
          api("/investment/my-investments"),
          api(
            "/transaction/my-history?page=1&limit=100&order=desc",
          ),
          api("/transaction/stats/my-stat"),
          api("/user/fetch-user"),
          api("/user/my-wallet"),
        ]);

        const dashboardData =
          getEnvelopeData<InvestorDashboard>(
            dashboardResponse as ApiResult<InvestorDashboard>,
          );

        const investmentData = getArrayData<Investment>(
          investmentsResponse as ApiResult<
            Investment[] | { data?: Investment[] }
          >,
        );

        const transactionData = getArrayData<Transaction>(
          transactionsResponse as ApiResult<
            Transaction[] | { data?: Transaction[] }
          >,
        );

        const statsData =
          getEnvelopeData<TransactionStats>(
            statsResponse as ApiResult<TransactionStats>,
          );

        const profileData =
          getEnvelopeData<UserProfile>(
            profileResponse as ApiResult<UserProfile>,
          );

        const walletData =
          getEnvelopeData<Wallet>(
            walletResponse as ApiResult<Wallet>,
          );

        setDashboard(dashboardData ?? null);
        setInvestments(investmentData);
        setTransactions(transactionData);
        setTransactionStats(statsData ?? null);
        setProfile(profileData ?? null);
        setWallet(walletData ?? null);
      } catch (requestError) {
        const message =
          requestError instanceof Error
            ? requestError.message
            : "Unable to load the annual performance report.";

        setError(message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadReportData();
  }, [loadReportData]);

  const dashboardSummary = dashboard?.summary;

  const totalInvested = numberValue(
    dashboardSummary?.total_invested,
  );

  const totalReturns = numberValue(
    dashboardSummary?.total_returns,
  );

  const totalPortfolioValue =
    totalInvested + totalReturns;

  const transactionSpend = numberValue(
    transactionStats?.total_amount_spent,
  );

  const currency =
    wallet?.currency ||
    transactions.find(
      (transaction) => transaction.currency,
    )?.currency ||
    "NGN";

  const calculatedYield =
    totalInvested > 0
      ? (totalReturns / totalInvested) * 100
      : 0;

  const completedTransactions = numberValue(
    transactionStats?.completed,
  );

  const totalTransactions = numberValue(
    transactionStats?.total_transactions,
  );

  const transactionCompletionRate =
    totalTransactions > 0
      ? (completedTransactions / totalTransactions) * 100
      : 0;

  const reportAssets = useMemo<AssetPerformance[]>(
    () => {
      const source =
        investments.length > 0
          ? investments
          : dashboard?.recent_investments ?? [];

      return source.map((investment, index) => {
        const value = getInvestmentValue(investment);
        const returns = numberValue(investment.returns);

        return {
          id:
            investment.id ||
            investment.property_id ||
            `${getInvestmentName(investment)}-${index}`,
          name: getInvestmentName(investment),
          location:
            [
              investment.property?.city,
              investment.property?.state,
            ]
              .filter(Boolean)
              .join(", ") || "Location unavailable",
          returns,
          yield:
            value > 0
              ? (returns / value) * 100
              : 0,
          value,
          category:
            getInvestmentCategory(investment),
          status: investment.status || "Unknown",
        };
      });
    },
    [investments, dashboard],
  );

  const filteredAssets = useMemo(
    () =>
      selectedCategory === "All"
        ? reportAssets
        : reportAssets.filter(
            (asset) =>
              asset.category === selectedCategory,
          ),
    [selectedCategory, reportAssets],
  );

  const allocation = useMemo(() => {
    const categoryTotals: Record<
      AssetCategory,
      number
    > = {
      Residential: 0,
      Commercial: 0,
      Hospitality: 0,
    };

    reportAssets.forEach((asset) => {
      categoryTotals[asset.category] += asset.value;
    });

    const total = Object.values(categoryTotals).reduce(
      (sum, value) => sum + value,
      0,
    );

    if (total <= 0) {
      return [
        {
          label: "Residential",
          value: 0,
          icon: Building2,
        },
        {
          label: "Commercial",
          value: 0,
          icon: BarChart3,
        },
        {
          label: "Hospitality",
          value: 0,
          icon: Layers3,
        },
      ];
    }

    const residential = Math.round(
      (categoryTotals.Residential / total) * 100,
    );

    const commercial = Math.round(
      (categoryTotals.Commercial / total) * 100,
    );

    return [
      {
        label: "Residential",
        value: residential,
        icon: Building2,
      },
      {
        label: "Commercial",
        value: commercial,
        icon: BarChart3,
      },
      {
        label: "Hospitality",
        value: Math.max(
          0,
          100 - residential - commercial,
        ),
        icon: Layers3,
      },
    ];
  }, [reportAssets]);

  const periodTransactions = useMemo(() => {
    const validTransactions = transactions
      .filter((transaction) => {
        const timestamp =
          getTransactionDate(transaction);

        return timestamp > 0;
      })
      .sort(
        (a, b) =>
          getTransactionDate(a) -
          getTransactionDate(b),
      );

    if (period === "Q4 2024") {
      const q4Start = new Date(
        "2024-10-01T00:00:00",
      ).getTime();

      const q4End = new Date(
        "2025-01-01T00:00:00",
      ).getTime();

      return validTransactions.filter((transaction) => {
        const timestamp =
          getTransactionDate(transaction);

        return (
          timestamp >= q4Start &&
          timestamp < q4End
        );
      });
    }

    return validTransactions;
  }, [transactions, period]);

  const performanceSeries = useMemo(() => {
    const monthlyTotals = new Map<
      string,
      number
    >();

    periodTransactions.forEach((transaction) => {
      const month = getMonthKey(
        transaction.created_at,
      );

      if (!month) return;

      const current =
        monthlyTotals.get(month) ?? 0;

      monthlyTotals.set(
        month,
        current + numberValue(transaction.amount),
      );
    });

    const months = Array.from(
      monthlyTotals.keys(),
    ).sort();

    let cumulative = 0;

    const values = months.map((month) => {
      cumulative +=
        monthlyTotals.get(month) ?? 0;

      return cumulative;
    });

    return {
      labels: months.map(getMonthLabel),
      values,
    };
  }, [periodTransactions]);

  const reportName = [
    profile?.first_name,
    profile?.last_name,
  ]
    .filter(Boolean)
    .join(" ");

  const portfolioHealth =
    totalTransactions > 0
      ? Math.round(transactionCompletionRate)
      : dashboardSummary
        ? Math.min(
            100,
            Math.round(
              (numberValue(
                dashboardSummary.active_investments,
              ) /
                Math.max(
                  1,
                  numberValue(
                    dashboardSummary.total_investments,
                  ),
                )) *
                100,
            ),
          )
        : 0;

  const displayValue = (
    value: number,
    fallback = "—",
  ) =>
    loading
      ? "Loading..."
      : value > 0
        ? formatCurrency(
            value,
            currency,
            true,
          )
        : fallback;

  const handlePrint = () => {
    window.print();
  };

  const handleExport = () => {
    const rows: string[][] = [
      [
        "DomyHeritage Annual Performance Report",
        "",
      ],
      [
        "Investor",
        reportName ||
          profile?.email ||
          "Authenticated investor",
      ],
      ["Reporting Period", period],
      ["Currency", currency],
      [],
      ["EXECUTIVE SUMMARY"],
      [
        "Total Portfolio Value",
        formatCurrency(
          totalPortfolioValue,
          currency,
        ),
      ],
      [
        "Total Invested",
        formatCurrency(
          totalInvested,
          currency,
        ),
      ],
      [
        "Total Returns",
        formatCurrency(
          totalReturns,
          currency,
        ),
      ],
      [
        "Return Rate",
        calculatedYield > 0
          ? `${calculatedYield.toFixed(2)}%`
          : "—",
      ],
      [
        "Active Investments",
        String(
          numberValue(
            dashboardSummary?.active_investments,
          ),
        ),
      ],
      [
        "Matured Investments",
        String(
          numberValue(
            dashboardSummary?.matured_investments,
          ),
        ),
      ],
      [
        "Total Transactions",
        String(
          numberValue(
            transactionStats?.total_transactions,
          ),
        ),
      ],
      [
        "Completed Transactions",
        String(completedTransactions),
      ],
      [
        "Transaction Spend",
        formatCurrency(
          transactionSpend,
          currency,
        ),
      ],
      [],
      ["INVESTMENTS"],
      [
        "Asset",
        "Location",
        "Category",
        "Investment Value",
        "Returns",
        "Yield",
        "Status",
      ],
    ];

    filteredAssets.forEach((asset) => {
      rows.push([
        asset.name,
        asset.location,
        asset.category,
        formatCurrency(
          asset.value,
          currency,
        ),
        formatCurrency(
          asset.returns,
          currency,
        ),
        asset.yield > 0
          ? `${asset.yield.toFixed(2)}%`
          : "—",
        asset.status,
      ]);
    });

    rows.push([]);
    rows.push(["TRANSACTIONS"]);
    rows.push([
      "Reference",
      "Type",
      "Property",
      "Amount",
      "Currency",
      "Status",
      "Date",
    ]);

    transactions.forEach((transaction) => {
      rows.push([
        transaction.reference ||
          transaction.id ||
          "—",
        transaction.type || "—",
        transaction.property
          ?.property_title || "—",
        String(
          numberValue(transaction.amount),
        ),
        transaction.currency ||
          currency,
        transaction.status || "—",
        formatDate(
          transaction.created_at,
        ),
      ]);
    });

    downloadCsv(
      `domyheritage-annual-performance-${period
        .toLowerCase()
        .replace(/\s+/g, "-")}.csv`,
      rows,
    );
  };

  return (
    <main className="min-h-full bg-slate-50 text-slate-900">
      <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <header className="mb-7 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-amber-600">
              <FileText size={14} />
              Investor Relations
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-blue-950 sm:text-3xl lg:text-4xl">
              Annual Performance Report
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
              {reportName
                ? `Consolidated portfolio performance report for ${reportName}.`
                : "A consolidated view of portfolio value, investment performance, asset allocation, and transaction activity."}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => void loadReportData(true)}
              disabled={loading || refreshing}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                size={17}
                className={
                  refreshing
                    ? "animate-spin"
                    : ""
                }
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-blue-900 bg-white px-4 text-sm font-bold text-blue-900 transition hover:bg-blue-50 active:scale-[0.98]"
            >
              <Printer size={17} />
              Print / Save PDF
            </button>

            <button
              type="button"
              onClick={handleExport}
              disabled={loading}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-900 px-5 text-sm font-bold text-white shadow-lg shadow-blue-900/15 transition hover:bg-blue-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Download size={17} />
              Export CSV
            </button>
          </div>
        </header>

        {error && (
          <section className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-bold text-red-800">
                  Unable to load some report data
                </p>

                <p className="mt-1 text-sm text-red-700">
                  {error}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  void loadReportData(true)
                }
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-bold text-white transition hover:bg-red-800"
              >
                <RefreshCw size={16} />
                Try again
              </button>
            </div>
          </section>
        )}

        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-blue-900">
                <CalendarDays size={18} />
              </div>

              <div>
                <p className="text-sm font-bold text-slate-900">
                  Reporting period
                </p>

                <p className="text-xs text-slate-500">
                  Choose the report view and transaction period.
                </p>
              </div>
            </div>

            <div className="flex w-full rounded-xl bg-slate-100 p-1 sm:w-auto">
              {(
                ["Q4 2024", "Full Year"] as ReportPeriod[]
              ).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() =>
                    setPeriod(option)
                  }
                  className={`flex-1 rounded-lg px-4 py-2 text-sm font-bold transition sm:flex-none ${
                    period === option
                      ? "bg-white text-blue-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="mb-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-600">
                Executive Summary
              </p>

              <h2 className="mt-1 text-xl font-extrabold text-blue-950">
                Portfolio at a glance
              </h2>
            </div>

            <span className="hidden items-center gap-1.5 text-xs font-semibold text-slate-400 sm:flex">
              <FileCheck2 size={14} />
              Authenticated portfolio data
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Total Portfolio Value"
              value={displayValue(
                totalPortfolioValue,
              )}
              change={
                totalInvested > 0
                  ? `${calculatedYield.toFixed(2)}% return`
                  : "Portfolio data"
              }
              icon={WalletCards}
            />

            <MetricCard
              label="Total Invested"
              value={displayValue(
                totalInvested,
              )}
              change={`${numberValue(
                dashboardSummary?.active_investments,
              )} active investments`}
              icon={Percent}
              accent="gold"
            />

            <MetricCard
              label="Total Returns"
              value={displayValue(
                totalReturns,
              )}
              change={
                totalInvested > 0
                  ? `${calculatedYield.toFixed(2)}% portfolio return`
                  : "No returns recorded"
              }
              icon={TrendingUp}
            />

            <MetricCard
              label="Active Investments"
              value={
                loading
                  ? "Loading..."
                  : String(
                      numberValue(
                        dashboardSummary?.active_investments,
                      ),
                    )
              }
              change={`${numberValue(
                dashboardSummary?.matured_investments,
              )} matured`}
              icon={Building2}
            />
          </div>
        </section>

        <section className="mb-7 grid grid-cols-1 gap-5 xl:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <BarChart3
                    size={19}
                    className="text-blue-900"
                  />

                  <h2 className="text-lg font-extrabold text-blue-950">
                    Portfolio Activity
                  </h2>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  Cumulative transaction activity from the authenticated account.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-900" />
                Cumulative activity
              </div>
            </div>

            <PerformanceChart
              values={performanceSeries.values}
              labels={performanceSeries.labels}
            />

            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-4">
              <div>
                <p className="text-xs font-medium text-slate-400">
                  Total Invested
                </p>

                <p className="mt-1 text-lg font-extrabold text-slate-900">
                  {displayValue(totalInvested)}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-400">
                  Total Returns
                </p>

                <p className="mt-1 text-lg font-extrabold text-blue-900">
                  {displayValue(totalReturns)}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-400">
                  Return Rate
                </p>

                <p className="mt-1 text-lg font-extrabold text-emerald-600">
                  {calculatedYield > 0
                    ? `${calculatedYield.toFixed(2)}%`
                    : "—"}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-400">
                  Transactions
                </p>

                <p className="mt-1 text-lg font-extrabold text-slate-900">
                  {loading
                    ? "Loading..."
                    : String(
                        numberValue(
                          transactionStats?.total_transactions,
                        ),
                      )}
                </p>
              </div>
            </div>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <Layers3
                size={19}
                className="text-blue-900"
              />

              <h2 className="text-lg font-extrabold text-blue-950">
                Asset Allocation
              </h2>
            </div>

            <p className="mt-1 text-sm text-slate-500">
              Distribution calculated from actual investment values.
            </p>

            <div className="py-4">
              <AllocationRing
                allocation={allocation}
              />
            </div>

            <div className="space-y-3">
              {allocation.map(
                ({ label, value, icon: Icon }) => (
                  <div
                    key={label}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-blue-900 shadow-sm">
                        <Icon size={15} />
                      </div>

                      <span className="text-sm font-semibold text-slate-700">
                        {label}
                      </span>
                    </div>

                    <span className="text-sm font-extrabold text-slate-950">
                      {value > 0
                        ? `${value}%`
                        : "—"}
                    </span>
                  </div>
                ),
              )}
            </div>
          </article>
        </section>

        <section className="mb-7 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <div className="flex items-center gap-2">
                <Building2
                  size={19}
                  className="text-blue-900"
                />

                <h2 className="text-lg font-extrabold text-blue-950">
                  Key Asset Performance
                </h2>
              </div>

              <p className="mt-1 text-sm text-slate-500">
                Investment assets returned by the authenticated investor API.
              </p>
            </div>

            <div className="relative">
              <select
                value={selectedCategory}
                onChange={(event) =>
                  setSelectedCategory(
                    event.target.value as
                      | "All"
                      | AssetCategory,
                  )
                }
                className="min-h-10 appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-9 text-sm font-semibold text-slate-700 outline-none transition focus:border-blue-700 focus:ring-2 focus:ring-blue-100"
                aria-label="Filter assets by category"
              >
                <option value="All">
                  All asset classes
                </option>
                <option value="Residential">
                  Residential
                </option>
                <option value="Commercial">
                  Commercial
                </option>
                <option value="Hospitality">
                  Hospitality
                </option>
              </select>

              <ChevronDown
                size={15}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>

          {filteredAssets.length > 0 ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[800px] text-left">
                  <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                    <tr>
                      <th className="px-6 py-4">
                        Asset
                      </th>
                      <th className="px-6 py-4">
                        Investment
                      </th>
                      <th className="px-6 py-4">
                        Returns
                      </th>
                      <th className="px-6 py-4">
                        Yield
                      </th>
                      <th className="px-6 py-4">
                        Status
                      </th>
                      <th className="px-6 py-4 text-right">
                        Value
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {filteredAssets.map(
                      (asset) => (
                        <tr
                          key={asset.id}
                          className="transition hover:bg-slate-50/70"
                        >
                          <td className="px-6 py-4">
                            <div>
                              <p className="font-bold text-blue-950">
                                {asset.name}
                              </p>

                              <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                                <MapPin size={12} />
                                {asset.location}
                              </p>
                            </div>
                          </td>

                          <td className="px-6 py-4">
                            <span className="font-bold text-slate-700">
                              {formatCurrency(
                                asset.value,
                                currency,
                              )}
                            </span>
                          </td>

                          <td className="px-6 py-4">
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-600">
                              <ArrowUpRight
                                size={15}
                              />

                              {asset.returns > 0
                                ? formatCurrency(
                                    asset.returns,
                                    currency,
                                    true,
                                  )
                                : "—"}
                            </span>
                          </td>

                          <td className="px-6 py-4">
                            <span className="font-extrabold text-amber-600">
                              {asset.yield > 0
                                ? `${asset.yield.toFixed(
                                    2,
                                  )}%`
                                : "—"}
                            </span>
                          </td>

                          <td className="px-6 py-4">
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                              {asset.status}
                            </span>
                          </td>

                          <td className="px-6 py-4 text-right font-extrabold text-slate-900">
                            {formatCurrency(
                              asset.value,
                              currency,
                            )}
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-slate-100 md:hidden">
                {filteredAssets.map(
                  (asset) => (
                    <article
                      key={asset.id}
                      className="p-5"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-bold text-blue-950">
                            {asset.name}
                          </p>

                          <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                            <MapPin size={12} />
                            {asset.location}
                          </p>
                        </div>

                        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                          {asset.category}
                        </span>
                      </div>

                      <div className="mt-5 grid grid-cols-3 gap-3">
                        <div>
                          <p className="text-[11px] text-slate-400">
                            Investment
                          </p>

                          <p className="mt-1 text-sm font-extrabold text-slate-800">
                            {formatCurrency(
                              asset.value,
                              currency,
                              true,
                            )}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] text-slate-400">
                            Returns
                          </p>

                          <p className="mt-1 text-sm font-extrabold text-emerald-600">
                            {asset.returns > 0
                              ? formatCurrency(
                                  asset.returns,
                                  currency,
                                  true,
                                )
                              : "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-[11px] text-slate-400">
                            Yield
                          </p>

                          <p className="mt-1 text-sm font-extrabold text-amber-600">
                            {asset.yield > 0
                              ? `${asset.yield.toFixed(
                                  2,
                                )}%`
                              : "—"}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                        <span className="text-xs font-medium text-slate-400">
                          Status
                        </span>

                        <span className="font-extrabold text-slate-900">
                          {asset.status}
                        </span>
                      </div>
                    </article>
                  ),
                )}
              </div>
            </>
          ) : (
            <div className="p-8 text-center">
              <Building2
                className="mx-auto text-slate-300"
                size={28}
              />

              <p className="mt-3 text-sm font-semibold text-slate-500">
                {loading
                  ? "Loading investment assets..."
                  : selectedCategory !== "All"
                    ? `No ${selectedCategory.toLowerCase()} investments are available.`
                    : "No investment assets are available for this portfolio."}
              </p>

              {!loading &&
                selectedCategory !== "All" && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCategory("All")
                    }
                    className="mt-3 text-sm font-bold text-blue-800 hover:underline"
                  >
                    Show all assets
                  </button>
                )}
            </div>
          )}
        </section>

        <section className="mb-7 grid grid-cols-1 gap-5 lg:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
              <WalletCards size={19} />
            </div>

            <h3 className="mt-4 font-extrabold text-blue-950">
              Wallet Position
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Current digital wallet balance available to the authenticated investor.
            </p>

            <p className="mt-4 text-2xl font-extrabold text-slate-950">
              {loading
                ? "Loading..."
                : wallet
                  ? formatCurrency(
                      numberValue(
                        wallet.balance,
                      ),
                      wallet.currency ||
                        currency,
                    )
                  : "—"}
            </p>

            {wallet && (
              <p className="mt-2 text-xs font-semibold text-slate-400">
                {wallet.is_active
                  ? "Wallet active"
                  : "Wallet inactive"}
              </p>
            )}
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <FileCheck2 size={19} />
            </div>

            <h3 className="mt-4 font-extrabold text-blue-950">
              Transaction Activity
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Transaction history and spending statistics for the investor account.
            </p>

            <div className="mt-4 flex items-end justify-between gap-4">
              <div>
                <p className="text-2xl font-extrabold text-slate-950">
                  {loading
                    ? "..."
                    : String(
                        numberValue(
                          transactionStats?.total_transactions,
                        ),
                      )}
                </p>

                <p className="text-xs text-slate-400">
                  total transactions
                </p>
              </div>

              <div className="text-right">
                <p className="text-lg font-extrabold text-emerald-600">
                  {transactionCompletionRate > 0
                    ? `${transactionCompletionRate.toFixed(
                        0,
                      )}%`
                    : "—"}
                </p>

                <p className="text-xs text-slate-400">
                  completion rate
                </p>
              </div>
            </div>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-blue-900">
              <CalendarDays size={19} />
            </div>

            <h3 className="mt-4 font-extrabold text-blue-950">
              Latest Activity
            </h3>

            {transactions.length > 0 ? (
              <div className="mt-4">
                <p className="text-sm font-bold text-slate-800">
                  {transactions[0]
                    .property
                    ?.property_title ||
                    transactions[0].type ||
                    "Transaction"}
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  {formatDate(
                    transactions[0]
                      .created_at,
                  )}
                </p>

                <p className="mt-3 text-lg font-extrabold text-blue-900">
                  {formatCurrency(
                    numberValue(
                      transactions[0].amount,
                    ),
                    transactions[0]
                      .currency ||
                      currency,
                  )}
                </p>

                <span className="mt-2 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  {transactions[0].status ||
                    "Recorded"}
                </span>
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-500">
                {loading
                  ? "Loading transaction activity..."
                  : "No transaction activity found."}
              </p>
            )}
          </article>
        </section>

        <section className="mb-7 overflow-hidden rounded-3xl bg-blue-950 text-white shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-5">
            <div className="relative p-6 sm:p-8 lg:col-span-3 lg:p-10">
              <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-blue-800/40 blur-3xl" />

              <div className="relative">
                <div className="mb-5 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-white shadow-lg shadow-amber-900/20">
                    <Sparkles size={20} />
                  </div>

                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-300">
                      Heritage Intelligence
                    </p>

                    <h2 className="mt-1 text-xl font-extrabold">
                      Portfolio Outlook
                    </h2>
                  </div>
                </div>

                <p className="max-w-2xl text-sm leading-7 text-blue-100 sm:text-base">
                  Your current portfolio contains{" "}
                  {numberValue(
                    dashboardSummary?.total_investments,
                  )}{" "}
                  investments, with{" "}
                  {numberValue(
                    dashboardSummary?.active_investments,
                  )}{" "}
                  currently active. This report uses investment, transaction, wallet, and investor profile data returned by the authenticated account.
                </p>

                <div className="mt-7 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="flex items-center gap-2 text-amber-300">
                      <CheckCircle2 size={16} />

                      <span className="text-xs font-bold uppercase tracking-wide">
                        Investments
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-semibold text-white">
                      {numberValue(
                        dashboardSummary?.active_investments,
                      )}{" "}
                      active investment
                      {numberValue(
                        dashboardSummary?.active_investments,
                      ) === 1
                        ? ""
                        : "s"}{" "}
                      in the portfolio.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="flex items-center gap-2 text-amber-300">
                      <CheckCircle2 size={16} />

                      <span className="text-xs font-bold uppercase tracking-wide">
                        Transactions
                      </span>
                    </div>

                    <p className="mt-2 text-sm font-semibold text-white">
                      {transactionStats?.in_escrow ??
                        0}{" "}
                      transaction
                      {numberValue(
                        transactionStats?.in_escrow,
                      ) === 1
                        ? ""
                        : "s"}{" "}
                      currently in escrow.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-blue-900/60 p-5 sm:p-8 lg:col-span-2 lg:grid-cols-1">
              <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300">
                  Portfolio Health
                </p>

                <div className="mt-2 flex items-end justify-between gap-3">
                  <p className="text-3xl font-extrabold">
                    {portfolioHealth > 0
                      ? `${portfolioHealth}%`
                      : "—"}
                  </p>

                  <ShieldCheck
                    size={24}
                    className="text-amber-300"
                  />
                </div>

                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          0,
                          portfolioHealth,
                        ),
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300">
                  Total Transaction Spend
                </p>

                <p className="mt-2 text-2xl font-extrabold">
                  {transactionSpend > 0
                    ? formatCurrency(
                        transactionSpend,
                        currency,
                        true,
                      )
                    : "—"}
                </p>

                <p className="mt-2 text-xs leading-5 text-blue-200">
                  Recorded through the authenticated investor transaction statistics endpoint.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-900">
              <ShieldCheck size={19} />
            </div>

            <h3 className="mt-4 font-extrabold text-blue-950">
              Institutional controls
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Portfolio reporting uses authenticated investment, transaction, wallet, and investor profile information.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <FileCheck2 size={19} />
            </div>

            <h3 className="mt-4 font-extrabold text-blue-950">
              Report methodology
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Portfolio values, returns, allocations, and transaction indicators are calculated from data returned by the backend.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-blue-900">
              <CalendarDays size={19} />
            </div>

            <h3 className="mt-4 font-extrabold text-blue-950">
              Selected period
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Current selection:{" "}
              <span className="font-bold text-slate-700">
                {period}
              </span>
              . Dated transaction activity is used where the backend provides transaction timestamps.
            </p>
          </article>
        </section>

        <footer className="mt-8 flex flex-col gap-2 border-t border-slate-200 pt-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <span>
            DomyHeritage Institutional Performance Report
          </span>

          <span>
            Prepared for portfolio review •{" "}
            {profile?.email ||
              "Authenticated investor"}
          </span>
        </footer>
      </div>
    </main>
  );
}
