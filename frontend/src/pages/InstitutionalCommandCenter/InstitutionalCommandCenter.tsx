import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  FileText,
  Home,
  Landmark,
  Menu,
  PieChart,
  Search,
  Settings,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type DashboardResponse = {
  success?: boolean;
  data?: {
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
};

type Investment = {
  id?: string;
  shares?: number;
  amount?: number | string;
  status?: string;
  returns?: number | string | null;
  maturity_date?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price_per_share?: number | string;
  };
};

type InvestmentsResponse = {
  success?: boolean;
  data?: {
    data?: Investment[];
    summary?: {
      total_investments?: number;
      total_invested?: number | string;
    };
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
    images?: {
      id?: string;
      url?: string;
      is_primary?: boolean;
    }[];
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
  total_amount_spent?: number | string;
};

type UserResponse = {
  success?: boolean;
  data?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    role?: string;
    avatar?: string | null;
    phone?: string;
  };
};

type Property = {
  id?: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: number | string;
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
  images?: {
    id?: string;
    image_url?: string;
    is_primary?: boolean;
  }[];
};

type PropertiesResponse = {
  success?: boolean;
  data?: {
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
};

type DocumentItem = {
  id?: string;
  user_id?: string;
  property_id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
  };
};

type DocumentsResponse = {
  success?: boolean;
  data?: {
    data?: DocumentItem[];
    total?: number;
  };
};

type NotificationItem = {
  id?: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

type SupportTicket = {
  id?: string;
  email?: string;
  issue_title?: string;
  issue_description?: string;
  user_id?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
};

type SupportResponse = {
  data?: SupportTicket[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

const formatMoney = (
  value: number | string | undefined | null,
  currency = "NGN",
) => {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount)) {
    return `${currency} 0`;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
};

const formatCompactMoney = (
  value: number | string | undefined | null,
) => {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount)) {
    return "₦0";
  }

  if (amount >= 1_000_000_000) {
    return `₦${(amount / 1_000_000_000).toFixed(2)}B`;
  }

  if (amount >= 1_000_000) {
    return `₦${(amount / 1_000_000).toFixed(1)}M`;
  }

  if (amount >= 1_000) {
    return `₦${(amount / 1_000).toFixed(1)}K`;
  }

  return formatMoney(amount);
};

const formatRelativeTime = (value?: string) => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);

  if (minutes < 1) {
    return "Just now";
  }

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  }

  const days = Math.floor(hours / 24);

  return `${days} day${days === 1 ? "" : "s"} ago`;
};

const getInitials = (
  firstName?: string,
  lastName?: string,
) => {
  const first = firstName?.trim().charAt(0) || "";
  const last = lastName?.trim().charAt(0) || "";

  return `${first}${last}`.toUpperCase() || "U";
};

const normalizeArray = <T,>(value: unknown): T[] => {
  return Array.isArray(value) ? value : [];
};

