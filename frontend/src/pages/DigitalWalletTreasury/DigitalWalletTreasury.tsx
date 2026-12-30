import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowUpRight,
  Bell,
  ChevronRight,
  CircleHelp,
  Clock3,
  FileCheck2,
  Landmark,
  Menu,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import api from "../../services/api";

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
};

type WalletData = {
  id?: string;
  user_id?: string;
  balance?: string | number;
  currency?: string;
  is_active?: boolean;
  created_at?: string;
};

type UserData = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
  currency?: string;
};

type InvestorSummary = {
  total_investments?: number;
  active_investments?: number;
  matured_investments?: number;
  total_invested?: number;
  total_returns?: number;
};

type InvestorInvestment = {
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
    property_category?: string;
    property_type?: string;
  };
};

type InvestorDashboard = {
  role?: string;
  summary?: InvestorSummary;
  recent_investments?: InvestorInvestment[];
};

type MyInvestmentResponse = {
  data?: InvestorInvestment[];
  summary?: {
    total_investments?: number;
    total_invested?: number;
  };
};

type TransactionProperty = {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
  price?: string | number;
  images?: Array<{
    id?: string;
    url?: string;
    image_url?: string;
    is_primary?: boolean;
  }>;
};

type TransactionEscrow = {
  id?: string;
  transaction_id?: string;
  status?: string;
  created_at?: string;
  released_at?: string | null;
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
  property?: TransactionProperty;
  escrow?: TransactionEscrow;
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
  total_amount_spent?: number;
};

type Notification = {
  id?: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

type Property = {
  id?: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;
  availability_status?: string;
  is_verified?: boolean;
  avg_rating?: number;
  view_count?: number;
  images?: Array<{
    id?: string;
    image_url?: string;
    url?: string;
    is_primary?: boolean;
  }>;
};

type PropertyListResponse = {
  success?: boolean;
  data?: {
    data?: Property[];
    meta?: {
      total?: number;
      page?: number;
      limit?: number;
      total_pages?: number;
    };
  };
};

type LoadingState = {
  dashboard: boolean;
  wallet: boolean;
  investments: boolean;
  transactions: boolean;
  notifications: boolean;
  properties: boolean;
};

const initialLoading: LoadingState = {
  dashboard: true,
  wallet: true,
  investments: true,
  transactions: true,
  notifications: true,
  properties: true,
};

const formatMoney = (
  value: string | number | null | undefined,
  currency = "NGN",
) => {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount)) {
    return `${currency} 0.00`;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
};

const formatCompactMoney = (
  value: string | number | null | undefined,
  currency = "NGN",
) => {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount)) {
    return `${currency} 0`;
  }

  const symbol =
    currency === "NGN"
      ? "₦"
      : currency === "USD"
        ? "$"
        : currency === "GBP"
          ? "£"
          : `${currency} `;

  if (Math.abs(amount) >= 1_000_000_000) {
    return `${symbol}${(amount / 1_000_000_000).toFixed(1)}B`;
  }

  if (Math.abs(amount) >= 1_000_000) {
    return `${symbol}${(amount / 1_000_000).toFixed(1)}M`;
  }

  if (Math.abs(amount) >= 1_000) {
    return `${symbol}${(amount / 1_000).toFixed(1)}K`;
  }

  return formatMoney(amount, currency);
};

const formatDate = (date?: string | null) => {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "—";
  }

  return parsed.toLocaleDateString("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const titleCase = (value?: string | null) => {
  if (!value) return "—";

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
};

const statusClasses = (status?: string) => {
  switch (status?.toLowerCase()) {
    case "completed":
    case "settled":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";

    case "pending":
    case "in_escrow":
      return "bg-amber-50 text-amber-700 border-amber-200";

    case "failed":
    case "refunded":
    case "disputed":
      return "bg-red-50 text-red-700 border-red-200";

    default:
      return "bg-slate-50 text-slate-600 border-slate-200";
  }
};

const getImage = (property?: TransactionProperty | Property) => {
  const image = property?.images?.find((item) => item.is_primary);

  return image?.url || image?.image_url || property?.images?.[0]?.url || property?.images?.[0]?.image_url;
};

