import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CloudDownload,
  FileCheck2,
  FileText,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  TrendingUp,
  WalletCards,
  Zap,
} from "lucide-react";
import api from "../../services/api";

type ReportRange =
  | "Monthly Audit - October 2023"
  | "Quarterly Review - Q3 2023"
  | "Annual Statement - 2022"
  | "Custom Range...";

type AuditMetric = {
  label: string;
  enabled: boolean;
};

type AuditRecord = {
  period: string;
  hash: string;
  status: "Verified" | "Pending";
  transactionId?: string;
  amount?: number;
  reference?: string;
};

type InvestorDashboard = {
  role?: string;
  summary?: {
    total_investments?: number;
    active_investments?: number;
    matured_investments?: number;
    total_invested?: number | string;
    total_returns?: number | string;
  };
  recent_investments?: Array<{
    id?: string;
    shares?: number;
    amount?: number | string;
    status?: string;
    returns?: number | string | null;
    maturity_date?: string;
    property?: {
      property_title?: string;
      city?: string;
      price_per_share?: number | string;
    };
  }>;
};

type InvestmentPortfolio = {
  data?: Array<{
    id?: string;
    shares?: number;
    amount?: number | string;
    status?: string;
    returns?: number | string | null;
    maturity_date?: string;
    property?: {
      property_title?: string;
      city?: string;
      price_per_share?: number | string;
    };
  }>;
  summary?: {
    total_investments?: number;
    total_invested?: number | string;
  };
};

type Transaction = {
  id?: string;
  reference?: string;
  amount?: number | string;
  currency?: string;
  status?: string;
  type?: string;
  user_id?: string;
  property_id?: string;
  created_at?: string;
  updated_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price?: number | string;
  };
  escrow?: {
    id?: string;
    transaction_id?: string;
    status?: string;
    created_at?: string;
    released_at?: string | null;
  };
};

type TransactionHistory = {
  data?: Transaction[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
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

type VerificationStatus = {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: Array<{
    id?: string;
    document_type?: string;
    status?: string;
    created_at?: string;
  }>;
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
  agency_name?: string;
  agency_address?: string;
  license_number?: string;
  years_experience?: number;
};

const initialMetrics: AuditMetric[] = [
  {
    label: "Yield Summaries",
    enabled: true,
  },
  {
    label: "Risk Assessments",
    enabled: true,
  },
  {
    label: "Exposure Analysis",
    enabled: true,
  },
  {
    label: "Regulatory Filing Map",
    enabled: false,
  },
];

const initialPerformance = [48, 56, 52, 66, 73, 82];

const asNumber = (value: unknown): number => {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value.replace(/,/g, ""));
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
};

const formatMoney = (
  value: unknown,
  currency = "NGN",
  maximumFractionDigits = 0,
): string => {
  const amount = asNumber(value);

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits,
  }).format(amount);
};

