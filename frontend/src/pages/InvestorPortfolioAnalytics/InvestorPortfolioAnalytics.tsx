import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bot,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Download,
  FileText,
  Loader2,
  MapPin,
  MessageCircle,
  RefreshCw,
  Send,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import { api } from "../../services/api";

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
};

type InvestorRecentInvestment = {
  id?: string;
  shares?: number;
  amount?: string | number;
  status?: string;
  returns?: string | number | null;
  maturity_date?: string | null;
  property?: {
    property_title?: string;
    city?: string;
    state?: string;
    price_per_share?: string | number;
  };
};

type InvestorDashboard = {
  role?: string;
  summary?: {
    total_investments?: number;
    active_investments?: number;
    matured_investments?: number;
    total_invested?: string | number;
    total_returns?: string | number;
    recent_investments?: InvestorRecentInvestment[];
  };
};

type Investment = {
  id?: string;
  shares?: number;
  amount?: string | number;
  status?: string;
  returns?: string | number | null;
  maturity_date?: string | null;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price_per_share?: string | number;
  };
};

type InvestmentPortfolioResponse = {
  data?: Investment[];
  summary?: {
    total_investments?: number;
    total_invested?: string | number;
  };
};

type TransactionStats = {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  total_amount_spent?: string | number;
};

type Transaction = {
  id?: string;
  reference?: string;
  amount?: string | number;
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
    price?: string | number;
    images?: Array<{
      id?: string;
      url?: string;
      is_primary?: boolean;
    }>;
  };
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

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

