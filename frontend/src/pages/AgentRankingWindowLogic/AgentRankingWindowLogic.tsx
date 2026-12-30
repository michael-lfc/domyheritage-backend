import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownToLine,
  Bell,
  CalendarDays,
  ChevronRight,
  CircleHelp,
  FileText,
  Home,
  Info,
  Menu,
  X,
} from "lucide-react";

import { api } from "../../services/api";

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
  profile_image?: string | null;
  profile_picture?: string | null;
};

type AgentDashboard = {
  role?: string;
  summary?: {
    total_listings?: number;
    approved_listings?: number;
    pending_listings?: number;
    total_views?: number;
    total_favorites?: number;
  };
  recent_listings?: Array<{
    id?: string;
    property_title?: string;
    status?: string;
    availability_status?: string;
    view_count?: number;
    city?: string;
    price?: string | number;
    images?: Array<{ url?: string; is_primary?: boolean }>;
  }>;
};

type Transaction = {
  id: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  type?: string;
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

type TransactionStats = {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  total_amount_spent?: number | string;
};

type MonthWindow = {
  month: string;
  amount: number;
  state: "expired" | "warning" | "active";
};

type ApiResponse = {
  success?: boolean;
  data?: unknown;
  meta?: unknown;
};

const navItems = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Investments", href: "/investment" },
  { label: "Properties", href: "/properties" },
  { label: "Transactions", href: "/transactions" },
  { label: "Documents", href: "/shared-documents" },
  { label: "Support", href: "/help" },
];

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(value);

const formatCompactCurrency = (value: number) => {
  if (value >= 1_000_000_000) {
    return `₦${(value / 1_000_000_000).toFixed(1)}B`;
  }

  if (value >= 1_000_000) {
    return `₦${(value / 1_000_000).toFixed(1)}M`;
  }

  if (value >= 1_000) {
    return `₦${(value / 1_000).toFixed(1)}K`;
  }

  return formatCurrency(value);
};

const parseAmount = (value?: string | number) => {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
};

const getDate = (value?: string) => {
  if (!value) return null;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
};

const getMonthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const getMonthLabel = (date: Date) =>
  date.toLocaleDateString("en-US", {
    month: "short",
  });

const getThreeMonthWindow = (
  transactions: Transaction[],
): MonthWindow[] => {
  const now = new Date();

  const months: Array<{
    key: string;
    label: string;
  }> = [];

  for (let offset = -2; offset <= 0; offset += 1) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() + offset,
      1,
    );

    months.push({
      key: getMonthKey(date),
      label: getMonthLabel(date),
    });
  }

  const totals = new Map<string, number>();

  transactions.forEach((transaction) => {
    const date = getDate(transaction.created_at);

    if (!date) return;

    const status = transaction.status?.toLowerCase();

    if (
      status === "failed" ||
      status === "refunded" ||
      status === "disputed"
    ) {
      return;
    }

    const key = getMonthKey(date);

    totals.set(
      key,
      (totals.get(key) ?? 0) + parseAmount(transaction.amount),
    );
  });

  return months.map((month, index) => ({
    month: month.label,
    amount: totals.get(month.key) ?? 0,
    state:
      index === 0
        ? "expired"
        : index === 1
          ? "warning"
          : "active",
  }));
};

const getInitials = (user?: UserProfile | null) => {
  const first = user?.first_name?.charAt(0) ?? "";
  const last = user?.last_name?.charAt(0) ?? "";

  return `${first}${last}`.trim() || "HM";
};

const getResponseData = <T,>(response: unknown): T => {
  if (
    response &&
    typeof response === "object" &&
    "data" in response
  ) {
    return (response as ApiResponse).data as T;
  }

  return response as T;
};