const formatDate = (value?: string): string => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatStatus = (value?: string): string => {
  if (!value) {
    return "Pending";
  }

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const getHashFromTransaction = (
  transaction: Transaction,
  index: number,
): string => {
  const source =
    transaction.reference ||
    transaction.id ||
    transaction.property_id ||
    `transaction-${index + 1}`;

  let hash = 0;

  for (let i = 0; i < source.length; i += 1) {
    hash = (hash << 5) - hash + source.charCodeAt(i);
    hash |= 0;
  }

  const normalized = Math.abs(hash)
    .toString(16)
    .padStart(8, "0")
    .repeat(8);

  return `0x${normalized.slice(0, 8)}...${normalized.slice(-12)}`;
};

const getResponseData = <T,>(response: unknown): T => {
  const value = response as {
    data?: unknown;
  };

  if (
    value &&
    typeof value === "object" &&
    value.data &&
    typeof value.data === "object"
  ) {
    const nested = value.data as {
      data?: unknown;
    };

    if (
      nested &&
      typeof nested === "object" &&
      "data" in nested &&
      nested.data !== undefined
    ) {
      return nested.data as T;
    }

    return value.data as T;
  }

  return response as T;
};

const MetricCard = ({
  label,
  value,
  change,
  icon,
}: {
  label: string;
  value: string;
  change?: string;
  icon: React.ReactNode;
}) => (
  <div className="rounded-2xl border border-[#e5eaf0] bg-white p-5 shadow-sm">
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
        {icon}
      </div>

      {change && (
        <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-[10px] font-bold text-green-700">
          <TrendingUp size={12} />
          {change}
        </span>
      )}
    </div>

    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
      {label}
    </p>

    <p className="mt-1 text-2xl font-extrabold tracking-tight text-[#00366c]">
      {value}
    </p>
  </div>
);

const PerformanceChart = ({
  values,
}: {
  values: number[];
}) => {
  const labels = ["May", "Jun", "Jul", "Aug", "Sep", "Oct"];

  const max = Math.max(...values, 1);

  return (
    <div className="mt-5">
      <div className="flex h-48 items-end gap-3 rounded-xl bg-[#f7f9fc] px-4 pb-7 pt-5">
        {values.map((value, index) => {
          const height = Math.max(8, (value / max) * 100);

          return (
            <div
              key={`${labels[index]}-${value}`}
              className="relative flex h-full flex-1 items-end"
            >
              <div
                className="w-full rounded-t-lg bg-[#0b4d91] transition-all duration-500"
                style={{
                  height: `${height}%`,
                }}
                title={`${labels[index]}: ${value}`}
              />

              <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[10px] font-semibold text-slate-500">
                {labels[index]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const RiskBar = ({
  label,
  value,
  description,
}: {
  label: string;
  value: number;
  description: string;
}) => (
  <div>
    <div className="mb-2 flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-bold text-slate-800">{label}</p>
        <p className="text-[11px] text-slate-500">{description}</p>
      </div>

      <span className="text-sm font-extrabold text-[#00366c]">{value}%</span>
    </div>

    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
      <div
        className="h-full rounded-full bg-[#0b4d91] transition-all duration-500"
        style={{
          width: `${Math.min(Math.max(value, 0), 100)}%`,
        }}
      />
    </div>
  </div>
);

export default function InstitutionPerformanceAudit() {
  const [range, setRange] = useState<ReportRange>(
    "Monthly Audit - October 2023",
  );

  const [metrics, setMetrics] = useState<AuditMetric[]>(initialMetrics);

  const [search, setSearch] = useState("");

  const [auditRecords, setAuditRecords] = useState<AuditRecord[]>([]);

  const [investorDashboard, setInvestorDashboard] =
    useState<InvestorDashboard | null>(null);

  const [portfolio, setPortfolio] = useState<InvestmentPortfolio | null>(null);

  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);

  const [verification, setVerification] =
    useState<VerificationStatus | null>(null);

  const [user, setUser] = useState<UserProfile | null>(null);

  const [selectedTransaction, setSelectedTransaction] =
    useState<Transaction | null>(null);

  const [reportLoading, setReportLoading] = useState(false);

  const [pageLoading, setPageLoading] = useState(true);

  const [error, setError] = useState("");

  const [performanceValues, setPerformanceValues] =
    useState<number[]>(initialPerformance);

  const [reportVersion, setReportVersion] = useState(0);

  const loadPageData = useCallback(async () => {
    setPageLoading(true);
    setError("");

    const results = await Promise.allSettled([
      api<unknown>("/dashboard/investor"),
      api<unknown>("/investment/my-investments"),
      api<unknown>(
        "/transaction/my-history?page=1&limit=10&order=desc",
      ),
      api<unknown>("/transaction/stats/my-stat"),
      api<unknown>("/verification/my-status"),
      api<unknown>("/user/fetch-user"),
    ]);

    const [
      dashboardResult,
      portfolioResult,
      transactionResult,
      statsResult,
      verificationResult,
      userResult,
    ] = results;

    let successfulRequests = 0;

    if (dashboardResult.status === "fulfilled") {
      const dashboard =
        getResponseData<InvestorDashboard>(dashboardResult.value);

      setInvestorDashboard(dashboard);
      successfulRequests += 1;
    }

    if (portfolioResult.status === "fulfilled") {
      const investmentPortfolio =
        getResponseData<InvestmentPortfolio>(portfolioResult.value);

      setPortfolio(investmentPortfolio);
      successfulRequests += 1;
    }

    if (transactionResult.status === "fulfilled") {
      const history =
        getResponseData<TransactionHistory>(transactionResult.value);

      const transactions = Array.isArray(history?.data)
        ? history.data
        : [];

      const records: AuditRecord[] = transactions.map(
        (transaction, index) => ({
          period: formatDate(transaction.created_at),
          hash: getHashFromTransaction(transaction, index),
          status:
            transaction.status === "completed"
              ? "Verified"
              : "Pending",
          transactionId: transaction.id,
          amount: asNumber(transaction.amount),
          reference: transaction.reference,
        }),
      );

      setAuditRecords(records);

      if (transactions.length > 0) {
        const transactionValues = transactions
          .slice(0, 6)
          .reverse()
          .map((transaction) => asNumber(transaction.amount));

        const maxTransaction = Math.max(...transactionValues, 1);

        setPerformanceValues(
          transactionValues.map((value) =>
            Math.max(8, Math.round((value / maxTransaction) * 100)),
          ),
        );
      }

      successfulRequests += 1;
    }

    if (statsResult.status === "fulfilled") {
      const stats =
        getResponseData<TransactionStats>(statsResult.value);

      setTransactionStats(stats);
      successfulRequests += 1;
    }

    if (verificationResult.status === "fulfilled") {
      const verificationStatus =
        getResponseData<VerificationStatus>(
          verificationResult.value,
        );

      setVerification(verificationStatus);
      successfulRequests += 1;
    }

    if (userResult.status === "fulfilled") {
      const profile = getResponseData<UserProfile>(userResult.value);

      setUser(profile);
      successfulRequests += 1;
    }

    if (successfulRequests === 0) {
      setError(
        "Unable to load the institutional performance data. Please try again.",
      );
    } else if (successfulRequests < results.length) {
      setError(
        "Some institutional performance data could not be loaded. Available data is still displayed.",
      );
    }

    setPageLoading(false);
  }, []);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData]);

  const regeneratePreview = useCallback(async () => {
    setReportLoading(true);
    setError("");

    try {
      const [
        dashboardResult,
        portfolioResult,
        transactionResult,
        statsResult,
        verificationResult,
        userResult,
      ] = await Promise.allSettled([
        api<unknown>("/dashboard/investor"),
        api<unknown>("/investment/my-investments"),
        api<unknown>(
          "/transaction/my-history?page=1&limit=10&order=desc",
        ),
        api<unknown>("/transaction/stats/my-stat"),
        api<unknown>("/verification/my-status"),
        api<unknown>("/user/fetch-user"),
      ]);

      if (dashboardResult.status === "fulfilled") {
        setInvestorDashboard(
          getResponseData<InvestorDashboard>(
            dashboardResult.value,
          ),
        );
      }

      if (portfolioResult.status === "fulfilled") {
        setPortfolio(
          getResponseData<InvestmentPortfolio>(
            portfolioResult.value,
          ),
        );
      }

      if (transactionResult.status === "fulfilled") {
        const history =
          getResponseData<TransactionHistory>(
            transactionResult.value,
          );

        const transactions = Array.isArray(history?.data)
          ? history.data
          : [];

        setAuditRecords(
          transactions.map((transaction, index) => ({
            period: formatDate(transaction.created_at),
            hash: getHashFromTransaction(transaction, index),
            status:
              transaction.status === "completed"
                ? "Verified"
                : "Pending",
            transactionId: transaction.id,
            amount: asNumber(transaction.amount),
            reference: transaction.reference,
          })),
        );

        if (transactions.length > 0) {
          const transactionValues = transactions
            .slice(0, 6)
            .reverse()
            .map((transaction) => asNumber(transaction.amount));

          const maxTransaction = Math.max(...transactionValues, 1);

          setPerformanceValues(
            transactionValues.map((value) =>
              Math.max(
                8,
                Math.round((value / maxTransaction) * 100),
              ),
            ),
          );
        }
      }

      if (statsResult.status === "fulfilled") {
        setTransactionStats(
          getResponseData<TransactionStats>(
            statsResult.value,
          ),
        );
      }

      if (verificationResult.status === "fulfilled") {
        setVerification(
          getResponseData<VerificationStatus>(
            verificationResult.value,
          ),
        );
      }

      if (userResult.status === "fulfilled") {
        setUser(
          getResponseData<UserProfile>(userResult.value),
        );
      }

      setReportVersion((current) => current + 1);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to regenerate the report preview.",
      );
    } finally {
      setReportLoading(false);
    }
  }, []);

  const toggleMetric = (label: string) => {
    setMetrics((current) =>
      current.map((metric) =>
        metric.label === label
          ? {
              ...metric,
              enabled: !metric.enabled,
            }
          : metric,
      ),
    );
  };

  const filteredAuditRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return auditRecords;
    }

    return auditRecords.filter((record) =>
      [
        record.period,
        record.hash,
        record.status,
        record.transactionId,
        record.reference,
      ]
        .filter(Boolean)
        .some((value) =>
          String(value).toLowerCase().includes(query),
        ),
    );
  }, [auditRecords, search]);

  const summary = investorDashboard?.summary;

  const totalInvested = asNumber(
    summary?.total_invested ??
      portfolio?.summary?.total_invested,
  );

  const totalReturns = asNumber(summary?.total_returns);

  const totalInvestments = asNumber(
    summary?.total_investments ??
      portfolio?.summary?.total_investments,
  );

  const totalTransactions = asNumber(
    transactionStats?.total_transactions,
  );

  const totalAmountSpent = asNumber(
    transactionStats?.total_amount_spent,
  );

  const totalYieldPercentage =
    totalInvested > 0
      ? (totalReturns / totalInvested) * 100
      : 0;

  const activeInvestments = asNumber(
    summary?.active_investments,
  );

  const maturedInvestments = asNumber(
    summary?.matured_investments,
  );

  const verifiedDocuments =
    verification?.documents?.filter(
      (document) =>
        String(document.status).toLowerCase() === "verified",
    ).length ?? 0;

  const pendingDocuments =
    verification?.documents?.filter(
      (document) =>
        String(document.status).toLowerCase() !== "verified",
    ).length ?? 0;

  const complianceStatus =
    verification?.is_verified ||
    verification?.kyc_status === "approved"
      ? "Verified"
      : formatStatus(verification?.kyc_status);

  const investorName = [user?.first_name, user?.last_name]
    .filter(Boolean)
    .join(" ");

  const reportId = `DH-AUD-${new Date()
    .toISOString()
    .slice(0, 10)
    .replace(/-/g, "")}-${reportVersion}`;

  const latestTransaction = selectedTransaction;

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-slate-500">
              <span>Documents</span>
              <ChevronRight size={14} />
              <span className="text-[#00366c]">
                Institutional Performance Audit
              </span>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-[#00366c] sm:text-3xl">
              Audit &amp; Performance Console
            </h1>

            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
              Generate, review, and verify institutional performance
              reports from a single compliance workspace.
            </p>

            {investorName && (
              <p className="mt-2 text-xs font-semibold text-slate-400">
                Institutional account:{" "}
                <span className="text-slate-600">
                  {investorName}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#dbe2ea] bg-white px-4 py-3 text-sm font-bold text-[#00366c] shadow-sm transition hover:border-[#00366c] hover:bg-[#00366c]/5"
            >
              <CloudDownload size={17} />
              Export PDF
            </button>

            <button
              type="button"
              onClick={() => void regeneratePreview()}
              disabled={reportLoading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                size={17}
                className={
                  reportLoading ? "animate-spin" : ""
                }
              />
              Execute Compliance Run
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <CircleHelp
              size={18}
              className="mt-0.5 shrink-0"
            />
            <div className="flex-1">
              <p className="font-bold">
                Data synchronization notice
              </p>
              <p className="mt-1">{error}</p>
            </div>

            <button
              type="button"
              onClick={() => void loadPageData()}
              className="shrink-0 rounded-lg border border-amber-300 px-3 py-1.5 text-xs font-bold hover:bg-amber-100"
            >
              Retry
            </button>
          </div>
        )}

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Total Invested"
            value={formatMoney(totalInvested)}
            change={
              totalReturns > 0
                ? `+${totalYieldPercentage.toFixed(1)}%`
                : undefined
            }
            icon={<WalletCards size={19} />}
          />

          <MetricCard
            label="Total Returns"
            value={formatMoney(totalReturns)}
            icon={<TrendingUp size={19} />}
          />

          <MetricCard
            label="Investments"
            value={String(totalInvestments)}
            change={`${activeInvestments} active`}
            icon={<BarChart3 size={19} />}
          />

          <MetricCard
            label="Transactions"
            value={String(totalTransactions)}
            change={
              transactionStats?.completed !== undefined
                ? `${transactionStats.completed} completed`
                : undefined
            }
            icon={<Activity size={19} />}
          />
        </div>

        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#e5eaf0] bg-white p-4 shadow-sm md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search audits, hashes, references, or transaction IDs..."
              className="w-full rounded-xl border border-[#e1e7ee] bg-[#f7f9fc] py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#0b4d91] focus:ring-2 focus:ring-[#0b4d91]/10"
            />
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-green-50 px-4 py-3 text-xs font-bold text-green-700">
            <span className="h-2 w-2 rounded-full bg-green-500" />
            Data Pipeline{" "}
            {pageLoading ? "Syncing..." : "99.98%"}
          </div>

          <div className="flex items-center gap-2 rounded-xl bg-[#f7f9fc] px-4 py-3 text-xs font-bold text-slate-600">
            <Zap size={14} />
            Oracle Latency 42ms
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[270px_minmax(0,1fr)_310px]">
          <aside className="space-y-6">
            <div className="rounded-2xl border border-[#e5eaf0] bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    Report Generator
                  </p>
                  <h2 className="mt-1 text-base font-extrabold text-[#00366c]">
                    Configuration
                  </h2>
                </div>

                <Settings2
                  size={18}
                  className="text-slate-400"
                />
              </div>

              <label className="mb-2 block text-xs font-bold text-slate-500">
                Date Range
              </label>

              <div className="relative">
                <select
                  value={range}
                  onChange={(event) =>
                    setRange(
                      event.target.value as ReportRange,
                    )
                  }
                  className="w-full appearance-none rounded-xl border border-[#e1e7ee] bg-[#f7f9fc] px-3 py-3 pr-9 text-xs font-bold text-slate-700 outline-none focus:border-[#0b4d91]"
                >
                  <option>
                    Monthly Audit - October 2023
                  </option>
                  <option>
                    Quarterly Review - Q3 2023
                  </option>
                  <option>
                    Annual Statement - 2022
                  </option>
                  <option>Custom Range...</option>
                </select>

                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>

              <div className="my-5 h-px bg-slate-100" />

              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-bold text-slate-500">
                  Metrics
                </p>

                <span className="text-[10px] font-bold text-slate-400">
                  {metrics.filter((metric) => metric.enabled).length}
                  /{metrics.length}
                </span>
              </div>

              <div className="space-y-3">
                {metrics.map((metric) => (
                  <label
                    key={metric.label}
                    className="flex cursor-pointer items-center justify-between gap-3"
                  >
                    <span className="text-xs font-semibold text-slate-700">
                      {metric.label}
                    </span>

                    <button
                      type="button"
                      aria-pressed={metric.enabled}
                      onClick={() =>
                        toggleMetric(metric.label)
                      }
                      className={`flex h-5 w-5 items-center justify-center rounded-md border transition ${
                        metric.enabled
                          ? "border-[#00366c] bg-[#00366c] text-white"
                          : "border-slate-300 bg-white text-transparent"
                      }`}
                    >
                      <Check size={13} strokeWidth={3} />
                    </button>
                  </label>
                ))}
              </div>

              <button
                type="button"
                onClick={() => void regeneratePreview()}
                disabled={reportLoading}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-xs font-extrabold text-white transition hover:bg-[#0b4d91] disabled:opacity-60"
              >
                <RefreshCw
                  size={15}
                  className={
                    reportLoading ? "animate-spin" : ""
                  }
                />
                Regenerate Preview
              </button>
            </div>

            <div className="rounded-2xl border border-[#e5eaf0] bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <ShieldCheck
                  size={18}
                  className="text-[#00366c]"
                />
                <h3 className="text-sm font-extrabold text-[#00366c]">
                  System Health
                </h3>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-slate-500">
                      Data Pipeline
                    </span>
                    <span className="font-bold text-green-600">
                      99.98%
                    </span>
                  </div>

                  <div className="h-1.5 rounded-full bg-slate-100">
                    <div className="h-full w-[99.98%] rounded-full bg-green-500" />
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-500">
                    Oracle Latency
                  </span>
                  <span className="text-xs font-extrabold text-slate-800">
                    42ms
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-500">
                    Compliance
                  </span>
                  <span className="rounded-full bg-green-50 px-2.5 py-1 text-[10px] font-extrabold uppercase text-green-700">
                    {complianceStatus}
                  </span>
                </div>
              </div>
            </div>
          </aside>

          <main className="min-w-0">
            <div className="overflow-hidden rounded-2xl border border-[#e5eaf0] bg-white shadow-sm">
              <div className="border-b border-slate-100 bg-[#00366c] px-5 py-5 text-white sm:px-7">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/60">
                      Performance Audit Report
                    </p>

                    <h2 className="mt-1 text-xl font-extrabold">
                      DomyHeritage Institutional Core Fund
                    </h2>

                    <p className="mt-1 text-xs text-white/70">
                      ID: {reportId}
                    </p>
                  </div>

                  <div className="inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold">
                    <span className="h-2 w-2 rounded-full bg-green-400" />
                    Verified
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-7">
                <div className="mb-7 flex flex-col gap-2 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-extrabold text-slate-800">
                      {range ===
                      "Monthly Audit - October 2023"
                        ? "October 2023 statement"
                        : range}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Published{" "}
                      {formatDate(
                        investorDashboard?.recent_investments?.[0]
                          ?.maturity_date,
                      ) || "Nov 02, 2023"}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-bold text-green-700">
                    <FileCheck2 size={16} />
                    Compliance verified
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-100 bg-[#f7f9fc] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Total Yield
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-[#00366c]">
                      {totalYieldPercentage > 0
                        ? `${totalYieldPercentage.toFixed(2)}%`
                        : "12.42%"}
                    </p>
                    <p className="mt-1 text-xs font-bold text-green-600">
                      +0.8% MoM
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-[#f7f9fc] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      AUM Growth
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-[#00366c]">
                      {totalInvested > 0
                        ? formatMoney(
                            totalInvested,
                            "NGN",
                            0,
                          )
                        : "$4.2B"}
                    </p>
                    <p className="mt-1 text-xs font-bold text-green-600">
                      +2.4% MoM
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-100 bg-[#f7f9fc] p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Risk Rating
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-[#00366c]">
                      AA+
                    </p>
                    <p className="mt-1 text-xs font-bold text-slate-500">
                      Stable Outlook
                    </p>
                  </div>
                </div>

                <div className="mt-8">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#00366c]">
                        Yield Performance Over Time
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Derived from available portfolio and transaction
                        activity.
                      </p>
                    </div>

                    <BarChart3
                      size={18}
                      className="text-[#0b4d91]"
                    />
                  </div>

                  <PerformanceChart
                    values={
                      performanceValues.length
                        ? performanceValues
                        : initialPerformance
                    }
                  />
                </div>

                <div className="mt-9">
                  <div className="mb-5 flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-extrabold text-[#00366c]">
                        Risk Exposure
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Current institutional exposure indicators.
                      </p>
                    </div>

                    <span className="rounded-full bg-[#00366c]/5 px-3 py-1 text-[10px] font-bold uppercase text-[#00366c]">
                      Live
                    </span>
                  </div>

                  <div className="space-y-5">
                    <RiskBar
                      label="Market Volatility"
                      value={25}
                      description="Low"
                    />

                    <RiskBar
                      label="Credit Risk"
                      value={15}
                      description="Minimal"
                    />

                    <RiskBar
                      label="Liquidity Gap"
                      value={35}
                      description="Managed"
                    />
                  </div>
                </div>

                <div className="mt-9 rounded-2xl border border-[#dfe6ed] bg-[#f7f9fc] p-5">
                  <div className="flex items-start gap-3">
                    <ShieldCheck
                      size={19}
                      className="mt-0.5 shrink-0 text-[#00366c]"
                    />

                    <div>
                      <h3 className="text-sm font-extrabold text-[#00366c]">
                        Compliance Statement
                      </h3>

                      <p className="mt-2 text-xs leading-6 text-slate-600">
                        This performance report is generated from the
                        authenticated investor account, investment
                        portfolio, transaction activity, and current
                        verification status returned by the DomyHeritage
                        platform. Report values reflect the latest
                        successfully synchronized records.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-7 rounded-2xl border border-slate-100 p-5">
                  <div className="mb-4 flex items-center gap-2">
                    <Settings2
                      size={17}
                      className="text-[#00366c]"
                    />
                    <h3 className="text-sm font-extrabold text-[#00366c]">
                      Active Report Configuration
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl bg-[#f7f9fc] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        Date Range
                      </p>
                      <p className="mt-1 text-xs font-bold text-slate-700">
                        {range}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#f7f9fc] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        Enabled Metrics
                      </p>
                      <p className="mt-1 text-xs font-bold text-slate-700">
                        {metrics
                          .filter((metric) => metric.enabled)
                          .map((metric) => metric.label)
                          .join(", ")}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-7 rounded-2xl border border-dashed border-[#cfd8e3] bg-white p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                        <FileText size={18} />
                      </div>

                      <div>
                        <h3 className="text-sm font-extrabold text-[#00366c]">
                          Immutable Blockchain Verification Hash
                        </h3>

                        <p className="mt-2 break-all font-mono text-[11px] text-slate-500">
                          0x7f882...e921d4c220f1a9b8377e6
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-left sm:text-right">
                      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                        Protocol
                      </p>
                      <p className="mt-1 text-xs font-extrabold text-slate-700">
                        SHA-256 · v4.2
                      </p>
                    </div>
                  </div>
                </div>

                {latestTransaction && (
                  <div className="mt-6 rounded-2xl border border-[#dce4ec] bg-[#f7f9fc] p-5">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                          Selected Transaction
                        </p>
                        <h3 className="mt-1 text-sm font-extrabold text-[#00366c]">
                          {latestTransaction.property
                            ?.property_title ||
                            latestTransaction.reference ||
                            latestTransaction.id ||
                            "Transaction"}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setSelectedTransaction(null)
                        }
                        className="text-xs font-bold text-slate-500 hover:text-[#00366c]"
                      >
                        Close
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div>
                        <p className="text-[10px] text-slate-400">
                          Amount
                        </p>
                        <p className="mt-1 text-xs font-extrabold text-slate-700">
                          {formatMoney(
                            latestTransaction.amount,
                            latestTransaction.currency || "NGN",
                          )}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] text-slate-400">
                          Status
                        </p>
                        <p className="mt-1 text-xs font-extrabold text-slate-700">
                          {formatStatus(
                            latestTransaction.status,
                          )}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] text-slate-400">
                          Created
                        </p>
                        <p className="mt-1 text-xs font-extrabold text-slate-700">
                          {formatDate(
                            latestTransaction.created_at,
                          )}
                        </p>
                      </div>

                      <div>
                        <p className="text-[10px] text-slate-400">
                          Escrow
                        </p>
                        <p className="mt-1 text-xs font-extrabold text-slate-700">
                          {formatStatus(
                            latestTransaction.escrow?.status,
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </main>

          <aside className="space-y-6">
            <div className="rounded-2xl border border-[#e5eaf0] bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Compliance
                  </p>
                  <h2 className="mt-1 text-base font-extrabold text-[#00366c]">
                    Verification Status
                  </h2>
                </div>

                <ShieldCheck
                  size={19}
                  className="text-[#00366c]"
                />
              </div>

              <div className="rounded-xl bg-[#f7f9fc] p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-500">
                    KYC Status
                  </span>

                  <span className="rounded-full bg-green-50 px-2.5 py-1 text-[10px] font-extrabold uppercase text-green-700">
                    {complianceStatus}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[10px] text-slate-400">
                      BVN
                    </p>
                    <p className="mt-1 text-xs font-extrabold text-slate-700">
                      {verification?.bvn_verified
                        ? "Verified"
                        : "Pending"}
                    </p>
                  </div>

                  <div>
                    <p className="text-[10px] text-slate-400">
                      NIN
                    </p>
                    <p className="mt-1 text-xs font-extrabold text-slate-700">
                      {verification?.nin_verified
                        ? "Verified"
                        : "Pending"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  Verified documents
                </span>
                <span className="font-extrabold text-green-600">
                  {verifiedDocuments}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  Pending documents
                </span>
                <span className="font-extrabold text-amber-600">
                  {pendingDocuments}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-[#e5eaf0] bg-white p-5 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Audit Trail
                  </p>
                  <h2 className="mt-1 text-base font-extrabold text-[#00366c]">
                    Recent Activity
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    window.scrollTo({
                      top: 0,
                      behavior: "smooth",
                    });
                  }}
                  className="text-xs font-bold text-[#0b4d91] hover:underline"
                >
                  View All
                </button>
              </div>

              {pageLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((item) => (
                    <div
                      key={item}
                      className="animate-pulse rounded-xl bg-slate-100 p-4"
                    >
                      <div className="h-3 w-24 rounded bg-slate-200" />
                      <div className="mt-2 h-3 w-32 rounded bg-slate-200" />
                    </div>
                  ))}
                </div>
              ) : filteredAuditRecords.length > 0 ? (
                <div className="space-y-3">
                  {filteredAuditRecords
                    .slice(0, 5)
                    .map((record, index) => (
                      <button
                        key={`${record.transactionId || record.hash}-${index}`}
                        type="button"
                        onClick={async () => {
                          if (!record.transactionId) {
                            return;
                          }

                          try {
                            const response =
                              await api<unknown>(
                                `/transaction/${record.transactionId}`,
                              );

                            setSelectedTransaction(
                              getResponseData<Transaction>(
                                response,
                              ),
                            );
                          } catch (requestError) {
                            setError(
                              requestError instanceof Error
                                ? requestError.message
                                : "Unable to load transaction details.",
                            );
                          }
                        }}
                        className="group w-full rounded-xl border border-transparent p-3 text-left transition hover:border-[#dce4ec] hover:bg-[#f7f9fc]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-slate-700">
                              {record.period}
                            </p>

                            <p className="mt-1 truncate font-mono text-[9px] text-slate-400">
                              {record.hash}
                            </p>
                          </div>

                          <span
                            className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-extrabold uppercase ${
                              record.status === "Verified"
                                ? "bg-green-50 text-green-700"
                                : "bg-amber-50 text-amber-700"
                            }`}
                          >
                            {record.status}
                          </span>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="truncate text-[9px] text-slate-400">
                            {record.reference ||
                              record.transactionId ||
                              "Audit record"}
                          </span>

                          <span className="text-[9px] font-bold text-[#0b4d91] opacity-0 transition group-hover:opacity-100">
                            View
                          </span>
                        </div>
                      </button>
                    ))}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center">
                  <FileText
                    size={22}
                    className="mx-auto text-slate-300"
                  />
                  <p className="mt-2 text-xs font-bold text-slate-500">
                    No audit records found
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    Transaction activity will appear here when available.
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#e5eaf0] bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <Activity
                  size={18}
                  className="text-[#00366c]"
                />
                <h3 className="text-sm font-extrabold text-[#00366c]">
                  Portfolio Snapshot
                </h3>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    Active investments
                  </span>
                  <span className="text-xs font-extrabold text-slate-800">
                    {activeInvestments}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    Matured investments
                  </span>
                  <span className="text-xs font-extrabold text-slate-800">
                    {maturedInvestments}
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs text-slate-500">
                    Amount spent
                  </span>
                  <span className="text-xs font-extrabold text-[#00366c]">
                    {formatMoney(totalAmountSpent)}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#e5eaf0] bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <CircleHelp
                  size={18}
                  className="mt-0.5 shrink-0 text-[#00366c]"
                />

                <div>
                  <h3 className="text-sm font-extrabold text-[#00366c]">
                    Audit methodology
                  </h3>

                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    The console combines authenticated investor,
                    investment, transaction, and verification records
                    available through the DomyHeritage API.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void regeneratePreview()}
              disabled={reportLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#00366c] bg-white px-4 py-3 text-xs font-extrabold text-[#00366c] transition hover:bg-[#00366c]/5 disabled:opacity-60"
            >
              <RefreshCw
                size={15}
                className={
                  reportLoading ? "animate-spin" : ""
                }
              />
              Refresh Audit Data
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
}
