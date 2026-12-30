import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

type ApiResponse<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

type User = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
  role?: string;
};

type Wallet = {
  id?: string;
  user_id?: string;
  balance?: string | number;
  currency?: string;
  is_active?: boolean;
  created_at?: string;
};

type PropertyImage = {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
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
  images?: PropertyImage[];
  is_verified?: boolean;
  availability_status?: string;
  created_at?: string;
};

type Investment = {
  id?: string;
  shares?: number | string;
  amount?: string | number;
  status?: string;
  returns?: string | number | null;
  maturity_date?: string | null;
  property_id?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    price?: string | number;
    price_per_share?: string | number;
  };
};

type InvestmentResponse = {
  data?: Investment[];
  summary?: {
    total_investments?: number;
    total_invested?: string | number;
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
    recent_investments?: Investment[];
  };
};

type TransactionProperty = {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
  price?: string | number;
  images?: PropertyImage[];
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
  property?: TransactionProperty;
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
  total_amount_spent?: string | number;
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

type PropertyListResponse = {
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

type PropertyInvestment = {
  id?: string;
  property_title?: string;
  total_shares?: number;
  price_per_share?: string | number;
  purchased_shares?: number;
  available_shares?: number;
  total_investors?: number;
  percentage_sold?: number;
};

type Deed = {
  id: string;
  name: string;
  location: string;
  ownership: string;
  value: string;
  image: string;
  propertyId?: string;
};

const fallbackImages = [
  "https://images.unsplash.com/photo-1512453979798-5ea266f8880c?auto=format&fit=crop&w=900&q=85",
  "https://images.unsplash.com/photo-1514282401047-d79a71a590e8?auto=format&fit=crop&w=900&q=85",
  "https://images.unsplash.com/photo-1524758631624-e2822e304c36?auto=format&fit=crop&w=900&q=85",
];

const fallbackDeeds: Deed[] = [
  {
    id: "DEED #0442",
    name: "Burj Onyx Penthouse",
    location: "Downtown Dubai, UAE",
    ownership: "12.5%",
    value: "$320k",
    image: fallbackImages[0],
  },
  {
    id: "DEED #1089",
    name: "Azure Maldives Estate",
    location: "North Malé Atoll",
    ownership: "5.0%",
    value: "$185k",
    image: fallbackImages[1],
  },
  {
    id: "DEED #0911",
    name: "Tribeca Heritage Loft",
    location: "New York, NY",
    ownership: "2.8%",
    value: "$94k",
    image: fallbackImages[2],
  },
];

const money = (
  value: string | number | null | undefined,
  currency = "USD",
) => {
  const numeric = Number(value ?? 0);

  if (!Number.isFinite(numeric)) {
    return `${currency} 0`;
  }

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(numeric);
  } catch {
    return `${currency} ${numeric.toLocaleString()}`;
  }
};

const compactMoney = (
  value: string | number | null | undefined,
  currency = "USD",
) => {
  const numeric = Number(value ?? 0);

  if (!Number.isFinite(numeric)) {
    return `${currency} 0`;
  }

  const symbol =
    currency === "USD"
      ? "$"
      : currency === "NGN"
        ? "₦"
        : `${currency} `;

  if (Math.abs(numeric) >= 1_000_000) {
    return `${symbol}${(numeric / 1_000_000).toFixed(2)}m`;
  }

  if (Math.abs(numeric) >= 1_000) {
    return `${symbol}${(numeric / 1_000).toFixed(0)}k`;
  }

  return `${symbol}${numeric.toLocaleString()}`;
};

const formatDate = (value?: string) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const titleCase = (value?: string) => {
  if (!value) return "—";

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
};

const getImage = (property?: Property | TransactionProperty) => {
  const images = property?.images ?? [];

  const primary = images.find((image) => image.is_primary);
  return primary?.image_url || primary?.url || images[0]?.image_url || images[0]?.url;
};

function DigitalWalletAssets() {
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [user, setUser] = useState<User | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [dashboard, setDashboard] = useState<InvestorDashboard | null>(null);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [approvedProperties, setApprovedProperties] = useState<Property[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const [selectedTransaction, setSelectedTransaction] =
    useState<Transaction | null>(null);

  const [selectedProperty, setSelectedProperty] = useState<Property | null>(
    null,
  );

  const [propertyInvestment, setPropertyInvestment] =
    useState<PropertyInvestment | null>(null);

  const [showPortfolio, setShowPortfolio] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const [transactionPage, setTransactionPage] = useState(1);
  const [transactionTotalPages, setTransactionTotalPages] = useState(1);
  const [transactionFilter, setTransactionFilter] = useState("all");
  const [transactionSearch, setTransactionSearch] = useState("");

  useEffect(() => {
    const id = "domyheritage-material-symbols";

    if (!window.document.getElementById(id)) {
      const link = window.document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:FILL@0..1";
      window.document.head.appendChild(link);
    }
  }, []);

  const loadPageData = async (silent = false) => {
    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const [
        dashboardResponse,
        userResponse,
        walletResponse,
        investmentsResponse,
        propertiesResponse,
        transactionsResponse,
        statsResponse,
        notificationsResponse,
        approvedResponse,
      ] = await Promise.all([
        api<ApiResponse<InvestorDashboard>>("/dashboard/investor"),
        api<ApiResponse<User>>("/user/fetch-user"),
        api<ApiResponse<Wallet>>("/user/my-wallet"),
        api<ApiResponse<InvestmentResponse>>("/investment/my-investments"),
        api<ApiResponse<PropertyListResponse>>(
          "/user/my-properties",
        ),
        api<TransactionHistory>(
          `/transaction/my-history?page=${transactionPage}&limit=10&order=desc${
            transactionFilter !== "all"
              ? `&status=${encodeURIComponent(transactionFilter)}`
              : ""
          }${
            transactionSearch.trim()
              ? `&search=${encodeURIComponent(transactionSearch.trim())}`
              : ""
          }`,
        ),
        api<TransactionStats>("/transaction/stats/my-stat"),
        api<Notification[]>("/notification/my-notifications"),
        api<ApiResponse<PropertyListResponse>>(
          "/property/fetch-approve-property?page=1&limit=20&order=desc",
        ),
      ]);

      if (dashboardResponse?.data) {
        setDashboard(dashboardResponse.data);
      }

      if (userResponse?.data) {
        setUser(userResponse.data);
      }

      if (walletResponse?.data) {
        setWallet(walletResponse.data);
      }

      if (investmentsResponse?.data) {
        setInvestments(investmentsResponse.data.data ?? []);
      }

      const propertyData =
        propertiesResponse?.data?.data?.data ??
        propertiesResponse?.data?.data ??
        [];

      setProperties(Array.isArray(propertyData) ? propertyData : []);

      const approvedData =
        approvedResponse?.data?.data?.data ??
        approvedResponse?.data?.data ??
        [];

      setApprovedProperties(Array.isArray(approvedData) ? approvedData : []);

      setTransactions(
        Array.isArray(transactionsResponse?.data)
          ? transactionsResponse.data
          : [],
      );

      setTransactionTotalPages(
        Number(transactionsResponse?.meta?.total_pages ?? 1),
      );

      setTransactionStats(statsResponse ?? null);

      setNotifications(
        Array.isArray(notificationsResponse)
          ? notificationsResponse
          : [],
      );
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to load wallet data.";

      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadPageData();
  }, [transactionPage, transactionFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (transactionPage !== 1) {
        setTransactionPage(1);
      } else {
        void loadPageData();
      }
    }, 400);

    return () => window.clearTimeout(timer);
  }, [transactionSearch]);

  const unreadNotifications = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );

  const totalPortfolioValue = useMemo(() => {
    const invested = Number(
      dashboard?.summary?.total_invested ??
        dashboard?.summary?.total_invested ??
        investments.reduce(
          (total, investment) => total + Number(investment.amount ?? 0),
          0,
        ),
    );

    return Number.isFinite(invested) ? invested : 0;
  }, [dashboard, investments]);

  const totalAssets = useMemo(() => {
    const dashboardCount =
      dashboard?.summary?.total_investments ??
      dashboard?.summary?.total_investments;

    return Number(dashboardCount ?? investments.length ?? properties.length);
  }, [dashboard, investments.length, properties.length]);

  const totalReturns = useMemo(
    () =>
      Number(
        dashboard?.summary?.total_returns ??
          dashboard?.summary?.total_returns ??
          0,
      ),
    [dashboard],
  );

  const walletBalance = Number(wallet?.balance ?? 0);

  const deeds = useMemo<Deed[]>(() => {
    if (investments.length === 0) {
      return fallbackDeeds;
    }

    return investments.slice(0, 6).map((investment, index) => {
      const property = investment.property;

      const propertyRecord = properties.find(
        (item) =>
          item.id === investment.property_id ||
          item.id === property?.id,
      );

      const title =
        property?.property_title ||
        propertyRecord?.property_title ||
        `Digital Asset ${index + 1}`;

      const city =
        property?.city ||
        propertyRecord?.city ||
        propertyRecord?.state ||
        "Global";

      const shares = Number(investment.shares ?? 0);
      const amount = Number(investment.amount ?? 0);
      const ownership =
        shares > 0 && propertyRecord?.price
          ? `${Math.min(
              100,
              (amount / Number(propertyRecord.price)) * 100,
            ).toFixed(1)}%`
          : shares > 0
            ? `${shares} shares`
            : "—";

      return {
        id: `DEED #${String(index + 1).padStart(4, "0")}`,
        name: title,
        location: city,
        ownership,
        value: compactMoney(amount, wallet?.currency || "USD"),
        image:
          getImage(propertyRecord) ||
          fallbackImages[index % fallbackImages.length],
        propertyId:
          investment.property_id ||
          property?.id ||
          propertyRecord?.id,
      };
    });
  }, [investments, properties, wallet?.currency]);

  const displayedTransactions = useMemo(() => {
    if (transactions.length > 0) {
      return transactions;
    }

    return [];
  }, [transactions]);

  const openProperty = async (propertyId?: string) => {
    if (!propertyId) return;

    try {
      setSelectedProperty(null);
      setPropertyInvestment(null);

      const [propertyResponse, investmentResponse] = await Promise.all([
        api<ApiResponse<Property>>(`/property/${propertyId}`),
        api<ApiResponse<PropertyInvestment>>(
          `/investment/property/${propertyId}`,
        ),
      ]);

      setSelectedProperty(propertyResponse?.data ?? null);
      setPropertyInvestment(investmentResponse?.data ?? null);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load property details.",
      );
    }
  };

  const openTransaction = async (transactionId?: string) => {
    if (!transactionId) return;

    try {
      const response = await api<Transaction | ApiResponse<Transaction>>(
        `/transaction/${transactionId}`,
      );

      const transaction =
        response &&
        typeof response === "object" &&
        "data" in response
          ? response.data
          : response;

      if (transaction) {
        setSelectedTransaction(transaction as Transaction);
      }
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load transaction details.",
      );
    }
  };

  const markNotificationRead = async (notificationId?: string) => {
    if (!notificationId) return;

    try {
      await api(`/notification/${notificationId}/read`, {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification,
        ),
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update notification.",
      );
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
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update notifications.",
      );
    }
  };

  const firstName = user?.first_name || "Investor";
  const avatar =
    user?.avatar ||
    `https://ui-avatars.com/api/?name=${encodeURIComponent(
      `${user?.first_name || "I"} ${user?.last_name || ""}`,
    )}&background=00366c&color=fff`;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-6">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#dce8f4] border-t-[#00366c]" />
          <p className="text-sm font-medium text-[#00366c]">
            Preparing for DomyHeritage
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-24 font-sans text-[#191c1e]">
      <header className="sticky top-0 z-50 border-b border-[#e4e8ee] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-3"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white shadow-sm">
              <span className="material-symbols-outlined text-[23px]">
                account_balance_wallet
              </span>
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-sm font-extrabold tracking-tight text-[#00366c]">
                DomyHeritage
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                Digital Wallet
              </p>
            </div>
          </button>

          <nav className="hidden items-center gap-7 md:flex">
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="text-sm font-semibold text-slate-500 transition hover:text-[#00366c]"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate("/explore-properties")}
              className="text-sm font-semibold text-slate-500 transition hover:text-[#00366c]"
            >
              Explore Properties
            </button>
            <button
              type="button"
              onClick={() => navigate("/investment")}
              className="text-sm font-semibold text-slate-500 transition hover:text-[#00366c]"
            >
              Investments
            </button>
            <span className="border-b-2 border-[#ffc641] pb-1 text-sm font-bold text-[#00366c]">
              Wallet
            </span>
          </nav>

          <div className="relative flex items-center gap-2">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => setShowNotifications((current) => !current)}
              className="relative flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-[#f1f5f9] hover:text-[#00366c]"
            >
              <span className="material-symbols-outlined">
                notifications
              </span>
              {unreadNotifications > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#ffc641] px-1 text-[9px] font-black text-[#191c1e]">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate("/profile")}
              className="hidden h-10 w-10 overflow-hidden rounded-full border-2 border-white shadow-sm ring-1 ring-[#dce4ed] sm:block"
            >
              <img
                src={avatar}
                alt={`${firstName} profile`}
                className="h-full w-full object-cover"
              />
            </button>

            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileMenuOpen((current) => !current)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 md:hidden"
            >
              <span className="material-symbols-outlined">
                {mobileMenuOpen ? "close" : "menu"}
              </span>
            </button>

            {showNotifications && (
              <div className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-[#e4e8ee] bg-white shadow-xl">
                <div className="flex items-center justify-between border-b border-[#edf0f4] px-4 py-3">
                  <div>
                    <p className="text-sm font-extrabold text-[#00366c]">
                      Notifications
                    </p>
                    <p className="text-xs text-slate-400">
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
                    <div className="px-5 py-8 text-center text-sm text-slate-400">
                      No notifications
                    </div>
                  ) : (
                    notifications.map((notification) => (
                      <button
                        type="button"
                        key={notification.id}
                        onClick={() =>
                          void markNotificationRead(notification.id)
                        }
                        className={`w-full border-b border-[#f0f2f5] px-4 py-3 text-left transition hover:bg-[#f7f9fc] ${
                          notification.is_read ? "" : "bg-[#fffaf0]"
                        }`}
                      >
                        <div className="flex gap-3">
                          <span className="material-symbols-outlined mt-0.5 text-[20px] text-[#00366c]">
                            notifications
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#191c1e]">
                              {notification.title || "Notification"}
                            </p>
                            <p className="mt-1 text-xs leading-5 text-slate-500">
                              {notification.message}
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
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#e4e8ee] bg-white px-4 py-3 md:hidden">
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => navigate("/dashboard")}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                <span className="material-symbols-outlined">dashboard</span>
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => navigate("/explore-properties")}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                <span className="material-symbols-outlined">
                  travel_explore
                </span>
                Explore Properties
              </button>
              <button
                type="button"
                onClick={() => navigate("/investment")}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                <span className="material-symbols-outlined">
                  monitoring
                </span>
                Investments
              </button>
              <button
                type="button"
                onClick={() => navigate("/profile")}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                <span className="material-symbols-outlined">person</span>
                Profile
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {error && (
          <div className="mb-5 flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadPageData(true)}
              className="shrink-0 rounded-lg bg-white px-3 py-2 text-xs font-bold text-red-700 shadow-sm"
            >
              Retry
            </button>
          </div>
        )}

        <section className="mb-7 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-[#d4a017]">
              Secure wealth management
            </p>
            <h1 className="text-3xl font-black tracking-tight text-[#00366c] sm:text-4xl">
              Digital Wallet & Assets
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Manage your digital assets, investment holdings, wallet balance,
              and transaction activity from one secure portfolio.
            </p>
          </div>

          <button
            type="button"
            onClick={() => navigate("/investment")}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b4d91]"
          >
            <span className="material-symbols-outlined text-[20px]">
              add_circle
            </span>
            Invest
          </button>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Total Portfolio Value
                </p>
                <p className="mt-3 text-2xl font-black tracking-tight text-[#00366c]">
                  {money(
                    totalPortfolioValue,
                    wallet?.currency || "USD",
                  )}
                </p>
              </div>
              <span className="material-symbols-outlined rounded-xl bg-[#edf5ff] p-2 text-[#00366c]">
                account_balance
              </span>
            </div>
            <p className="mt-3 flex items-center gap-1 text-xs font-bold text-emerald-600">
              <span className="material-symbols-outlined text-[16px]">
                trending_up
              </span>
              {totalReturns > 0
                ? `+${compactMoney(
                    totalReturns,
                    wallet?.currency || "USD",
                  )} returns`
                : "Live portfolio value"}
            </p>
          </div>

          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Assets
                </p>
                <p className="mt-3 text-2xl font-black tracking-tight text-[#00366c]">
                  {totalAssets}
                </p>
              </div>
              <span className="material-symbols-outlined rounded-xl bg-[#fff8e6] p-2 text-[#d4a017]">
                token
              </span>
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500">
              Investment holdings
            </p>
          </div>

          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Wallet Balance
                </p>
                <p className="mt-3 text-2xl font-black tracking-tight text-[#00366c]">
                  {money(
                    walletBalance,
                    wallet?.currency || "USD",
                  )}
                </p>
              </div>
              <span className="material-symbols-outlined rounded-xl bg-[#edf5ff] p-2 text-[#00366c]">
                account_balance_wallet
              </span>
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500">
              {wallet?.is_active === false
                ? "Wallet inactive"
                : "Available wallet balance"}
            </p>
          </div>

          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Transactions
                </p>
                <p className="mt-3 text-2xl font-black tracking-tight text-[#00366c]">
                  {transactionStats?.total_transactions ??
                    transactions.length}
                </p>
              </div>
              <span className="material-symbols-outlined rounded-xl bg-[#edf5ff] p-2 text-[#00366c]">
                payments
              </span>
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500">
              {transactionStats?.completed ?? 0} completed
            </p>
          </div>
        </section>

        <section className="mt-6 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#d4a017]">
                  Portfolio
                </p>
                <h2 className="mt-1 text-lg font-black text-[#00366c]">
                  Capital Allocation
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowPortfolio((current) => !current)}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#d9e2ec] px-3 py-2 text-xs font-bold text-[#00366c] hover:bg-[#f7f9fc]"
              >
                {showPortfolio ? "Collapse" : "Expand Portfolio"}
                <span className="material-symbols-outlined text-[17px]">
                  {showPortfolio ? "expand_less" : "arrow_forward"}
                </span>
              </button>
            </div>

            <div className="mt-6 space-y-5">
              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-slate-700">
                    Available Funds
                  </span>
                  <span className="text-sm font-black text-[#00366c]">
                    {money(
                      walletBalance,
                      wallet?.currency || "USD",
                    )}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#ffc641]"
                    style={{
                      width: `${Math.min(
                        100,
                        totalPortfolioValue > 0
                          ? (walletBalance / totalPortfolioValue) * 100
                          : 0,
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-slate-700">
                    Invested Capital
                  </span>
                  <span className="text-sm font-black text-[#00366c]">
                    {money(
                      totalPortfolioValue,
                      wallet?.currency || "USD",
                    )}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#00366c]"
                    style={{
                      width: "100%",
                    }}
                  />
                </div>
              </div>

              {showPortfolio && (
                <>
                  <div className="grid gap-3 border-t border-[#edf0f4] pt-5 sm:grid-cols-3">
                    <div className="rounded-xl bg-[#f7f9fc] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Active
                      </p>
                      <p className="mt-2 text-xl font-black text-[#00366c]">
                        {dashboard?.summary?.active_investments ??
                          dashboard?.summary?.active_investments ??
                          0}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#f7f9fc] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Matured
                      </p>
                      <p className="mt-2 text-xl font-black text-[#00366c]">
                        {dashboard?.summary?.matured_investments ??
                          dashboard?.summary?.matured_investments ??
                          0}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#f7f9fc] p-4">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Total Returns
                      </p>
                      <p className="mt-2 text-xl font-black text-emerald-600">
                        {compactMoney(
                          totalReturns,
                          wallet?.currency || "USD",
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-[#edf0f4] pt-5">
                    <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                      Investment Holdings
                    </p>

                    {investments.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#d8e1eb] px-5 py-8 text-center">
                        <span className="material-symbols-outlined text-3xl text-slate-300">
                          token
                        </span>
                        <p className="mt-2 text-sm font-semibold text-slate-500">
                          No investment holdings found.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {investments.slice(0, 5).map((investment) => (
                          <button
                            type="button"
                            key={investment.id}
                            onClick={() =>
                              void openProperty(
                                investment.property_id ||
                                  investment.property?.id,
                              )
                            }
                            className="flex w-full items-center justify-between rounded-xl border border-[#edf0f4] px-4 py-3 text-left transition hover:border-[#cbd8e7] hover:bg-[#f9fbfd]"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-[#00366c]">
                                {investment.property?.property_title ||
                                  "Investment"}
                              </p>
                              <p className="mt-1 text-xs text-slate-400">
                                {investment.shares ?? 0} shares ·{" "}
                                {titleCase(investment.status)}
                              </p>
                            </div>
                            <p className="ml-4 shrink-0 text-sm font-black text-[#191c1e]">
                              {compactMoney(
                                investment.amount,
                                wallet?.currency || "USD",
                              )}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-[#e2e8f0] bg-[#00366c] p-5 text-white shadow-sm sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#ffc641]">
                  Secure Wallet
                </p>
                <h2 className="mt-2 text-xl font-black">
                  Your assets are protected
                </h2>
              </div>
              <span className="material-symbols-outlined text-[28px] text-[#ffc641]">
                verified_user
              </span>
            </div>

            <p className="mt-4 text-sm leading-6 text-blue-100">
              Your wallet activity and digital asset records are connected to
              your authenticated DomyHeritage account.
            </p>

            <div className="mt-6 flex items-center gap-3 rounded-xl bg-white/10 p-4">
              <span className="material-symbols-outlined text-[#ffc641]">
                lock
              </span>
              <div>
                <p className="text-sm font-bold">Verified</p>
                <p className="text-xs text-blue-100">
                  Account security status
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/settings")}
              className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-white hover:text-[#ffc641]"
            >
              Security settings
              <span className="material-symbols-outlined text-[17px]">
                arrow_forward
              </span>
            </button>
          </div>
        </section>

        <section className="mt-7">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#d4a017]">
                Digital ownership
              </p>
              <h2 className="mt-1 text-xl font-black text-[#00366c]">
                Digital Asset Deeds
              </h2>
            </div>

            <button
              type="button"
              onClick={() => navigate("/property-search-filters")}
              className="inline-flex items-center gap-2 text-sm font-bold text-[#00366c] hover:text-[#0b4d91]"
            >
              View Registry
              <span className="material-symbols-outlined text-[18px]">
                arrow_forward
              </span>
            </button>
          </div>

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {deeds.map((deed) => (
              <button
                type="button"
                key={deed.id}
                onClick={() => void openProperty(deed.propertyId)}
                disabled={!deed.propertyId}
                className="group overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-default disabled:hover:translate-y-0"
              >
                <div className="relative h-52 overflow-hidden">
                  <img
                    src={deed.image}
                    alt={deed.name}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#00366c]">
                    {deed.id}
                  </span>
                  <span className="absolute bottom-4 left-4 flex items-center gap-1.5 text-xs font-bold text-white">
                    <span className="material-symbols-outlined text-[17px]">
                      verified
                    </span>
                    Digital deed
                  </span>
                </div>

                <div className="p-5">
                  <h3 className="text-base font-black text-[#00366c]">
                    {deed.name}
                  </h3>
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                    <span className="material-symbols-outlined text-[15px]">
                      location_on
                    </span>
                    {deed.location}
                  </p>

                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[#f7f9fc] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Ownership
                      </p>
                      <p className="mt-1 text-sm font-black text-[#00366c]">
                        {deed.ownership}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#f7f9fc] p-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Value
                      </p>
                      <p className="mt-1 text-sm font-black text-[#00366c]">
                        {deed.value}
                      </p>
                    </div>
                  </div>

                  {deed.propertyId && (
                    <div className="mt-4 flex items-center justify-between border-t border-[#edf0f4] pt-4">
                      <span className="text-xs font-semibold text-slate-400">
                        View property details
                      </span>
                      <span className="material-symbols-outlined text-[19px] text-[#00366c]">
                        arrow_forward
                      </span>
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="mt-7 rounded-2xl border border-[#e2e8f0] bg-white shadow-sm">
          <div className="border-b border-[#edf0f4] p-5 sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#d4a017]">
                  Financial activity
                </p>
                <h2 className="mt-1 text-xl font-black text-[#00366c]">
                  Transaction History
                </h2>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400">
                    search
                  </span>
                  <input
                    value={transactionSearch}
                    onChange={(event) =>
                      setTransactionSearch(event.target.value)
                    }
                    placeholder="Search transactions"
                    className="h-10 w-full rounded-lg border border-[#dce3eb] bg-white pl-10 pr-3 text-xs outline-none transition focus:border-[#00366c] sm:w-52"
                  />
                </div>

                <select
                  value={transactionFilter}
                  onChange={(event) => {
                    setTransactionFilter(event.target.value);
                    setTransactionPage(1);
                  }}
                  className="h-10 rounded-lg border border-[#dce3eb] bg-white px-3 text-xs font-semibold text-slate-600 outline-none focus:border-[#00366c]"
                >
                  <option value="all">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="in_escrow">In escrow</option>
                  <option value="completed">Completed</option>
                  <option value="disputed">Disputed</option>
                  <option value="failed">Failed</option>
                  <option value="refunded">Refunded</option>
                </select>

                <button
                  type="button"
                  onClick={() => void loadPageData(true)}
                  className="flex h-10 items-center justify-center rounded-lg border border-[#dce3eb] px-3 text-slate-600 hover:bg-slate-50"
                  aria-label="Refresh transactions"
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      refreshing ? "animate-spin" : ""
                    }`}
                  >
                    refresh
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead>
                <tr className="border-b border-[#edf0f4] bg-[#fafbfd]">
                  <th className="px-5 py-3 text-left text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Transaction
                  </th>
                  <th className="px-5 py-3 text-left text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Status
                  </th>
                  <th className="px-5 py-3 text-left text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Date
                  </th>
                  <th className="px-5 py-3 text-right text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Amount
                  </th>
                </tr>
              </thead>

              <tbody>
                {displayedTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-12 text-center">
                      <span className="material-symbols-outlined text-4xl text-slate-300">
                        receipt_long
                      </span>
                      <p className="mt-2 text-sm font-semibold text-slate-500">
                        No transactions found.
                      </p>
                    </td>
                  </tr>
                ) : (
                  displayedTransactions.map((transaction) => {
                    const isPositive =
                      transaction.type?.includes("yield") ||
                      transaction.type?.includes("refund") ||
                      transaction.type?.includes("deposit") ||
                      transaction.type?.includes("top_up");

                    const status = transaction.status || "pending";

                    return (
                      <tr
                        key={transaction.id}
                        onClick={() =>
                          void openTransaction(transaction.id)
                        }
                        className="cursor-pointer border-b border-[#edf0f4] transition hover:bg-[#fafbfd]"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf5ff] text-[#00366c]">
                              <span className="material-symbols-outlined text-[20px]">
                                {transaction.type === "property_purchase"
                                  ? "business"
                                  : "payments"}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-[#00366c]">
                                {titleCase(transaction.type)}
                              </p>
                              <p className="mt-1 truncate text-xs text-slate-400">
                                {transaction.reference ||
                                  transaction.property?.property_title ||
                                  "DomyHeritage transaction"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ${
                              status === "completed"
                                ? "bg-emerald-50 text-emerald-700"
                                : status === "failed" ||
                                    status === "refunded"
                                  ? "bg-red-50 text-red-700"
                                  : status === "in_escrow"
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-blue-50 text-[#00366c]"
                            }`}
                          >
                            {titleCase(status)}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-xs font-medium text-slate-500">
                          {formatDate(transaction.created_at)}
                        </td>

                        <td
                          className={`px-5 py-4 text-right text-sm font-black ${
                            isPositive
                              ? "text-emerald-600"
                              : "text-[#00366c]"
                          }`}
                        >
                          {isPositive ? "+" : ""}
                          {money(
                            transaction.amount,
                            transaction.currency || wallet?.currency || "USD",
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {transactionTotalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#edf0f4] px-5 py-4">
              <p className="text-xs text-slate-400">
                Page {transactionPage} of {transactionTotalPages}
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={transactionPage <= 1}
                  onClick={() =>
                    setTransactionPage((page) => Math.max(1, page - 1))
                  }
                  className="rounded-lg border border-[#dce3eb] px-3 py-2 text-xs font-bold text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                <button
                  type="button"
                  disabled={transactionPage >= transactionTotalPages}
                  onClick={() =>
                    setTransactionPage((page) =>
                      Math.min(transactionTotalPages, page + 1),
                    )
                  }
                  className="rounded-lg border border-[#dce3eb] px-3 py-2 text-xs font-bold text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>

        {approvedProperties.length > 0 && (
          <section className="mt-7 rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#d4a017]">
                  Property Registry
                </p>
                <h2 className="mt-1 text-xl font-black text-[#00366c]">
                  Approved Opportunities
                </h2>
              </div>

              <button
                type="button"
                onClick={() => navigate("/property-search-filters")}
                className="text-sm font-bold text-[#00366c] hover:underline"
              >
                Explore all
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {approvedProperties.slice(0, 3).map((property) => (
                <button
                  type="button"
                  key={property.id}
                  onClick={() => void openProperty(property.id)}
                  className="overflow-hidden rounded-xl border border-[#edf0f4] text-left transition hover:border-[#cbd8e7] hover:shadow-sm"
                >
                  <div className="h-32 overflow-hidden bg-slate-100">
                    <img
                      src={
                        getImage(property) ||
                        fallbackImages[
                          approvedProperties.indexOf(property) %
                            fallbackImages.length
                        ]
                      }
                      alt={property.property_title || "Property"}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-4">
                    <p className="truncate text-sm font-black text-[#00366c]">
                      {property.property_title || "Property"}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {property.city || property.state || "Location unavailable"}
                    </p>
                    <p className="mt-3 text-sm font-black text-[#191c1e]">
                      {money(
                        property.price,
                        property.currency || wallet?.currency || "USD",
                      )}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#e1e7ee] bg-white/95 px-2 py-2 shadow-[0_-4px_20px_rgba(0,0,0,0.05)] backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-4">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex flex-col items-center gap-1 py-2 text-slate-400"
          >
            <span className="material-symbols-outlined text-[21px]">
              home
            </span>
            <span className="text-[10px] font-bold">Home</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/explore-properties")}
            className="flex flex-col items-center gap-1 py-2 text-slate-400"
          >
            <span className="material-symbols-outlined text-[21px]">
              travel_explore
            </span>
            <span className="text-[10px] font-bold">Explore</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/investment")}
            className="flex flex-col items-center gap-1 py-2 text-slate-400"
          >
            <span className="material-symbols-outlined text-[21px]">
              monitoring
            </span>
            <span className="text-[10px] font-bold">Invest</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/digital-wallet-assets")}
            className="flex flex-col items-center gap-1 py-2 text-[#00366c]"
          >
            <span className="material-symbols-outlined text-[21px]">
              account_balance_wallet
            </span>
            <span className="text-[10px] font-black">Wallet</span>
          </button>
        </div>
      </nav>

      {selectedProperty && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#001a33]/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="relative h-52 overflow-hidden sm:h-64">
              <img
                src={
                  getImage(selectedProperty) ||
                  fallbackImages[0]
                }
                alt={selectedProperty.property_title || "Property"}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => {
                  setSelectedProperty(null);
                  setPropertyInvestment(null);
                }}
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#00366c] shadow"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-5 sm:p-6">
              <p className="text-xs font-bold uppercase tracking-wider text-[#d4a017]">
                Property details
              </p>
              <h2 className="mt-1 text-2xl font-black text-[#00366c]">
                {selectedProperty.property_title || "Property"}
              </h2>
              <p className="mt-2 flex items-center gap-1 text-sm text-slate-500">
                <span className="material-symbols-outlined text-[17px]">
                  location_on
                </span>
                {[
                  selectedProperty.address,
                  selectedProperty.city,
                  selectedProperty.state,
                  selectedProperty.country,
                ]
                  .filter(Boolean)
                  .join(", ") || "Location unavailable"}
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-[#f7f9fc] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Price
                  </p>
                  <p className="mt-1 text-lg font-black text-[#00366c]">
                    {money(
                      selectedProperty.price,
                      selectedProperty.currency ||
                        wallet?.currency ||
                        "USD",
                    )}
                  </p>
                </div>

                <div className="rounded-xl bg-[#f7f9fc] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Availability
                  </p>
                  <p className="mt-1 text-sm font-black text-[#00366c]">
                    {titleCase(selectedProperty.availability_status)}
                  </p>
                </div>

                <div className="rounded-xl bg-[#f7f9fc] p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Verification
                  </p>
                  <p className="mt-1 text-sm font-black text-emerald-600">
                    {selectedProperty.is_verified
                      ? "Verified"
                      : "Pending"}
                  </p>
                </div>
              </div>

              {propertyInvestment && (
                <div className="mt-5 rounded-xl border border-[#e2e8f0] p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#d4a017]">
                    Investment details
                  </p>

                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <p className="text-[10px] text-slate-400">
                        Total shares
                      </p>
                      <p className="mt-1 font-black text-[#00366c]">
                        {propertyInvestment.total_shares ?? "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">
                        Purchased
                      </p>
                      <p className="mt-1 font-black text-[#00366c]">
                        {propertyInvestment.purchased_shares ?? "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">
                        Available
                      </p>
                      <p className="mt-1 font-black text-[#00366c]">
                        {propertyInvestment.available_shares ?? "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400">
                        Sold
                      </p>
                      <p className="mt-1 font-black text-[#00366c]">
                        {propertyInvestment.percentage_sold != null
                          ? `${propertyInvestment.percentage_sold}%`
                          : "—"}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProperty(null);
                    setPropertyInvestment(null);
                  }}
                  className="rounded-xl border border-[#dce3eb] px-5 py-3 text-sm font-bold text-slate-600"
                >
                  Close
                </button>
                {selectedProperty.id && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/property/${selectedProperty.id}`)
                    }
                    className="rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white"
                  >
                    Open Property
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedTransaction && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#001a33]/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#d4a017]">
                  Transaction details
                </p>
                <h2 className="mt-1 text-xl font-black text-[#00366c]">
                  {titleCase(selectedTransaction.type)}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTransaction(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f7f9fc] text-[#00366c]"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-[#f7f9fc] p-4">
                <span className="text-xs font-semibold text-slate-400">
                  Amount
                </span>
                <span className="text-lg font-black text-[#00366c]">
                  {money(
                    selectedTransaction.amount,
                    selectedTransaction.currency ||
                      wallet?.currency ||
                      "USD",
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-[#edf0f4] py-3">
                <span className="text-xs text-slate-400">Reference</span>
                <span className="max-w-[60%] truncate text-xs font-bold text-[#191c1e]">
                  {selectedTransaction.reference || "—"}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-[#edf0f4] py-3">
                <span className="text-xs text-slate-400">Status</span>
                <span className="text-xs font-bold text-[#00366c]">
                  {titleCase(selectedTransaction.status)}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-[#edf0f4] py-3">
                <span className="text-xs text-slate-400">Date</span>
                <span className="text-xs font-bold text-[#191c1e]">
                  {formatDate(selectedTransaction.created_at)}
                </span>
              </div>

              <div className="flex items-center justify-between py-3">
                <span className="text-xs text-slate-400">Property</span>
                <span className="max-w-[60%] truncate text-right text-xs font-bold text-[#191c1e]">
                  {selectedTransaction.property?.property_title || "—"}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedTransaction(null)}
              className="mt-5 w-full rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DigitalWalletAssets;
