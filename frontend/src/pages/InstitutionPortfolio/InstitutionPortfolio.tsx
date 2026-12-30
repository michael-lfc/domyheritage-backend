import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CheckCircle2,

  CircleHelp,
  Download,
  FileText,
  Hotel,
  Landmark,
  MapPin,
  MoreHorizontal,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import api from "../../services/api";

type Period = "1M" | "6M" | "1Y" | "ALL";

interface InvestorProperty {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
  country?: string;
  price_per_share?: number | string;
  images?: Array<{
    id?: string;
    image_url?: string;
    url?: string;
    is_primary?: boolean;
  }>;
}

interface Investment {
  id: string;
  shares: number;
  amount: number | string;
  status: string;
  returns: number | string | null;
  maturity_date: string | null;
  property?: InvestorProperty | null;
  property_id?: string;
}

interface InvestmentResponse {
  success?: boolean;
  data?: {
    data?: Investment[];
    summary?: {
      total_investments?: number;
      total_invested?: number | string;
    };
  };
}

interface TransactionProperty {
  id?: string;
  property_title?: string;
  title?: string;
  name?: string;
  city?: string;
  state?: string;
  price?: number | string;
  images?: Array<{
    id?: string;
    url?: string;
    image_url?: string;
    is_primary?: boolean;
  }>;
}

interface Transaction {
  id: string;
  _id?: string;
  reference?: string;
  transaction_reference?: string;
  ref?: string;
  description?: string;
  narration?: string;
  title?: string;
  name?: string;
  amount?: number | string;
  value?: number | string;
  currency?: string;
  status?: string;
  type?: string;
  transaction_type?: string;
  category?: string;
  direction?: string;
  transaction_direction?: string;
  flow?: string;
  payment_method?: string;
  paymentMethod?: string;
  method?: string;
  user_id?: string;
  property_id?: string;
  created_at?: string;
  createdAt?: string;
  date?: string;
  updated_at?: string;
  property?: TransactionProperty | null;
  [key: string]: unknown;
}

interface TransactionHistoryResponse {
  data?:
    | Transaction[]
    | Transaction
    | {
        data?: Transaction[] | Transaction;
        meta?: {
          total?: number;
          page?: number;
          limit?: number;
          total_pages?: number;
        };
      };
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
  message?: string;
}

interface TransactionStats {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  failed?: number;
  total_amount_spent?: number | string;
}

interface UserProfile {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
  agency_name?: string | null;
}

interface UserResponse {
  success?: boolean;
  data?: UserProfile;
}

interface WalletResponse {
  success?: boolean;
  data?: {
    id?: string;
    balance?: number | string;
    currency?: string;
    is_active?: boolean;
  };
}

interface Holding {
  id: string;
  title: string;
  location: string;
  amount: number;
  shares: number;
  status: string;
  returns: number;
  maturityDate: string | null;
  image: string;
  propertyId?: string;
}

interface ActivityItem {
  id: string;
  reference: string;
  title: string;
  subtitle: string;
  amount: number;
  currency: string;
  status: string;
  type: string;
  date: string;
  propertyId?: string;
}

interface AllocationItem {
  label: string;
  percentage: number;
  amount: number;
}

interface MetricCardProps {
  label: string;
  value: string;
  icon: ReactNode;
  helper?: string;
}

const PERIODS: Period[] = ["1M", "6M", "1Y", "ALL"];

function getTransactionRecords(payload: unknown): Transaction[] {
  if (Array.isArray(payload)) {
    return payload.filter(
      (item): item is Transaction =>
        Boolean(item) && typeof item === "object",
    );
  }

  if (!payload || typeof payload !== "object") {
    return [];
  }

  const response = payload as TransactionHistoryResponse;
  const data = response.data;

  if (Array.isArray(data)) {
    return data.filter(
      (item): item is Transaction =>
        Boolean(item) && typeof item === "object",
    );
  }

  if (data && typeof data === "object") {
    const nested = data as {
      data?: Transaction[] | Transaction;
    };

    if (Array.isArray(nested.data)) {
      return nested.data.filter(
        (item): item is Transaction =>
          Boolean(item) && typeof item === "object",
      );
    }

    if (nested.data && typeof nested.data === "object") {
      return [nested.data as Transaction];
    }

    return [data as Transaction];
  }

  return [];
}

function normalizePortfolioTransaction(
  record: Transaction,
  index: number,
): Transaction {
  const property = record.property;
  const rawAmount = Number(record.amount ?? record.value ?? 0);

  return {
    ...record,
    id: String(record.id ?? record._id ?? `transaction-${index}`),
    reference: String(
      record.reference ??
        record.transaction_reference ??
        record.ref ??
        record.id ??
        record._id ??
        "Reference unavailable",
    ),
    amount: Number.isFinite(rawAmount) ? Math.abs(rawAmount) : 0,
    currency: String(record.currency ?? "NGN"),
    type: String(
      record.type ??
        record.transaction_type ??
        record.category ??
        "transaction",
    ),
    status: String(record.status ?? "pending"),
    created_at: String(
      record.created_at ??
        record.createdAt ??
        record.date ??
        "",
    ),
    property_id: String(
      record.property_id ??
        property?.id ??
        "",
    ) || undefined,
    property: property
      ? {
          ...property,
          property_title:
            property.property_title ??
            property.title ??
            property.name,
        }
      : property,
  };
}

