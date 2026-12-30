import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Bell,
  Building2,
  CheckCircle2,
  Clock3,
  DollarSign,
  FileText,
  Home,
  Menu,
  Search,
  User,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type TransactionStatus =
  | "Approved"
  | "Pending"
  | "Paid"
  | "in_escrow"
  | "completed"
  | "pending"
  | "disputed"
  | "failed"
  | "refunded";

type TransactionIcon = "penthouse" | "villa" | "loft";

type Transaction = {
  id: string;
  property: string;
  buyerId: string;
  value: number;
  commissionRate: number;
  commission: number;
  status: TransactionStatus;
  icon: TransactionIcon;
  createdAt?: string;
};

type TransactionApiItem = {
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
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
};

type TransactionHistoryResponse = {
  data?: unknown;
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
  transactions?: unknown;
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

type WalletResponse = {
  success?: boolean;
  data?: {
    id?: string;
    user_id?: string;
    balance?: string | number;
    currency?: string;
    is_active?: boolean;
    created_at?: string;
  };
};

type UserResponse = {
  success?: boolean;
  data?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    role?: string;
    status?: string;
    is_verified?: boolean;
    avatar?: string | null;
  };
};

type BankDetailsResponse = {
  success?: boolean;
  data?: {
    has_bank_account?: boolean;
    bank_name?: string;
    bank_account_number?: string;
    bank_account_name?: string;
  };
};

type BankItem = {
  name?: string;
  code?: string;
  slug?: string;
};

type BanksResponse = {
  success?: boolean;
  data?: unknown;
};

type AddBankResponse = {
  success?: boolean;
  data?: {
    message?: string;
    bank_details?: {
      bank_name?: string;
      account_number?: string;
      account_name?: string;
    };
  };
};

const formatCurrency = (
  value: number,
  currency = "NGN",
) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);

const normalizeStatus = (
  status?: string,
): TransactionStatus => {
  const value = (status || "").toLowerCase();

  if (value === "completed") return "Paid";
  if (value === "in_escrow") return "Pending";
  if (value === "pending") return "Pending";
  if (value === "disputed") return "Pending";
  if (value === "failed") return "Pending";
  if (value === "refunded") return "Pending";

  return "Pending";
};

const statusClasses: Record<TransactionStatus, string> = {
  Approved:
    "border-amber-300/50 bg-amber-100/60 text-amber-800",
  Pending:
    "border-slate-300 bg-slate-100 text-slate-600",
  Paid:
    "border-blue-300/50 bg-blue-100/60 text-blue-800",
  in_escrow:
    "border-slate-300 bg-slate-100 text-slate-600",
  completed:
    "border-blue-300/50 bg-blue-100/60 text-blue-800",
  pending:
    "border-slate-300 bg-slate-100 text-slate-600",
  disputed:
    "border-amber-300/50 bg-amber-100/60 text-amber-800",
  failed:
    "border-red-300 bg-red-50 text-red-700",
  refunded:
    "border-slate-300 bg-slate-100 text-slate-600",
};

const statusDotClasses: Record<TransactionStatus, string> = {
  Approved: "bg-amber-500",
  Pending: "bg-slate-500",
  Paid: "bg-blue-600",
  in_escrow: "bg-slate-500",
  completed: "bg-blue-600",
  pending: "bg-slate-500",
  disputed: "bg-amber-500",
  failed: "bg-red-600",
  refunded: "bg-slate-500",
};

function TransactionIcon({
  type,
}: {
  type: TransactionIcon;
}) {
  if (type === "penthouse") {
    return (
      <Building2
        className="h-5 w-5 text-[#00366c]"
        aria-hidden="true"
      />
    );
  }

  if (type === "villa") {
    return (
      <Home
        className="h-5 w-5 text-[#00366c]"
        aria-hidden="true"
      />
    );
  }

  return (
    <Building2
      className="h-5 w-5 text-[#00366c]"
      aria-hidden="true"
    />
  );
}

function getTransactionIcon(
  title = "",
): TransactionIcon {
  const value = title.toLowerCase();

  if (
    value.includes("villa") ||
    value.includes("estate")
  ) {
    return "villa";
  }

  if (
    value.includes("loft") ||
    value.includes("apartment")
  ) {
    return "loft";
  }

  return "penthouse";
}