const formatCurrency = (
  value: string | number | null | undefined,
): string => {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount)) {
    return "₦0";
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatNumber = (value: number | undefined): string => {
  return new Intl.NumberFormat("en-NG").format(Number(value ?? 0));
};

const formatDate = (value?: string | null): string => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const normalizeAmount = (
  value: string | number | null | undefined,
): number => {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
};

const getStatusLabel = (status?: string): string => {
  if (!status) {
    return "Unknown";
  }

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
};

const getStatusClass = (status?: string): string => {
  switch (status?.toLowerCase()) {
    case "active":
    case "completed":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";

    case "pending":
    case "in_escrow":
      return "bg-amber-50 text-amber-700 border-amber-200";

    case "disputed":
    case "failed":
    case "refunded":
      return "bg-red-50 text-red-700 border-red-200";

    default:
      return "bg-slate-50 text-slate-600 border-slate-200";
  }
};

export default function InvestorPortfolioAnalytics() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [dashboard, setDashboard] = useState<InvestorDashboard | null>(null);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const [question, setQuestion] = useState("");
  const [submittedQuestion, setSubmittedQuestion] = useState("");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadPortfolio = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const [
        userResponse,
        dashboardResponse,
        investmentsResponse,
        statsResponse,
        historyResponse,
      ] = await Promise.all([
        api<ApiEnvelope<UserProfile>>("/user/fetch-user"),
        api<ApiEnvelope<InvestorDashboard>>("/dashboard/investor"),
        api<ApiEnvelope<InvestmentPortfolioResponse>>(
          "/investment/my-investments",
        ),
        api<ApiEnvelope<TransactionStats>>(
          "/transaction/stats/my-stat",
        ),
        api<ApiEnvelope<TransactionHistoryResponse>>(
          "/transaction/my-history?page=1&limit=10&order=desc",
        ),
      ]);

      setUser(userResponse?.data ?? null);
      setDashboard(dashboardResponse?.data ?? null);

      setInvestments(
        investmentsResponse?.data?.data ??
          [],
      );

      setTransactionStats(
        statsResponse?.data ?? null,
      );

      setTransactions(
        historyResponse?.data?.data ??
          [],
      );
    } catch (requestError) {
      console.error(
        "Failed to load investor portfolio analytics:",
        requestError,
      );

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load your portfolio analytics.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadPortfolio();
  }, []);

  const summary = dashboard?.summary;

  const totalInvested = useMemo(() => {
    const dashboardValue = normalizeAmount(
      summary?.total_invested,
    );

    if (dashboardValue > 0) {
      return dashboardValue;
    }

    return normalizeAmount(
      investments.reduce(
        (total, investment) =>
          total + normalizeAmount(investment.amount),
        0,
      ),
    );
  }, [summary?.total_invested, investments]);

  const totalReturns = normalizeAmount(
    summary?.total_returns,
  );

  const totalInvestmentCount =
    summary?.total_investments ??
    investments.length;

  const activeInvestmentCount =
    summary?.active_investments ??
    investments.filter(
      (investment) =>
        investment.status?.toLowerCase() === "active",
    ).length;

  const maturedInvestmentCount =
    summary?.matured_investments ??
    investments.filter(
      (investment) =>
        investment.status?.toLowerCase() === "matured",
    ).length;

  const totalTransactions =
    transactionStats?.total_transactions ??
    transactions.length;

  const completedTransactions =
    transactionStats?.completed ?? 0;

  const pendingTransactions =
    transactionStats?.pending ?? 0;

  const escrowTransactions =
    transactionStats?.in_escrow ?? 0;

  const totalAmountSpent = normalizeAmount(
    transactionStats?.total_amount_spent,
  );

  const displayInvestments = useMemo(() => {
    if (investments.length > 0) {
      return investments;
    }

    return (
      summary?.recent_investments?.map(
        (investment) => ({
          id: investment.id,
          shares: investment.shares,
          amount: investment.amount,
          status: investment.status,
          returns: investment.returns,
          maturity_date: investment.maturity_date,
          property: {
            property_title:
              investment.property?.property_title,
            city: investment.property?.city,
            state: investment.property?.state,
            price_per_share:
              investment.property?.price_per_share,
          },
        }),
      ) ?? []
    );
  }, [investments, summary?.recent_investments]);

  const marketDistribution = useMemo(() => {
    const totals = new Map<string, number>();

    displayInvestments.forEach((investment) => {
      const city =
        investment.property?.city?.trim() ||
        "Other";

      const amount = normalizeAmount(
        investment.amount,
      );

      totals.set(
        city,
        (totals.get(city) ?? 0) + amount,
      );
    });

    const total = Array.from(totals.values()).reduce(
      (sum, amount) => sum + amount,
      0,
    );

    return Array.from(totals.entries())
      .map(([city, amount]) => ({
        city,
        amount,
        percentage:
          total > 0
            ? Math.round((amount / total) * 100)
            : 0,
      }))
      .sort(
        (a, b) => b.amount - a.amount,
      )
      .slice(0, 5);
  }, [displayInvestments]);

  const latestInvestments = useMemo(
    () =>
      [...displayInvestments]
        .sort((a, b) => {
          const first = a.maturity_date
            ? new Date(a.maturity_date).getTime()
            : Number.MAX_SAFE_INTEGER;

          const second = b.maturity_date
            ? new Date(b.maturity_date).getTime()
            : Number.MAX_SAFE_INTEGER;

          return first - second;
        })
        .slice(0, 5),
    [displayInvestments],
  );

  const portfolioActivity = useMemo(() => {
    return transactions.slice(0, 5);
  }, [transactions]);

  const handleQuestionSubmit = (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    const trimmedQuestion = question.trim();

    if (!trimmedQuestion) {
      return;
    }

    setSubmittedQuestion(trimmedQuestion);
    setQuestion("");
  };

  const downloadBriefing = () => {
    const lines = [
      "DOMYHERITAGE INVESTOR PORTFOLIO BRIEFING",
      "",
      `Investor: ${
        [user?.first_name, user?.last_name]
          .filter(Boolean)
          .join(" ") || "Heritage Member"
      }`,
      `Generated: ${new Date().toLocaleString("en-NG")}`,
      "",
      "PORTFOLIO SUMMARY",
      `Total investments: ${totalInvestmentCount}`,
      `Active investments: ${activeInvestmentCount}`,
      `Matured investments: ${maturedInvestmentCount}`,
      `Total invested: ${formatCurrency(totalInvested)}`,
      `Total returns: ${formatCurrency(totalReturns)}`,
      "",
      "TRANSACTION SUMMARY",
      `Total transactions: ${totalTransactions}`,
      `Completed: ${completedTransactions}`,
      `Pending: ${pendingTransactions}`,
      `In escrow: ${escrowTransactions}`,
      `Total amount spent: ${formatCurrency(totalAmountSpent)}`,
      "",
      "PORTFOLIO HOLDINGS",
      ...latestInvestments.map(
        (investment, index) =>
          `${index + 1}. ${
            investment.property?.property_title ||
            "Investment"
          } | ${
            investment.property?.city ||
            "—"
          } | ${
            formatCurrency(investment.amount)
          } | ${
            getStatusLabel(investment.status)
          }`,
      ),
    ];

    const blob = new Blob(
      [lines.join("\n")],
      {
        type: "text/plain;charset=utf-8",
      },
    );

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "domyheritage-investor-portfolio-briefing.txt";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  };

  const firstName =
    user?.first_name?.trim() || "Heritage Member";

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1280px]">
          <div className="flex min-h-[60vh] items-center justify-center">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00366c] text-white shadow-lg">
                <Loader2 className="h-7 w-7 animate-spin" />
              </div>

              <div>
                <p className="text-lg font-semibold text-[#00366c]">
                  Preparing for DomyHeritage
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Loading your investor portfolio analytics...
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1280px] space-y-6">
        {error && (
          <div className="flex flex-col gap-4 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-full bg-red-100 p-2 text-red-600">
                <RefreshCw className="h-4 w-4" />
              </div>

              <div>
                <p className="font-semibold text-red-800">
                  Portfolio data could not be loaded
                </p>
                <p className="mt-1 text-sm text-red-700">
                  {error}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadPortfolio(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          </div>
        )}

        <section className="overflow-hidden rounded-[20px] bg-[#00366c] p-6 text-white shadow-sm sm:p-8">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90">
                <BriefcaseBusiness className="h-3.5 w-3.5" />
                Investor Portfolio Analytics
              </div>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                Good morning, {firstName}
              </h1>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-100 sm:text-base">
                Your DomyHeritage portfolio at a glance, including
                investments, returns, transactions and current
                portfolio activity.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void loadPortfolio(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-4 w-4 ${
                    refreshing
                      ? "animate-spin"
                      : ""
                  }`}
                />
                Refresh
              </button>

              <button
                type="button"
                onClick={downloadBriefing}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-blue-50"
              >
                <Download className="h-4 w-4" />
                Download Briefing
              </button>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="rounded-xl bg-blue-50 p-3 text-[#00366c]">
                <BriefcaseBusiness className="h-5 w-5" />
              </div>

              <span className="text-xs font-semibold text-slate-400">
                PORTFOLIO
              </span>
            </div>

            <p className="mt-5 text-2xl font-bold text-[#00366c]">
              {formatNumber(totalInvestmentCount)}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Total investments
            </p>
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
                <CircleDollarSign className="h-5 w-5" />
              </div>

              <span className="text-xs font-semibold text-slate-400">
                INVESTED
              </span>
            </div>

            <p className="mt-5 text-2xl font-bold text-[#00366c]">
              {formatCurrency(totalInvested)}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Total invested
            </p>
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="rounded-xl bg-amber-50 p-3 text-amber-700">
                <TrendingUp className="h-5 w-5" />
              </div>

              <span className="text-xs font-semibold text-slate-400">
                RETURNS
              </span>
            </div>

            <p className="mt-5 text-2xl font-bold text-[#00366c]">
              {formatCurrency(totalReturns)}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Total returns
            </p>
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="rounded-xl bg-violet-50 p-3 text-violet-700">
                <WalletCards className="h-5 w-5" />
              </div>

              <span className="text-xs font-semibold text-slate-400">
                ACTIVITY
              </span>
            </div>

            <p className="mt-5 text-2xl font-bold text-[#00366c]">
              {formatNumber(totalTransactions)}
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Total transactions
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-[#00366c]">
                  Portfolio allocation
                </p>

                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  Investment distribution
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Distribution calculated from your current
                  investment holdings.
                </p>
              </div>

              <BarChart3 className="h-6 w-6 text-[#00366c]" />
            </div>

            {marketDistribution.length > 0 ? (
              <div className="mt-7 space-y-5">
                {marketDistribution.map(
                  (market) => (
                    <div
                      key={market.city}
                      className="space-y-2"
                    >
                      <div className="flex items-center justify-between gap-4 text-sm">
                        <div className="flex min-w-0 items-center gap-2">
                          <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                          <span className="truncate font-semibold text-slate-700">
                            {market.city}
                          </span>
                        </div>

                        <span className="font-bold text-[#00366c]">
                          {market.percentage}%
                        </span>
                      </div>

                      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#00366c] transition-all"
                          style={{
                            width: `${Math.min(
                              market.percentage,
                              100,
                            )}%`,
                          }}
                        />
                      </div>

                      <p className="text-xs text-slate-400">
                        {formatCurrency(market.amount)}
                      </p>
                    </div>
                  ),
                )}
              </div>
            ) : (
              <div className="mt-8 rounded-2xl border border-dashed border-slate-200 p-8 text-center">
                <BarChart3 className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-3 font-semibold text-slate-700">
                  No portfolio allocation data yet
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Your investment distribution will appear here
                  once investments are available.
                </p>
              </div>
            )}
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-semibold text-[#00366c]">
              Portfolio status
            </p>

            <h2 className="mt-1 text-xl font-bold text-slate-900">
              Investment activity
            </h2>

            <div className="mt-6 space-y-4">
              <div className="flex items-center justify-between rounded-2xl bg-emerald-50 p-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span className="text-sm font-medium text-slate-700">
                    Active
                  </span>
                </div>

                <span className="font-bold text-emerald-700">
                  {formatNumber(activeInvestmentCount)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-slate-50 p-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-slate-500" />
                  <span className="text-sm font-medium text-slate-700">
                    Matured
                  </span>
                </div>

                <span className="font-bold text-slate-700">
                  {formatNumber(maturedInvestmentCount)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-amber-50 p-4">
                <div className="flex items-center gap-3">
                  <WalletCards className="h-5 w-5 text-amber-600" />
                  <span className="text-sm font-medium text-slate-700">
                    In escrow
                  </span>
                </div>

                <span className="font-bold text-amber-700">
                  {formatNumber(escrowTransactions)}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-blue-50 p-4">
                <div className="flex items-center gap-3">
                  <TrendingUp className="h-5 w-5 text-[#00366c]" />
                  <span className="text-sm font-medium text-slate-700">
                    Completed transactions
                  </span>
                </div>

                <span className="font-bold text-[#00366c]">
                  {formatNumber(completedTransactions)}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-[#00366c]">
                Current holdings
              </p>

              <h2 className="mt-1 text-xl font-bold text-slate-900">
                Your investment portfolio
              </h2>
            </div>

            <Link
              to="/investment-opportunities"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] transition hover:text-[#0b4d91]"
            >
              View Strategy
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {latestInvestments.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-left">
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Property
                    </th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Location
                    </th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Shares
                    </th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Amount
                    </th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Status
                    </th>
                    <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Maturity
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {latestInvestments.map(
                    (investment, index) => (
                      <tr
                        key={
                          investment.id ||
                          `investment-${index}`
                        }
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="px-3 py-4">
                          <p className="font-semibold text-slate-800">
                            {investment.property
                              ?.property_title ||
                              "Investment"}
                          </p>
                        </td>

                        <td className="px-3 py-4 text-sm text-slate-500">
                          {
                            investment.property
                              ?.city
                          }
                          {investment.property?.state
                            ? `, ${investment.property.state}`
                            : ""}
                        </td>

                        <td className="px-3 py-4 text-sm font-semibold text-slate-700">
                          {formatNumber(
                            investment.shares,
                          )}
                        </td>

                        <td className="px-3 py-4 text-sm font-semibold text-[#00366c]">
                          {formatCurrency(
                            investment.amount,
                          )}
                        </td>

                        <td className="px-3 py-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${getStatusClass(
                              investment.status,
                            )}`}
                          >
                            {getStatusLabel(
                              investment.status,
                            )}
                          </span>
                        </td>

                        <td className="px-3 py-4 text-sm text-slate-500">
                          {formatDate(
                            investment.maturity_date,
                          )}
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-200 p-8 text-center">
              <BriefcaseBusiness className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 font-semibold text-slate-700">
                No investments found
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Your investment holdings will appear here.
              </p>
            </div>
          )}
        </section>

        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#00366c]">
                  Transaction analytics
                </p>

                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  Recent activity
                </h2>
              </div>

              <CircleDollarSign className="h-6 w-6 text-[#00366c]" />
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">
                  Total spent
                </p>
                <p className="mt-2 text-lg font-bold text-[#00366c]">
                  {formatCurrency(totalAmountSpent)}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">
                  Pending
                </p>
                <p className="mt-2 text-lg font-bold text-[#00366c]">
                  {formatNumber(pendingTransactions)}
                </p>
              </div>
            </div>

            {portfolioActivity.length > 0 ? (
              <div className="mt-5 space-y-3">
                {portfolioActivity.map(
                  (transaction, index) => (
                    <div
                      key={
                        transaction.id ||
                        transaction.reference ||
                        `transaction-${index}`
                      }
                      className="flex items-center justify-between gap-4 rounded-2xl border border-slate-100 p-4"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {transaction.property
                            ?.property_title ||
                            transaction.type ||
                            "Transaction"}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {transaction.reference ||
                            "No reference"}{" "}
                          ·{" "}
                          {formatDate(
                            transaction.created_at,
                          )}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-[#00366c]">
                          {formatCurrency(
                            transaction.amount,
                          )}
                        </p>

                        <span
                          className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getStatusClass(
                            transaction.status,
                          )}`}
                        >
                          {getStatusLabel(
                            transaction.status,
                          )}
                        </span>
                      </div>
                    </div>
                  ),
                )}
              </div>
            ) : (
              <div className="mt-5 rounded-2xl border border-dashed border-slate-200 p-6 text-center">
                <WalletCards className="mx-auto h-7 w-7 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-600">
                  No recent transactions
                </p>
              </div>
            )}
          </div>

          <div className="rounded-[20px] bg-[#00366c] p-6 text-white shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-blue-100">
                  <Bot className="h-3.5 w-3.5" />
                  Heritage AI
                </div>

                <h2 className="mt-4 text-2xl font-bold">
                  Ask about your portfolio
                </h2>

                <p className="mt-2 text-sm leading-6 text-blue-100">
                  Ask a portfolio question and keep it attached to
                  this analytics session.
                </p>
              </div>

              <MessageCircle className="h-7 w-7 text-blue-200" />
            </div>

            <form
              onSubmit={handleQuestionSubmit}
              className="mt-6"
            >
              <div className="rounded-2xl bg-white p-2">
                <div className="flex items-center gap-2">
                  <input
                    value={question}
                    onChange={(event) =>
                      setQuestion(event.target.value)
                    }
                    placeholder="Ask about your investments..."
                    className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400"
                  />

                  <button
                    type="submit"
                    disabled={!question.trim()}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#00366c] text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Submit portfolio question"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </form>

            {submittedQuestion && (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/10 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-200">
                  Captured question
                </p>

                <p className="mt-2 text-sm font-medium text-white">
                  {submittedQuestion}
                </p>

                <p className="mt-2 text-xs leading-5 text-blue-200">
                  A dedicated AI backend endpoint was not included
                  in the supplied API documentation, so this question
                  is kept locally rather than sending it to an
                  invented endpoint.
                </p>
              </div>
            )}

            <div className="mt-6 flex items-center gap-2 text-xs text-blue-200">
              <CheckCircle2 className="h-4 w-4" />
              Portfolio data is loaded from your authenticated
              investor APIs.
            </div>
          </div>
        </section>

        <section className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="rounded-xl bg-blue-50 p-3 text-[#00366c]">
                <FileText className="h-5 w-5" />
              </div>

              <div>
                <h2 className="font-bold text-slate-900">
                  Portfolio briefing
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Download a local briefing generated from your
                  current portfolio and transaction data.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={downloadBriefing}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-[#00366c] hover:text-[#00366c]"
              >
                <Download className="h-4 w-4" />
                Download Briefing
              </button>

              <Link
                to="/investor-portfolio"
                className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
              >
                Full Report
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