async function fetchAllTransactionHistory(): Promise<Transaction[]> {
  const limit = 100;
  const maxPages = 1000;
  const allTransactions: Transaction[] = [];
  const seen = new Set<string>();

  for (let page = 1; page <= maxPages; page += 1) {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      order: "desc",
    });

    const response = await api<TransactionHistoryResponse>(
      `/user/my-transactions?${params.toString()}`,
      { method: "GET" },
    );

    const records = getTransactionRecords(response);

    records.forEach((record, index) => {
      const normalized = normalizePortfolioTransaction(
        record,
        allTransactions.length + index,
      );
      const key = normalized.id;

      if (!seen.has(key)) {
        seen.add(key);
        allTransactions.push(normalized);
      }
    });

    const responseData =
      response && typeof response === "object"
        ? response.data
        : undefined;

    const nestedMeta =
      responseData &&
      typeof responseData === "object" &&
      !Array.isArray(responseData) &&
      "meta" in responseData
        ? (responseData as { meta?: TransactionHistoryResponse["meta"] }).meta
        : undefined;

    const meta =
      (response as TransactionHistoryResponse | undefined)?.meta ??
      nestedMeta;

    const totalPages = Number(meta?.total_pages);
    const currentPage = Number(meta?.page) || page;

    if (
      records.length === 0 ||
      (Number.isFinite(totalPages) && totalPages > 0
        ? currentPage >= totalPages
        : records.length < limit)
    ) {
      break;
    }
  }

  return allTransactions;
}

const currencyFormatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("en-NG", {
  maximumFractionDigits: 0,
});

const compactFormatter = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 2,
});

function toNumber(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === "") {
    return 0;
  }

  const parsed = Number(String(value).replace(/,/g, ""));

  return Number.isFinite(parsed) ? parsed : 0;
}

function formatMoney(
  value: number | string | null | undefined,
  currency = "NGN",
): string {
  const amount = toNumber(value);

  if (currency === "USD") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  }

  return currencyFormatter.format(amount);
}

function formatCompactMoney(
  value: number | string | null | undefined,
): string {
  const amount = toNumber(value);

  if (amount === 0) {
    return "₦0";
  }

  return `₦${compactFormatter.format(amount)}`;
}

function formatDate(value?: string | null): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatRelativeDate(value?: string | null): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const days = Math.floor(diff / 86400000);

  if (days === 0) {
    return "Today";
  }

  if (days === 1) {
    return "Yesterday";
  }

  if (days > 1 && days < 7) {
    return `${days} days ago`;
  }

  return formatDate(value);
}

function getInitials(profile?: UserProfile | null): string {
  const first = profile?.first_name?.charAt(0) || "";
  const last = profile?.last_name?.charAt(0) || "";

  return `${first}${last}`.toUpperCase() || "IH";
}

