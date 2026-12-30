import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  Crown,
  Gift,
  Home,
  Lock,
  Menu,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Users,
  Wallet,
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
};

type Investment = {
  id?: string;
  shares?: number;
  amount?: string | number;
  status?: string;
  returns?: string | number | null;
  maturity_date?: string | null;
  property?: {
    property_title?: string;
    city?: string;
    price_per_share?: string | number;
  };
};

type InvestmentResponse = {
  success?: boolean;
  data?: {
    data?: Investment[];
    summary?: {
      total_investments?: number;
      total_invested?: string | number;
    };
  };
};

type Transaction = {
  id?: string;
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
  escrow?: {
    id?: string;
    transaction_id?: string;
    status?: string;
    created_at?: string;
    released_at?: string | null;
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

type TransactionStats = {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  total_amount_spent?: string | number;
};

type ApiError = Error & {
  status?: number;
  data?: unknown;
};

type Reward = {
  title: string;
  description: string;
  points: string;
  tier: string;
  locked?: boolean;
  icon: "fee" | "access" | "retreat";
};

const rewards: Reward[] = [
  {
    title: "Reduced Management Fee",
    description: "Waive 50% of annual fees on your next allocation.",
    points: "5,000 pts",
    tier: "Gold Exclusive",
    icon: "fee",
  },
  {
    title: "Early Access: Prime Assets",
    description: "Get a 48-hour priority window on Tier 1 listings.",
    points: "3,500 pts",
    tier: "Gold Exclusive",
    icon: "access",
  },
  {
    title: "Annual Institutional Retreat",
    description: "All-inclusive summit experience for top-tier investors.",
    points: "15,000 pts",
    tier: "Platinum",
    icon: "retreat",
    locked: true,
  },
];

function RewardArtwork({ icon }: { icon: Reward["icon"] }) {
  if (icon === "fee") {
    return (
      <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-[#dcecff] via-[#f5f8fc] to-[#c5d8ee]">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#0b4d91]/10" />
        <div className="absolute bottom-5 left-5 h-28 w-28 rounded-2xl bg-white/80 shadow-lg backdrop-blur-sm" />
        <div className="absolute bottom-10 left-10 h-16 w-16 rounded-xl bg-[#0b4d91] shadow-xl">
          <div className="flex h-full items-center justify-center text-white">
            <ShieldCheck size={34} />
          </div>
        </div>
        <div className="absolute right-10 top-10 h-24 w-24 rounded-full border-8 border-[#d4a017]/40" />
      </div>
    );
  }

  if (icon === "access") {
    return (
      <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-[#071b33] via-[#0b4d91] to-[#183d68]">
        <div className="absolute -right-12 top-5 h-44 w-44 rounded-full bg-[#d4a017]/20 blur-2xl" />
        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-black/40 to-transparent" />
        <div className="absolute left-8 top-8 rounded-xl border border-white/20 bg-white/10 p-5 backdrop-blur-md">
          <Crown className="text-[#f6c453]" size={42} />
        </div>
        <div className="absolute bottom-7 right-7 rounded-lg border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold tracking-widest text-white backdrop-blur-md">
          PRIME ACCESS
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-gradient-to-br from-[#eaf1f8] via-[#cbdced] to-[#7798ba]">
      <div className="absolute left-1/2 top-1/2 h-28 w-44 -translate-x-1/2 -translate-y-1/2 rotate-6 rounded-[50%] bg-white/80 shadow-2xl" />
      <div className="absolute left-1/2 top-1/2 h-20 w-36 -translate-x-1/2 -translate-y-1/2 rotate-6 rounded-[50%] bg-[#0b4d91]/80" />
      <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-[#071b33]/30 to-transparent" />
      <Sparkles className="absolute right-8 top-8 text-[#d4a017]" size={38} />
    </div>
  );
}

function formatMoney(
  value: string | number | null | undefined,
  currency = "NGN",
) {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount)) {
    return currency === "NGN" ? "₦0" : "$0";
  }

  if (currency === "NGN") {
    return `₦${amount.toLocaleString("en-NG", {
      maximumFractionDigits: 0,
    })}`;
  }

  return `$${amount.toLocaleString("en-US", {
    maximumFractionDigits: 0,
  })}`;
}

function formatDate(value?: string | null) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function InvestorRewardsReferrals() {
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [investmentSummary, setInvestmentSummary] = useState<{
    total_investments: number;
    total_invested: number;
  }>({
    total_investments: 0,
    total_invested: 0,
  });

  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);

  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const referralLink = "https://domyheritage.com/invite/ref-elG8x9a";

  const loadData = async (showRefresh = false) => {
    try {
      setError("");

      if (showRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const [userResult, investmentsResult, statsResult, historyResult] =
        await Promise.all([
          api<{
            success?: boolean;
            data?: UserProfile;
          }>("/user/fetch-user"),

          api<InvestmentResponse>("/investment/my-investments"),

          api<TransactionStats>("/transaction/stats/my-stat"),

          api<TransactionHistoryResponse>(
            "/transaction/my-history?page=1&limit=10&order=desc",
          ),
        ]);

      setUser(userResult?.data ?? null);

      const investmentData = investmentsResult?.data?.data ?? [];

      setInvestments(investmentData);

      setInvestmentSummary({
        total_investments:
          investmentsResult?.data?.summary?.total_investments ??
          investmentData.length,
        total_invested: Number(
          investmentsResult?.data?.summary?.total_invested ?? 0,
        ),
      });

      setTransactionStats(statsResult ?? null);
      setTransactions(historyResult?.data ?? []);
    } catch (err) {
      const apiError = err as ApiError;

      setError(
        apiError.message ||
          "Unable to load your rewards and investment information.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const copyReferral = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const displayName = useMemo(() => {
    if (!user) return "Investor";

    const name = [user.first_name, user.last_name]
      .filter(Boolean)
      .join(" ")
      .trim();

    return name || "Investor";
  }, [user]);

  const totalReturns = useMemo(() => {
    return investments.reduce((total, investment) => {
      return total + Number(investment.returns ?? 0);
    }, 0);
  }, [investments]);

  const escrowAmount = useMemo(() => {
    return transactions
      .filter(
        (transaction) =>
          transaction.status === "in_escrow" ||
          transaction.escrow?.status === "held",
      )
      .reduce((total, transaction) => {
        return total + Number(transaction.amount ?? 0);
      }, 0);
  }, [transactions]);

  const completedTransactions = transactionStats?.completed ?? 0;

  const latestTransactions = useMemo(
    () => transactions.slice(0, 3),
    [transactions],
  );

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-24 text-[#191c1e]">
      {/* Top App Bar */}
      <header className="sticky top-0 z-50 w-full border-b border-[#c2c6d2] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between px-5 md:px-12">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMenuOpen((value) => !value)}
            className="rounded-full p-2 text-[#00366c] transition hover:bg-[#e6e8eb]"
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <Link
            to="/dashboard"
            className="flex items-center gap-2"
            aria-label="DomyHeritage Dashboard"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#00366c] text-white">
              <Home size={17} />
            </div>

            <span className="text-lg font-bold tracking-tight text-[#00366c]">
              DOMYHERITAGE
            </span>
          </Link>

          <Link
            to="/profile"
            aria-label="View profile"
            className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[#c2c6d2] bg-[#eef2f7] text-sm font-bold text-[#00366c] transition hover:border-[#0b4d91]"
          >
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              <span>
                {user?.first_name?.charAt(0)?.toUpperCase() ?? "D"}
                {user?.last_name?.charAt(0)?.toUpperCase() ?? "P"}
              </span>
            )}
          </Link>
        </div>

        {menuOpen && (
          <div className="border-t border-[#e0e3e6] bg-white px-5 py-4 md:hidden">
            <div className="flex flex-col gap-1">
              <Link
                to="/dashboard"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-[#424751] hover:bg-[#f2f4f7]"
              >
                Dashboard
              </Link>

              <Link
                to="/investment"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-[#424751] hover:bg-[#f2f4f7]"
              >
                Investments
              </Link>

              <Link
                to="/wallet"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-[#424751] hover:bg-[#f2f4f7]"
              >
                Wallet
              </Link>

              <Link
                to="/investor-rewards-referrals"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg bg-[#eaf2fc] px-3 py-3 text-sm font-semibold text-[#00366c]"
              >
                Rewards & Referrals
              </Link>

              <Link
                to="/profile"
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-[#424751] hover:bg-[#f2f4f7]"
              >
                Profile
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-[1280px] flex-col gap-8 px-5 py-8 md:gap-10 md:px-12 md:py-10">
        {/* Error */}
        {error && (
          <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>

            <button
              type="button"
              onClick={() => void loadData(true)}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 font-semibold text-[#00366c] shadow-sm"
            >
              <RefreshCw size={15} />
              Retry
            </button>
          </div>
        )}

        {/* Hero / Tier */}
        <section>
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#00366c] md:text-[32px] md:leading-10">
                Rewards & Referrals
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#424751] md:text-base">
                {loading
                  ? "Loading your investor rewards and portfolio activity..."
                  : `Welcome back, ${displayName}. Maximize your returns through our institutional-grade loyalty program.`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadData(true)}
              disabled={refreshing}
              className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#c2c6d2] bg-white px-4 py-2 text-sm font-semibold text-[#00366c] transition hover:bg-[#f2f4f7] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                size={15}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh
            </button>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-[#e0e3e6] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:p-6">
            <div className="absolute -right-10 -top-12 opacity-[0.07]">
              <Crown size={170} className="fill-[#d4a017] text-[#d4a017]" />
            </div>

            <div className="relative z-10 flex flex-col justify-between gap-7 md:flex-row md:items-center">
              <div>
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#f6e09e] bg-[#fff9e6] px-3 py-1">
                  <Star size={14} className="fill-[#d4a017] text-[#d4a017]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#795900]">
                    Gold Tier
                  </span>
                </div>

                <h2 className="text-xl font-semibold text-[#191c1e] md:text-2xl">
                  Elite Investor Status
                </h2>

                <p className="mt-1 text-sm text-[#424751] md:text-base">
                  You are 1,200 points away from Platinum.
                </p>
              </div>

              <div className="w-full md:max-w-sm">
                <div className="mb-2 flex justify-between text-xs font-semibold text-[#424751]">
                  <span>Gold</span>
                  <span>Platinum</span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-[#e6e8eb]">
                  <div
                    className="h-full rounded-full bg-[#d4a017]"
                    style={{ width: "70%" }}
                  />
                </div>

                <p className="mt-2 text-right text-xs text-[#424751]">
                  8,800 / 10,000 pts
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Referral Card */}
        <section>
          <div className="flex flex-col gap-7 rounded-2xl border border-[#e0e3e6] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:flex-row md:p-8">
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex items-center gap-2">
                <Gift className="text-[#0b4d91]" size={21} />

                <h3 className="text-xl font-semibold text-[#191c1e]">
                  Invite & Earn
                </h3>
              </div>

              <p className="mb-6 max-w-2xl text-sm leading-6 text-[#424751] md:text-base">
                Invite qualified investors to the platform. Earn 0.5%
                commission on their first successfully funded asset
                allocation.
              </p>

              <div className="flex flex-col gap-2 rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-1.5 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1 truncate px-3 py-2 text-sm text-[#191c1e]">
                  {referralLink}
                </div>

                <button
                  type="button"
                  onClick={copyReferral}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0b4d91] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#00366c]"
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>

            <div className="flex min-h-36 w-full flex-col items-center justify-center rounded-xl bg-[#f2f4f7] p-6 text-center md:w-64">
              <Users className="mb-3 text-[#0b4d91]" size={32} />

              <div className="text-3xl font-bold text-[#00366c]">3</div>

              <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#424751]">
                Active Referrals
              </p>
            </div>
          </div>
        </section>

        {/* Portfolio Analytics */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#e0e3e6] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)]">
            <p className="text-xs font-bold uppercase tracking-wider text-[#424751]">
              Total Investments
            </p>

            <p className="mt-2 text-2xl font-bold text-[#00366c]">
              {loading ? "—" : investmentSummary.total_investments}
            </p>

            <p className="mt-1 text-xs text-[#737782]">
              From your investment portfolio
            </p>
          </div>

          <div className="rounded-2xl border border-[#e0e3e6] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)]">
            <p className="text-xs font-bold uppercase tracking-wider text-[#424751]">
              Total Invested
            </p>

            <p className="mt-2 text-2xl font-bold text-[#00366c]">
              {loading
                ? "—"
                : formatMoney(investmentSummary.total_invested)}
            </p>

            <p className="mt-1 text-xs text-[#737782]">
              Capital allocated through DomyHeritage
            </p>
          </div>

          <div className="rounded-2xl border border-[#e0e3e6] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)]">
            <p className="text-xs font-bold uppercase tracking-wider text-[#424751]">
              Portfolio Returns
            </p>

            <p className="mt-2 text-2xl font-bold text-green-600">
              {loading ? "—" : formatMoney(totalReturns)}
            </p>

            <p className="mt-1 text-xs text-[#737782]">
              Recorded investment returns
            </p>
          </div>

          <div className="rounded-2xl border border-[#e0e3e6] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)]">
            <p className="text-xs font-bold uppercase tracking-wider text-[#424751]">
              Transactions
            </p>

            <p className="mt-2 text-2xl font-bold text-[#00366c]">
              {loading ? "—" : transactionStats?.total_transactions ?? 0}
            </p>

            <p className="mt-1 text-xs text-[#737782]">
              {completedTransactions} completed
            </p>
          </div>
        </section>

        {/* Earnings Bento */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="flex min-h-[280px] flex-col justify-between rounded-2xl border border-[#e0e3e6] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:col-span-2 md:p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#424751]">
                Investment Activity
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-3">
                <span className="text-3xl font-bold tracking-tight text-[#00366c] md:text-4xl">
                  {loading
                    ? "—"
                    : formatMoney(investmentSummary.total_invested)}
                </span>

                <span className="inline-flex items-center gap-1 text-sm font-semibold text-green-600">
                  <TrendingUp size={16} />
                  Portfolio
                </span>
              </div>

              <p className="mt-2 text-sm text-[#737782]">
                Total capital currently represented in your investment
                portfolio.
              </p>
            </div>

            <div className="mt-8">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-[#424751]">
                  Recent Investments
                </p>

                <Link
                  to="/investment"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0b4d91]"
                >
                  View portfolio
                  <ChevronRight size={14} />
                </Link>
              </div>

              {loading ? (
                <div className="h-20 animate-pulse rounded-xl bg-[#f2f4f7]" />
              ) : investments.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#c2c6d2] p-5 text-center text-sm text-[#737782]">
                  No investments found yet.
                </div>
              ) : (
                <div className="space-y-2">
                  {investments.slice(0, 3).map((investment) => (
                    <div
                      key={investment.id ?? investment.property?.property_title}
                      className="flex items-center justify-between gap-4 rounded-xl bg-[#f7f9fc] px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#191c1e]">
                          {investment.property?.property_title ??
                            "Investment"}
                        </p>

                        <p className="mt-0.5 text-xs text-[#737782]">
                          {investment.property?.city ?? "Property"} ·{" "}
                          {investment.shares ?? 0} shares
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-[#00366c]">
                          {formatMoney(investment.amount)}
                        </p>

                        <p className="text-[10px] capitalize text-[#737782]">
                          {investment.status ?? "active"}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="relative flex min-h-[280px] flex-col items-center justify-center overflow-hidden rounded-2xl bg-[#0b4d91] p-6 text-center text-white shadow-[0_10px_20px_rgba(11,77,145,0.12)]">
            <div className="absolute -bottom-10 -right-10 opacity-10">
              <Wallet size={150} />
            </div>

            <div className="relative z-10">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-white/10">
                <ShieldCheck className="text-[#f6c453]" size={28} />
              </div>

              <h3 className="text-lg font-semibold">Pending Escrow</h3>

              <p className="my-2 text-3xl font-bold text-[#f6c453]">
                {loading ? "—" : formatMoney(escrowAmount)}
              </p>

              <p className="mx-auto max-w-xs text-xs leading-5 text-blue-100">
                Amount represented by transactions currently held in escrow.
              </p>

              <Link
                to="/payment-tracking"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                Track payments
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </section>

        {/* Recent Transaction Activity */}
        <section>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
                Account Activity
              </p>

              <h3 className="text-xl font-semibold text-[#191c1e] md:text-2xl">
                Recent Transactions
              </h3>
            </div>

            <Link
              to="/transactions"
              className="inline-flex items-center gap-1 self-start text-sm font-semibold text-[#0b4d91] transition hover:text-[#00366c] sm:self-auto"
            >
              View All Transactions
              <ChevronRight size={16} />
            </Link>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#e0e3e6] bg-white shadow-[0_10px_20px_rgba(11,77,145,0.05)]">
            {loading ? (
              <div className="space-y-3 p-5">
                <div className="h-12 animate-pulse rounded-lg bg-[#f2f4f7]" />
                <div className="h-12 animate-pulse rounded-lg bg-[#f2f4f7]" />
                <div className="h-12 animate-pulse rounded-lg bg-[#f2f4f7]" />
              </div>
            ) : latestTransactions.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#737782]">
                No transaction activity found.
              </div>
            ) : (
              <div className="divide-y divide-[#e6e8eb]">
                {latestTransactions.map((transaction) => (
                  <div
                    key={transaction.id ?? transaction.reference}
                    className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#191c1e]">
                        {transaction.property?.property_title ??
                          transaction.type ??
                          "Transaction"}
                      </p>

                      <p className="mt-1 text-xs text-[#737782]">
                        {transaction.reference ?? transaction.id ?? "—"} ·{" "}
                        {formatDate(transaction.created_at)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-5 sm:justify-end">
                      <span className="text-sm font-bold text-[#00366c]">
                        {formatMoney(
                          transaction.amount,
                          transaction.currency === "NGN" ? "NGN" : "USD",
                        )}
                      </span>

                      <span
                        className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wide ${
                          transaction.status === "completed"
                            ? "bg-green-100 text-green-700"
                            : transaction.status === "in_escrow"
                              ? "bg-blue-100 text-[#0b4d91]"
                              : transaction.status === "failed" ||
                                  transaction.status === "disputed"
                                ? "bg-red-100 text-red-700"
                                : "bg-[#f2f4f7] text-[#424751]"
                        }`}
                      >
                        {transaction.status ?? "pending"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Rewards */}
        <section id="rewards-catalog">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-1 text-xs font-bold uppercase tracking-wider text-[#0b4d91]">
                Loyalty Catalog
              </p>

              <h3 className="text-xl font-semibold text-[#191c1e] md:text-2xl">
                Investment Grade Rewards
              </h3>
            </div>

            <button
              type="button"
              onClick={() =>
                document
                  .getElementById("rewards-catalog")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
              className="inline-flex items-center gap-1 self-start text-sm font-semibold text-[#0b4d91] transition hover:text-[#00366c] sm:self-auto"
            >
              View All Catalog
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rewards.map((reward) => (
              <article
                key={reward.title}
                className={`group relative overflow-hidden rounded-2xl border border-[#e0e3e6] bg-white shadow-[0_10px_20px_rgba(11,77,145,0.05)] ${
                  reward.locked ? "" : "transition hover:-translate-y-1"
                }`}
              >
                {reward.locked && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-white/65 p-5 text-center backdrop-blur-[3px]">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#e6e8eb]">
                      <Lock size={23} className="text-[#424751]" />
                    </div>

                    <p className="text-sm font-semibold text-[#191c1e]">
                      Unlock at Platinum Tier
                    </p>

                    <p className="mt-1 text-xs text-[#424751]">
                      Reach 10,000 points to unlock this reward.
                    </p>
                  </div>
                )}

                <div className={reward.locked ? "grayscale opacity-50" : ""}>
                  <div className="relative h-48 overflow-hidden">
                    <RewardArtwork icon={reward.icon} />

                    <div className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/50 bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#191c1e] shadow-sm backdrop-blur-md">
                      <Star
                        size={12}
                        className="fill-[#d4a017] text-[#d4a017]"
                      />

                      {reward.tier}
                    </div>
                  </div>

                  <div className="p-4">
                    <h4 className="truncate text-sm font-bold text-[#191c1e]">
                      {reward.title}
                    </h4>

                    <p className="mt-1 min-h-10 text-sm leading-5 text-[#424751]">
                      {reward.description}
                    </p>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <span className="text-sm font-bold text-[#00366c]">
                        {reward.points}
                      </span>

                      <button
                        type="button"
                        disabled={reward.locked}
                        onClick={() => {
                          if (!reward.locked) {
                            window.alert(
                              `${reward.title} redemption will be available when the rewards API is connected.`,
                            );
                          }
                        }}
                        className={`rounded-lg border px-4 py-1.5 text-xs font-semibold transition ${
                          reward.locked
                            ? "cursor-not-allowed border-[#737782] text-[#737782]"
                            : "border-[#0b4d91] text-[#0b4d91] hover:bg-[#0b4d91] hover:text-white"
                        }`}
                      >
                        {reward.locked ? "Locked" : "Redeem"}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Referral CTA */}
        <section className="overflow-hidden rounded-2xl border border-[#d5e3ff] bg-[#edf4fc] p-5 md:p-7">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="mb-2 inline-flex items-center gap-2 text-[#0b4d91]">
                <Sparkles size={18} />

                <span className="text-xs font-bold uppercase tracking-wider">
                  Grow Together
                </span>
              </div>

              <h3 className="text-xl font-bold text-[#00366c]">
                Earn more by growing the investor community.
              </h3>

              <p className="mt-1 max-w-2xl text-sm leading-6 text-[#424751]">
                Share your referral link with qualified investors and track
                your commissions from one place.
              </p>
            </div>

            <button
              type="button"
              onClick={copyReferral}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
            >
              {copied ? <Check size={17} /> : <Users size={17} />}

              {copied ? "Link Copied" : "Invite Investors"}

              {!copied && <ArrowRight size={16} />}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
