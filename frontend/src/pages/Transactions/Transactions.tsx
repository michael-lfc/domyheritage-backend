import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  Filter,
  RefreshCw,
  Search,
  Wallet,
  X,
  AlertCircle,
  Building2,
  CreditCard,
  TrendingUp,
  ArrowLeftRight,
  ShieldCheck,
  ReceiptText,
  UserRound,
  MapPin,
  Copy,
  ExternalLink,
} from "lucide-react";
import api from "../../services/api";

type TransactionStatus =
  | "Completed"
  | "Pending"
  | "In Escrow"
  | "Disputed"
  | "Failed"
  | "Refunded"
  | "Unknown";

type TransactionType =
  | "Property Purchase"
  | "Investment"
  | "Wallet Funding"
  | "Withdrawal"
  | "Property Sale"
  | "Refund"
  | "Other";

type TransactionDirection = "credit" | "debit";

type TransactionStatusFilter =
  | "All"
  | "pending"
  | "in_escrow"
  | "completed"
  | "disputed"
  | "failed"
  | "refunded";

type TransactionTypeFilter = "All" | TransactionType;

interface TransactionImage {
  id?: string;
  url?: string;
  image_url?: string;
  is_primary?: boolean;
}

interface TransactionProperty {
  id?: string;
  property_title?: string;
  title?: string;
  name?: string;
  city?: string;
  state?: string;
  price?: string | number;
  images?: TransactionImage[];
}

interface TransactionEscrow {
  id?: string;
  transaction_id?: string;
  status?: string;
  created_at?: string;
  released_at?: string | null;
}

interface TransactionUser {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
}

interface TransactionApiRecord {
  id?: string;
  _id?: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  type?: string;
  user_id?: string;
  property_id?: string;
  created_at?: string;
  updated_at?: string;
  property?: TransactionProperty | null;
  escrow?: TransactionEscrow | null;
  user?: TransactionUser | null;
  description?: string;
  narration?: string;
  title?: string;
  name?: string;
  transaction_type?: string;
  transaction_reference?: string;
  payment_method?: string;
  paymentMethod?: string;
  method?: string;
  direction?: string;
  transaction_direction?: string;
  flow?: string;
  [key: string]: unknown;
}

interface Transaction {
  id: string;
  reference: string;
  description: string;
  property?: string;
  propertyId?: string;
  type: TransactionType;
  rawType: string;
  amount: number;
  currency: string;
  status: TransactionStatus;
  rawStatus: string;
  date: string;
  direction: TransactionDirection;
  method?: string;
  raw: TransactionApiRecord;
}

interface TransactionHistoryMeta {
  total?: number;
  page?: number;
  limit?: number;
  total_pages?: number;
}

interface TransactionHistoryResponse {
  data?: TransactionApiRecord[] | TransactionApiRecord;
  meta?: TransactionHistoryMeta;
  message?: string;
}

interface TransactionStatsResponse {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  failed?: number;
  total_amount_spent?: number | string;
}



interface TransactionStats {
  totalTransactions: number | null;
  totalVolume: number | null;
  completed: number | null;
  pending: number | null;
  failed: number | null;
  inEscrow: number | null;
  disputed: number | null;
  refunded: number | null;
}

const PAGE_SIZE = 10;

const STATUS_API_VALUES: Record<
  Exclude<TransactionStatusFilter, "All">,
  string
> = {
  pending: "pending",
  in_escrow: "in_escrow",
  completed: "completed",
  disputed: "disputed",
  failed: "failed",
  refunded: "refunded",
};

const STATUS_LABELS: Record<string, TransactionStatus> = {
  completed: "Completed",
  successful: "Completed",
  success: "Completed",
  paid: "Completed",
  pending: "Pending",
  processing: "Pending",
  initiated: "Pending",
  in_escrow: "In Escrow",
  escrow: "In Escrow",
  disputed: "Disputed",
  failed: "Failed",
  cancelled: "Failed",
  canceled: "Failed",
  refunded: "Refunded",
  partially_refunded: "Refunded",
};

function formatAmount(amount: number, currency = "NGN"): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: currency || "NGN",
      maximumFractionDigits: 2,
    }).format(safeAmount);
  } catch {
    return `${currency || "NGN"} ${safeAmount.toLocaleString("en-NG")}`;
  }
}