export default function DigitalWalletTreasury() {
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [user, setUser] = useState<UserData | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [dashboard, setDashboard] = useState<InvestorDashboard | null>(null);
  const [investments, setInvestments] = useState<InvestorInvestment[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);

  const [loading, setLoading] = useState<LoadingState>(initialLoading);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [assetFilter, setAssetFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const currency =
    wallet?.currency ||
    transactions.find((transaction) => transaction.currency)?.currency ||
    "NGN";

  const loadData = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) {
        setRefreshing(true);
      }

      setLoading({
        dashboard: true,
        wallet: true,
        investments: true,
        transactions: true,
        notifications: true,
        properties: true,
      });

      const transactionQuery = new URLSearchParams({
        page: String(page),
        limit: "10",
        order: "desc",
      });

      if (search.trim()) {
        transactionQuery.set("search", search.trim());
      }

      if (status !== "ALL") {
        transactionQuery.set("status", status.toLowerCase());
      }

      if (dateFilter !== "ALL") {
        const now = new Date();
        const from = new Date(now);

        if (dateFilter === "30D") {
          from.setDate(now.getDate() - 30);
        }

        if (dateFilter === "90D") {
          from.setDate(now.getDate() - 90);
        }

        if (dateFilter === "1Y") {
          from.setFullYear(now.getFullYear() - 1);
        }

        transactionQuery.set("from", from.toISOString());
        transactionQuery.set("to", now.toISOString());
      }

      const requests = await Promise.allSettled([
        api<ApiEnvelope<InvestorDashboard>>("/dashboard/investor"),
        api<ApiEnvelope<WalletData>>("/user/my-wallet"),
        api<ApiEnvelope<MyInvestmentResponse>>("/investment/my-investments"),
        api<TransactionHistory>(
          `/transaction/my-history?${transactionQuery.toString()}`,
        ),
        api<TransactionStats>("/transaction/stats/my-stat"),
        api<Notification[]>("/notification/my-notifications"),
        api<ApiEnvelope<PropertyListResponse>>(
          "/property/fetch-approve-property?page=1&limit=20&sort=newest",
        ),
        api<ApiEnvelope<UserData>>("/user/fetch-user"),
      ]);

      const [
        dashboardResult,
        walletResult,
        investmentsResult,
        transactionsResult,
        statsResult,
        notificationsResult,
        propertiesResult,
        userResult,
      ] = requests;

      if (dashboardResult.status === "fulfilled") {
        setDashboard(dashboardResult.value?.data ?? null);
      }

      if (walletResult.status === "fulfilled") {
        setWallet(walletResult.value?.data ?? null);
      }

      if (investmentsResult.status === "fulfilled") {
        const investmentData = investmentsResult.value?.data;

        setInvestments(investmentData?.data ?? []);
      }

      if (transactionsResult.status === "fulfilled") {
        const transactionData = transactionsResult.value;

        setTransactions(transactionData?.data ?? []);
        setTotalPages(transactionData?.meta?.total_pages ?? 1);
      }

      if (statsResult.status === "fulfilled") {
        setTransactionStats(statsResult.value);
      }

      if (notificationsResult.status === "fulfilled") {
        setNotifications(notificationsResult.value ?? []);
      }

      if (propertiesResult.status === "fulfilled") {
        const propertyData = propertiesResult.value?.data;

        setProperties(propertyData?.data?.data ?? []);
      }

      if (userResult.status === "fulfilled") {
        setUser(userResult.value?.data ?? null);
      }

      setLoading({
        dashboard: false,
        wallet: false,
        investments: false,
        transactions: false,
        notifications: false,
        properties: false,
      });

      setRefreshing(false);
    },
    [dateFilter, page, search, status],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((transaction) => {
      if (assetFilter === "ALL") {
        return true;
      }

      const category =
        transaction.property?.property_title?.toLowerCase() ||
        transaction.type?.toLowerCase() ||
        "";

      return category.includes(assetFilter.toLowerCase());
    });
  }, [assetFilter, transactions]);

  const balance = Number(wallet?.balance ?? 0);
  const totalInvested = Number(
    dashboard?.summary?.total_invested ??
      investments.reduce(
        (total, investment) => total + Number(investment.amount ?? 0),
        0,
      ),
  );

  const totalReturns = Number(dashboard?.summary?.total_returns ?? 0);

  const escrowAmount = transactions
    .filter(
      (transaction) =>
        transaction.status?.toLowerCase() === "in_escrow" ||
        transaction.escrow?.status?.toLowerCase() === "held",
    )
    .reduce((total, transaction) => total + Number(transaction.amount ?? 0), 0);

  const projectedReturnRate =
    totalInvested > 0 ? (totalReturns / totalInvested) * 100 : 0;

  const totalTreasury =
    balance + totalInvested + escrowAmount > 0
      ? balance + totalInvested + escrowAmount
      : 0;

  const liquidityPercentage =
    totalTreasury > 0 ? Math.min(100, (balance / totalTreasury) * 100) : 0;

  const stakedPercentage =
    totalTreasury > 0
      ? Math.min(100, (totalInvested / totalTreasury) * 100)
      : 0;

  const escrowPercentage =
    totalTreasury > 0 ? Math.min(100, (escrowAmount / totalTreasury) * 100) : 0;

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const markNotificationRead = async (id?: string) => {
    if (!id) return;

    try {
      await api(`/notification/${id}/read`, {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === id
            ? { ...notification, is_read: true }
            : notification,
        ),
      );
    } catch (error) {
      console.error("Unable to mark notification as read:", error);
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await api("/notification/read-all", {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
        })),
      );
    } catch (error) {
      console.error("Unable to mark notifications as read:", error);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setStatus("ALL");
    setAssetFilter("ALL");
    setDateFilter("ALL");
    setPage(1);
  };

  const firstName = user?.first_name || "Investor";
  const initials = `${user?.first_name?.[0] ?? "D"}${
    user?.last_name?.[0] ?? ""
  }`.toUpperCase();

  const navItems = [
    { label: "Dashboard", path: "/dashboard", icon: "dashboard" },
    { label: "Portfolio", path: "/wallet", icon: "account_balance_wallet" },
    {
      label: "Treasury",
      path: "/digital-wallet-treasury",
      icon: "account_balance",
      active: true,
    },
    { label: "Transactions", path: "/transactions", icon: "receipt_long" },
    { label: "Documents", path: "/digital-wallet-assets", icon: "description" },
    { label: "Analytics", path: "/dashboard", icon: "analytics" },
    { label: "Settings", path: "/settings", icon: "settings" },
  ];

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-20 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center justify-center border-b border-slate-200">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
            <Landmark size={21} />
          </div>
        </div>

        <nav className="flex flex-1 flex-col items-center gap-2 px-2 py-5">
          {navItems.map((item) => (
            <Link
              key={`${item.label}-${item.path}`}
              to={item.path}
              title={item.label}
              className={`group flex w-full flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-[10px] font-semibold transition ${
                item.active
                  ? "bg-[#e8f1fb] text-[#00366c]"
                  : "text-slate-500 hover:bg-slate-50 hover:text-[#00366c]"
              }`}
            >
              <span className="material-symbols-outlined text-[21px]">
                {item.icon}
              </span>
              <span className="hidden xl:block">{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="p-3">
          <Link
            to="/investment"
            className="flex items-center justify-center rounded-xl bg-[#00366c] px-2 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#0b4d91]"
          >
            <span className="material-symbols-outlined text-[19px]">
              add_circle
            </span>
            <span className="ml-1 hidden xl:inline">Invest</span>
          </Link>
        </div>
      </aside>

      <header className="fixed left-0 right-0 top-0 z-30 h-16 border-b border-slate-200 bg-white/95 backdrop-blur lg:left-20">
        <div className="flex h-full items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={21} />
            </button>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                Institutional Treasury
              </p>
              <h1 className="text-sm font-bold text-[#00366c] sm:text-base">
                Digital Wallet Treasury
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-3">
            <div className="hidden items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 md:flex">
              <Search size={16} className="text-slate-400" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search transactions..."
                className="w-44 bg-transparent pl-2 text-xs outline-none placeholder:text-slate-400"
              />
            </div>

            <button
              type="button"
              onClick={() => setNotificationsOpen((current) => !current)}
              className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell size={20} />

              {unreadNotifications > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d4a017] px-1 text-[9px] font-bold text-white">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </button>

            <Link
              to="/settings"
              className="hidden items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-slate-50 sm:flex"
            >
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={`${firstName} profile`}
                  className="h-8 w-8 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
                  {initials}
                </div>
              )}
              <span className="hidden max-w-24 truncate text-xs font-semibold text-slate-700 md:block">
                {firstName}
              </span>
            </Link>
          </div>
        </div>

        {notificationsOpen && (
          <div className="absolute right-4 top-[58px] w-[min(380px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-4">
              <div>
                <h3 className="text-sm font-bold text-[#00366c]">
                  Notifications
                </h3>
                <p className="text-xs text-slate-500">
                  {unreadNotifications} unread
                </p>
              </div>

              {unreadNotifications > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead()}
                  className="text-xs font-bold text-[#00366c] hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No notifications.
                </div>
              ) : (
                notifications.slice(0, 10).map((notification) => (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => void markNotificationRead(notification.id)}
                    className={`w-full border-b border-slate-100 p-4 text-left transition hover:bg-slate-50 ${
                      notification.is_read ? "" : "bg-[#f5f9fe]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                          notification.is_read
                            ? "bg-slate-100 text-slate-500"
                            : "bg-[#e8f1fb] text-[#00366c]"
                        }`}
                      >
                        <Bell size={15} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-800">
                          {notification.title || "Notification"}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-slate-500">
                          {notification.message || "No message"}
                        </p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {formatDate(notification.created_at)}
                        </p>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-950/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
          />

          <aside className="relative h-full w-72 max-w-[85vw] bg-white shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#00366c] text-white">
                  <Landmark size={19} />
                </div>
                <span className="font-bold text-[#00366c]">
                  DomyHeritage
                </span>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="space-y-1 p-4">
              {navItems.map((item) => (
                <Link
                  key={`mobile-${item.label}-${item.path}`}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${
                    item.active
                      ? "bg-[#e8f1fb] text-[#00366c]"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      )}

      <main className="pb-28 pt-20 lg:ml-20 lg:pb-10">
        <div className="mx-auto max-w-[1400px] space-y-6 px-4 sm:px-6 lg:px-8">
          <section className="relative overflow-hidden rounded-[24px] bg-[#00366c] p-5 text-white shadow-lg sm:p-7">
            <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-[#d4a017]/10 blur-3xl" />

            <div className="relative z-10 flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider">
                    {dashboard?.role || user?.role || "Investor"} Treasury
                  </span>

                  {wallet?.is_active !== false && (
                    <span className="flex items-center gap-1 rounded-full bg-emerald-400/15 px-3 py-1 text-[10px] font-bold text-emerald-100">
                      <ShieldCheck size={12} />
                      Wallet Active
                    </span>
                  )}
                </div>

                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-100/70">
                  Available Digital Wallet Balance
                </p>

                <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                  {loading.wallet
                    ? "Loading..."
                    : formatMoney(balance, currency)}
                </h2>

                <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">
                  Your live wallet balance is sourced directly from your
                  authenticated DomyHeritage digital wallet.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Link
                  to="/investment"
                  className="flex items-center gap-2 rounded-xl bg-[#ffc641] px-4 py-3 text-xs font-bold text-[#00366c] transition hover:bg-[#ffd35f]"
                >
                  <ArrowUpRight size={17} />
                  Invest Now
                </Link>

                <Link
                  to="/transactions"
                  className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/15"
                >
                  <ArrowDownToLine size={17} />
                  Transactions
                </Link>

                <button
                  type="button"
                  onClick={() => void loadData(true)}
                  disabled={refreshing}
                  className="flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-bold text-white transition hover:bg-white/15 disabled:opacity-50"
                >
                  <RefreshCw
                    size={16}
                    className={refreshing ? "animate-spin" : ""}
                  />
                  Refresh
                </button>
              </div>
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-end justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                  Live Treasury
                </p>
                <h2 className="text-lg font-bold text-[#00366c]">
                  Treasury Overview
                </h2>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                    <Wallet size={19} />
                  </span>
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Liquidity
                  </span>
                </div>

                <p className="text-2xl font-bold text-slate-900">
                  {formatCompactMoney(balance, currency)}
                </p>

                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#00366c] transition-all"
                    style={{ width: `${liquidityPercentage}%` }}
                  />
                </div>

                <p className="mt-2 text-xs text-slate-500">
                  {liquidityPercentage.toFixed(0)}% of calculated live treasury
                  base
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#a06d00]">
                    <TrendingUp size={19} />
                  </span>
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Invested
                  </span>
                </div>

                <p className="text-2xl font-bold text-slate-900">
                  {formatCompactMoney(totalInvested, currency)}
                </p>

                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#d4a017] transition-all"
                    style={{ width: `${stakedPercentage}%` }}
                  />
                </div>

                <p className="mt-2 text-xs text-slate-500">
                  {dashboard?.summary?.active_investments ?? 0} active
                  investments
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                    <Clock3 size={19} />
                  </span>
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Escrow
                  </span>
                </div>

                <p className="text-2xl font-bold text-slate-900">
                  {formatCompactMoney(escrowAmount, currency)}
                </p>

                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-violet-600 transition-all"
                    style={{ width: `${escrowPercentage}%` }}
                  />
                </div>

                <p className="mt-2 text-xs text-slate-500">
                  {transactionStats?.in_escrow ?? 0} transactions in escrow
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <TrendingUp size={19} />
                  </span>
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Returns
                  </span>
                </div>

                <p className="text-2xl font-bold text-slate-900">
                  {formatCompactMoney(totalReturns, currency)}
                </p>

                <p className="mt-4 text-xs text-slate-500">
                  Derived from the investor dashboard response.
                </p>

                <p className="mt-1 text-sm font-bold text-emerald-700">
                  {projectedReturnRate > 0
                    ? `${projectedReturnRate.toFixed(2)}%`
                    : "No return data yet"}
                </p>
              </div>
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                    Investor Dashboard
                  </p>
                  <h3 className="mt-1 text-base font-bold text-[#00366c]">
                    Investment Performance
                  </h3>
                </div>

                <Link
                  to="/wallet"
                  className="flex items-center gap-1 text-xs font-bold text-[#00366c] hover:underline"
                >
                  Portfolio
                  <ChevronRight size={15} />
                </Link>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-[10px] font-semibold uppercase text-slate-400">
                    Total
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {dashboard?.summary?.total_investments ?? 0}
                  </p>
                </div>

                <div className="rounded-xl bg-emerald-50 p-4">
                  <p className="text-[10px] font-semibold uppercase text-emerald-600">
                    Active
                  </p>
                  <p className="mt-1 text-xl font-bold text-emerald-800">
                    {dashboard?.summary?.active_investments ?? 0}
                  </p>
                </div>

                <div className="rounded-xl bg-blue-50 p-4">
                  <p className="text-[10px] font-semibold uppercase text-blue-600">
                    Matured
                  </p>
                  <p className="mt-1 text-xl font-bold text-blue-800">
                    {dashboard?.summary?.matured_investments ?? 0}
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50 p-4">
                  <p className="text-[10px] font-semibold uppercase text-amber-700">
                    Returns
                  </p>
                  <p className="mt-1 text-xl font-bold text-amber-800">
                    {formatCompactMoney(totalReturns, currency)}
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                {investments.slice(0, 4).map((investment, index) => (
                  <div
                    key={investment.id || `${investment.property?.property_title}-${index}`}
                    className="flex items-center justify-between rounded-xl border border-slate-100 p-3 transition hover:border-slate-200 hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#e8f1fb] text-[#00366c]">
                        <Landmark size={17} />
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-800">
                          {investment.property?.property_title ||
                            "Property Investment"}
                        </p>
                        <p className="truncate text-[10px] text-slate-500">
                          {investment.property?.city ||
                            investment.property?.state ||
                            "Property"}{" "}
                          • {investment.shares ?? 0} shares
                        </p>
                      </div>
                    </div>

                    <div className="ml-3 text-right">
                      <p className="text-xs font-bold text-[#00366c]">
                        {formatMoney(investment.amount, currency)}
                      </p>
                      <span
                        className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase ${statusClasses(
                          investment.status,
                        )}`}
                      >
                        {titleCase(investment.status)}
                      </span>
                    </div>
                  </div>
                ))}

                {investments.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                    <p className="text-sm font-semibold text-slate-600">
                      No investment records available.
                    </p>
                    <Link
                      to="/investment"
                      className="mt-2 inline-flex text-xs font-bold text-[#00366c] hover:underline"
                    >
                      Explore investments
                    </Link>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                    Treasury Health
                  </p>
                  <h3 className="mt-1 text-base font-bold text-[#00366c]">
                    Live Activity
                  </h3>
                </div>

                <ShieldCheck size={20} className="text-emerald-600" />
              </div>

              <div className="mt-6 flex items-center justify-center">
                <div className="flex h-36 w-36 flex-col items-center justify-center rounded-full border-[12px] border-[#e8f1fb] bg-white">
                  <p className="text-2xl font-bold text-[#00366c]">
                    {transactionStats?.total_transactions ?? 0}
                  </p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Transactions
                  </p>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Completed</span>
                  <span className="font-bold text-emerald-700">
                    {transactionStats?.completed ?? 0}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Pending</span>
                  <span className="font-bold text-amber-700">
                    {transactionStats?.pending ?? 0}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">In escrow</span>
                  <span className="font-bold text-violet-700">
                    {transactionStats?.in_escrow ?? 0}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Disputed</span>
                  <span className="font-bold text-red-700">
                    {transactionStats?.disputed ?? 0}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-5">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                    Financial Activity
                  </p>
                  <h2 className="mt-1 text-lg font-bold text-[#00366c]">
                    Treasury Ledger
                  </h2>
                </div>

                <div className="flex flex-wrap gap-2">
                  <select
                    value={dateFilter}
                    onChange={(event) => {
                      setDateFilter(event.target.value);
                      setPage(1);
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 outline-none focus:border-[#00366c]"
                  >
                    <option value="ALL">All Dates</option>
                    <option value="30D">Last 30 Days</option>
                    <option value="90D">Last 90 Days</option>
                    <option value="1Y">Last Year</option>
                  </select>

                  <select
                    value={assetFilter}
                    onChange={(event) => setAssetFilter(event.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 outline-none focus:border-[#00366c]"
                  >
                    <option value="ALL">All Assets</option>
                    {properties.slice(0, 10).map((property) => (
                      <option
                        key={property.id}
                        value={property.property_title || property.id || ""}
                      >
                        {property.property_title || "Property"}
                      </option>
                    ))}
                  </select>

                  <select
                    value={status}
                    onChange={(event) => {
                      setStatus(event.target.value);
                      setPage(1);
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 outline-none focus:border-[#00366c]"
                  >
                    <option value="ALL">All Status</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="PENDING">Pending</option>
                    <option value="IN_ESCROW">In Escrow</option>
                    <option value="DISPUTED">Disputed</option>
                    <option value="FAILED">Failed</option>
                    <option value="REFUNDED">Refunded</option>
                  </select>

                  {(search ||
                    status !== "ALL" ||
                    assetFilter !== "ALL" ||
                    dateFilter !== "ALL") && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-50"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 md:hidden">
                <Search size={16} className="text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Search transactions..."
                  className="w-full bg-transparent pl-2 text-xs outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70">
                    <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Date
                    </th>
                    <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Asset
                    </th>
                    <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Reference
                    </th>
                    <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Type
                    </th>
                    <th className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Amount
                    </th>
                    <th className="px-5 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Status
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {loading.transactions ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-14 text-center">
                        <RefreshCw
                          size={20}
                          className="mx-auto animate-spin text-[#00366c]"
                        />
                        <p className="mt-3 text-xs font-semibold text-slate-500">
                          Preparing for DomyHeritage
                        </p>
                      </td>
                    </tr>
                  ) : filteredTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-14 text-center">
                        <FileCheck2
                          size={28}
                          className="mx-auto text-slate-300"
                        />
                        <p className="mt-3 text-sm font-bold text-slate-600">
                          No transactions found
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          Try changing your search or filters.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredTransactions.map((transaction) => (
                      <tr
                        key={transaction.id || transaction.reference}
                        className="border-b border-slate-100 transition hover:bg-slate-50"
                      >
                        <td className="px-5 py-4 text-xs font-medium text-slate-500">
                          {formatDate(transaction.created_at)}
                        </td>

                        <td className="px-5 py-4">
                          <button
                            type="button"
                            onClick={() => {
                              if (transaction.property_id) {
                                navigate(
                                  `/property/${transaction.property_id}`,
                                );
                              }
                            }}
                            className="flex items-center gap-3 text-left"
                          >
                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                              {getImage(transaction.property) ? (
                                <img
                                  src={getImage(transaction.property)}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[#00366c]">
                                  <Landmark size={17} />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="max-w-[240px] truncate text-xs font-bold text-slate-800">
                                {transaction.property?.property_title ||
                                  "Treasury Transaction"}
                              </p>
                              <p className="text-[10px] text-slate-400">
                                {transaction.property?.city ||
                                  transaction.property?.state ||
                                  "DomyHeritage"}
                              </p>
                            </div>
                          </button>
                        </td>

                        <td className="px-5 py-4">
                          <button
                            type="button"
                            onClick={() => {
                              if (transaction.id) {
                                navigate(`/transactions/${transaction.id}`);
                              }
                            }}
                            className="text-xs font-semibold text-[#00366c] hover:underline"
                          >
                            {transaction.reference ||
                              transaction.id ||
                              "—"}
                          </button>
                        </td>

                        <td className="px-5 py-4 text-xs font-medium text-slate-500">
                          {titleCase(transaction.type)}
                        </td>

                        <td className="px-5 py-4 text-right text-xs font-bold text-slate-800">
                          {formatMoney(transaction.amount, transaction.currency || currency)}
                        </td>

                        <td className="px-5 py-4 text-right">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase ${statusClasses(
                              transaction.status,
                            )}`}
                          >
                            {titleCase(transaction.status)}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">
                Page <strong>{page}</strong> of{" "}
                <strong>{Math.max(totalPages, 1)}</strong>
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() =>
                    setPage((current) =>
                      Math.min(Math.max(totalPages, 1), current + 1),
                    )
                  }
                  className="rounded-lg bg-[#00366c] px-3 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          </section>

          <section className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e8f1fb] text-[#00366c]">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#00366c]">
                    Vault Protection
                  </h3>
                  <p className="text-xs text-slate-500">
                    Manage your protected property documents.
                  </p>
                </div>
              </div>

              <Link
                to="/digital-wallet-assets"
                className="mt-5 flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-xs font-bold text-[#00366c] transition hover:bg-slate-50"
              >
                Open Document Vault
                <ChevronRight size={16} />
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-[#a06d00]">
                  <TrendingUp size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#00366c]">
                    Deploy Capital
                  </h3>
                  <p className="text-xs text-slate-500">
                    Browse approved investment opportunities.
                  </p>
                </div>
              </div>

              <Link
                to="/investment"
                className="mt-5 flex items-center justify-between rounded-xl bg-[#00366c] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#0b4d91]"
              >
                Explore Investments
                <ChevronRight size={16} />
              </Link>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                  Account
                </p>
                <h3 className="mt-1 text-base font-bold text-[#00366c]">
                  Treasury Account
                </h3>
              </div>

              <Link
                to="/profile"
                className="flex items-center gap-1 text-xs font-bold text-[#00366c] hover:underline"
              >
                View Profile
                <ChevronRight size={15} />
              </Link>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  Account Holder
                </p>
                <p className="mt-1 truncate text-sm font-bold text-slate-800">
                  {user
                    ? `${user.first_name || ""} ${user.last_name || ""}`.trim()
                    : "—"}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  Email
                </p>
                <p className="mt-1 truncate text-sm font-bold text-slate-800">
                  {user?.email || "—"}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  Wallet Currency
                </p>
                <p className="mt-1 text-sm font-bold text-slate-800">
                  {currency}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  Wallet Status
                </p>
                <p className="mt-1 text-sm font-bold text-emerald-700">
                  {wallet?.is_active === false ? "Inactive" : "Active"}
                </p>
              </div>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <CircleHelp size={15} />
              Treasury figures are calculated only from documented backend
              responses.
            </div>

            <Link
              to="/support"
              className="text-xs font-bold text-[#00366c] hover:underline"
            >
              Need help?
            </Link>
          </div>
        </div>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 px-3 py-2 backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 gap-1">
          <Link
            to="/dashboard"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[9px] font-bold text-slate-500"
          >
            <span className="material-symbols-outlined text-[20px]">
              dashboard
            </span>
            Home
          </Link>

          <Link
            to="/explore-properties"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[9px] font-bold text-slate-500"
          >
            <span className="material-symbols-outlined text-[20px]">
              search
            </span>
            Explore
          </Link>

          <Link
            to="/investment"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[9px] font-bold text-slate-500"
          >
            <span className="material-symbols-outlined text-[20px]">
              trending_up
            </span>
            Invest
          </Link>

          <Link
            to="/digital-wallet-assets"
            className="flex flex-col items-center gap-1 rounded-xl bg-[#e8f1fb] px-2 py-2 text-[9px] font-bold text-[#00366c]"
          >
            <span className="material-symbols-outlined text-[20px]">
              account_balance_wallet
            </span>
            Wallet
          </Link>

          <Link
            to="/profile"
            className="flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[9px] font-bold text-slate-500"
          >
            <span className="material-symbols-outlined text-[20px]">
              person
            </span>
            Profile
          </Link>
        </div>
      </nav>
    </div>
  );
}
