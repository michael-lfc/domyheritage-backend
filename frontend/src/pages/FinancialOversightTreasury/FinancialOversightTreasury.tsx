import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AccountBalance,
  ArrowDownward,
  CheckCircle,
  ChevronRight,
  Close,
  FilterList,
  Menu,
  Notifications,
  Payments,
  Policy,
  Psychology,
  Refresh,
  Search,
  Security,
  Settings,
  Toll,
  TrendingUp,
} from "@mui/icons-material";
import api from "../../services/api";

type PaymentSummary = {
  total_transactions: number;
  completed: number;
  pending: number;
  in_escrow: number;
  disputed: number;
  failed: number;
  refunded: number;
};

type TransactionRecord = {
  id: string;
  reference: string;
  amount: string | number;
  currency: string;
  status: string;
  type: string;
  user_id?: string;
  property_id?: string | null;
  created_at: string;
  updated_at?: string;
  property?: {
    id: string;
    property_title: string;
    city?: string;
    state?: string;
  } | null;
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
  };
};

type TransactionSummaryResponse = {
  data: TransactionRecord[];
  meta?: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
  summary?: {
    total_revenue: number;
  };
};

type EscrowMetrics = {
  held: number;
  released: number;
  disputed: number;
  refunded: number;
  releasing: number;
  refunding: number;
  payout_failed: number;
  total: number;
};

type EscrowRecord = {
  id: string;
  status?: string;
  transaction?: {
    reference?: string;
    amount?: string | number;
    currency?: string;
  };
};

type DirectionFilter = "all" | "inflow" | "fee" | "yield";

const navigation = [
  {
    label: "User Management",
    icon: <Security fontSize="small" />,
    path: "/admin",
  },
  {
    label: "Property Verification",
    icon: <CheckCircle fontSize="small" />,
    path: "/admin/property-verification",
  },
  {
    label: "Financial Oversight",
    icon: <Payments fontSize="small" />,
    path: "/admin/financial-oversight",
    active: true,
  },
  {
    label: "AI Governance",
    icon: <Psychology fontSize="small" />,
    path: "/admin/ai-governance",
  },
];

function unwrap<T>(value: unknown): T {
  if (
    value &&
    typeof value === "object" &&
    "data" in value &&
    !("meta" in value) &&
    !("summary" in value)
  ) {
    return (value as { data: T }).data;
  }

  return value as T;
}

function formatCurrency(
  amount: string | number | undefined,
  currency = "NGN",
) {
  const numericAmount = Number(amount ?? 0);

  if (!Number.isFinite(numericAmount)) return "—";

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: currency || "NGN",
      maximumFractionDigits: 2,
    }).format(numericAmount);
  } catch {
    return `${currency || ""} ${numericAmount.toLocaleString()}`;
  }
}