function formatDate(value?: string | null): string {
  if (!value) return "—";

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return value;

  return new Intl.DateTimeFormat("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

function formatTime(value?: string | null): string {
  if (!value) return "";

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) return "";

  return new Intl.DateTimeFormat("en-NG", {
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";

  const date = formatDate(value);
  const time = formatTime(value);

  return time ? `${date} at ${time}` : date;
}

function formatLabel(value?: string | null): string {
  if (!value) return "—";

  return value
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function normalizeStatus(value: unknown): TransactionStatus {
  const status = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

  return STATUS_LABELS[status] ?? "Unknown";
}

function normalizeType(value: unknown): TransactionType {
  const type = String(value ?? "").toLowerCase();

  if (type.includes("withdraw")) return "Withdrawal";
  if (type.includes("refund")) return "Refund";
  if (type.includes("sale")) return "Property Sale";
  if (type.includes("purchase")) return "Property Purchase";
  if (type.includes("invest")) return "Investment";

  if (
    type.includes("fund") ||
    type.includes("deposit") ||
    type.includes("wallet") ||
    type.includes("top_up") ||
    type.includes("topup")
  ) {
    return "Wallet Funding";
  }

  return "Other";
}

function normalizeDirection(
  record: TransactionApiRecord,
  type: TransactionType,
): TransactionDirection {
  const explicitDirection = String(
    record.direction ??
      record.transaction_direction ??
      record.flow ??
      "",
  ).toLowerCase();

  if (explicitDirection === "credit" || explicitDirection === "inflow") {
    return "credit";
  }

  if (explicitDirection === "debit" || explicitDirection === "outflow") {
    return "debit";
  }

  if (
    type === "Wallet Funding" ||
    type === "Property Sale" ||
    type === "Refund"
  ) {
    return "credit";
  }

  return "debit";
}

function getPropertyTitle(
  property?: TransactionProperty | null,
): string | undefined {
  return (
    property?.property_title ??
    property?.title ??
    property?.name ??
    undefined
  );
}

function getResponseRecords(payload: unknown): TransactionApiRecord[] {
  if (Array.isArray(payload)) {
    return payload as TransactionApiRecord[];
  }

  if (!payload || typeof payload !== "object") {
    return [];
  }

  const response = payload as TransactionHistoryResponse;

  if (Array.isArray(response.data)) {
    return response.data;
  }

  if (
    response.data &&
    typeof response.data === "object" &&
    !Array.isArray(response.data)
  ) {
    return [response.data as TransactionApiRecord];
  }

  return [];
}

function normalizeTransaction(
  record: TransactionApiRecord,
  index: number,
): Transaction {
  const rawType = String(
    record.type ??
      record.transaction_type ??
      record.category ??
      "other",
  );

  const type = normalizeType(rawType);
  const rawStatus = String(record.status ?? "");
  const amountValue = Number(record.amount ?? record.value ?? 0);
  const property = record.property;

  return {
    id: String(record.id ?? record._id ?? `transaction-${index}`),
    reference: String(
      record.reference ??
        record.transaction_reference ??
        record.ref ??
        record.id ??
        "Reference unavailable",
    ),
    description: String(
      record.description ??
        record.narration ??
        record.title ??
        record.name ??
        formatLabel(rawType),
    ),
    property: getPropertyTitle(property),
    propertyId: String(
      record.property_id ?? property?.id ?? "",
    ) || undefined,
    type,
    rawType,
    amount: Number.isFinite(amountValue) ? Math.abs(amountValue) : 0,
    currency: String(record.currency ?? "NGN"),
    status: normalizeStatus(rawStatus),
    rawStatus,
    date: String(
      record.created_at ??
        record.createdAt ??
        record.date ??
        "",
    ),
    direction: normalizeDirection(record, type),
    method: String(
      record.payment_method ??
        record.paymentMethod ??
        record.method ??
        "",
    ) || undefined,
    raw: record,
  };
}

function getApiErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  if (typeof error === "string") {
    return error;
  }

  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    const response = record.response as
      | { data?: { message?: string | string[]; error?: string } }
      | undefined;

    const message =
      response?.data?.message ??
      response?.data?.error ??
      record.message;

    if (Array.isArray(message)) return message.join(", ");
    if (typeof message === "string") return message;
  }

  return "Something went wrong. Please try again.";
}

function StatusBadge({ status }: { status: TransactionStatus }) {
  const styles: Record<TransactionStatus, string> = {
    Completed: "border-emerald-100 bg-emerald-50 text-emerald-700",
    Pending: "border-amber-100 bg-amber-50 text-amber-700",
    "In Escrow": "border-blue-100 bg-blue-50 text-blue-700",
    Disputed: "border-purple-100 bg-purple-50 text-purple-700",
    Failed: "border-red-100 bg-red-50 text-red-700",
    Refunded: "border-slate-200 bg-slate-100 text-slate-700",
    Unknown: "border-slate-200 bg-slate-50 text-slate-600",
  };

  const dots: Record<TransactionStatus, string> = {
    Completed: "bg-emerald-500",
    Pending: "bg-amber-500",
    "In Escrow": "bg-blue-500",
    Disputed: "bg-purple-500",
    Failed: "bg-red-500",
    Refunded: "bg-slate-500",
    Unknown: "bg-slate-400",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${styles[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dots[status]}`} />
      {status}
    </span>
  );
}

function SummaryCard({
  icon,
  title,
  value,
  helper,
  iconClassName,
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  helper: string;
  iconClassName: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-2 break-words text-2xl font-bold tracking-tight text-[#00366c]">
            {value}
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500">{helper}</p>
        </div>

        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClassName}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}

function DetailRow({
  label,
  value,
  action,
}: {
  label: string;
  value: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <div className="mt-1 flex items-start gap-2">
        <p className="min-w-0 break-words text-sm font-medium text-slate-700">
          {value || "—"}
        </p>
        {action}
      </div>
    </div>
  );
}

function getTransactionIcon(type: TransactionType) {
  switch (type) {
    case "Wallet Funding":
      return Wallet;
    case "Withdrawal":
      return ArrowDownToLine;
    case "Property Purchase":
      return Building2;
    case "Property Sale":
      return Building2;
    case "Refund":
      return ArrowLeftRight;
    case "Investment":
      return TrendingUp;
    default:
      return ReceiptText;
  }
}

function getDateRange(dateFilter: string): {
  from?: string;
  to?: string;
} {
  if (dateFilter === "All time") return {};

  const now = new Date();
  const to = now.toISOString().slice(0, 10);

  if (dateFilter === "This month") {
    const from = new Date(now.getFullYear(), now.getMonth(), 1);
    return {
      from: from.toISOString().slice(0, 10),
      to,
    };
  }

  const days = dateFilter === "Last 30 days" ? 30 : 90;
  const from = new Date(now);
  from.setDate(from.getDate() - days);

  return {
    from: from.toISOString().slice(0, 10),
    to,
  };
}

function getKnownNumber(
  value: number | string | undefined | null,
): number | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function downloadCsv(transactions: Transaction[]) {
  if (transactions.length === 0) return;

  const headers = [
    "Transaction ID",
    "Reference",
    "Description",
    "Property",
    "Property ID",
    "Type",
    "Raw Type",
    "Amount",
    "Currency",
    "Status",
    "Raw Status",
    "Date",
    "Direction",
    "Payment Method",
  ];

  const escapeCsv = (value: unknown) => {
    const text = String(value ?? "");
    return `"${text.replace(/"/g, '""')}"`;
  };

  const rows = transactions.map((transaction) => [
    transaction.id,
    transaction.reference,
    transaction.description,
    transaction.property ?? "",
    transaction.propertyId ?? "",
    transaction.type,
    transaction.rawType,
    transaction.amount,
    transaction.currency,
    transaction.status,
    transaction.rawStatus,
    transaction.date,
    transaction.direction,
    transaction.method ?? "",
  ]);

  const csv = [
    headers.map(escapeCsv).join(","),
    ...rows.map((row) => row.map(escapeCsv).join(",")),
  ].join("\r\n");

  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `domyheritage-transactions-${new Date()
    .toISOString()
    .slice(0, 10)}.csv`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Transactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const [stats, setStats] = useState<TransactionStats>({
    totalTransactions: null,
    totalVolume: null,
    completed: null,
    pending: null,
    failed: null,
    inEscrow: null,
    disputed: null,
    refunded: null,
  });

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] =
    useState<TransactionTypeFilter>("All");
  const [statusFilter, setStatusFilter] =
    useState<TransactionStatusFilter>("All");
  const [dateFilter, setDateFilter] = useState("All time");
  const [order, setOrder] = useState<"asc" | "desc">("desc");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalTransactions, setTotalTransactions] = useState(0);

  const [loading, setLoading] = useState(false);
  const [loadingStats, setLoadingStats] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const [selectedTransaction, setSelectedTransaction] =
    useState<TransactionApiRecord | null>(null);

  const [historyError, setHistoryError] = useState("");
  const [statsError, setStatsError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [copiedReference, setCopiedReference] = useState(false);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setHistoryError("");

    try {
      const params = new URLSearchParams();

      params.set("page", String(page));
      params.set("limit", String(PAGE_SIZE));
      params.set("order", order);

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (statusFilter !== "All") {
        params.set("status", STATUS_API_VALUES[statusFilter]);
      }

      const dates = getDateRange(dateFilter);

      if (dates.from) params.set("from", dates.from);
      if (dates.to) params.set("to", dates.to);

      const response = await api<TransactionHistoryResponse>(
        `/user/my-transactions?${params.toString()}`,
        { method: "GET" },
      );

      const records = getResponseRecords(response);
      const normalized = records.map(normalizeTransaction);
      const meta = response?.meta;

      setTransactions(normalized);

      const total = getKnownNumber(meta?.total);
      const responsePage = getKnownNumber(meta?.page);
      const responseLimit = getKnownNumber(meta?.limit);
      const responseTotalPages = getKnownNumber(meta?.total_pages);

      setTotalTransactions(total ?? normalized.length);

      const effectiveLimit =
        responseLimit && responseLimit > 0
          ? responseLimit
          : PAGE_SIZE;

      setTotalPages(
        Math.max(
          1,
          responseTotalPages ??
            Math.ceil((total ?? normalized.length) / effectiveLimit),
        ),
      );

      if (responsePage && responsePage !== page) {
        setPage(responsePage);
      }
    } catch (error) {
      console.error("Unable to load transaction history:", error);
      setTransactions([]);
      setTotalTransactions(0);
      setTotalPages(1);
      setHistoryError(getApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [page, order, search, statusFilter, dateFilter]);

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    setStatsError("");

    try {
      const response = await api<TransactionStatsResponse>(
        "/transaction/stats/my-stat",
        { method: "GET" },
      );

      setStats({
        totalTransactions: getKnownNumber(response?.total_transactions),
        totalVolume: getKnownNumber(response?.total_amount_spent),
        completed: getKnownNumber(response?.completed),
        pending: getKnownNumber(response?.pending),
        failed: getKnownNumber(response?.failed),
        inEscrow: getKnownNumber(response?.in_escrow),
        disputed: getKnownNumber(response?.disputed),
        refunded: getKnownNumber(response?.refunded),
      });
    } catch (error) {
      console.error("Unable to load transaction statistics:", error);
      setStatsError(getApiErrorMessage(error));
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadTransactions(), loadStats()]);
  }, [loadTransactions, loadStats]);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const filteredTransactions = useMemo(() => {
    if (typeFilter === "All") return transactions;

    return transactions.filter(
      (transaction) => transaction.type === typeFilter,
    );
  }, [transactions, typeFilter]);

  const currentPage = Math.min(page, totalPages);

  const resetFilters = () => {
    setSearch("");
    setTypeFilter("All");
    setStatusFilter("All");
    setDateFilter("All time");
    setOrder("desc");
    setPage(1);
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    typeFilter !== "All" ||
    statusFilter !== "All" ||
    dateFilter !== "All time";

  const viewTransaction = async (transaction: Transaction) => {
    setLoadingDetail(true);
    setDetailError("");
    setCopiedReference(false);
    setSelectedTransaction(transaction.raw);

    try {
      const response = await api<TransactionApiRecord>(
        `/transaction/${encodeURIComponent(transaction.id)}`,
        { method: "GET" },
      );

      const detail =
        response &&
        typeof response === "object" &&
        "data" in response &&
        response.data &&
        !Array.isArray(response.data)
          ? (response.data as TransactionApiRecord)
          : (response as TransactionApiRecord);

      if (!detail || typeof detail !== "object") {
        throw new Error("The transaction details response was empty.");
      }

      setSelectedTransaction(detail);
    } catch (error) {
      console.error("Unable to load transaction details:", error);
      setDetailError(getApiErrorMessage(error));
    } finally {
      setLoadingDetail(false);
    }
  };

  const detail = selectedTransaction;
  const detailStatus = normalizeStatus(detail?.status);
  const detailRawStatus = typeof detail?.rawStatus === "string"
    ? detail.rawStatus
    : "";
  const detailAmount = Number(detail?.amount ?? 0);
  const detailCurrency = String(detail?.currency ?? "NGN");
  const detailProperty = detail?.property;
  const detailEscrow = detail?.escrow;
  const detailUser = detail?.user;
  const detailReference = String(
    detail?.reference ??
      detail?.transaction_reference ??
      detail?.id ??
      "",
  );

  const copyReference = async () => {
    if (!detailReference) return;

    try {
      await navigator.clipboard.writeText(detailReference);
      setCopiedReference(true);
      window.setTimeout(() => setCopiedReference(false), 2000);
    } catch {
      setDetailError(
        "Unable to copy automatically. Please select and copy the reference.",
      );
    }
  };

  const currentRangeStart =
    totalTransactions === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;

  const currentRangeEnd = Math.min(
    currentPage * PAGE_SIZE,
    totalTransactions,
  );

  const statsNumber = (value: number | null) =>
    value === null ? "—" : value.toLocaleString("en-NG");

  const statsAmount = (value: number | null) =>
    value === null ? "—" : formatAmount(value);

  return (
    <main className="min-h-screen bg-[#f7f9fc] pb-24 text-[#191c1e]">
      <div className="mx-auto max-w-[1280px] px-5 py-7 md:px-12 md:py-10">
        <section className="mb-8">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#795900]">
                Financial Activity
              </p>

              <h1 className="text-3xl font-bold tracking-tight text-[#00366c] md:text-4xl">
                Transactions
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 md:text-base">
                View and track your payments, investments, wallet movements,
                withdrawals, refunds and property transactions.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => void refreshAll()}
                disabled={loading || loadingStats}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00366c] bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <RefreshCw
                  size={17}
                  className={
                    loading || loadingStats ? "animate-spin" : ""
                  }
                />
                Refresh
              </button>

              <button
                type="button"
                onClick={() => downloadCsv(filteredTransactions)}
                disabled={filteredTransactions.length === 0 || loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download size={17} />
                Export CSV
              </button>
            </div>
          </div>
        </section>

        {statsError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
          >
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">Transaction statistics unavailable</p>
              <p className="mt-1 break-words">{statsError}</p>
              <button
                type="button"
                onClick={() => void loadStats()}
                className="mt-2 font-semibold underline underline-offset-2"
              >
                Retry statistics
              </button>
            </div>
          </div>
        )}

        <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SummaryCard
            icon={<Wallet size={22} />}
            title="Total Amount Spent"
            value={statsAmount(stats.totalVolume)}
            helper="Reported by your transaction statistics"
            iconClassName="bg-[#d5e3ff] text-[#00366c]"
          />

          <SummaryCard
            icon={<CheckCircle2 size={22} />}
            title="Completed"
            value={statsNumber(stats.completed)}
            helper="Successfully processed transactions"
            iconClassName="bg-emerald-50 text-emerald-600"
          />

          <SummaryCard
            icon={<Clock3 size={22} />}
            title="Pending"
            value={statsNumber(stats.pending)}
            helper={
              stats.inEscrow === null
                ? "Pending transactions"
                : `${statsNumber(stats.inEscrow)} in escrow`
            }
            iconClassName="bg-amber-50 text-amber-700"
          />

          <SummaryCard
            icon={<AlertCircle size={22} />}
            title="Failed"
            value={statsNumber(stats.failed)}
            helper={
              stats.failed === null
                ? "Not provided by the statistics endpoint"
                : `${statsNumber(stats.disputed)} disputed`
            }
            iconClassName="bg-red-50 text-red-600"
          />
        </section>

        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <ReceiptText size={20} />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Total Transactions
                </p>
                <p className="mt-1 text-lg font-bold text-[#00366c]">
                  {statsNumber(stats.totalTransactions)}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 text-purple-700">
                <ArrowLeftRight size={20} />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Disputed Transactions
                </p>
                <p className="mt-1 text-lg font-bold text-[#00366c]">
                  {statsNumber(stats.disputed)}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <CreditCard size={20} />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">
                  Refunded Transactions
                </p>
                <p className="mt-1 text-lg font-bold text-[#00366c]">
                  {statsNumber(stats.refunded)}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5 md:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-xl font-bold text-[#00366c]">
                  Transaction History
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {totalTransactions.toLocaleString("en-NG")} transaction
                  {totalTransactions === 1 ? "" : "s"} found
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowFilters((value) => !value)}
                aria-expanded={showFilters}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50 lg:hidden"
              >
                <Filter size={17} />
                Filters
                {hasActiveFilters && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#00366c] px-1 text-[10px] text-white">
                    !
                  </span>
                )}
              </button>
            </div>

            <div
              className={`mt-5 ${
                showFilters ? "block" : "hidden lg:block"
              }`}
            >
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-[1.7fr_1.2fr_1fr_1fr_1fr_auto]">
                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setPage(1);
                    }}
                    placeholder="Search transactions..."
                    aria-label="Search transactions"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-[#f7f9fc] pl-10 pr-9 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                  />

                  {search && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => {
                        setSearch("");
                        setPage(1);
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                <select
                  value={typeFilter}
                  aria-label="Filter by transaction type"
                  onChange={(event) => {
                    setTypeFilter(
                      event.target.value as TransactionTypeFilter,
                    );
                    setPage(1);
                  }}
                  className="h-11 rounded-xl border border-slate-200 bg-[#f7f9fc] px-3 text-sm text-slate-700 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                >
                  <option value="All">All types</option>
                  <option value="Property Purchase">Property Purchase</option>
                  <option value="Investment">Investment</option>
                  <option value="Wallet Funding">Wallet Funding</option>
                  <option value="Withdrawal">Withdrawal</option>
                  <option value="Property Sale">Property Sale</option>
                  <option value="Refund">Refund</option>
                  <option value="Other">Other</option>
                </select>

                <select
                  value={statusFilter}
                  aria-label="Filter by transaction status"
                  onChange={(event) => {
                    setStatusFilter(
                      event.target.value as TransactionStatusFilter,
                    );
                    setPage(1);
                  }}
                  className="h-11 rounded-xl border border-slate-200 bg-[#f7f9fc] px-3 text-sm text-slate-700 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                >
                  <option value="All">All statuses</option>
                  <option value="pending">Pending</option>
                  <option value="in_escrow">In Escrow</option>
                  <option value="completed">Completed</option>
                  <option value="disputed">Disputed</option>
                  <option value="failed">Failed</option>
                  <option value="refunded">Refunded</option>
                </select>

                <select
                  value={dateFilter}
                  aria-label="Filter by date"
                  onChange={(event) => {
                    setDateFilter(event.target.value);
                    setPage(1);
                  }}
                  className="h-11 rounded-xl border border-slate-200 bg-[#f7f9fc] px-3 text-sm text-slate-700 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                >
                  <option>All time</option>
                  <option>This month</option>
                  <option>Last 30 days</option>
                  <option>Last 90 days</option>
                </select>

                <select
                  value={order}
                  aria-label="Sort transactions"
                  onChange={(event) => {
                    setOrder(event.target.value as "asc" | "desc");
                    setPage(1);
                  }}
                  className="h-11 rounded-xl border border-slate-200 bg-[#f7f9fc] px-3 text-sm text-slate-700 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                >
                  <option value="desc">Newest first</option>
                  <option value="asc">Oldest first</option>
                </select>

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="h-11 rounded-xl px-3 text-sm font-semibold text-[#00366c] hover:bg-[#d5e3ff]"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {loading && (
            <div
              role="status"
              className="flex items-center justify-center gap-2 border-b border-slate-100 px-6 py-4 text-sm text-slate-500"
            >
              <RefreshCw size={16} className="animate-spin" />
              Loading transactions...
            </div>
          )}

          {historyError && !loading && (
            <div
              role="alert"
              className="m-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 md:m-6"
            >
              <AlertCircle size={19} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  Unable to load transaction history
                </p>
                <p className="mt-1 break-words">{historyError}</p>
                <button
                  type="button"
                  onClick={() => void loadTransactions()}
                  className="mt-2 font-semibold underline underline-offset-2"
                >
                  Retry
                </button>
              </div>
            </div>
          )}

          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[950px]">
              <thead>
                <tr className="border-b border-slate-200 bg-[#f7f9fc] text-left">
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Transaction
                  </th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Type
                  </th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Amount
                  </th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Date
                  </th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                    Status
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-bold uppercase tracking-wider text-slate-500">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredTransactions.map((transaction) => {
                  const Icon = getTransactionIcon(transaction.type);

                  return (
                    <tr
                      key={transaction.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                              transaction.direction === "credit"
                                ? "bg-emerald-50 text-emerald-600"
                                : "bg-[#d5e3ff] text-[#00366c]"
                            }`}
                          >
                            <Icon size={20} />
                          </div>

                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-800">
                              {transaction.description}
                            </p>

                            {transaction.property && (
                              <p className="mt-0.5 truncate text-xs text-slate-500">
                                {transaction.property}
                              </p>
                            )}

                            <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                              {transaction.reference}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-5">
                        <p className="text-sm font-medium text-slate-700">
                          {transaction.type}
                        </p>
                        {transaction.method && (
                          <p className="mt-1 text-xs text-slate-400">
                            {transaction.method}
                          </p>
                        )}
                      </td>

                      <td className="px-6 py-5">
                        <p
                          className={`whitespace-nowrap text-sm font-bold ${
                            transaction.direction === "credit"
                              ? "text-emerald-600"
                              : "text-slate-800"
                          }`}
                        >
                          {transaction.direction === "credit" ? "+" : "-"}
                          {formatAmount(
                            transaction.amount,
                            transaction.currency,
                          )}
                        </p>
                      </td>

                      <td className="px-6 py-5">
                        <p className="whitespace-nowrap text-sm font-medium text-slate-700">
                          {formatDate(transaction.date)}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {formatTime(transaction.date)}
                        </p>
                      </td>

                      <td className="px-6 py-5">
                        <StatusBadge status={transaction.status} />
                      </td>

                      <td className="px-6 py-5 text-right">
                        <button
                          type="button"
                          onClick={() => void viewTransaction(transaction)}
                          disabled={loadingDetail}
                          className="rounded-lg p-2 text-slate-400 transition hover:bg-[#d5e3ff] hover:text-[#00366c] disabled:opacity-50"
                          title="View transaction details"
                          aria-label={`View transaction ${transaction.reference}`}
                        >
                          <ArrowUpRight size={17} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-slate-100 lg:hidden">
            {filteredTransactions.map((transaction) => {
              const Icon = getTransactionIcon(transaction.type);

              return (
                <article key={transaction.id} className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                          transaction.direction === "credit"
                            ? "bg-emerald-50 text-emerald-600"
                            : "bg-[#d5e3ff] text-[#00366c]"
                        }`}
                      >
                        <Icon size={21} />
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                          {transaction.description}
                        </p>

                        {transaction.property && (
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {transaction.property}
                          </p>
                        )}

                        <p className="mt-1 break-all text-[11px] text-slate-400">
                          {transaction.reference}
                        </p>
                      </div>
                    </div>

                    <StatusBadge status={transaction.status} />
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-[#f7f9fc] p-4">
                    <DetailRow
                      label="Amount"
                      value={`${
                        transaction.direction === "credit" ? "+" : "-"
                      }${formatAmount(
                        transaction.amount,
                        transaction.currency,
                      )}`}
                    />
                    <DetailRow
                      label="Date"
                      value={formatDate(transaction.date)}
                    />
                    <DetailRow
                      label="Type"
                      value={transaction.type}
                    />
                    <DetailRow
                      label="Method"
                      value={transaction.method || "—"}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => void viewTransaction(transaction)}
                    disabled={loadingDetail}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#00366c] bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] hover:bg-slate-50 disabled:opacity-50"
                  >
                    View transaction
                    <ArrowUpRight size={16} />
                  </button>
                </article>
              );
            })}
          </div>

          {filteredTransactions.length === 0 && !loading && (
            <div className="flex min-h-[300px] flex-col items-center justify-center px-6 py-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#d5e3ff] text-[#00366c]">
                {historyError ? (
                  <AlertCircle size={25} />
                ) : (
                  <Wallet size={25} />
                )}
              </div>

              <h3 className="mt-4 text-lg font-bold text-[#00366c]">
                {historyError
                  ? "Transaction history unavailable"
                  : "No transactions found"}
              </h3>

              <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">
                {historyError
                  ? "The transaction history could not be retrieved. Check your connection or sign-in session and try again."
                  : hasActiveFilters
                    ? "No transactions match your current search or filters. Try clearing the filters."
                    : "Your account does not currently have any transactions returned by the transaction history API."}
              </p>

              {historyError ? (
                <button
                  type="button"
                  onClick={() => void loadTransactions()}
                  className="mt-4 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                >
                  Try again
                </button>
              ) : hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                >
                  Clear filters
                </button>
              ) : null}
            </div>
          )}

          {totalTransactions > 0 && !historyError && (
            <div className="flex flex-col gap-4 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6">
              <p className="text-xs text-slate-500">
                Showing{" "}
                <span className="font-semibold text-slate-700">
                  {currentRangeStart}
                </span>{" "}
                to{" "}
                <span className="font-semibold text-slate-700">
                  {currentRangeEnd}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-slate-700">
                  {totalTransactions}
                </span>{" "}
                transactions
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage === 1 || loading}
                  onClick={() =>
                    setPage((value) => Math.max(1, value - 1))
                  }
                  aria-label="Previous page"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={17} />
                </button>

                {Array.from(
                  { length: totalPages },
                  (_, index) => index + 1,
                )
                  .slice(
                    Math.max(0, currentPage - 2),
                    Math.min(totalPages, currentPage + 1),
                  )
                  .map((pageNumber) => (
                    <button
                      key={pageNumber}
                      type="button"
                      disabled={loading}
                      onClick={() => setPage(pageNumber)}
                      aria-current={
                        currentPage === pageNumber ? "page" : undefined
                      }
                      className={`h-9 min-w-9 rounded-lg px-2 text-sm font-semibold transition ${
                        currentPage === pageNumber
                          ? "bg-[#00366c] text-white"
                          : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {pageNumber}
                    </button>
                  ))}

                <button
                  type="button"
                  disabled={currentPage === totalPages || loading}
                  onClick={() =>
                    setPage((value) =>
                      Math.min(totalPages, value + 1),
                    )
                  }
                  aria-label="Next page"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="mt-6 flex items-start gap-3 rounded-2xl border border-[#c2c6d2]/60 bg-white p-4 shadow-sm">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#d5e3ff] text-[#00366c]">
            <ShieldCheck size={20} />
          </div>

          <div>
            <p className="text-sm font-semibold text-[#00366c]">
              Your transaction history is protected
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              Transaction information is retrieved using your authenticated
              account. Each transaction reference can help you identify and
              track a payment.
            </p>
          </div>

          <ArrowDownToLine className="ml-auto hidden shrink-0 text-slate-300 sm:block" />
        </section>
      </div>

      {detail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]"
          onClick={() => {
            if (!loadingDetail) {
              setSelectedTransaction(null);
              setDetailError("");
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="transaction-detail-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white p-5 md:p-6">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-[#795900]">
                  Transaction Details
                </p>
                <h2
                  id="transaction-detail-title"
                  className="mt-1 break-all text-xl font-bold text-[#00366c]"
                >
                  {detailReference || "Transaction"}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (!loadingDetail) {
                    setSelectedTransaction(null);
                    setDetailError("");
                  }
                }}
                disabled={loadingDetail}
                aria-label="Close transaction details"
                className="ml-3 shrink-0 rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            {loadingDetail && (
              <div
                role="status"
                className="flex items-center gap-2 border-b border-blue-100 bg-blue-50 px-5 py-3 text-sm text-blue-800"
              >
                <RefreshCw size={16} className="animate-spin" />
                Refreshing transaction details...
              </div>
            )}

            {detailError && (
              <div
                role="alert"
                className="m-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
              >
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p>{detailError}</p>
                  <p className="mt-1 text-xs">
                    Showing any transaction information already available.
                  </p>
                </div>
              </div>
            )}

            <div className="p-5 md:p-6">
              <div className="rounded-2xl border border-slate-200 bg-[#f7f9fc] p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Transaction amount
                    </p>
                    <p className="mt-2 break-words text-2xl font-bold text-[#00366c] sm:text-3xl">
                      {formatAmount(
                        Number.isFinite(detailAmount) ? detailAmount : 0,
                        detailCurrency,
                      )}
                    </p>
                    <p className="mt-2 text-sm text-slate-500">
                      {formatLabel(detail.type ?? detail.transaction_type)}
                    </p>
                  </div>

                  <StatusBadge status={detailStatus} />
                </div>

                <div className="mt-5 border-t border-slate-200 pt-4">
                  <DetailRow
                    label="Transaction Reference"
                    value={detailReference || "—"}
                    action={
                      detailReference ? (
                        <button
                          type="button"
                          onClick={() => void copyReference()}
                          title="Copy reference"
                          aria-label="Copy transaction reference"
                          className="shrink-0 rounded-md p-1 text-[#00366c] hover:bg-blue-100"
                        >
                          {copiedReference ? (
                            <CheckCircle2 size={15} />
                          ) : (
                            <Copy size={15} />
                          )}
                        </button>
                      ) : undefined
                    }
                  />
                  {copiedReference && (
                    <p className="mt-1 text-xs text-emerald-600">
                      Reference copied
                    </p>
                  )}
                </div>
              </div>

              <h3 className="mb-4 mt-6 text-sm font-bold text-[#00366c]">
                Transaction Information
              </h3>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <DetailRow
                  label="Transaction ID"
                  value={String(detail.id ?? detail._id ?? "—")}
                />

                <DetailRow
                  label="Reference"
                  value={detailReference || "—"}
                />

                <DetailRow
                  label="Amount"
                  value={formatAmount(
                    Number.isFinite(detailAmount) ? detailAmount : 0,
                    detailCurrency,
                  )}
                />

                <DetailRow
                  label="Currency"
                  value={detailCurrency}
                />

                <DetailRow
                  label="Status"
                  value={formatLabel(detail.status)}
                />

                <DetailRow
                  label="Transaction Type"
                  value={formatLabel(detail.type ?? detail.transaction_type)}
                />

                <DetailRow
                  label="Created"
                  value={formatDateTime(detail.created_at)}
                />

                <DetailRow
                  label="Last Updated"
                  value={formatDateTime(detail.updated_at)}
                />

                <DetailRow
                  label="User ID"
                  value={String(detail.user_id ?? detailUser?.id ?? "—")}
                />

                <DetailRow
                  label="Property ID"
                  value={String(
                    detail.property_id ?? detailProperty?.id ?? "—",
                  )}
                />
              </div>

              {detailProperty && (
                <div className="mt-7 border-t border-slate-200 pt-5">
                  <div className="mb-4 flex items-center gap-2">
                    <Building2 size={19} className="text-[#00366c]" />
                    <h3 className="text-sm font-bold text-[#00366c]">
                      Property Information
                    </h3>
                  </div>

                  {Array.isArray(detailProperty.images) &&
                    detailProperty.images.length > 0 && (
                      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {detailProperty.images
                          .filter((image) => image.url || image.image_url)
                          .slice(0, 3)
                          .map((image, index) => (
                            <img
                              key={image.id ?? `${image.url}-${index}`}
                              src={image.url ?? image.image_url}
                              alt={
                                getPropertyTitle(detailProperty) ??
                                "Transaction property"
                              }
                              loading="lazy"
                              className="h-28 w-full rounded-xl border border-slate-200 object-cover"
                            />
                          ))}
                      </div>
                    )}

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <DetailRow
                      label="Property"
                      value={getPropertyTitle(detailProperty) ?? "—"}
                    />

                    <DetailRow
                      label="Location"
                      value={[
                        detailProperty.city,
                        detailProperty.state,
                      ]
                        .filter(Boolean)
                        .join(", ") || "—"}
                    />

                    <DetailRow
                      label="Property Price"
                      value={
                        detailProperty.price !== undefined &&
                        detailProperty.price !== null
                          ? formatAmount(
                              Number(detailProperty.price),
                              detailCurrency,
                            )
                          : "—"
                      }
                    />

                    <DetailRow
                      label="Property ID"
                      value={String(detailProperty.id ?? detail.property_id ?? "—")}
                    />
                  </div>
                </div>
              )}

              {detailEscrow && (
                <div className="mt-7 border-t border-slate-200 pt-5">
                  <div className="mb-4 flex items-center gap-2">
                    <ShieldCheck size={19} className="text-[#00366c]" />
                    <h3 className="text-sm font-bold text-[#00366c]">
                      Escrow Information
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <DetailRow
                      label="Escrow ID"
                      value={String(detailEscrow.id ?? "—")}
                    />

                    <DetailRow
                      label="Escrow Status"
                      value={formatLabel(detailEscrow.status)}
                    />

                    <DetailRow
                      label="Escrow Created"
                      value={formatDateTime(detailEscrow.created_at)}
                    />

                    <DetailRow
                      label="Released At"
                      value={
                        detailEscrow.released_at
                          ? formatDateTime(detailEscrow.released_at)
                          : "Not released"
                      }
                    />
                  </div>
                </div>
              )}

              {detailUser && (
                <div className="mt-7 border-t border-slate-200 pt-5">
                  <div className="mb-4 flex items-center gap-2">
                    <UserRound size={19} className="text-[#00366c]" />
                    <h3 className="text-sm font-bold text-[#00366c]">
                      Account Information
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <DetailRow
                      label="Name"
                      value={[
                        detailUser.first_name,
                        detailUser.last_name,
                      ]
                        .filter(Boolean)
                        .join(" ") || "—"}
                    />

                    <DetailRow
                      label="Email"
                      value={String(detailUser.email ?? "—")}
                    />

                    <DetailRow
                      label="Account ID"
                      value={String(detailUser.id ?? detail.user_id ?? "—")}
                    />
                  </div>
                </div>
              )}

              {detailRawStatus &&
                !STATUS_LABELS[
                  detailRawStatus.toLowerCase().replace(/[\\s-]+/g, "_")
                ] && (
                  <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-semibold text-slate-600">
                      Original API status
                    </p>
                    <p className="mt-1 break-words text-sm text-slate-700">
                      {detailRawStatus}
                    </p>
                  </div>
                )}

              <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
                {detailProperty?.id && (
                  <button
                    type="button"
                    onClick={() => {
                      const propertyId = String(detailProperty.id);
                      const target = `/property/${encodeURIComponent(propertyId)}`;
                      window.open(target, "_blank", "noopener,noreferrer");
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00366c] bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] hover:bg-slate-50"
                  >
                    Property
                    <MapPin size={16} />
                    <ExternalLink size={14} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setSelectedTransaction(null);
                    setDetailError("");
                  }}
                  className="rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