function parseAmount(
  value?: string | number,
): number {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function formatTransactionStatus(
  status?: string,
): string {
  if (!status) return "Pending";

  if (
    status === "in_escrow" ||
    status === "pending"
  ) {
    return "Pending";
  }

  if (status === "completed") {
    return "Paid";
  }

  return (
    status.charAt(0).toUpperCase() +
    status.slice(1)
  );
}

function extractTransactionItems(
  response:
    | TransactionHistoryResponse
    | null
    | undefined,
): TransactionApiItem[] {
  if (!response) {
    return [];
  }

  const responseData = response.data;

  if (Array.isArray(responseData)) {
    return responseData as TransactionApiItem[];
  }

  if (
    responseData &&
    typeof responseData === "object"
  ) {
    const nested =
      responseData as Record<string, unknown>;

    if (Array.isArray(nested.transactions)) {
      return nested.transactions as TransactionApiItem[];
    }

    if (Array.isArray(nested.data)) {
      return nested.data as TransactionApiItem[];
    }

    if (Array.isArray(nested.items)) {
      return nested.items as TransactionApiItem[];
    }

    if (Array.isArray(nested.results)) {
      return nested.results as TransactionApiItem[];
    }
  }

  if (Array.isArray(response.transactions)) {
    return response.transactions as TransactionApiItem[];
  }

  return [];
}

function extractBanks(
  response: BanksResponse | null | undefined,
): BankItem[] {
  if (!response) {
    return [];
  }

  if (Array.isArray(response.data)) {
    return response.data as BankItem[];
  }

  if (
    response.data &&
    typeof response.data === "object"
  ) {
    const data =
      response.data as Record<string, unknown>;

    if (Array.isArray(data.banks)) {
      return data.banks as BankItem[];
    }

    if (Array.isArray(data.data)) {
      return data.data as BankItem[];
    }

    if (Array.isArray(data.items)) {
      return data.items as BankItem[];
    }

    if (Array.isArray(data.results)) {
      return data.results as BankItem[];
    }
  }

  return [];
}

export default function RewardLedgerCommissions() {
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);

  const [showAll, setShowAll] = useState(false);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [transactions, setTransactions] =
    useState<Transaction[]>([]);

  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);

  const [walletBalance, setWalletBalance] =
    useState(0);

  const [walletCurrency, setWalletCurrency] =
    useState("NGN");

  const [user, setUser] =
    useState<UserResponse["data"]>(undefined);

  const [bankDetails, setBankDetails] =
    useState<BankDetailsResponse["data"]>(undefined);

  const [banks, setBanks] =
    useState<BankItem[]>([]);

  const [bankModalOpen, setBankModalOpen] =
    useState(false);

  const [bankLoading, setBankLoading] =
    useState(false);

  const [bankError, setBankError] =
    useState("");

  const [bankSuccess, setBankSuccess] =
    useState("");

  const [selectedBankCode, setSelectedBankCode] =
    useState("");

  const [accountNumber, setAccountNumber] =
    useState("");

  const [withdrawalRequested, setWithdrawalRequested] =
    useState(false);

  useEffect(() => {
    let mounted = true;

    const loadPageData = async () => {
      setLoading(true);
      setError("");

      try {
        const [
          transactionResponse,
          statsResponse,
          walletResponse,
          userResponse,
          bankResponse,
        ] = await Promise.all([
          api<TransactionHistoryResponse>(
            "/transaction/my-history?page=1&limit=10&order=desc",
          ),
          api<TransactionStats>(
            "/transaction/stats/my-stat",
          ),
          api<WalletResponse>(
            "/user/my-wallet",
          ),
          api<UserResponse>(
            "/user/fetch-user",
          ),
          api<BankDetailsResponse>(
            "/payout/my-bank-details",
          ),
        ]);

        if (!mounted) return;

        const transactionItems =
          extractTransactionItems(
            transactionResponse,
          );

        const mappedTransactions =
          transactionItems.map(
            (item, index): Transaction => {
              const propertyTitle =
                item.property?.property_title ||
                "Property Transaction";

              const transactionAmount =
                parseAmount(item.amount);

              return {
                id:
                  item.id ||
                  item.reference ||
                  `transaction-${index}`,
                property: propertyTitle,
                buyerId:
                  item.user?.id ||
                  item.user_id ||
                  item.reference ||
                  "N/A",
                value: transactionAmount,
                commissionRate: 0,
                commission: 0,
                status: normalizeStatus(
                  item.status,
                ),
                icon:
                  getTransactionIcon(
                    propertyTitle,
                  ),
                createdAt: item.created_at,
              };
            },
          );

        setTransactions(mappedTransactions);

        setTransactionStats(
          statsResponse || null,
        );

        const wallet =
          walletResponse?.data;

        setWalletBalance(
          parseAmount(wallet?.balance),
        );

        setWalletCurrency(
          wallet?.currency || "NGN",
        );

        setUser(userResponse?.data);

        setBankDetails(
          bankResponse?.data,
        );
      } catch (requestError) {
        if (!mounted) return;

        const message =
          requestError instanceof Error
            ? requestError.message
            : "Unable to load earnings data.";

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

  const visibleTransactions = useMemo(
    () =>
      showAll
        ? transactions
        : transactions.slice(0, 3),
    [showAll, transactions],
  );

  const totalTransactions =
    transactionStats?.total_transactions ??
    transactions.length;

  const completedTransactions =
    transactionStats?.completed ?? 0;

  const pendingTransactions =
    (transactionStats?.pending ?? 0) +
    (transactionStats?.in_escrow ?? 0);

  const requestWithdrawal = async () => {
    setBankError("");
    setBankSuccess("");

    try {
      const response =
        await api<BankDetailsResponse>(
          "/payout/my-bank-details",
        );

      setBankDetails(response?.data);

      if (
        response?.data?.has_bank_account
      ) {
        setWithdrawalRequested(true);

        window.setTimeout(() => {
          setWithdrawalRequested(false);
        }, 4000);

        return;
      }

      const banksResponse =
        await api<BanksResponse>(
          "/payout/banks",
        );

      const availableBanks =
        extractBanks(banksResponse);

      setBanks(availableBanks);
      setBankModalOpen(true);
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to load payout details.";

      setBankError(message);
      setBankModalOpen(true);
    }
  };

  const saveBankAccount = async () => {
    if (!selectedBankCode) {
      setBankError("Please select your bank.");
      return;
    }

    if (
      !/^\d{10}$/.test(accountNumber.trim())
    ) {
      setBankError(
        "Please enter a valid 10-digit account number.",
      );
      return;
    }

    const selectedBank = banks.find(
      (bank) =>
        bank.code === selectedBankCode,
    );

    if (!selectedBank?.name) {
      setBankError(
        "Please select a valid bank.",
      );
      return;
    }

    setBankLoading(true);
    setBankError("");
    setBankSuccess("");

    try {
      const response =
        await api<AddBankResponse>(
          "/payout/bank-account",
          {
            method: "POST",
            body: JSON.stringify({
              bank_name:
                selectedBank.name,
              bank_code:
                selectedBank.code,
              account_number:
                accountNumber.trim(),
            }),
          },
        );

      const details =
        response?.data?.bank_details;

      setBankDetails({
        has_bank_account: true,
        bank_name: details?.bank_name,
        bank_account_number:
          details?.account_number,
        bank_account_name:
          details?.account_name,
      });

      setBankSuccess(
        response?.data?.message ||
          "Bank account added successfully.",
      );

      setAccountNumber("");
      setSelectedBankCode("");
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to add bank account.";

      setBankError(message);
    } finally {
      setBankLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e] antialiased">
      <header className="sticky top-0 z-50 flex items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/90 px-5 py-2 backdrop-blur-md md:hidden">
        <button
          type="button"
          onClick={() =>
            setMobileMenuOpen(
              (value) => !value,
            )
          }
          className="rounded-full p-2 text-[#00366c] transition hover:bg-[#e6e8eb] active:scale-95"
          aria-label={
            mobileMenuOpen
              ? "Close menu"
              : "Open menu"
          }
        >
          {mobileMenuOpen ? (
            <X className="h-6 w-6" />
          ) : (
            <Menu className="h-6 w-6" />
          )}
        </button>

        <h1 className="text-xl font-bold tracking-tight text-[#00366c]">
          DomyHeritage
        </h1>

        <button
          type="button"
          onClick={() =>
            navigate("/notifications")
          }
          className="relative rounded-full p-2 text-[#00366c] transition hover:bg-[#e6e8eb] active:scale-95"
          aria-label="Notifications"
        >
          <Bell className="h-6 w-6" />
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#f6be39]" />
        </button>
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-x-0 top-[57px] z-40 border-b border-[#c2c6d2] bg-white p-4 shadow-lg md:hidden">
          <nav className="grid gap-1">
            <Link
              to="/dashboard"
              onClick={() =>
                setMobileMenuOpen(false)
              }
              className="rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Dashboard
            </Link>

            <Link
              to="/properties"
              onClick={() =>
                setMobileMenuOpen(false)
              }
              className="rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Properties
            </Link>

            <Link
              to="/investment"
              onClick={() =>
                setMobileMenuOpen(false)
              }
              className="rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Investments
            </Link>

            <Link
              to="/transactions"
              onClick={() =>
                setMobileMenuOpen(false)
              }
              className="rounded-xl bg-[#0b4d91] px-4 py-3 text-sm font-semibold text-white"
            >
              Transactions
            </Link>

            <Link
              to="/help"
              onClick={() =>
                setMobileMenuOpen(false)
              }
              className="rounded-xl px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Support
            </Link>
          </nav>
        </div>
      )}

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-80 flex-col rounded-r-xl border-r border-[#c2c6d2] bg-white p-4 shadow-xl md:flex">
        <div className="mb-10 flex items-center gap-4 border-b border-[#c2c6d2] pb-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#d5e3ff] text-[#00366c] shadow-sm">
            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={
                  user.first_name
                    ? `${user.first_name} avatar`
                    : "Profile"
                }
                className="h-12 w-12 rounded-full object-cover"
              />
            ) : (
              <User className="h-6 w-6" />
            )}
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-[#191c1e]">
              {user?.first_name ||
              user?.last_name
                ? `${user?.first_name || ""} ${
                    user?.last_name || ""
                  }`.trim()
                : "Heritage Member"}
            </h2>

            <p className="text-xs font-medium text-[#00366c]">
              {user?.is_verified
                ? "Verified Account"
                : "Account"}
            </p>

            <p className="text-xs text-[#424751]">
              {user?.role
                ? `${user.role
                    .charAt(0)
                    .toUpperCase()}${user.role.slice(
                    1,
                  )} Account`
                : "Investment Grade"}
            </p>
          </div>
        </div>

        <nav className="flex flex-col gap-1">
          <Link
            to="/dashboard"
            className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <Home className="h-5 w-5" />
            Dashboard
          </Link>

          <Link
            to="/properties"
            className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <Building2 className="h-5 w-5" />
            Properties
          </Link>

          <Link
            to="/investment"
            className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <ArrowUpRight className="h-5 w-5" />
            Investments
          </Link>

          <Link
            to="/transactions"
            className="flex items-center gap-3 rounded-lg bg-[#0b4d91] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#00366c]"
          >
            <FileText className="h-5 w-5" />
            Transactions
          </Link>

          <Link
            to="/wallet"
            className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <Wallet className="h-5 w-5" />
            Wallet
          </Link>

          <Link
            to="/help"
            className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#e6e8eb]"
          >
            <Search className="h-5 w-5" />
            Support
          </Link>
        </nav>
      </aside>

      <main className="w-full px-5 pb-28 pt-8 md:ml-80 md:w-[calc(100%-20rem)] md:px-12 md:pb-10">
        <div className="mx-auto w-full max-w-7xl">
          <section className="mb-10 flex flex-col items-start justify-between gap-5 md:flex-row md:items-end">
            <div>
              <h1 className="mb-2 text-3xl font-bold tracking-tight text-[#191c1e] md:text-[32px] md:leading-10">
                Earnings Ledger
              </h1>

              <p className="text-base leading-6 text-[#424751]">
                Track your commissions and manage withdrawals.
              </p>
            </div>

            <button
              type="button"
              onClick={requestWithdrawal}
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 md:w-auto"
            >
              <Wallet className="h-5 w-5" />
              Request Withdrawal
            </button>
          </section>

          {error && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          <section className="mb-10 grid grid-cols-1 gap-4 md:grid-cols-2">
            <article className="group relative overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white p-6 shadow-sm transition hover:shadow-lg">
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#ffc641]/20 blur-3xl transition group-hover:bg-[#ffc641]/30" />

              <div className="relative z-10 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#424751]">
                  Total Balance
                </span>

                <DollarSign className="h-5 w-5 text-[#737782]" />
              </div>

              <div className="relative z-10 mt-4 text-4xl font-bold tracking-tight text-[#191c1e]">
                {loading
                  ? "Loading..."
                  : formatCurrency(
                      walletBalance,
                      walletCurrency,
                    )}
              </div>

              <div className="relative z-10 mt-4 flex items-center gap-2 text-xs font-medium text-[#285fa4]">
                <Wallet className="h-4 w-4" />
                <span>
                  {totalTransactions} transaction
                  {totalTransactions === 1
                    ? ""
                    : "s"} recorded
                </span>
              </div>
            </article>

            <article className="group relative overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white p-6 shadow-sm transition hover:shadow-lg">
              <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#0b4d91]/10 blur-3xl transition group-hover:bg-[#0b4d91]/20" />

              <div className="relative z-10 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#424751]">
                  Transaction Activity
                </span>

                <Clock3 className="h-5 w-5 text-[#737782]" />
              </div>

              <div className="relative z-10 mt-4 text-4xl font-bold tracking-tight text-[#00366c]">
                {loading
                  ? "Loading..."
                  : pendingTransactions}
              </div>

              <div className="relative z-10 mt-4 flex items-center gap-2 text-xs font-medium text-[#737782]">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {completedTransactions} completed
                  transaction
                  {completedTransactions === 1
                    ? ""
                    : "s"}
                </span>
              </div>
            </article>
          </section>

          <section className="overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-[#c2c6d2] bg-[#f2f4f7] px-5 py-4 md:px-6">
              <div>
                <h2 className="text-sm font-semibold text-[#191c1e]">
                  Recent Transactions
                </h2>

                <p className="mt-0.5 text-xs text-[#737782]">
                  Transaction activity from your account.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowAll(
                    (value) => !value,
                  )
                }
                disabled={transactions.length <= 3}
                className="text-xs font-semibold text-[#00366c] transition hover:underline disabled:cursor-not-allowed disabled:opacity-40"
              >
                {showAll
                  ? "Show Recent"
                  : "View All"}
              </button>
            </div>

            <div className="divide-y divide-[#c2c6d2]">
              {loading ? (
                <div className="p-8 text-center text-sm text-[#737782]">
                  Loading transactions...
                </div>
              ) : visibleTransactions.length ===
                0 ? (
                <div className="p-8 text-center text-sm text-[#737782]">
                  No transactions found.
                </div>
              ) : (
                visibleTransactions.map(
                  (transaction) => (
                    <article
                      key={transaction.id}
                      className="flex flex-col gap-5 p-5 transition hover:bg-[#f7f9fc] lg:flex-row lg:items-center lg:justify-between md:p-6"
                    >
                      <div className="flex min-w-0 items-start gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#eceef1]">
                          <TransactionIcon
                            type={
                              transaction.icon
                            }
                          />
                        </div>

                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[#191c1e]">
                            {
                              transaction.property
                            }
                          </h3>

                          <p className="mt-1 flex items-center gap-2 text-xs text-[#424751]">
                            <User className="h-3.5 w-3.5" />
                            Buyer ID:{" "}
                            {
                              transaction.buyerId
                            }
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:flex lg:flex-nowrap lg:items-center lg:gap-12">
                        <div className="text-left lg:text-right">
                          <p className="mb-1 text-xs text-[#737782]">
                            Transaction Value
                          </p>

                          <p className="text-sm font-normal text-[#191c1e]">
                            {formatCurrency(
                              transaction.value,
                              walletCurrency,
                            )}
                          </p>
                        </div>

                        <div className="text-left lg:text-right">
                          <p className="mb-1 text-xs text-[#737782]">
                            Transaction Type
                          </p>

                          <p className="text-sm font-semibold text-[#00366c]">
                            Property
                          </p>
                        </div>

                        <div className="col-span-2 flex justify-start sm:col-span-1 lg:w-auto lg:justify-end">
                          <span
                            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${
                              statusClasses[
                                transaction.status
                              ]
                            }`}
                          >
                            <span
                              className={`mr-2 h-2 w-2 rounded-full ${
                                statusDotClasses[
                                  transaction.status
                                ]
                              }`}
                            />

                            {formatTransactionStatus(
                              transaction.status,
                            )}
                          </span>
                        </div>
                      </div>
                    </article>
                  ),
                )
              )}
            </div>
          </section>
        </div>
      </main>

      {bankModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-[20px] border border-[#c2c6d2] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#c2c6d2] px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-[#191c1e]">
                  Payout Account
                </h2>

                <p className="mt-1 text-xs text-[#737782]">
                  Manage the bank account used to receive payouts.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setBankModalOpen(false)
                }
                className="rounded-full p-2 text-[#424751] transition hover:bg-[#e6e8eb]"
                aria-label="Close payout account"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-5">
              {bankDetails?.has_bank_account ? (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100">
                      <CheckCircle2 className="h-5 w-5 text-blue-700" />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Payout account connected
                      </p>

                      <p className="mt-1 text-xs text-slate-600">
                        {bankDetails.bank_name ||
                          "Bank"}
                      </p>

                      <p className="mt-1 text-xs text-slate-600">
                        Account:{" "}
                        {bankDetails.bank_account_number ||
                          "Not available"}
                      </p>

                      <p className="mt-1 text-xs text-slate-600">
                        Name:{" "}
                        {bankDetails.bank_account_name ||
                          "Not available"}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                    <p className="text-sm font-semibold text-amber-900">
                      No payout account connected
                    </p>

                    <p className="mt-1 text-xs leading-5 text-amber-800">
                      Add and verify a Nigerian bank account before receiving payouts.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="bank"
                      className="mb-2 block text-sm font-semibold text-[#191c1e]"
                    >
                      Bank
                    </label>

                    <select
                      id="bank"
                      value={selectedBankCode}
                      onChange={(event) =>
                        setSelectedBankCode(
                          event.target.value,
                        )
                      }
                      className="w-full rounded-xl border border-[#c2c6d2] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                    >
                      <option value="">
                        Select your bank
                      </option>

                      {Array.isArray(banks) &&
                        banks.map((bank) => (
                          <option
                            key={
                              bank.code ||
                              bank.slug ||
                              bank.name
                            }
                            value={
                              bank.code || ""
                            }
                          >
                            {bank.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="account-number"
                      className="mb-2 block text-sm font-semibold text-[#191c1e]"
                    >
                      Account Number
                    </label>

                    <input
                      id="account-number"
                      type="text"
                      inputMode="numeric"
                      maxLength={10}
                      value={accountNumber}
                      onChange={(event) =>
                        setAccountNumber(
                          event.target.value.replace(
                            /\D/g,
                            "",
                          ),
                        )
                      }
                      placeholder="Enter 10-digit account number"
                      className="w-full rounded-xl border border-[#c2c6d2] bg-white px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                    />
                  </div>
                </>
              )}

              {bankError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {bankError}
                </div>
              )}

              {bankSuccess && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
                  {bankSuccess}
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() =>
                    setBankModalOpen(false)
                  }
                  className="rounded-xl border border-[#c2c6d2] px-5 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f7f9fc]"
                >
                  Close
                </button>

                {!bankDetails?.has_bank_account && (
                  <button
                    type="button"
                    onClick={saveBankAccount}
                    disabled={bankLoading}
                    className="rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {bankLoading
                      ? "Verifying..."
                      : "Add Bank Account"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {withdrawalRequested && (
        <div className="fixed bottom-24 left-1/2 z-[70] flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 items-center gap-3 rounded-xl border border-blue-200 bg-white px-4 py-3 shadow-xl md:bottom-8">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100">
            <CheckCircle2 className="h-5 w-5 text-blue-700" />
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900">
              Payout account is ready
            </p>

            <p className="text-xs text-slate-500">
              Your saved bank account is available for payout processing.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