function getStatusLabel(status?: string): string {
  if (!status) {
    return "Unknown";
  }

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getTransactionTypeLabel(type?: string): string {
  if (!type) {
    return "Transaction";
  }

  return type
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getPrimaryImage(
  images:
    | Array<{
        image_url?: string;
        url?: string;
        is_primary?: boolean;
      }>
    | undefined,
): string {
  if (!images?.length) {
    return "";
  }

  const primary = images.find((image) => image.is_primary);

  return (
    primary?.image_url ||
    primary?.url ||
    images[0]?.image_url ||
    images[0]?.url ||
    ""
  );
}

function getHoldingIcon(title: string) {
  const normalized = title.toLowerCase();

  if (
    normalized.includes("hotel") ||
    normalized.includes("hospitality") ||
    normalized.includes("resort")
  ) {
    return Hotel;
  }

  if (
    normalized.includes("commercial") ||
    normalized.includes("office") ||
    normalized.includes("business")
  ) {
    return Building2;
  }

  return Landmark;
}

function MetricCard({
  label,
  value,
  icon,
  helper,
}: MetricCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
          {icon}
        </div>

        <TrendingUp className="h-4 w-4 text-emerald-500" />
      </div>

      <p className="text-sm font-medium text-slate-500">{label}</p>

      <p className="mt-1 text-2xl font-bold tracking-tight text-[#00366c]">
        {value}
      </p>

      {helper && (
        <p className="mt-2 text-xs text-slate-400">
          {helper}
        </p>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();

  const isCompleted =
    normalized === "completed" ||
    normalized === "active" ||
    normalized === "released";

  const isPending =
    normalized === "pending" ||
    normalized === "in_escrow";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
        isCompleted
          ? "bg-emerald-50 text-emerald-700"
          : isPending
            ? "bg-amber-50 text-amber-700"
            : "bg-slate-100 text-slate-600"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          isCompleted
            ? "bg-emerald-500"
            : isPending
              ? "bg-amber-500"
              : "bg-slate-400"
        }`}
      />

      {getStatusLabel(status)}
    </span>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#00366c]/15 bg-gradient-to-br from-[#00366c]/[0.025] via-white to-[#0b4d91]/[0.04] px-6 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#00366c]/10 text-[#00366c]">
        <FileText className="h-5 w-5" />
      </div>

      <p className="font-semibold text-[#00366c]">
        {title}
      </p>

      <p className="mt-1 max-w-md text-sm leading-6 text-slate-400">
        {description}
      </p>
    </div>
  );
}

export default function InstitutionPortfolio() {
  const navigate = useNavigate();

  const [period, setPeriod] = useState<Period>("1Y");
  const [transactionRange, setTransactionRange] = useState<"7" | "30" | "90" | "all">("30");
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [wallet, setWallet] =
    useState<WalletResponse["data"] | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadPortfolio = useCallback(
    async (isRefresh = false) => {
      try {
        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError("");

        const profileResult =
          await api<UserResponse>(
            "/user/fetch-user",
          );

        const profileData =
          profileResult?.data || null;

        setProfile(profileData);

        const backendRole =
          profileData?.role
            ?.trim()
            .toLowerCase();

        const canAccessUserPortfolio =
          backendRole === "user" ||
          backendRole === "admin";

        if (!canAccessUserPortfolio) {
          navigate("/dashboard", {
            replace: true,
          });

          return;
        }

        const [
          investmentsResult,
          transactionsResult,
          statsResult,
          walletResult,
        ] = await Promise.allSettled([
          api<InvestmentResponse>(
            "/investment/my-investments",
          ),

          fetchAllTransactionHistory(),

          api<TransactionStats>(
            "/transaction/stats/my-stat",
          ),

          api<WalletResponse>(
            "/user/my-wallet",
          ),
        ]);

        if (
          investmentsResult.status ===
          "fulfilled"
        ) {
          const response =
            investmentsResult.value;

          setInvestments(
            Array.isArray(
              response?.data?.data,
            )
              ? response.data.data
              : [],
          );
        } else {
          setInvestments([]);
        }

        if (
          transactionsResult.status ===
          "fulfilled"
        ) {
          setTransactions(
            Array.isArray(transactionsResult.value)
              ? transactionsResult.value
              : [],
          );
        } else {
          setTransactions([]);
        }

        if (
          statsResult.status ===
          "fulfilled"
        ) {
          setTransactionStats(
            statsResult.value || null,
          );
        } else {
          setTransactionStats(null);
        }

        if (
          walletResult.status ===
          "fulfilled"
        ) {
          setWallet(
            walletResult.value?.data ||
              null,
          );
        } else {
          setWallet(null);
        }

        const failedRequests: string[] = [];

        if (
          investmentsResult.status ===
          "rejected"
        ) {
          failedRequests.push(
            "Investments",
          );
        }

        if (
          transactionsResult.status ===
          "rejected"
        ) {
          failedRequests.push(
            "Transaction history",
          );
        }

        if (
          statsResult.status ===
          "rejected"
        ) {
          failedRequests.push(
            "Transaction statistics",
          );
        }

        if (
          walletResult.status ===
          "rejected"
        ) {
          failedRequests.push(
            "Wallet",
          );
        }

        if (failedRequests.length > 0) {
          setError(
            `Some portfolio data could not be loaded: ${failedRequests.join(", ")}. Available information is still displayed.`,
          );
        }
      } catch (requestError) {
        console.error(
          "Failed to load user portfolio:",
          requestError,
        );

        setError(
          requestError instanceof Error
            ? requestError.message
            : "Unable to load portfolio.",
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [navigate],
  );

  useEffect(() => {
    void loadPortfolio();
  }, [loadPortfolio]);

  const summary = useMemo(() => {
    const totalInvestments =
      investments.length;

    const totalInvested =
      investments.reduce(
        (sum, investment) =>
          sum +
          toNumber(
            investment.amount,
          ),
        0,
      );

    const totalReturns =
      investments.reduce(
        (sum, investment) =>
          sum +
          toNumber(
            investment.returns,
          ),
        0,
      );

    const activeInvestments =
      investments.filter(
        (investment) =>
          investment.status
            ?.trim()
            .toLowerCase() ===
          "active",
      ).length;

    const maturedInvestments =
      investments.filter(
        (investment) =>
          investment.status
            ?.trim()
            .toLowerCase() ===
          "matured",
      ).length;

    return {
      total_investments:
        totalInvestments,
      active_investments:
        activeInvestments,
      matured_investments:
        maturedInvestments,
      total_invested:
        totalInvested,
      total_returns:
        totalReturns,
    };
  }, [investments]);

  const totalInvested = toNumber(
    summary.total_invested,
  );

  const totalReturns = toNumber(
    summary.total_returns,
  );

  const portfolioYield =
    totalInvested > 0
      ? (totalReturns / totalInvested) * 100
      : 0;

  const activeHoldings =
    summary.active_investments;

  const holdings: Holding[] = useMemo(() => {
    return investments.map((investment) => {
      const property =
        investment.property;

      const propertyId =
        investment.property_id ||
        property?.id;

      return {
        id: investment.id,
        propertyId,
        title:
          property?.property_title ||
          "Investment Property",
        location:
          [
            property?.city,
            property?.state,
            property?.country,
          ]
            .filter(Boolean)
            .join(", ") ||
          "Location unavailable",
        amount: toNumber(
          investment.amount,
        ),
        shares: toNumber(
          investment.shares,
        ),
        status:
          investment.status ||
          "active",
        returns: toNumber(
          investment.returns,
        ),
        maturityDate:
          investment.maturity_date,
        image:
          getPrimaryImage(
            property?.images,
          ),
      };
    });
  }, [investments]);

  const activityItems: ActivityItem[] =
    useMemo(() => {
      return transactions.map(
        (transaction) => ({
          id: transaction.id,

          reference:
            transaction.reference ||
            transaction.id,

          title:
            transaction.property
              ?.property_title ||
            getTransactionTypeLabel(
              transaction.type,
            ),

          subtitle:
            transaction.property?.city ||
            getTransactionTypeLabel(
              transaction.type,
            ),

          amount: toNumber(
            transaction.amount,
          ),

          currency:
            transaction.currency ||
            "NGN",

          status:
            transaction.status ||
            "pending",

          type:
            transaction.type ||
            "transaction",

          date:
            transaction.created_at ||
            "",

          propertyId:
            transaction.property_id,
        }),
      );
    }, [transactions]);

  const allocation =
    useMemo<AllocationItem[]>(() => {
      if (holdings.length === 0) {
        return [];
      }

      const grouped = new Map<
        string,
        number
      >();

      holdings.forEach(
        (holding) => {
          const title =
            holding.title.toLowerCase();

          let category =
            "Residential";

          if (
            title.includes("hotel") ||
            title.includes("hospitality") ||
            title.includes("resort")
          ) {
            category =
              "Hospitality";
          } else if (
            title.includes("office") ||
            title.includes("commercial") ||
            title.includes("business")
          ) {
            category =
              "Commercial";
          }

          grouped.set(
            category,
            (grouped.get(category) || 0) +
              holding.amount,
          );
        },
      );

      const total =
        Array.from(
          grouped.values(),
        ).reduce(
          (sum, value) =>
            sum + value,
          0,
        );

      if (!total) {
        return [];
      }

      return Array.from(
        grouped.entries(),
      )
        .map(
          ([label, amount]) => ({
            label,
            amount,
            percentage:
              (amount / total) *
              100,
          }),
        )
        .sort(
          (a, b) =>
            b.amount - a.amount,
        );
    }, [holdings]);

  const allocationGradient = useMemo(() => {
    if (!allocation.length) {
      return "#e2e8f0";
    }

    const allocationColors = [
      "#00366c",
      "#0b4d91",
      "#D4A017",
      "#64748b",
    ];

    let current = 0;

    const stops = allocation.map(
      (item, index) => {
        const start = current;

        current += item.percentage;

        return `${
          allocationColors[
            index %
              allocationColors.length
          ]
        } ${start}% ${current}%`;
      },
    );

    return `conic-gradient(${stops.join(", ")})`;
  }, [allocation]);

  const chartValues = useMemo(() => {
    const now = new Date();
    const daysByPeriod: Record<Period, number | null> = {
      "1M": 30,
      "6M": 180,
      "1Y": 365,
      ALL: null,
    };
    const days = daysByPeriod[period];
    const datedTransactions = transactions
      .map((transaction) => ({
        transaction,
        timestamp: transaction.created_at ||
          transaction.createdAt ||
          transaction.date
          ? new Date(
              transaction.created_at ||
                transaction.createdAt ||
                transaction.date ||
                "",
            ).getTime()
          : Number.NaN,
      }))
      .filter(
        (item) =>
          Number.isFinite(item.timestamp) &&
          (days === null ||
            item.timestamp >= now.getTime() - days * 86400000) &&
          item.timestamp <= now.getTime(),
      );

    if (!datedTransactions.length) {
      return [];
    }

    const oldestTimestamp = Math.min(
      ...datedTransactions.map((item) => item.timestamp),
    );
    const startTimestamp =
      days === null
        ? oldestTimestamp
        : now.getTime() - days * 86400000;
    const bucketCount =
      period === "1M" ? 6 : period === "6M" ? 6 : 12;
    const bucketDuration = Math.max(
      1,
      now.getTime() - startTimestamp,
    );
    const buckets = Array.from({ length: bucketCount }, () => 0);

    datedTransactions.forEach(({ transaction, timestamp }) => {
      const relativePosition =
        (timestamp - startTimestamp) / bucketDuration;
      const bucketIndex = Math.min(
        bucketCount - 1,
        Math.max(0, Math.floor(relativePosition * bucketCount)),
      );

      buckets[bucketIndex] += Math.abs(
        toNumber(transaction.amount ?? transaction.value),
      );
    });

    return buckets;
  }, [transactions, period]);

  const chartTransactionVolume = chartValues.reduce(
    (sum, value) => sum + value,
    0,
  );

  const filteredActivityItems = useMemo(() => {
    if (transactionRange === "all") {
      return activityItems;
    }

    const cutoff = Date.now() - Number(transactionRange) * 86400000;

    return activityItems.filter((transaction) => {
      const timestamp = transaction.date
        ? new Date(transaction.date).getTime()
        : Number.NaN;

      return Number.isFinite(timestamp) && timestamp >= cutoff;
    });
  }, [activityItems, transactionRange]);

  const chartMaximum =
    Math.max(
      ...chartValues,
      totalInvested || 1,
    );

  const chartPoints = chartValues
    .map((value, index) => {
      const x =
        chartValues.length === 1
          ? 50
          : (index /
              (chartValues.length -
                1)) *
            100;

      const y =
        100 -
        (value /
          chartMaximum) *
          82 -
        5;

      return `${x},${y}`;
    })
    .join(" ");

  const displayName =
    profile?.agency_name ||
    [
      profile?.first_name,
      profile?.last_name,
    ]
      .filter(Boolean)
      .join(" ") ||
    "Institutional Portfolio";

  const availableWalletBalance =
    toNumber(wallet?.balance);

  const transactionCount =
    transactionStats?.total_transactions ??
    transactions.length;

  const recentTransactions = filteredActivityItems.slice(0, 5);

  const handleExportReport = () => {
    const csvEscape = (value: unknown): string => {
      const text = value === null || value === undefined ? "" : String(value);
      return `"${text.replace(/"/g, '""')}"`;
    };

    const rows: unknown[][] = [
      ["Institutional Portfolio Report"],
      ["Account", displayName],
      ["Generated At", new Date().toISOString()],
      [],
      ["PORTFOLIO SUMMARY"],
      ["Metric", "Value"],
      ["Total Investments", summary.total_investments],
      ["Active Investments", summary.active_investments],
      ["Matured Investments", summary.matured_investments],
      ["Total Invested (NGN)", totalInvested],
      ["Total Returns (NGN)", totalReturns],
      ["Calculated Return (%)", Number(portfolioYield.toFixed(2))],
      ["Wallet Balance", availableWalletBalance],
      ["Wallet Currency", wallet?.currency || "NGN"],
      ["Total Transactions", transactionStats?.total_transactions ?? transactions.length],
      ["Completed Transactions", transactionStats?.completed ?? 0],
      ["Pending Transactions", transactionStats?.pending ?? 0],
      ["Transactions In Escrow", transactionStats?.in_escrow ?? 0],
      ["Disputed Transactions", transactionStats?.disputed ?? 0],
      ["Refunded Transactions", transactionStats?.refunded ?? 0],
      ["Failed Transactions", transactionStats?.failed ?? 0],
      ["Total Amount Spent", transactionStats?.total_amount_spent ?? 0],
      [],
      ["PORTFOLIO HOLDINGS"],
      [
        "Property ID",
        "Property",
        "Location",
        "Investment (NGN)",
        "Shares",
        "Status",
        "Returns (NGN)",
        "Maturity Date",
      ],
      ...holdings.map((holding) => [
        holding.propertyId || "",
        holding.title,
        holding.location,
        holding.amount,
        holding.shares,
        holding.status,
        holding.returns,
        holding.maturityDate || "",
      ]),
      [],
      ["TRANSACTION HISTORY"],
      [
        "Transaction ID",
        "Reference",
        "Property ID",
        "Property",
        "Location",
        "Type",
        "Amount",
        "Currency",
        "Status",
        "Created At",
        "Updated At",
        "User ID",
        "Escrow Status",
      ],
      ...transactions.map((transaction) => [
        transaction.id,
        transaction.reference || "",
        transaction.property_id || transaction.property?.id || "",
        transaction.property?.property_title || "",
        [transaction.property?.city, transaction.property?.state]
          .filter(Boolean)
          .join(", "),
        transaction.type || "",
        toNumber(transaction.amount),
        transaction.currency || "NGN",
        transaction.status || "",
        transaction.created_at || "",
        transaction.updated_at || "",
        transaction.user_id || "",
        "",
      ]),
    ];

    const csv = rows
      .map((row) => row.map(csvEscape).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "institutional-portfolio-report.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl animate-pulse">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-slate-100" />

              <div className="space-y-2">
                <div className="h-3 w-40 rounded-full bg-slate-100" />
                <div className="h-5 w-56 rounded-full bg-slate-100" />
                <div className="h-3 w-32 rounded-full bg-slate-100" />
              </div>
            </div>
          </div>

          <div className="mt-7">
            <div className="h-4 w-36 rounded-full bg-slate-100" />
            <div className="mt-3 h-8 w-80 rounded-full bg-slate-100" />
            <div className="mt-3 h-4 w-full max-w-2xl rounded-full bg-slate-100" />
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map(
              (_, index) => (
                <div
                  key={index}
                  className="h-36 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="h-10 w-10 rounded-xl bg-slate-100" />
                  <div className="mt-5 h-3 w-24 rounded-full bg-slate-100" />
                  <div className="mt-2 h-7 w-32 rounded-full bg-slate-100" />
                  <div className="mt-2 h-3 w-40 rounded-full bg-slate-100" />
                </div>
              ),
            )}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="h-[380px] rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="h-5 w-36 rounded-full bg-slate-100" />
              <div className="mt-2 h-3 w-64 rounded-full bg-slate-100" />
              <div className="mt-8 h-56 rounded-xl bg-gradient-to-br from-slate-50 to-slate-100" />
            </div>

            <div className="h-[380px] rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="h-5 w-40 rounded-full bg-slate-100" />
              <div className="mt-2 h-3 w-56 rounded-full bg-slate-100" />

              <div className="mx-auto mt-8 h-44 w-44 rounded-full border-[24px] border-slate-100" />

              <div className="mt-7 space-y-3">
                <div className="h-2 rounded-full bg-slate-100" />
                <div className="h-2 rounded-full bg-slate-100" />
                <div className="h-2 rounded-full bg-slate-100" />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {error && (
          <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-700 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold">
                Unable to refresh portfolio data
              </p>

              <p className="mt-1 text-sm text-red-600">
                {error}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                void loadPortfolio(
                  true,
                )
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </button>
          </div>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-[#00366c]">
                {profile?.avatar ? (
                  <img
                    src={profile.avatar}
                    alt={displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-sm font-bold text-white">
                    {getInitials(
                      profile,
                    )}
                  </span>
                )}
              </div>

              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-400">
                  Institutional Portfolio
                </p>

                <h1 className="mt-0.5 text-lg font-bold text-[#00366c]">
                  {displayName}
                </h1>

                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  Portfolio dashboard
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                void loadPortfolio(
                  true,
                )
              }
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-[#00366c]/30 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  refreshing
                    ? "animate-spin"
                    : ""
                }`}
              />

              {refreshing
                ? "Refreshing..."
                : "Refresh"}
            </button>
          </div>
        </section>

        <section className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[#0b4d91]">
              Portfolio overview
            </p>

            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
              Institutional wealth dashboard
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Monitor investments, portfolio activity, returns and institutional assets from one place.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={
                handleExportReport
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-[#00366c]/30 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Export report
            </button>

            <Link
              to="/investment"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold !text-white shadow-sm transition hover:bg-[#0b4d91]"
            >
              New investment
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Total Invested"
            value={formatCompactMoney(
              totalInvested,
            )}
            icon={
              <WalletCards className="h-5 w-5" />
            }
            helper={`${summary.total_investments} total investments`}
          />

          <MetricCard
            label="Portfolio Returns"
            value={formatCompactMoney(
              totalReturns,
            )}
            icon={
              <TrendingUp className="h-5 w-5" />
            }
            helper={`${portfolioYield.toFixed(2)}% calculated return`}
          />

          <MetricCard
            label="Active Holdings"
            value={numberFormatter.format(
              activeHoldings,
            )}
            icon={
              <Building2 className="h-5 w-5" />
            }
            helper={`${summary.matured_investments} matured investments`}
          />

          <MetricCard
            label="Transaction Activity"
            value={numberFormatter.format(
              transactionCount,
            )}
            icon={
              <Activity className="h-5 w-5" />
            }
            helper={
              transactionStats
                ? `${transactionStats.completed ?? 0} completed`
                : "Transaction history"
            }
          />
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[1.55fr_1fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-base font-bold text-[#00366c]">Transaction activity</p>

                  <CircleHelp className="h-4 w-4 text-slate-400" />
                </div>

                <p className="mt-1 text-sm text-slate-400">
                  Transaction amounts grouped by date using your available transaction history
                </p>
              </div>

              <div className="flex rounded-xl bg-slate-100 p-1">
                {PERIODS.map(
                  (item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() =>
                        setPeriod(
                          item,
                        )
                      }
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        period ===
                        item
                          ? "bg-white text-[#00366c] shadow-sm"
                          : "text-slate-500 hover:text-slate-700"
                      }`}
                    >
                      {item}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="mt-8">
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-3xl font-bold text-[#00366c]">
                    {formatCompactMoney(chartTransactionVolume)}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Transaction volume for {period === "ALL" ? "all available history" : period}
                  </p>
                </div>

                <div className="text-right text-xs font-medium text-slate-500">
                  {transactions.length} transactions loaded
                </div>
              </div>

              <div className="relative mt-7 h-56 overflow-hidden rounded-xl border border-[#00366c]/5 bg-gradient-to-br from-[#00366c]/[0.025] via-white to-[#0b4d91]/[0.04]">
                <div className="absolute inset-0 flex flex-col justify-between py-5">
                  {[
                    0,
                    1,
                    2,
                    3,
                    4,
                  ].map(
                    (line) => (
                      <div
                        key={line}
                        className="border-t border-dashed border-slate-200"
                      />
                    ),
                  )}
                </div>

                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 h-full w-full"
                >
                  <defs>
                    <linearGradient
                      id="portfolioAreaGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="#00366c"
                        stopOpacity="0.18"
                      />

                      <stop
                        offset="70%"
                        stopColor="#00366c"
                        stopOpacity="0.06"
                      />

                      <stop
                        offset="100%"
                        stopColor="#00366c"
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>

                  {chartValues.length > 0 && (
                    <polygon
                      points={`0,95 ${chartPoints} 100,95`}
                      fill="url(#portfolioAreaGradient)"
                    />
                  )}

                  {chartValues.length > 0 && (
                    <polyline
                      points={chartPoints}
                      fill="none"
                      stroke="#00366c"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                  {chartValues.length === 0 && (
                    <text
                      x="50"
                      y="50"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#94a3b8"
                      fontSize="4"
                    >
                      No transaction data for this period
                    </text>
                  )}

                  {chartValues.map(
                    (value, index) => {
                      const x =
                        chartValues.length ===
                        1
                          ? 50
                          : (index /
                              (chartValues.length -
                                1)) *
                            100;

                      const y =
                        100 -
                        (value /
                          chartMaximum) *
                          82 -
                        5;

                      return (
                        <circle
                          key={`${value}-${index}`}
                          cx={x}
                          cy={y}
                          r="1.5"
                          fill="#ffffff"
                          stroke="#00366c"
                          strokeWidth="0.8"
                          vectorEffect="non-scaling-stroke"
                        />
                      );
                    },
                  )}
                </svg>

                <div className="absolute bottom-3 left-4 right-4 flex justify-between text-[10px] font-medium text-slate-400">
                  <span>Start</span>
                  <span>
                    {period}
                  </span>
                  <span>Current</span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-base font-bold text-[#00366c]">
                  Portfolio allocation
                </p>

                <p className="mt-1 text-sm text-slate-400">
                  Based on current investment holdings
                </p>
              </div>

              <Link
                to="/investment"
                className="text-xs font-semibold text-[#0b4d91] hover:underline"
              >
                Details
              </Link>
            </div>

            {allocation.length >
            0 ? (
              <>
                <div className="mx-auto mt-8 flex h-44 w-44 items-center justify-center">
                  <div
                    className="relative flex h-44 w-44 items-center justify-center rounded-full shadow-sm"
                    style={{
                      background:
                        allocationGradient,
                    }}
                  >
                    <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white shadow-inner">
                      <p className="text-xl font-bold text-[#00366c]">
                        {holdings.length}
                      </p>

                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Holdings
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-7 space-y-4">
                  {allocation.map(
                    (
                      item,
                      index,
                    ) => {
                      const allocationColors =
                        [
                          "#00366c",
                          "#0b4d91",
                          "#D4A017",
                          "#64748b",
                        ];

                      const itemColor =
                        allocationColors[
                          index %
                            allocationColors.length
                        ];

                      return (
                        <div
                          key={
                            item.label
                          }
                        >
                          <div className="mb-1.5 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{
                                  backgroundColor:
                                    itemColor,
                                }}
                              />

                              <span className="text-sm font-medium text-slate-600">
                                {
                                  item.label
                                }
                              </span>
                            </div>

                            <span className="text-sm font-semibold text-[#00366c]">
                              {item.percentage.toFixed(
                                1,
                              )}
                              %
                            </span>
                          </div>

                          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${Math.min(
                                  item.percentage,
                                  100,
                                )}%`,
                                backgroundColor:
                                  itemColor,
                              }}
                            />
                          </div>

                          <p className="mt-1 text-xs text-slate-400">
                            {formatCompactMoney(
                              item.amount,
                            )}
                          </p>
                        </div>
                      );
                    },
                  )}
                </div>
              </>
            ) : (
              <div className="mt-8">
                <EmptyState
                  title="No allocation data"
                  description="Portfolio allocation will appear once investment holdings are available."
                />
              </div>
            )}
          </div>
        </section>

        <section className="mt-6 grid gap-6 lg:grid-cols-[1.55fr_1fr]">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-base font-bold text-[#00366c]">
                  Strategic holdings
                </p>

                <p className="mt-1 text-sm text-slate-400">
                  Your current investment positions
                </p>
              </div>

              <Link
                to="/investment"
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#0b4d91]"
              >
                View all assets
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-5 space-y-3">
              {holdings.length >
              0 ? (
                holdings
                  .slice(
                    0,
                    5,
                  )
                  .map(
                    (
                      holding,
                    ) => {
                      const Icon =
                        getHoldingIcon(
                          holding.title,
                        );

                      return (
                        <div
                          key={
                            holding.id
                          }
                          className="group flex flex-col gap-4 rounded-2xl border border-slate-100 bg-gradient-to-r from-white to-[#00366c]/[0.012] p-4 transition hover:border-[#00366c]/20 hover:bg-slate-50/60 sm:flex-row sm:items-center"
                        >
                          <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-[#00366c]/10 via-[#0b4d91]/10 to-[#D4A017]/10">
                            {holding.image ? (
                              <img
                                src={
                                  holding.image
                                }
                                alt={
                                  holding.title
                                }
                                className="h-full w-full object-cover"
                                onError={(
                                  event,
                                ) => {
                                  event.currentTarget.style.display =
                                    "none";
                                }}
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#00366c]/10 to-[#0b4d91]/10 text-[#00366c]">
                                <Icon className="h-6 w-6" />
                              </div>
                            )}

                            {holding.image && (
                              <div className="pointer-events-none absolute inset-0 -z-0 flex items-center justify-center bg-gradient-to-br from-[#00366c]/10 to-[#0b4d91]/10 text-[#00366c]">
                                <Icon className="h-6 w-6" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate font-bold text-slate-800">
                                {
                                  holding.title
                                }
                              </h3>

                              <StatusBadge
                                status={
                                  holding.status
                                }
                              />
                            </div>

                            <div className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                              <MapPin className="h-3.5 w-3.5" />

                              <span className="truncate">
                                {
                                  holding.location
                                }
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-5 sm:flex sm:items-center">
                            <div>
                              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                                Investment
                              </p>

                              <p className="mt-1 text-sm font-bold text-[#00366c]">
                                {formatCompactMoney(
                                  holding.amount,
                                )}
                              </p>
                            </div>

                            <div>
                              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                                Shares
                              </p>

                              <p className="mt-1 text-sm font-bold text-slate-700">
                                {numberFormatter.format(
                                  holding.shares,
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 sm:flex-col sm:items-end">
                            <button
                              type="button"
                              aria-label={`More options for ${holding.title}`}
                              onClick={() =>
                                holding.propertyId
                                  ? navigate(
                                      `/investment/property/${holding.propertyId}`,
                                    )
                                  : navigate(
                                      "/investment",
                                    )
                              }
                              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-[#00366c]"
                            >
                              <MoreHorizontal className="h-5 w-5" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                holding.propertyId
                                  ? navigate(
                                      `/investment/property/${holding.propertyId}`,
                                    )
                                  : navigate(
                                      "/investment",
                                    )
                              }
                              className="text-xs font-semibold text-[#0b4d91] hover:underline"
                            >
                              View asset
                            </button>
                          </div>
                        </div>
                      );
                    },
                  )
              ) : (
                <EmptyState
                  title="No investment holdings"
                  description="Your active investment positions will appear here after investments are recorded."
                />
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <p className="text-base font-bold text-[#00366c]">
                Portfolio performance
              </p>

              <p className="mt-1 text-sm text-slate-400">
                Current portfolio statistics
              </p>
            </div>

            <div className="mt-6 space-y-5">
              <div className="rounded-2xl border border-[#00366c]/5 bg-gradient-to-br from-[#00366c]/5 to-[#0b4d91]/[0.025] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">
                    Calculated portfolio yield
                  </span>

                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                </div>

                <p className="mt-2 text-2xl font-bold text-[#00366c]">
                  {portfolioYield.toFixed(
                    2,
                  )}
                  %
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Total returns compared with total invested capital
                </p>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>

                  <span className="text-sm font-medium text-slate-600">
                    Completed transactions
                  </span>
                </div>

                <span className="font-bold text-slate-800">
                  {transactionStats?.completed ??
                    0}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                    <Activity className="h-4 w-4" />
                  </div>

                  <span className="text-sm font-medium text-slate-600">
                    Pending transactions
                  </span>
                </div>

                <span className="font-bold text-slate-800">
                  {transactionStats?.pending ??
                    0}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#0b4d91]">
                    <ShieldCheck className="h-4 w-4" />
                  </div>

                  <span className="text-sm font-medium text-slate-600">
                    In escrow
                  </span>
                </div>

                <span className="font-bold text-slate-800">
                  {transactionStats?.in_escrow ??
                    0}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <WalletCards className="h-4 w-4" />
                  </div>

                  <span className="text-sm font-medium text-slate-600">
                    Wallet balance
                  </span>
                </div>

                <span className="font-bold text-slate-800">
                  {formatMoney(
                    availableWalletBalance,
                    wallet?.currency ||
                      "NGN",
                  )}
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-base font-bold text-[#00366c]">
                  Recent activity
                </p>

                <Activity className="h-4 w-4 text-[#0b4d91]" />
              </div>

              <p className="mt-1 text-sm text-slate-400">
                Latest transactions across your portfolio
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600">
                <CalendarDays className="h-3.5 w-3.5" />
                <select
                  aria-label="Filter transactions by date"
                  value={transactionRange}
                  onChange={(event) =>
                    setTransactionRange(
                      event.target.value as "7" | "30" | "90" | "all",
                    )
                  }
                  className="max-w-[125px] bg-transparent outline-none"
                >
                  <option value="7">Last 7 days</option>
                  <option value="30">Last 30 days</option>
                  <option value="90">Last 90 days</option>
                  <option value="all">All dates</option>
                </select>
              </label>

              <Link
                to="/transactions"
                className="text-sm font-semibold text-[#0b4d91] hover:underline"
              >
                All transactions
              </Link>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            {recentTransactions.length >
            0 ? (
              <div className="min-w-[720px]">
                <div className="grid grid-cols-[1.5fr_1fr_1fr_1fr_auto] gap-4 border-b border-slate-100 px-3 pb-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <span>
                    Transaction
                  </span>

                  <span>
                    Amount
                  </span>

                  <span>
                    Date
                  </span>

                  <span>
                    Status
                  </span>

                  <span />
                </div>

                <div className="divide-y divide-slate-100">
                  {recentTransactions.map(
                    (
                      transaction,
                    ) => {
                      const positive =
                        transaction.type
                          ?.toLowerCase()
                          .includes(
                            "distribution",
                          ) ||
                        transaction.type
                          ?.toLowerCase()
                          .includes(
                            "return",
                          );

                      return (
                        <div
                          key={
                            transaction.id
                          }
                          className="grid grid-cols-[1.5fr_1fr_1fr_1fr_auto] items-center gap-4 px-3 py-4 transition hover:bg-slate-50/70"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-700">
                              {
                                transaction.title
                              }
                            </p>

                            <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                              <span>
                                {getTransactionTypeLabel(
                                  transaction.type,
                                )}
                              </span>

                              <span>
                                •
                              </span>

                              <span className="truncate">
                                {
                                  transaction.reference
                                }
                              </span>
                            </div>
                          </div>

                          <p
                            className={`text-sm font-bold ${
                              positive
                                ? "text-emerald-600"
                                : "text-[#00366c]"
                            }`}
                          >
                            {positive
                              ? "+"
                              : ""}
                            {formatMoney(
                              transaction.amount,
                              transaction.currency,
                            )}
                          </p>

                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <CalendarDays className="h-3.5 w-3.5" />

                            {formatRelativeDate(
                              transaction.date,
                            )}
                          </div>

                          <StatusBadge
                            status={
                              transaction.status
                            }
                          />

                          <button
                            type="button"
                            aria-label={`View transaction ${transaction.reference}`}
                            onClick={() =>
                              navigate(
                                `/transactions/${transaction.id}`,
                              )
                            }
                            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-[#00366c]"
                          >
                            <MoreHorizontal className="h-5 w-5" />
                          </button>
                        </div>
                      );
                    },
                  )}
                </div>
              </div>
            ) : (
              <EmptyState
                title="No transaction activity"
                description="Your recent investment and portfolio transactions will appear here."
              />
            )}
          </div>
        </section>

        <section className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-[#00366c] to-[#0b4d91] p-6 text-white shadow-sm">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
                  <Sparkles className="h-5 w-5" />
                </div>

                <h3 className="mt-5 text-lg font-bold">
                  Institutional insight
                </h3>

                <p className="mt-2 max-w-xl text-sm leading-6 text-white/75">
                  Your portfolio currently contains{" "}
                  <span className="font-semibold text-white">
                    {activeHoldings}
                  </span>{" "}
                  active holdings with{" "}
                  <span className="font-semibold text-white">
                    {formatCompactMoney(
                      totalReturns,
                    )}
                  </span>{" "}
                  in recorded returns.
                </p>
              </div>

              <ArrowUpRight className="h-5 w-5 text-white/60" />
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/investment"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold !text-[#00366c] transition hover:bg-slate-100"
              >
                Review investments
                <ArrowUpRight className="h-4 w-4" />
              </Link>

              <Link
                to="/transactions"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                View activity
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                <CircleHelp className="h-5 w-5" />
              </div>

              <div>
                <h3 className="font-bold text-[#00366c]">
                  Need institutional support?
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Get assistance with investments, transactions, portfolio information or other DomyHeritage services.
                </p>

                <Link
                  to="/ai-assistant"
                  className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#0b4d91]"
                >
                  Open institutional support
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <footer className="py-8 text-center text-xs text-slate-400">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
            <span>
              Portfolio data is securely retrieved from your DomyHeritage account.
            </span>

            <span className="hidden sm:inline">
              •
            </span>

            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" />
              Secure
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