function formatDate(value?: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function getStatusClass(status?: string) {
  switch ((status ?? "").toLowerCase()) {
    case "completed":
    case "released":
    case "success":
      return "bg-emerald-50 text-emerald-700";

    case "pending":
    case "held":
    case "in_escrow":
    case "releasing":
    case "refunding":
      return "bg-amber-50 text-amber-800";

    case "disputed":
    case "failed":
    case "payout_failed":
      return "bg-red-50 text-red-700";

    case "refunded":
      return "bg-blue-50 text-blue-700";

    default:
      return "bg-gray-100 text-gray-700";
  }
}

function getDirection(transaction: TransactionRecord): DirectionFilter {
  const type = `${transaction.type ?? ""}`.toLowerCase();

  if (type.includes("fee")) return "fee";
  if (type.includes("yield")) return "yield";

  return "inflow";
}

type AdminHeaderProfile = Record<string, unknown>;

function extractAdminHeaderProfile(response: unknown): AdminHeaderProfile | null {
  let current: unknown = response;

  for (let depth = 0; depth < 4; depth += 1) {
    if (!current || typeof current !== "object" || Array.isArray(current)) {
      return null;
    }

    const record = current as Record<string, unknown>;

    if (record.user && typeof record.user === "object" && !Array.isArray(record.user)) {
      current = record.user;
      continue;
    }

    if (record.data && typeof record.data === "object" && !Array.isArray(record.data)) {
      current = record.data;
      continue;
    }

    return record;
  }

  return null;
}

function getAdminHeaderProfileImage(profile: AdminHeaderProfile | null): string | null {
  if (!profile) return null;

  for (const key of ["avatar", "profile_image", "profile_picture"]) {
    const value = profile[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }

  return null;
}

function getAdminHeaderProfileInitials(profile: AdminHeaderProfile | null): string {
  const firstName = String(profile?.first_name ?? "").trim();
  const lastName = String(profile?.last_name ?? "").trim();

  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || "AD";
}

export default function FinancialOversightTreasury() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminProfile, setAdminProfile] = useState<AdminHeaderProfile | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadAdminProfile = async () => {
      try {
        const response = await api("/user/fetch-user");

        if (mounted) {
          setAdminProfile(extractAdminHeaderProfile(response));
        }
      } catch (error) {
        console.error("Unable to load administrator profile:", error);
      }
    };

    void loadAdminProfile();

    return () => {
      mounted = false;
    };
  }, []);

  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedDirection, setSelectedDirection] =
    useState<DirectionFilter>("all");
  const [selectedStatus, setSelectedStatus] = useState("all");

  const [paymentSummary, setPaymentSummary] =
    useState<PaymentSummary | null>(null);
  const [transactionData, setTransactionData] =
    useState<TransactionSummaryResponse | null>(null);
  const [escrowMetrics, setEscrowMetrics] =
    useState<EscrowMetrics | null>(null);
  const [escrowRecords, setEscrowRecords] = useState<EscrowRecord[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadTreasuryData = useCallback(async (refresh = false) => {
    if (refresh) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }

    setErrorMessage("");

    const results = await Promise.allSettled([
      api<PaymentSummary>("/payment/summary"),
      api<TransactionSummaryResponse>(
        "/transaction/summary/admin?page=1&limit=50&order=desc",
      ),
      api<EscrowMetrics>("/escrow/metrics"),
      api<unknown>("/escrow/all"),
    ]);

    const [
      paymentResult,
      transactionResult,
      escrowMetricsResult,
      escrowRecordsResult,
    ] = results;

    const failures: string[] = [];

    if (paymentResult.status === "fulfilled") {
      setPaymentSummary(unwrap<PaymentSummary>(paymentResult.value));
    } else {
      failures.push("payment summary");
    }

    if (transactionResult.status === "fulfilled") {
      const response = unwrap<TransactionSummaryResponse>(
        transactionResult.value,
      );

      setTransactionData({
        ...response,
        data: Array.isArray(response?.data) ? response.data : [],
      });
    } else {
      failures.push("transaction records");
    }

    if (escrowMetricsResult.status === "fulfilled") {
      setEscrowMetrics(unwrap<EscrowMetrics>(escrowMetricsResult.value));
    } else {
      failures.push("escrow metrics");
    }

    if (escrowRecordsResult.status === "fulfilled") {
      const response = unwrap<unknown>(escrowRecordsResult.value);

      if (Array.isArray(response)) {
        setEscrowRecords(response as EscrowRecord[]);
      } else if (
        response &&
        typeof response === "object" &&
        "data" in response &&
        Array.isArray((response as { data: unknown }).data)
      ) {
        setEscrowRecords(
          (response as { data: EscrowRecord[] }).data,
        );
      } else {
        setEscrowRecords([]);
      }
    } else {
      failures.push("escrow records");
    }

    if (failures.length === 4) {
      setErrorMessage(
        "Treasury data could not be loaded. Check your connection and admin access, then try again.",
      );
    } else if (failures.length > 0) {
      setErrorMessage(
        `Some treasury information could not be loaded: ${failures.join(", ")}. The available data is still displayed.`,
      );
    }

    setIsLoading(false);
    setIsRefreshing(false);
  }, []);

  useEffect(() => {
    void loadTreasuryData();
  }, [loadTreasuryData]);

  const transactions = Array.isArray(transactionData?.data)
    ? transactionData.data
    : [];

  const filteredTransactions = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return transactions.filter((transaction) => {
      const searchableText = [
        transaction.reference,
        transaction.id,
        transaction.type,
        transaction.status,
        transaction.currency,
        transaction.user?.first_name,
        transaction.user?.last_name,
        transaction.user?.email,
        transaction.property?.property_title,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        !normalizedSearch || searchableText.includes(normalizedSearch);

      const matchesDirection =
        selectedDirection === "all" ||
        getDirection(transaction) === selectedDirection;

      const matchesStatus =
        selectedStatus === "all" ||
        transaction.status?.toLowerCase() === selectedStatus;

      return matchesSearch && matchesDirection && matchesStatus;
    });
  }, [transactions, search, selectedDirection, selectedStatus]);

  const payment = paymentSummary;
  const escrow = escrowMetrics;

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-[#c2c6d2] bg-white">
        <div className="flex h-full items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-[#424751] hover:bg-[#f2f4f7] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu />
            </button>

            <Link
              to="/admin"
              className="truncate text-base font-bold tracking-tight text-[#00366c] sm:text-lg"
            >
              PRESTIGE HERITAGE ADMIN
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-4">
            <div className="relative hidden md:block">
              <Search
                fontSize="small"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737782]"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search transactions..."
                className="w-48 rounded-lg border-0 bg-[#eceef1] py-2 pl-10 pr-4 text-sm outline-none transition focus:bg-white focus:ring-2 focus:ring-[#00366c] lg:w-64"
              />
            </div>

            <Link
              to="/admin/security-logs"
              className="rounded-full p-2 text-[#424751] transition hover:bg-[#f2f4f7]"
              aria-label="Security logs and notifications"
              title="Security logs"
            >
              <Notifications fontSize="small" />
            </Link>

            <Link
              to="/admin/security-logs"
              className="hidden rounded-full p-2 text-[#424751] transition hover:bg-[#f2f4f7] sm:block"
              aria-label="Security logs"
              title="Security logs"
            >
              <Security fontSize="small" />
            </Link>

            <Link
              to="/admin/help"
              className="hidden rounded-full p-2 text-[#424751] transition hover:bg-[#f2f4f7] sm:block"
              aria-label="Admin help"
              title="Admin help"
            >
              <Settings fontSize="small" />
            </Link>

            <div className="hidden h-6 w-px bg-[#c2c6d2] sm:block" />

            <div className="hidden items-center gap-2 text-xs font-semibold text-[#00366c] md:flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  errorMessage ? "bg-amber-500" : "bg-emerald-500"
                }`}
              />
              {errorMessage ? "Partial data" : "API monitoring"}
            </div>

            <Link
  to="/profile"
  aria-label="Administrator profile"
  className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#00366c] text-sm font-bold text-white"
>
  {getAdminHeaderProfileImage(adminProfile) ? (
    <img src={getAdminHeaderProfileImage(adminProfile)!} alt="Administrator profile" className="h-full w-full object-cover" />
  ) : getAdminHeaderProfileInitials(adminProfile)}
</Link>
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label="Close navigation overlay"
            className="absolute inset-0 bg-black/30"
            onClick={() => setMobileMenuOpen(false)}
          />

          <aside className="relative flex h-full w-[min(86vw,320px)] flex-col bg-white p-5 shadow-xl">
            <div className="mb-8 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-[#00366c]">
                  Command Center
                </p>
                <p className="text-xs text-[#737782]">
                  Institutional Access
                </p>
              </div>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-2 text-[#424751] hover:bg-[#f2f4f7]"
                aria-label="Close navigation"
              >
                <Close />
              </button>
            </div>

            <nav className="space-y-1">
              {navigation.map((item) => (
                <Link
                  key={item.label}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold transition ${
                    item.active
                      ? "bg-[#ffc641] text-[#715300]"
                      : "text-[#424751] hover:bg-[#f2f4f7]"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </Link>
              ))}
            </nav>

            <div className="mt-auto space-y-1">
              <Link
                to="/admin/security-logs"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-[#424751] hover:bg-[#f2f4f7]"
              >
                <Policy fontSize="small" />
                Security Logs
              </Link>

              <Link
                to="/admin/help"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-[#424751] hover:bg-[#f2f4f7]"
              >
                <span className="text-base">?</span>
                Help Center
              </Link>
            </div>
          </aside>
        </div>
      )}

      <aside className="fixed bottom-0 left-0 top-16 z-40 hidden w-72 border-r border-[#c2c6d2] bg-[#f2f4f7] lg:flex lg:flex-col">
        <div className="p-5">
          <div className="mb-2 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#00366c] text-white">
              <AccountBalance fontSize="small" />
            </div>

            <div>
              <h2 className="text-lg font-bold text-[#00366c]">
                Command Center
              </h2>
              <p className="text-xs text-[#424751]">
                Institutional Access
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-2">
          {navigation.map((item) => (
            <Link
              key={item.label}
              to={item.path}
              className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold transition ${
                item.active
                  ? "bg-[#ffc641] text-[#715300]"
                  : "text-[#424751] hover:bg-[#e6e8eb]"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="space-y-1 p-2">
          <div className="mx-2 mb-3 rounded-lg bg-[#795900] px-3 py-2 text-center text-xs font-bold text-white">
            Investment Grade Access
          </div>

          <Link
            to="/admin/security-logs"
            className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-[#424751] hover:bg-[#e6e8eb]"
          >
            <Policy fontSize="small" />
            Security Logs
          </Link>

          <Link
            to="/admin/help"
            className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-[#424751] hover:bg-[#e6e8eb]"
          >
            <span className="text-base">?</span>
            Help Center
          </Link>
        </div>
      </aside>

      <main className="px-4 pb-10 pt-24 sm:px-6 lg:ml-72 lg:px-8">
        <div className="mx-auto max-w-[1280px]">
          <div className="mb-8 flex flex-col gap-5 sm:mb-10 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#737782]">
                <span>Treasury</span>
                <ChevronRight fontSize="inherit" />
                <span className="text-[#00366c]">
                  Financial Oversight
                </span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
                Financial Oversight &amp; Treasury
              </h1>

              <p className="mt-2 max-w-3xl text-sm leading-6 text-[#424751] sm:text-base">
                Monitor payment activity, transaction records and escrow
                positions using the connected treasury APIs.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadTreasuryData(true)}
              disabled={isLoading || isRefreshing}
              className="inline-flex w-fit items-center gap-2 rounded-lg bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Refresh
                fontSize="small"
                className={isRefreshing ? "animate-spin" : ""}
              />
              {isRefreshing ? "Refreshing..." : "Refresh data"}
            </button>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
            >
              <p>{errorMessage}</p>
              <button
                type="button"
                onClick={() => void loadTreasuryData(true)}
                className="w-fit font-bold underline"
              >
                Retry
              </button>
            </div>
          )}

          <section className="mb-8 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            <MetricCard
              title="Total Transaction Revenue"
              value={
                transactionData?.summary
                  ? formatCurrency(transactionData.summary.total_revenue)
                  : "—"
              }
              detail="Completed transaction revenue"
              icon={<AccountBalance />}
              iconClass="bg-[#d5e3ff] text-[#00366c]"
            />

            <MetricCard
              title="Total Transactions"
              value={
                payment
                  ? Number(payment.total_transactions ?? 0).toLocaleString()
                  : "—"
              }
              detail={
                payment
                  ? `${payment.completed ?? 0} completed`
                  : "Awaiting payment summary"
              }
              icon={<Payments />}
              iconClass="bg-[#ffdfa0] text-[#795900]"
            />

            <MetricCard
              title="Escrow Funds Held"
              value={
                escrow
                  ? Number(escrow.held ?? 0).toLocaleString()
                  : "—"
              }
              detail={
                escrow
                  ? `${escrow.total ?? 0} total escrow records`
                  : "Awaiting escrow metrics"
              }
              icon={<Toll />}
              iconClass="bg-[#dde2f3] text-[#474d5b]"
            />
          </section>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="space-y-6 xl:col-span-2">
              <section className="rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-[0_4px_20px_rgba(11,77,145,0.05)] sm:p-6">
                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-[#00366c]">
                      Transaction Ledger
                    </h2>
                    <p className="mt-1 text-xs text-[#737782]">
                      Latest transactions returned by the admin transaction
                      endpoint.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowFilters((value) => !value)}
                    className={`inline-flex w-fit items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                      showFilters
                        ? "border-[#00366c] bg-[#d5e3ff] text-[#00366c]"
                        : "border-[#c2c6d2] text-[#424751] hover:bg-[#f2f4f7]"
                    }`}
                  >
                    <FilterList fontSize="small" />
                    Filters
                  </button>
                </div>

                <div className="mb-4 md:hidden">
                  <div className="relative">
                    <Search
                      fontSize="small"
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#737782]"
                    />
                    <input
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Search transactions..."
                      className="w-full rounded-lg border border-[#c2c6d2] bg-white py-2 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-[#00366c]"
                    />
                  </div>
                </div>

                {showFilters && (
                  <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl bg-[#f2f4f7] p-3">
                    <div className="flex flex-wrap gap-2">
                      {(
                        [
                          ["all", "All Types"],
                          ["inflow", "Transactions"],
                          ["fee", "Fees"],
                          ["yield", "Yield"],
                        ] as [DirectionFilter, string][]
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setSelectedDirection(value)}
                          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                            selectedDirection === value
                              ? "bg-[#00366c] text-white"
                              : "bg-white text-[#424751] hover:bg-[#e6e8eb]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <select
                      value={selectedStatus}
                      onChange={(event) =>
                        setSelectedStatus(event.target.value)
                      }
                      className="rounded-lg border border-[#c2c6d2] bg-white px-3 py-2 text-xs font-semibold text-[#424751] outline-none focus:ring-2 focus:ring-[#00366c]"
                      aria-label="Filter by transaction status"
                    >
                      <option value="all">All statuses</option>
                      <option value="pending">Pending</option>
                      <option value="in_escrow">In escrow</option>
                      <option value="completed">Completed</option>
                      <option value="disputed">Disputed</option>
                      <option value="failed">Failed</option>
                      <option value="refunded">Refunded</option>
                    </select>
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-left">
                    <thead>
                      <tr className="border-b border-[#e6e8eb]">
                        <th className="pb-3 pr-4 text-xs font-semibold uppercase tracking-wide text-[#737782]">
                          Transaction
                        </th>
                        <th className="pb-3 pr-4 text-xs font-semibold uppercase tracking-wide text-[#737782]">
                          Amount
                        </th>
                        <th className="pb-3 pr-4 text-xs font-semibold uppercase tracking-wide text-[#737782]">
                          Reference
                        </th>
                        <th className="pb-3 pr-4 text-xs font-semibold uppercase tracking-wide text-[#737782]">
                          Status
                        </th>
                        <th className="pb-3 text-xs font-semibold uppercase tracking-wide text-[#737782]">
                          Date
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {isLoading ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-12 text-center text-sm text-[#737782]"
                          >
                            Loading transaction records...
                          </td>
                        </tr>
                      ) : filteredTransactions.length > 0 ? (
                        filteredTransactions.map((transaction) => (
                          <tr
                            key={transaction.id}
                            className="border-b border-[#f2f4f7] last:border-0 hover:bg-[#f7f9fc]"
                          >
                            <td className="py-4 pr-4">
                              <div className="flex items-center gap-2 whitespace-nowrap text-sm font-medium text-[#191c1e]">
                                <TransactionIcon
                                  direction={getDirection(transaction)}
                                />
                                {transaction.type || "Transaction"}
                              </div>
                              {transaction.property?.property_title && (
                                <p className="mt-1 max-w-52 truncate text-xs text-[#737782]">
                                  {transaction.property.property_title}
                                </p>
                              )}
                            </td>

                            <td className="py-4 pr-4 text-sm font-bold text-[#191c1e]">
                              {formatCurrency(
                                transaction.amount,
                                transaction.currency,
                              )}
                            </td>

                            <td className="py-4 pr-4 font-mono text-xs text-[#424751]">
                              {transaction.reference || transaction.id}
                            </td>

                            <td className="py-4 pr-4">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${getStatusClass(transaction.status)}`}
                              >
                                {(transaction.status || "unknown").replace(
                                  /_/g,
                                  " ",
                                )}
                              </span>
                            </td>

                            <td className="py-4 text-xs text-[#737782]">
                              {formatDate(transaction.created_at)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td
                            colSpan={5}
                            className="py-10 text-center text-sm text-[#737782]"
                          >
                            {transactions.length === 0
                              ? "No transaction records were returned by the API."
                              : "No transactions match the current search and filters."}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="mt-5 flex flex-col gap-2 border-t border-[#f2f4f7] pt-4 text-xs text-[#737782] sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    Showing {filteredTransactions.length} of{" "}
                    {transactionData?.meta?.total ?? transactions.length}{" "}
                    transactions on this page
                  </span>
                  <button
                    type="button"
                    onClick={() => void loadTreasuryData(true)}
                    disabled={isRefreshing}
                    className="w-fit font-semibold text-[#00366c] hover:underline disabled:opacity-50"
                  >
                    Refresh ledger
                  </button>
                </div>
              </section>

              <section className="rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-[0_4px_20px_rgba(11,77,145,0.05)] sm:p-6">
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-[#00366c]">
                    Payment Status Overview
                  </h2>
                  <p className="mt-1 text-xs text-[#737782]">
                    Transaction counts reported by the payment summary API.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <StatusCard label="Completed" value={payment?.completed} />
                  <StatusCard label="Pending" value={payment?.pending} />
                  <StatusCard label="In Escrow" value={payment?.in_escrow} />
                  <StatusCard label="Disputed" value={payment?.disputed} />
                  <StatusCard label="Failed" value={payment?.failed} />
                  <StatusCard label="Refunded" value={payment?.refunded} />
                </div>
              </section>
            </div>

            <section className="rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-[0_4px_20px_rgba(11,77,145,0.05)] sm:p-6">
              <div className="mb-5">
                <h2 className="text-xl font-bold text-[#00366c]">
                  Escrow Oversight
                </h2>
                <p className="mt-1 text-sm leading-5 text-[#424751]">
                  Current escrow positions and processing states from the
                  escrow service.
                </p>
              </div>

              {isLoading ? (
                <p className="py-8 text-center text-sm text-[#737782]">
                  Loading escrow metrics...
                </p>
              ) : escrow ? (
                <div className="space-y-3">
                  <EscrowMetric label="Held" value={escrow.held} />
                  <EscrowMetric label="Released" value={escrow.released} />
                  <EscrowMetric label="Disputed" value={escrow.disputed} />
                  <EscrowMetric label="Refunded" value={escrow.refunded} />
                  <EscrowMetric label="Releasing" value={escrow.releasing} />
                  <EscrowMetric label="Refunding" value={escrow.refunding} />
                  <EscrowMetric
                    label="Payout Failed"
                    value={escrow.payout_failed}
                  />

                  <div className="mt-5 rounded-xl border border-[#d5e3ff] bg-[#f7f9fc] p-4">
                    <div className="flex gap-3">
                      <Security
                        className="mt-0.5 text-[#00366c]"
                        fontSize="small"
                      />
                      <div>
                        <p className="text-sm font-bold text-[#00366c]">
                          Administrative oversight
                        </p>
                        <p className="mt-1 text-xs leading-5 text-[#424751]">
                          This page displays escrow status. Releasing or
                          refunding funds must be performed through the
                          authorized escrow workflow.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-[#737782]">
                  Escrow metrics are currently unavailable.
                </p>
              )}

              <div className="mt-5 border-t border-[#f2f4f7] pt-4">
                <p className="mb-3 text-xs text-[#737782]">
                  {escrowRecords.length} escrow records returned by the API.
                </p>
                <Link
                  to="/admin/security-logs"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:underline"
                >
                  Open Security Logs
                  <ChevronRight fontSize="small" />
                </Link>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

function MetricCard({
  title,
  value,
  detail,
  icon,
  iconClass,
}: {
  title: string;
  value: string;
  detail: string;
  icon: React.ReactNode;
  iconClass: string;
}) {
  return (
    <article className="flex min-h-[170px] flex-col justify-between rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-[0_4px_20px_rgba(11,77,145,0.05)] sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <span className="max-w-[75%] text-xs font-bold uppercase tracking-[0.08em] text-[#424751]">
          {title}
        </span>
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconClass}`}
        >
          {icon}
        </span>
      </div>

      <div>
        <div className="text-2xl font-bold tracking-tight text-[#191c1e] sm:text-3xl">
          {value}
        </div>
        <div className="mt-1 text-xs font-semibold text-[#737782]">
          {detail}
        </div>
      </div>
    </article>
  );
}

function TransactionIcon({
  direction,
}: {
  direction: DirectionFilter;
}) {
  if (direction === "inflow") {
    return (
      <ArrowDownward
        className="text-emerald-600"
        fontSize="small"
      />
    );
  }

  if (direction === "yield") {
    return <TrendingUp className="text-[#795900]" fontSize="small" />;
  }

  return <Toll className="text-[#00366c]" fontSize="small" />;
}

function StatusCard({
  label,
  value,
}: {
  label: string;
  value?: number;
}) {
  return (
    <div className="rounded-xl border border-[#e6e8eb] bg-[#f7f9fc] p-4">
      <p className="text-xs font-semibold text-[#737782]">{label}</p>
      <p className="mt-2 text-2xl font-bold text-[#00366c]">
        {value === undefined ? "—" : value.toLocaleString()}
      </p>
    </div>
  );
}

function EscrowMetric({
  label,
  value,
}: {
  label: string;
  value?: number;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-[#e6e8eb] px-3 py-3">
      <span className="text-sm font-medium text-[#424751]">{label}</span>
      <span className="text-sm font-bold text-[#00366c]">
        {value === undefined ? "—" : value.toLocaleString()}
      </span>
    </div>
  );
}