const statusLabel = (status?: string) => {
  if (!status) {
    return "Unknown";
  }

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const statusClass = (status?: string) => {
  switch (status) {
    case "completed":
    case "active":
      return "bg-emerald-50 text-emerald-700";

    case "pending":
    case "in_escrow":
      return "bg-amber-50 text-amber-700";

    case "failed":
    case "disputed":
    case "refunded":
      return "bg-red-50 text-red-700";

    default:
      return "bg-slate-100 text-slate-600";
  }
};

export default function InstitutionalCommandCenter() {
  const [dashboard, setDashboard] =
    useState<DashboardResponse["data"]>();
  const [investments, setInvestments] =
    useState<Investment[]>([]);
  const [transactions, setTransactions] =
    useState<Transaction[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats>();
  const [user, setUser] =
    useState<UserResponse["data"]>();
  const [properties, setProperties] =
    useState<Property[]>([]);
  const [documents, setDocuments] =
    useState<DocumentItem[]>([]);
  const [notifications, setNotifications] =
    useState<NotificationItem[]>([]);
  const [supportTickets, setSupportTickets] =
    useState<SupportTicket[]>([]);

  const [search, setSearch] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);
  const [notificationOpen, setNotificationOpen] =
    useState(false);
  const [helpOpen, setHelpOpen] =
    useState(false);
  const [loading, setLoading] =
    useState(true);
  const [error, setError] =
    useState("");

  const loadDashboard = async () => {
    setLoading(true);
    setError("");

    const results = await Promise.allSettled([
      api<DashboardResponse>("/dashboard/investor"),
      api<InvestmentsResponse>("/investment/my-investments"),
      api<TransactionHistoryResponse>(
        "/transaction/my-history?page=1&limit=10&order=desc",
      ),
      api<TransactionStats>("/transaction/stats/my-stat"),
      api<UserResponse>("/user/fetch-user"),
      api<PropertiesResponse>(
        "/property/fetch-approve-property?page=1&limit=10&order=desc&sort=newest",
      ),
      api<DocumentsResponse>("/document-vault/my-documents"),
      api<NotificationItem[]>(
        "/notification/my-notifications",
      ),
      api<SupportResponse>(
        "/support/my-support?page=1&limit=10&order=desc",
      ),
    ]);

    const [
      dashboardResult,
      investmentsResult,
      transactionsResult,
      statsResult,
      userResult,
      propertiesResult,
      documentsResult,
      notificationsResult,
      supportResult,
    ] = results;

    if (dashboardResult.status === "fulfilled") {
      setDashboard(
        dashboardResult.value?.data,
      );
    }

    if (investmentsResult.status === "fulfilled") {
      const value = investmentsResult.value;

      setInvestments(
        normalizeArray<Investment>(
          value?.data?.data,
        ),
      );
    }

    if (transactionsResult.status === "fulfilled") {
      setTransactions(
        normalizeArray<Transaction>(
          transactionsResult.value?.data,
        ),
      );
    }

    if (statsResult.status === "fulfilled") {
      setTransactionStats(
        statsResult.value,
      );
    }

    if (userResult.status === "fulfilled") {
      setUser(userResult.value?.data);
    }

    if (propertiesResult.status === "fulfilled") {
      setProperties(
        normalizeArray<Property>(
          propertiesResult.value?.data?.data?.data,
        ),
      );
    }

    if (documentsResult.status === "fulfilled") {
      setDocuments(
        normalizeArray<DocumentItem>(
          documentsResult.value?.data?.data,
        ),
      );
    }

    if (notificationsResult.status === "fulfilled") {
      setNotifications(
        normalizeArray<NotificationItem>(
          notificationsResult.value,
        ),
      );
    }

    if (supportResult.status === "fulfilled") {
      setSupportTickets(
        normalizeArray<SupportTicket>(
          supportResult.value?.data,
        ),
      );
    }

    const allFailed = results.every(
      (result) => result.status === "rejected",
    );

    if (allFailed) {
      setError(
        "Unable to load institutional dashboard data.",
      );
    }

    setLoading(false);
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const summary = dashboard?.summary;

  const totalInvested =
    summary?.total_invested ??
    investments.reduce(
      (total, investment) =>
        total + Number(investment.amount ?? 0),
      0,
    );

  const totalReturns =
    summary?.total_returns ?? 0;

  const totalInvestments =
    summary?.total_investments ??
    investments.length;

  const activeInvestments =
    summary?.active_investments ??
    investments.filter(
      (investment) =>
        investment.status === "active",
    ).length;

  const maturedInvestments =
    summary?.matured_investments ??
    investments.filter(
      (investment) =>
        investment.status === "matured",
    ).length;

  const unreadNotifications =
    notifications.filter(
      (notification) =>
        !notification.is_read,
    ).length;

  const filteredTransactions = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) {
      return transactions;
    }

    return transactions.filter((transaction) => {
      const values = [
        transaction.reference,
        transaction.status,
        transaction.type,
        transaction.property?.property_title,
        transaction.property?.city,
        transaction.property?.state,
      ];

      return values.some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(term),
      );
    });
  }, [transactions, search]);

  const filteredInvestments = useMemo(() => {
    const term = search.trim().toLowerCase();

    if (!term) {
      return investments;
    }

    return investments.filter((investment) => {
      const values = [
        investment.property?.property_title,
        investment.property?.city,
        investment.property?.state,
        investment.status,
      ];

      return values.some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(term),
      );
    });
  }, [investments, search]);

  const portfolioMix = useMemo(() => {
    const categories = new Map<
      string,
      number
    >();

    investments.forEach((investment) => {
      const category =
        investment.property?.property_title ||
        "Other Assets";

      const amount = Number(
        investment.amount ?? 0,
      );

      categories.set(
        category,
        (categories.get(category) || 0) +
          amount,
      );
    });

    const entries = Array.from(
      categories.entries(),
    ).sort((a, b) => b[1] - a[1]);

    const total = entries.reduce(
      (sum, [, value]) => sum + value,
      0,
    );

    return entries
      .slice(0, 4)
      .map(([name, value]) => ({
        name,
        value,
        percentage:
          total > 0
            ? Math.round(
                (value / total) * 100,
              )
            : 0,
      }));
  }, [investments]);

  const activity = useMemo(() => {
    return filteredTransactions
      .slice(0, 6)
      .map((transaction) => ({
        id:
          transaction.id ||
          transaction.reference ||
          crypto.randomUUID(),
        title:
          transaction.property
            ?.property_title ||
          statusLabel(transaction.type),
        subtitle:
          transaction.reference ||
          transaction.property?.city ||
          "Transaction",
        time: formatRelativeTime(
          transaction.created_at,
        ),
        status: transaction.status,
        amount: transaction.amount,
      }));
  }, [filteredTransactions]);

  const handleMarkNotificationRead = async (
    notificationId?: string,
  ) => {
    if (!notificationId) {
      return;
    }

    try {
      await api(
        `/notification/${notificationId}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? {
                ...notification,
                is_read: true,
              }
            : notification,
        ),
      );
    } catch {
      // Keep existing notification state when the request fails.
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api(
        "/notification/read-all",
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
        })),
      );
    } catch {
      // Keep existing notification state when the request fails.
    }
  };

  const exportReport = () => {
    const report = {
      generated_at:
        new Date().toISOString(),
      user,
      dashboard,
      transactionStats,
      investments,
      transactions,
      documents,
      properties,
      supportTickets,
    };

    const blob = new Blob(
      [JSON.stringify(report, null, 2)],
      {
        type: "application/json",
      },
    );

    const url = URL.createObjectURL(blob);
    const anchor =
      document.createElement("a");

    anchor.href = url;
    anchor.download =
      "domyheritage-institutional-report.json";

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  };

  const navItems = [
    {
      label: "Dashboard",
      href: "/institutional-command-center",
      icon: Home,
    },
    {
      label: "Portfolio",
      href: "/investment",
      icon: PieChart,
    },
    {
      label: "Transactions",
      href: "/transactions",
      icon: Activity,
    },
    {
      label: "Documents",
      href: "/shared-documents",
      icon: FileText,
    },
    {
      label: "Analytics",
      href: "/digital-deed-analytics-desktop",
      icon: TrendingUp,
    },
  ];

  const firstName =
    user?.first_name || "Investor";

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-20 border-r border-slate-200 bg-white lg:flex lg:flex-col">
        <div className="flex h-16 items-center justify-center border-b border-slate-100">
          <Link
            to="/institutional-command-center"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white"
          >
            <Landmark size={21} />
          </Link>
        </div>

        <nav className="flex flex-1 flex-col items-center gap-3 py-6">
          {navItems.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                to={item.href}
                title={item.label}
                className={`flex h-11 w-11 items-center justify-center rounded-xl transition ${
                  item.href ===
                  "/institutional-command-center"
                    ? "bg-[#00366c] text-white"
                    : "text-slate-500 hover:bg-slate-100 hover:text-[#00366c]"
                }`}
              >
                <Icon size={20} />
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col items-center gap-3 border-t border-slate-100 py-5">
          <Link
            to="/settings"
            title="Settings"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[#00366c]"
          >
            <Settings size={20} />
          </Link>
        </div>
      </aside>

      <header className="fixed inset-x-0 top-0 z-30 h-16 border-b border-slate-200 bg-white/95 backdrop-blur lg:left-20">
        <div className="flex h-full items-center justify-between gap-4 px-4 md:px-6">
          <button
            type="button"
            onClick={() =>
              setMobileMenuOpen(true)
            }
            className="rounded-lg p-2 text-slate-600 lg:hidden"
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>

          <div className="relative hidden max-w-xl flex-1 md:block">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search properties, transactions, clients..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm outline-none transition focus:border-[#00366c] focus:bg-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setNotificationOpen(
                  (current) => !current,
                )
              }
              className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell size={19} />

              {unreadNotifications > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                  {unreadNotifications > 9
                    ? "9+"
                    : unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() =>
                setHelpOpen(
                  (current) => !current,
                )
              }
              className="hidden h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 sm:flex"
              aria-label="Help"
            >
              <CircleHelp size={19} />
            </button>

            <Link
              to="/institution-portfolio"
              className="hidden rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91] sm:block"
            >
              Invest Now
            </Link>

            <Link
              to="/profile"
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#00366c] text-sm font-semibold text-white"
            >
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={`${user.first_name || ""} ${user.last_name || ""}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(
                  user?.first_name,
                  user?.last_name,
                )
              )}
            </Link>
          </div>
        </div>

        {notificationOpen && (
          <div className="absolute right-4 top-14 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div>
                <h3 className="font-semibold text-slate-900">
                  Notifications
                </h3>
                <p className="text-xs text-slate-500">
                  {unreadNotifications} unread
                </p>
              </div>

              {unreadNotifications > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    void handleMarkAllRead()
                  }
                  className="text-xs font-semibold text-[#00366c]"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-slate-500">
                  No notifications.
                </div>
              ) : (
                notifications
                  .slice(0, 8)
                  .map((notification) => (
                    <button
                      key={notification.id}
                      type="button"
                      onClick={() =>
                        void handleMarkNotificationRead(
                          notification.id,
                        )
                      }
                      className={`w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                        notification.is_read
                          ? ""
                          : "bg-blue-50/40"
                      }`}
                    >
                      <div className="flex gap-3">
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#00366c]">
                          <Bell size={15} />
                        </div>

                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-800">
                            {notification.title ||
                              "Notification"}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {notification.message}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {formatRelativeTime(
                              notification.created_at,
                            )}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))
              )}
            </div>
          </div>
        )}

        {helpOpen && (
          <div className="absolute right-16 top-14 w-80 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                <CircleHelp size={18} />
              </div>
              <div>
                <h3 className="font-semibold">
                  Help Center
                </h3>
                <p className="text-xs text-slate-500">
                  {supportTickets.length} support
                  ticket
                  {supportTickets.length === 1
                    ? ""
                    : "s"}
                </p>
              </div>
            </div>

            <Link
              to="/help"
              className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Open support center
              <ArrowRight size={16} />
            </Link>
          </div>
        )}
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() =>
              setMobileMenuOpen(false)
            }
            className="absolute inset-0 bg-slate-900/40"
          />

          <aside className="relative flex h-full w-72 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
              <Link
                to="/institutional-command-center"
                onClick={() =>
                  setMobileMenuOpen(false)
                }
                className="flex items-center gap-3"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
                  <Landmark size={20} />
                </span>
                <span className="font-bold text-[#00366c]">
                  DomyHeritage
                </span>
              </Link>

              <button
                type="button"
                onClick={() =>
                  setMobileMenuOpen(false)
                }
                className="rounded-lg p-2 text-slate-500"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="flex flex-1 flex-col gap-1 p-4">
              {navItems.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() =>
                      setMobileMenuOpen(false)
                    }
                    className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium ${
                      item.href ===
                      "/institutional-command-center"
                        ? "bg-[#00366c] text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon size={19} />
                    {item.label}
                  </Link>
                );
              })}

              <Link
                to="/settings"
                onClick={() =>
                  setMobileMenuOpen(false)
                }
                className="mt-2 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                <Settings size={19} />
                Settings
              </Link>
            </nav>

            <div className="border-t border-slate-100 p-4">
              <Link
                to="/investment"
                onClick={() =>
                  setMobileMenuOpen(false)
                }
                className="flex items-center justify-center rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white"
              >
                New Investment
              </Link>
            </div>
          </aside>
        </div>
      )}

      <main className="px-4 pb-28 pt-24 md:px-6 lg:ml-20 lg:px-8">
        <div className="mx-auto max-w-[1280px]">
          <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <p className="mb-1 text-sm font-medium text-[#0b4d91]">
                Institutional Command Center
              </p>

              <h1 className="text-2xl font-bold tracking-tight text-[#00366c] md:text-3xl">
                Welcome back, {firstName}
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Monitor your institutional portfolio,
                investments and operations.
              </p>
            </div>

            <button
              type="button"
              onClick={exportReport}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-[#00366c] hover:text-[#00366c]"
            >
              <FileText size={17} />
              Export Report
            </button>
          </div>

          {error && (
            <div className="mb-6 flex items-center gap-3 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle size={18} />
              <span>{error}</span>
              <button
                type="button"
                onClick={() =>
                  void loadDashboard()
                }
                className="ml-auto font-semibold underline"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="flex min-h-[420px] items-center justify-center">
              <div className="text-center">
                <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#00366c]" />
                <p className="text-sm font-medium text-[#00366c]">
                  Preparing for DomyHeritage
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-500">
                      Total AUM
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                      <Wallet size={18} />
                    </span>
                  </div>

                  <p className="text-2xl font-bold text-[#00366c]">
                    {formatCompactMoney(
                      totalInvested,
                    )}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Total invested capital
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-500">
                      Active Investments
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <TrendingUp size={18} />
                    </span>
                  </div>

                  <p className="text-2xl font-bold text-slate-900">
                    {activeInvestments}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {maturedInvestments} matured
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-500">
                      Total Returns
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                      <Landmark size={18} />
                    </span>
                  </div>

                  <p className="text-2xl font-bold text-slate-900">
                    {formatCompactMoney(
                      totalReturns,
                    )}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Recorded investment returns
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-500">
                      Transactions
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                      <Activity size={18} />
                    </span>
                  </div>

                  <p className="text-2xl font-bold text-slate-900">
                    {transactionStats?.total_transactions ??
                      transactions.length}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {transactionStats?.completed ??
                      0} completed
                  </p>
                </div>
              </div>

              <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
                <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                    <div>
                      <h2 className="font-semibold text-slate-900">
                        Operational Activity
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Recent investment and transaction activity
                      </p>
                    </div>

                    <Link
                      to="/transactions"
                      className="flex items-center gap-1 text-sm font-semibold text-[#00366c]"
                    >
                      View all
                      <ArrowRight size={15} />
                    </Link>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {activity.length === 0 ? (
                      <div className="px-5 py-12 text-center">
                        <Activity className="mx-auto mb-3 text-slate-300" />
                        <p className="text-sm text-slate-500">
                          No transaction activity found.
                        </p>
                      </div>
                    ) : (
                      activity.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-4 px-5 py-4"
                        >
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                            <Activity size={17} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800">
                              {item.title}
                            </p>
                            <p className="mt-1 truncate text-xs text-slate-500">
                              {item.subtitle}
                            </p>
                          </div>

                          <div className="hidden text-right sm:block">
                            <p className="text-sm font-semibold text-slate-800">
                              {formatMoney(
                                item.amount,
                              )}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {item.time}
                            </p>
                          </div>

                          <span
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusClass(
                              item.status,
                            )}`}
                          >
                            {statusLabel(
                              item.status,
                            )}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-5">
                    <h2 className="font-semibold text-slate-900">
                      Portfolio Overview
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Your current investment position
                    </p>
                  </div>

                  <div className="mb-5 rounded-2xl bg-[#00366c] p-5 text-white">
                    <p className="text-sm text-blue-100">
                      Total investments
                    </p>

                    <p className="mt-2 text-3xl font-bold">
                      {totalInvestments}
                    </p>

                    <div className="mt-4 flex items-center justify-between text-xs text-blue-100">
                      <span>
                        Invested capital
                      </span>
                      <span className="font-semibold text-white">
                        {formatCompactMoney(
                          totalInvested,
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {filteredInvestments
                      .slice(0, 4)
                      .map((investment) => (
                        <div
                          key={investment.id}
                          className="flex items-center gap-3 rounded-xl border border-slate-100 p-3"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#00366c]">
                            <Building2 size={17} />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800">
                              {
                                investment.property
                                  ?.property_title
                              }
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {
                                investment.property
                                  ?.city
                              }
                            </p>
                          </div>

                          <p className="text-xs font-semibold text-slate-700">
                            {formatMoney(
                              investment.amount,
                            )}
                          </p>
                        </div>
                      ))}

                    {filteredInvestments.length ===
                      0 && (
                      <p className="py-4 text-center text-sm text-slate-500">
                        No investments found.
                      </p>
                    )}
                  </div>

                  <Link
                    to="/investment"
                    className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-[#00366c] hover:bg-slate-50"
                  >
                    Manage Portfolio
                    <ArrowRight size={16} />
                  </Link>
                </section>
              </div>

              <div className="mt-6 grid gap-6 lg:grid-cols-3">
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-5 flex items-center justify-between">
                    <div>
                      <h2 className="font-semibold text-slate-900">
                        Portfolio Mix
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Investment allocation
                      </p>
                    </div>

                    <PieChart
                      size={20}
                      className="text-[#00366c]"
                    />
                  </div>

                  <div className="space-y-4">
                    {portfolioMix.length === 0 ? (
                      <p className="py-6 text-center text-sm text-slate-500">
                        No portfolio allocation data.
                      </p>
                    ) : (
                      portfolioMix.map(
                        (item) => (
                          <div key={item.name}>
                            <div className="mb-2 flex items-center justify-between gap-3">
                              <span className="truncate text-sm font-medium text-slate-700">
                                {item.name}
                              </span>
                              <span className="text-sm font-semibold text-slate-900">
                                {item.percentage}%
                              </span>
                            </div>

                            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-[#00366c]"
                                style={{
                                  width: `${item.percentage}%`,
                                }}
                              />
                            </div>
                          </div>
                        ),
                      )
                    )}
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-5 flex items-center justify-between">
                    <div>
                      <h2 className="font-semibold text-slate-900">
                        Documents
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Institutional document vault
                      </p>
                    </div>

                    <FileText
                      size={20}
                      className="text-[#00366c]"
                    />
                  </div>

                  <div className="space-y-3">
                    {documents.slice(0, 4).map(
                      (document) => (
                        <Link
                          key={document.id}
                          to="/shared-documents"
                          className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 transition hover:bg-slate-50"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#00366c]">
                            <FileText
                              size={16}
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800">
                              {
                                document.document_name
                              }
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {document.property
                                ?.property_title ||
                                document.document_type}
                            </p>
                          </div>

                          {document.is_verified && (
                            <CheckCircle2
                              size={17}
                              className="shrink-0 text-emerald-600"
                            />
                          )}
                        </Link>
                      ),
                    )}

                    {documents.length === 0 && (
                      <p className="py-6 text-center text-sm text-slate-500">
                        No documents found.
                      </p>
                    )}
                  </div>

                  <Link
                    to="/shared-documents"
                    className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-[#00366c] hover:bg-slate-50"
                  >
                    Review Documents
                    <ArrowRight size={16} />
                  </Link>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="mb-5 flex items-center justify-between">
                    <div>
                      <h2 className="font-semibold text-slate-900">
                        Account Health
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Current account information
                      </p>
                    </div>

                    <CheckCircle2
                      size={20}
                      className="text-emerald-600"
                    />
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-3">
                      <span className="text-sm font-medium text-slate-700">
                        Account status
                      </span>
                      <span className="font-semibold text-emerald-700">
                        Active
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                      <span className="text-sm font-medium text-slate-700">
                        KYC status
                      </span>
                      <span className="font-semibold capitalize text-slate-700">
                        {user?.role
                          ? user.role
                          : "Investor"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                      <span className="text-sm font-medium text-slate-700">
                        Notifications
                      </span>
                      <span className="font-semibold text-slate-700">
                        {unreadNotifications} unread
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                      <span className="text-sm font-medium text-slate-700">
                        Support tickets
                      </span>
                      <span className="font-semibold text-slate-700">
                        {supportTickets.length}
                      </span>
                    </div>
                  </div>
                </section>
              </div>

              <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold text-slate-900">
                      Quick Access
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Frequently used institutional tools
                    </p>
                  </div>

                  <ChevronRight
                    size={19}
                    className="text-slate-400"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Link
                    to="/investment"
                    className="group rounded-xl border border-slate-200 p-4 transition hover:border-[#00366c] hover:bg-blue-50/30"
                  >
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                      <Wallet size={18} />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      Manage Portfolio
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Review investments and assets.
                    </p>
                    <ArrowRight
                      size={15}
                      className="mt-3 text-[#00366c] transition group-hover:translate-x-1"
                    />
                  </Link>

                  <Link
                    to="/shared-documents"
                    className="group rounded-xl border border-slate-200 p-4 transition hover:border-[#00366c] hover:bg-blue-50/30"
                  >
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                      <FileText size={18} />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      Review Documents
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Access your document vault.
                    </p>
                    <ArrowRight
                      size={15}
                      className="mt-3 text-[#00366c] transition group-hover:translate-x-1"
                    />
                  </Link>

                  <Link
                    to="/digital-deed-analytics-desktop"
                    className="group rounded-xl border border-slate-200 p-4 transition hover:border-[#00366c] hover:bg-blue-50/30"
                  >
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                      <TrendingUp size={18} />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      View Analytics
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Explore property analytics.
                    </p>
                    <ArrowRight
                      size={15}
                      className="mt-3 text-[#00366c] transition group-hover:translate-x-1"
                    />
                  </Link>

                  <Link
                    to="/institutional-bookerage-hub"
                    className="group rounded-xl border border-slate-200 p-4 transition hover:border-[#00366c] hover:bg-blue-50/30"
                  >
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                      <Building2 size={18} />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      Institutional Hub
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Continue institutional operations.
                    </p>
                    <ArrowRight
                      size={15}
                      className="mt-3 text-[#00366c] transition group-hover:translate-x-1"
                    />
                  </Link>
                </div>
              </section>

              <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold text-slate-900">
                      Available Properties
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Latest approved properties
                    </p>
                  </div>

                  <Link
                    to="/property-marketplace"
                    className="flex items-center gap-1 text-sm font-semibold text-[#00366c]"
                  >
                    View marketplace
                    <ArrowRight size={15} />
                  </Link>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {properties
                    .slice(0, 3)
                    .map((property) => (
                      <Link
                        key={property.id}
                        to={`/property-details?id=${property.id}`}
                        className="overflow-hidden rounded-2xl border border-slate-200 transition hover:-translate-y-0.5 hover:border-[#00366c]"
                      >
                        <div className="h-36 overflow-hidden bg-slate-100">
                          {property.images?.[0]
                            ?.image_url ? (
                            <img
                              src={
                                property.images[0]
                                  .image_url
                              }
                              alt={
                                property.property_title ||
                                "Property"
                              }
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-slate-300">
                              <Building2
                                size={36}
                              />
                            </div>
                          )}
                        </div>

                        <div className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="line-clamp-1 text-sm font-semibold text-slate-800">
                              {
                                property.property_title
                              }
                            </h3>

                            {property.is_verified && (
                              <CheckCircle2
                                size={16}
                                className="shrink-0 text-emerald-600"
                              />
                            )}
                          </div>

                          <p className="mt-1 text-xs text-slate-500">
                            {property.city},{" "}
                            {property.state}
                          </p>

                          <p className="mt-3 font-bold text-[#00366c]">
                            {formatMoney(
                              property.price,
                              property.currency ||
                                "NGN",
                            )}
                          </p>
                        </div>
                      </Link>
                    ))}

                  {properties.length === 0 && (
                    <div className="col-span-full py-8 text-center text-sm text-slate-500">
                      No approved properties found.
                    </div>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 py-2 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around">
          <Link
            to="/institutional-command-center"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-[#00366c]"
          >
            <Home size={19} />
            <span className="text-[10px] font-semibold">
              Dashboard
            </span>
          </Link>

          <Link
            to="/investment"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-slate-500"
          >
            <PieChart size={19} />
            <span className="text-[10px] font-medium">
              Portfolio
            </span>
          </Link>

          <Link
            to="/transactions"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-slate-500"
          >
            <Activity size={19} />
            <span className="text-[10px] font-medium">
              Activity
            </span>
          </Link>

          <Link
            to="/settings"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-slate-500"
          >
            <Settings size={19} />
            <span className="text-[10px] font-medium">
              Settings
            </span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