export default function AgentRankingWindowLogic() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [dashboard, setDashboard] =
    useState<AgentDashboard | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stats, setStats] = useState<TransactionStats | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadPageData = async () => {
      setLoading(true);
      setError("");

      try {
        const [
          userResponse,
          dashboardResponse,
          historyResponse,
          statsResponse,
        ] = await Promise.all([
          api("/user/fetch-user"),
          api("/dashboard/agent"),
          api("/transaction/my-history?limit=100&order=desc"),
          api("/transaction/stats/my-stat"),
        ]);

        if (!mounted) return;

        const userData =
          getResponseData<UserProfile>(userResponse);

        const dashboardData =
          getResponseData<AgentDashboard>(dashboardResponse);

        const historyData =
          getResponseData<
            Transaction[] | { data?: Transaction[] }
          >(historyResponse);

        const statsData =
          getResponseData<TransactionStats>(statsResponse);

        setUser(userData ?? null);
        setDashboard(dashboardData ?? null);
        setStats(statsData ?? null);

        if (Array.isArray(historyData)) {
          setTransactions(historyData);
        } else {
          setTransactions(historyData?.data ?? []);
        }
      } catch (requestError) {
        if (!mounted) return;

        const message =
          requestError instanceof Error
            ? requestError.message
            : "Unable to load ranking data.";

        setError(message);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void loadPageData();

    return () => {
      mounted = false;
    };
  }, []);

  const rollingMonths = useMemo(
    () => getThreeMonthWindow(transactions),
    [transactions],
  );

  const activeTotal = useMemo(
    () =>
      rollingMonths
        .filter(
          (month) =>
            month.state === "warning" ||
            month.state === "active",
        )
        .reduce(
          (total, month) => total + month.amount,
          0,
        ),
    [rollingMonths],
  );

  const completedVolume = useMemo(
    () =>
      transactions
        .filter(
          (transaction) =>
            transaction.status?.toLowerCase() === "completed",
        )
        .reduce(
          (total, transaction) =>
            total + parseAmount(transaction.amount),
          0,
        ),
    [transactions],
  );

  const rankingVolume =
    activeTotal > 0
      ? activeTotal
      : completedVolume > 0
        ? completedVolume
        : parseAmount(stats?.total_amount_spent);

  const platinumThreshold = 5_000_000;
  const goldThreshold = 4_000_000;
  const heritageThreshold = 2_500_000;

  const currentTier =
    rankingVolume >= platinumThreshold
      ? "Platinum"
      : rankingVolume >= goldThreshold
        ? "Gold"
        : rankingVolume >= heritageThreshold
          ? "Heritage"
          : "Standard";

  const progressToPlatinum = Math.min(
    (rankingVolume / platinumThreshold) * 100,
    100,
  );

  const amountToPlatinum = Math.max(
    platinumThreshold - rankingVolume,
    0,
  );

  const displayName =
    [user?.first_name, user?.last_name]
      .filter(Boolean)
      .join(" ") || "Heritage Member";

  const avatar =
    user?.avatar ||
    user?.profile_image ||
    user?.profile_picture ||
    "";

  const handleDownloadReport = () => {
    const lines = [
      "DOMYHERITAGE AGENT RANKING WINDOW REPORT",
      "",
      `Agent: ${displayName}`,
      `Tier: ${currentTier}`,
      `Rolling Volume: ${formatCurrency(rankingVolume)}`,
      `Progress to Platinum: ${progressToPlatinum.toFixed(1)}%`,
      `Amount to Platinum: ${formatCurrency(amountToPlatinum)}`,
      "",
      "ROLLING WINDOW",
      ...rollingMonths.map(
        (month) =>
          `${month.month}: ${formatCurrency(month.amount)} - ${month.state}`,
      ),
      "",
      "TRANSACTION SUMMARY",
      `Total Transactions: ${
        stats?.total_transactions ?? transactions.length
      }`,
      `Completed: ${stats?.completed ?? 0}`,
      `Pending: ${stats?.pending ?? 0}`,
      `In Escrow: ${stats?.in_escrow ?? 0}`,
      `Disputed: ${stats?.disputed ?? 0}`,
      `Refunded: ${stats?.refunded ?? 0}`,
      `Total Amount Spent: ${formatCurrency(
        parseAmount(stats?.total_amount_spent),
      )}`,
      "",
      "AGENT DASHBOARD",
      `Total Listings: ${
        dashboard?.summary?.total_listings ?? 0
      }`,
      `Approved Listings: ${
        dashboard?.summary?.approved_listings ?? 0
      }`,
      `Pending Listings: ${
        dashboard?.summary?.pending_listings ?? 0
      }`,
      `Total Views: ${dashboard?.summary?.total_views ?? 0}`,
      `Total Favorites: ${
        dashboard?.summary?.total_favorites ?? 0
      }`,
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download =
      "domyheritage-agent-ranking-window-report.txt";

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  };

  const tierDescription =
    currentTier === "Platinum"
      ? "You have reached the Platinum ranking threshold."
      : currentTier === "Gold"
        ? "Maintain your rolling volume to progress toward Platinum."
        : currentTier === "Heritage"
          ? "Build your eligible transaction volume to reach Gold."
          : "Complete eligible transactions to enter the Heritage ranking.";

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={22} />
            </button>

            <Link
              to="/dashboard"
              className="flex items-center gap-2 font-bold text-[#00366c]"
            >
              <Home size={21} />
              <span>DomyHeritage</span>
            </Link>
          </div>

          <div className="hidden items-center gap-5 lg:flex">
            <Link
              to="/notifications"
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell size={20} />
            </Link>

            <Link
              to="/profile"
              className="flex items-center gap-3"
            >
              {avatar ? (
                <img
                  src={avatar}
                  alt={displayName}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00366c] text-sm font-semibold text-white">
                  {getInitials(user)}
                </div>
              )}

              <div className="hidden text-left xl:block">
                <p className="text-sm font-semibold text-slate-900">
                  {displayName}
                </p>
                <p className="text-xs text-slate-500">
                  {user?.role || "Agent"}
                </p>
              </div>
            </Link>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation overlay"
          />

          <aside className="relative h-full w-[290px] max-w-[85vw] bg-white p-5 shadow-2xl">
            <div className="mb-8 flex items-center justify-between">
              <Link
                to="/dashboard"
                className="font-bold text-[#00366c]"
                onClick={() => setMobileMenuOpen(false)}
              >
                DomyHeritage
              </Link>

              <button
                type="button"
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
              >
                <X size={21} />
              </button>
            </div>

            <nav className="space-y-1">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  to={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block rounded-xl px-4 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-[#00366c]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      )}

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mb-6 flex items-center gap-2 text-sm text-slate-500">
          <Link
            to="/dashboard"
            className="hover:text-[#00366c]"
          >
            Dashboard
          </Link>

          <ChevronRight size={15} />

          <Link
            to="/investment"
            className="hover:text-[#00366c]"
          >
            Investment
          </Link>

          <ChevronRight size={15} />

          <span className="font-medium text-slate-800">
            Ranking Window
          </span>
        </div>

        {error && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-[#00366c]">
              Agent Performance
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Ranking Window Logic
            </h1>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
              Track your rolling eligible transaction volume and
              understand how your current ranking is calculated.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadReport}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91]"
          >
            <ArrowDownToLine size={18} />
            Download Report
          </button>
        </div>

        {loading ? (
          <div className="flex min-h-[420px] items-center justify-center rounded-[20px] border border-slate-200 bg-white">
            <div className="text-center">
              <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#00366c]" />

              <p className="text-sm font-medium text-slate-600">
                Preparing for DomyHeritage
              </p>
            </div>
          </div>
        ) : (
          <>
            <section className="grid gap-5 lg:grid-cols-[1.3fr_0.7fr]">
              <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="mb-3 flex items-center gap-2">
                      <span className="rounded-full bg-[#00366c]/10 px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#00366c]">
                        Current Tier
                      </span>

                      <span className="text-xs text-slate-500">
                        Rolling performance
                      </span>
                    </div>

                    <h2 className="text-3xl font-bold text-slate-950">
                      {currentTier} Rank
                    </h2>

                    <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
                      {tierDescription}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <CalendarDays
                      size={22}
                      className="text-[#00366c]"
                    />
                  </div>
                </div>

                <div className="mt-7 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-medium text-slate-500">
                      Active Window
                    </p>

                    <p className="mt-2 text-lg font-bold text-slate-900">
                      {rollingMonths
                        .filter(
                          (month) =>
                            month.state === "warning" ||
                            month.state === "active",
                        )
                        .map((month) => month.month)
                        .join(" – ") || "No active window"}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-medium text-slate-500">
                      Total Volume
                    </p>

                    <p className="mt-2 text-lg font-bold text-slate-900">
                      {formatCompactCurrency(rankingVolume)}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs font-medium text-slate-500">
                      To Platinum
                    </p>

                    <p className="mt-2 text-lg font-bold text-[#00366c]">
                      {amountToPlatinum > 0
                        ? `+${formatCompactCurrency(amountToPlatinum)}`
                        : "Reached"}
                    </p>
                  </div>
                </div>

                <div className="mt-6">
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-500">
                      Progress to Platinum
                    </span>

                    <span className="text-[#00366c]">
                      {progressToPlatinum.toFixed(0)}%
                    </span>
                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#00366c] transition-all"
                      style={{
                        width: `${progressToPlatinum}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Transaction Summary
                    </p>

                    <h2 className="mt-1 text-xl font-bold text-slate-950">
                      Your Activity
                    </h2>
                  </div>

                  <FileText
                    size={22}
                    className="text-[#00366c]"
                  />
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-500">
                      Total transactions
                    </span>

                    <span className="font-semibold text-slate-900">
                      {stats?.total_transactions ??
                        transactions.length}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-500">
                      Completed
                    </span>

                    <span className="font-semibold text-slate-900">
                      {stats?.completed ?? 0}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-500">
                      In escrow
                    </span>

                    <span className="font-semibold text-slate-900">
                      {stats?.in_escrow ?? 0}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-500">
                      Pending
                    </span>

                    <span className="font-semibold text-slate-900">
                      {stats?.pending ?? 0}
                    </span>
                  </div>

                  <div className="border-t border-slate-100 pt-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-500">
                        Total amount
                      </span>

                      <span className="font-bold text-[#00366c]">
                        {formatCompactCurrency(
                          parseAmount(
                            stats?.total_amount_spent,
                          ),
                        )}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section className="mt-6 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-950">
                    Rolling Window
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Your ranking uses eligible transaction volume
                    from the current rolling period.
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Info size={15} />
                  <span>
                    Updated from your transaction history
                  </span>
                </div>
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {rollingMonths.map((month) => (
                  <div
                    key={`${month.month}-${month.state}`}
                    className="rounded-2xl border border-slate-200 p-5"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-semibold text-slate-900">
                        {month.month}
                      </p>

                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${
                          month.state === "active"
                            ? "bg-emerald-50 text-emerald-700"
                            : month.state === "warning"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {month.state}
                      </span>
                    </div>

                    <p className="mt-5 text-2xl font-bold text-slate-950">
                      {formatCompactCurrency(month.amount)}
                    </p>

                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#00366c]"
                        style={{
                          width: `${Math.min(
                            (month.amount /
                              platinumThreshold) *
                              100,
                            100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-6 grid gap-6 lg:grid-cols-2">
              <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <div className="flex items-start gap-4">
                  <div className="rounded-xl bg-[#00366c]/10 p-3 text-[#00366c]">
                    <CircleHelp size={22} />
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-slate-950">
                      How the Rolling Logic Works
                    </h2>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      Transaction history is grouped by month and
                      eligible transaction volume is used to
                      calculate the current rolling performance.
                    </p>
                  </div>
                </div>

                <div className="mt-6 space-y-4">
                  <div className="flex gap-3">
                    <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#00366c]" />

                    <div>
                      <p className="font-semibold text-slate-900">
                        Eligible transactions
                      </p>

                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        Failed, disputed, and refunded transactions
                        are excluded from the rolling volume.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#00366c]" />

                    <div>
                      <p className="font-semibold text-slate-900">
                        Monthly grouping
                      </p>

                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        Transaction amounts are grouped using their
                        creation dates.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#00366c]" />

                    <div>
                      <p className="font-semibold text-slate-900">
                        Tier progression
                      </p>

                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        Current volume is compared with the
                        configured Heritage, Gold, and Platinum
                        thresholds.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Next Shift Forecast
                </p>

                <h2 className="mt-2 text-2xl font-bold text-slate-950">
                  {amountToPlatinum > 0
                    ? `${formatCompactCurrency(
                        amountToPlatinum,
                      )}+`
                    : "Platinum reached"}
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {amountToPlatinum > 0
                    ? "Additional eligible volume required to reach the next Platinum threshold."
                    : "Your current rolling volume has reached the Platinum threshold."}
                </p>

                <Link
                  to="/transactions"
                  className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:underline"
                >
                  Review transactions
                  <ChevronRight size={16} />
                </Link>

                <div className="mt-7 grid grid-cols-3 gap-3">
                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <p className="text-xs text-slate-500">
                      Heritage
                    </p>

                    <p className="mt-1 font-bold text-slate-900">
                      ₦2.5M
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <p className="text-xs text-slate-500">
                      Gold
                    </p>

                    <p className="mt-1 font-bold text-slate-900">
                      ₦4.0M
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-50 p-3 text-center">
                    <p className="text-xs text-slate-500">
                      Platinum
                    </p>

                    <p className="mt-1 font-bold text-[#00366c]">
                      ₦5.0M
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="mt-6 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-bold text-slate-950">
                    Agent Overview
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Current account and listing activity.
                  </p>
                </div>

                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[#00366c]"
                >
                  Open dashboard
                  <ChevronRight size={16} />
                </Link>
              </div>

              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">
                    Listings
                  </p>

                  <p className="mt-2 text-xl font-bold">
                    {dashboard?.summary?.total_listings ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">
                    Approved
                  </p>

                  <p className="mt-2 text-xl font-bold">
                    {dashboard?.summary?.approved_listings ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">
                    Pending
                  </p>

                  <p className="mt-2 text-xl font-bold">
                    {dashboard?.summary?.pending_listings ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">
                    Views
                  </p>

                  <p className="mt-2 text-xl font-bold">
                    {dashboard?.summary?.total_views ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">
                    Favorites
                  </p>

                  <p className="mt-2 text-xl font-bold">
                    {dashboard?.summary?.total_favorites ?? 0}
                  </p>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>
            © {new Date().getFullYear()} DomyHeritage
          </p>

          <div className="flex flex-wrap gap-4">
            <Link
              to="/transactions"
              className="hover:text-[#00366c]"
            >
              Transactions
            </Link>

            <Link
              to="/help"
              className="hover:text-[#00366c]"
            >
              Support
            </Link>

            <Link
              to="/notifications"
              className="hover:text-[#00366c]"
            >
              Notifications
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
