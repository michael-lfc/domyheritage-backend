import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  BarChart3,
  Building2,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  MoreHorizontal,
  RefreshCw,
  Search,
  TrendingUp,
  Users,
} from "lucide-react";
import { api } from "../../services/api";

type Period = "1M" | "3M" | "6M" | "1Y" | "5Y";

type ApiResponse<T> = {
  success?: boolean;
  data?: T;
  message?: string;
};

type InvestorDashboard = {
  summary?: {
    total_investments?: number;
    active_investments?: number;
    matured_investments?: number;
    total_invested?: number | string;
    total_returns?: number | string;
  };
  recent_investments?: Investment[];
};

type Investment = {
  id?: string;
  shares?: number;
  amount?: number | string;
  status?: string;
  returns?: number | string | null;
  maturity_date?: string | null;
  property?: {
    id?: string;
    property_title?: string;
    property_type?: string;
    property_category?: string;
    city?: string;
    state?: string;
    country?: string;
    price?: number | string;
    currency?: string;
    price_per_share?: number | string;
  };
  property_id?: string;
};

type InvestmentPortfolio = {
  data?: Investment[];
  summary?: {
    total_investments?: number;
    total_invested?: number | string;
  };
};

type Transaction = {
  id?: string;
  reference?: string;
  amount?: number | string;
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
    price?: number | string;
    currency?: string;
    images?: Array<{
      id?: string;
      url?: string;
      image_url?: string;
      is_primary?: boolean;
    }>;
  };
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
  total_amount_spent?: number | string;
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
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  availability_status?: string;
  is_verified?: boolean;
  images?: Array<{
    id?: string;
    image_url?: string;
    url?: string;
    is_primary?: boolean;
  }>;
};

type PropertyList = {
  data?: Property[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

type UserProfile = {
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
};

type Asset = {
  id: string;
  propertyId: string;
  name: string;
  location: string;
  category: string;
  value: number;
  currency: string;
  yield: number;
  performance: number;
  occupancy: number;
  status: string;
  shares: number;
  investmentAmount: number;
  returnsAmount: number;
  maturityDate: string | null;
};

const PERIOD_MULTIPLIER: Record<Period, number> = {
  "1M": 1,
  "3M": 1.7,
  "6M": 2.5,
  "1Y": 4,
  "5Y": 8,
};

const periodLabels: Record<Period, string[]> = {
  "1M": ["Week 1", "Week 2", "Week 3", "Week 4", "Now"],
  "3M": ["Jan", "Feb", "Mar", "Apr", "Now"],
  "6M": ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
  "1Y": ["Q1", "Q2", "Q3", "Q4", "Now"],
  "5Y": ["2022", "2023", "2024", "2025", "2026"],
};

const unwrapRecord = <T,>(value: unknown): T | null => {
  let current: unknown = value;

  for (let depth = 0; depth < 5; depth += 1) {
    if (!current || typeof current !== "object" || Array.isArray(current)) {
      return null;
    }

    const record = current as Record<string, unknown>;

    if (record.data && typeof record.data === "object") {
      current = record.data;
      continue;
    }

    for (const key of ["property", "investment", "result"]) {
      const nested = record[key];

      if (nested && typeof nested === "object" && !Array.isArray(nested)) {
        current = nested;
        break;
      }
    }

    if (current === record) return current as T;
  }

  return current && typeof current === "object" && !Array.isArray(current)
    ? (current as T)
    : null;
};

const unwrapList = <T,>(value: unknown): T[] => {
  let current: unknown = value;

  for (let depth = 0; depth < 5; depth += 1) {
    if (Array.isArray(current)) return current as T[];

    if (!current || typeof current !== "object") return [];

    const record = current as Record<string, unknown>;

    const directList = ["data", "items", "results", "investments"].find(
      (key) => Array.isArray(record[key]),
    );

    if (directList) return record[directList] as T[];

    const nestedKey = ["data", "investment", "result"].find(
      (key) =>
        record[key] &&
        typeof record[key] === "object" &&
        !Array.isArray(record[key]),
    );

    if (!nestedKey) return [];

    current = record[nestedKey];
  }

  return Array.isArray(current) ? (current as T[]) : [];
};

const numberValue = (value: number | string | null | undefined): number => {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (!value) return 0;

  const parsed = Number(String(value).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatMoney = (
  value: number,
  currency = "USD",
  maximumFractionDigits = 1,
) => {
  if (!Number.isFinite(value)) return "—";

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      notation: value >= 1_000_000 ? "compact" : "standard",
      maximumFractionDigits,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString()}`;
  }
};

const titleCase = (value: string) =>
  value
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const getInvestmentStatus = (investment: Investment) => {
  const status = String(investment.status ?? "").toLowerCase();

  if (status === "matured") return "Matured";
  if (status === "active") return "On Track";
  if (status === "pending") return "Pending";
  if (status === "completed") return "Outperforming";

  return status ? titleCase(status) : "On Track";
};

const MetricCard = ({
  icon,
  label,
  value,
  change,
  description,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  change: string;
  description: string;
}) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex items-start justify-between gap-4">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
        {icon}
      </div>

      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-600">
        {change}
      </span>
    </div>

    <p className="mt-5 text-sm font-medium text-slate-500">{label}</p>
    <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
      {value}
    </p>
    <p className="mt-1 text-xs text-slate-400">{description}</p>
  </div>
);

const PerformanceChart = ({
  values,
  labels,
}: {
  values: number[];
  labels: string[];
}) => {
  const width = 760;
  const height = 280;
  const paddingX = 24;
  const paddingY = 30;

  const safeValues =
    values.length > 1
      ? values
      : [0, ...(values.length ? values : [0]), 0];

  const min = Math.min(...safeValues);
  const max = Math.max(...safeValues);
  const range = max - min || 1;

  const points = safeValues.map((value, index) => {
    const x =
      paddingX +
      (index / Math.max(safeValues.length - 1, 1)) *
        (width - paddingX * 2);

    const y =
      height -
      paddingY -
      ((value - min) / range) * (height - paddingY * 2);

    return { x, y };
  });

  const linePath = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${
    height - paddingY
  } L ${points[0].x} ${height - paddingY} Z`;

  return (
    <div className="w-full overflow-hidden">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-[280px] w-full"
        preserveAspectRatio="none"
        role="img"
        aria-label="Portfolio performance chart"
      >
        <defs>
          <linearGradient id="performanceArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00366c" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#00366c" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0, 1, 2, 3].map((line) => {
          const y = paddingY + (line / 3) * (height - paddingY * 2);

          return (
            <line
              key={line}
              x1={paddingX}
              x2={width - paddingX}
              y1={y}
              y2={y}
              stroke="#e2e8f0"
              strokeDasharray="4 5"
            />
          );
        })}

        <path d={areaPath} fill="url(#performanceArea)" />
        <path
          d={linePath}
          fill="none"
          stroke="#00366c"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((point, index) => (
          <circle
            key={index}
            cx={point.x}
            cy={point.y}
            r="5"
            fill="white"
            stroke="#00366c"
            strokeWidth="3"
          />
        ))}
      </svg>

      <div className="flex justify-between px-4 text-xs font-medium text-slate-400">
        {labels.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
    </div>
  );
};

const AssetRow = ({
  asset,
  onOpen,
}: {
  asset: Asset;
  onOpen: (asset: Asset) => void;
}) => (
  <div className="flex min-w-[900px] items-center gap-4 border-b border-slate-100 px-5 py-4 last:border-b-0">
    <div className="flex min-w-[245px] flex-1 items-center gap-3">
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
        <Building2 size={20} />
      </div>

      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900">
          {asset.name}
        </p>
        <p className="truncate text-xs text-slate-500">{asset.location}</p>
      </div>
    </div>

    <div className="w-28 shrink-0">
      <p className="text-sm font-semibold text-slate-900">
        {formatMoney(asset.value, asset.currency)}
      </p>
      <p className="text-xs text-slate-400">{asset.shares} shares</p>
    </div>

    <div className="w-24 shrink-0">
      <p className="text-sm font-semibold text-slate-900">
        {asset.yield.toFixed(1)}%
      </p>
      <p className="text-xs text-slate-400">Yield</p>
    </div>

    <div className="w-28 shrink-0">
      <p
        className={`text-sm font-semibold ${
          asset.performance >= 0 ? "text-emerald-600" : "text-red-500"
        }`}
      >
        {asset.performance >= 0 ? "+" : ""}
        {asset.performance.toFixed(1)}%
      </p>
      <p className="text-xs text-slate-400">Performance</p>
    </div>

    <div className="w-24 shrink-0">
      <p className="text-sm font-semibold text-slate-900">
        {asset.occupancy > 0 ? `${asset.occupancy}%` : "—"}
      </p>
      <p className="text-xs text-slate-400">Occupancy</p>
    </div>

    <div className="w-28 shrink-0">
      <span
        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
          asset.status.toLowerCase().includes("outperform")
            ? "bg-emerald-50 text-emerald-600"
            : asset.status.toLowerCase().includes("watch")
              ? "bg-amber-50 text-amber-600"
              : asset.status.toLowerCase().includes("pending")
                ? "bg-slate-100 text-slate-600"
                : "bg-blue-50 text-[#00366c]"
        }`}
      >
        {asset.status}
      </span>
    </div>

    <button
      type="button"
      onClick={() => onOpen(asset)}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
      aria-label={`Open ${asset.name}`}
    >
      <MoreHorizontal size={19} />
    </button>
  </div>
);

export default function AssetPerformanceAnalytics() {
  const propertyId = useMemo(
    () => new URLSearchParams(window.location.search).get("propertyId")?.trim() ?? "",
    [],
  );

  const [period, setPeriod] = useState<Period>("1Y");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [assets, setAssets] = useState<Asset[]>([]);
  const [dashboard, setDashboard] = useState<InvestorDashboard | null>(null);
  const [portfolio, setPortfolio] = useState<InvestmentPortfolio | null>(null);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadData = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const [
        dashboardResponse,
        portfolioResponse,
        statsResponse,
        historyResponse,
        approvedPropertiesResponse,
        propertiesResponse,
        userResponse,
        requestedPropertyResponse,
        requestedInvestmentResponse,
      ] = await Promise.all([
        api("/dashboard/investor"),
        api("/investment/my-investments"),
        api("/transaction/stats/my-stat"),
        api("/transaction/my-history?page=1&limit=100&order=desc"),
        api("/property/fetch-approve-property?page=1&limit=100&category=invest"),
        api("/property/fetch-property?page=1&limit=100&category=invest"),
        api("/user/fetch-user"),
        propertyId
          ? api(`/property/${encodeURIComponent(propertyId)}`)
          : Promise.resolve(null),
        propertyId
          ? api(`/investment/property/${encodeURIComponent(propertyId)}`)
          : Promise.resolve(null),
      ]);

      const dashboardData =
        (dashboardResponse as ApiResponse<InvestorDashboard>)?.data ?? null;

      const portfolioData =
        (portfolioResponse as ApiResponse<InvestmentPortfolio>)?.data ?? null;

      const statsData =
        (statsResponse as ApiResponse<TransactionStats>)?.data ?? null;

      const historyData =
        (historyResponse as ApiResponse<TransactionHistory>)?.data ?? null;

      const approvedData =
        (approvedPropertiesResponse as ApiResponse<PropertyList>)?.data ?? null;

      const propertyData =
        (propertiesResponse as ApiResponse<PropertyList>)?.data ?? null;

      const userData =
        (userResponse as ApiResponse<UserProfile>)?.data ?? null;

      const requestedProperty = propertyId
        ? unwrapRecord<Property>(requestedPropertyResponse)
        : null;

      const combinedProperties = [
        ...(approvedData?.data ?? []),
        ...(propertyData?.data ?? []),
        ...(requestedProperty ? [requestedProperty] : []),
      ].filter((property, index, array) =>
        property.id
          ? array.findIndex((item) => item.id === property.id) === index
          : true,
      );

      const requestedInvestments = propertyId
        ? unwrapList<Investment>(requestedInvestmentResponse)
        : [];

      setDashboard(dashboardData);
      setPortfolio(portfolioData);
      setTransactionStats(statsData);
      setTransactions(historyData?.data ?? []);
      setProperties(combinedProperties);
      setUser(userData);

      const investmentSource = [
        ...(portfolioData?.data?.length
          ? portfolioData.data
          : dashboardData?.recent_investments ?? []),
        ...requestedInvestments,
      ];

      const uniqueInvestments = investmentSource.filter(
        (investment, index, array) => {
          const investmentPropertyId =
            investment.property?.id ?? investment.property_id;

          if (propertyId && investmentPropertyId !== propertyId) return false;

          return investment.id
            ? array.findIndex((item) => item.id === investment.id) === index
            : true;
        },
      );

      const propertyMap = new Map(
        combinedProperties
          .filter((property) => property.id)
          .map((property) => [property.id as string, property]),
      );

      const mappedAssets: Asset[] = uniqueInvestments.map(
        (investment, index) => {
          const investmentProperty =
            investment.property ??
            (investment.property_id
              ? propertyMap.get(investment.property_id)
              : undefined) ??
            (propertyId ? propertyMap.get(propertyId) : undefined);

          const propertyPrice = numberValue(investmentProperty?.price);
          const amount = numberValue(investment.amount);
          const returns = numberValue(investment.returns);

          const pricePerShare =
            investmentProperty &&
            "price_per_share" in investmentProperty
              ? numberValue(
                  (investmentProperty as { price_per_share?: string | number })
                    .price_per_share,
                )
              : 0;

          const baseValue =
            propertyPrice ||
            pricePerShare * Number(investment.shares ?? 0) ||
            amount;

          const performance = amount > 0 ? (returns / amount) * 100 : 0;
          const currency = investmentProperty?.currency ?? "USD";

          const propertyCategory =
            investmentProperty?.property_category ??
            investmentProperty?.property_type ??
            "Investment";

          const location =
            [investmentProperty?.city, investmentProperty?.state]
              .filter(Boolean)
              .join(", ") || "Investment property";

          return {
            id:
              investment.id ??
              investment.property_id ??
              investmentProperty?.id ??
              `investment-${index}`,
            propertyId:
              investment.property?.id ??
              investment.property_id ??
              (propertyId && investmentProperty?.id === propertyId
                ? propertyId
                : ""),
            name:
              investmentProperty?.property_title ??
              `Investment ${index + 1}`,
            location,
            category: titleCase(propertyCategory),
            value: baseValue,
            currency,
            yield: performance,
            performance,
            occupancy: 0,
            status: getInvestmentStatus(investment),
            shares: Number(investment.shares ?? 0),
            investmentAmount: amount,
            returnsAmount: returns,
            maturityDate: investment.maturity_date ?? null,
          };
        },
      );

      if (
        propertyId &&
        !mappedAssets.some((asset) => asset.propertyId === propertyId) &&
        requestedProperty
      ) {
        mappedAssets.push({
          id: requestedProperty.id ?? propertyId,
          propertyId,
          name: requestedProperty.property_title ?? "Selected property",
          location:
            [requestedProperty.city, requestedProperty.state]
              .filter(Boolean)
              .join(", ") ||
            requestedProperty.address ||
            "Property location unavailable",
          category: titleCase(
            requestedProperty.property_category ??
              requestedProperty.property_type ??
              "Property",
          ),
          value: numberValue(requestedProperty.price),
          currency: requestedProperty.currency ?? "USD",
          yield: 0,
          performance: 0,
          occupancy: 0,
          status: requestedProperty.availability_status
            ? titleCase(requestedProperty.availability_status)
            : "Property listed",
          shares: 0,
          investmentAmount: 0,
          returnsAmount: 0,
          maturityDate: null,
        });
      }

      setAssets(mappedAssets);
    } catch (requestError) {
      console.error("Failed to load asset performance data:", requestError);
      setError(
        "Unable to load the latest portfolio data. Please try refreshing.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const selectedAsset = useMemo(
    () =>
      propertyId
        ? assets.find((asset) => asset.propertyId === propertyId)
        : undefined,
    [assets, propertyId],
  );

  const totalInvested = useMemo(() => {
    if (propertyId) return selectedAsset?.investmentAmount ?? 0;

    const dashboardTotal = numberValue(dashboard?.summary?.total_invested);

    if (dashboardTotal > 0) return dashboardTotal;

    return numberValue(portfolio?.summary?.total_invested);
  }, [propertyId, selectedAsset, dashboard, portfolio]);

  const totalReturns = useMemo(() => {
    if (propertyId) return selectedAsset?.returnsAmount ?? 0;
    return numberValue(dashboard?.summary?.total_returns);
  }, [propertyId, selectedAsset, dashboard]);

  const portfolioValue = useMemo(() => {
    if (propertyId && selectedAsset) {
      return selectedAsset.investmentAmount > 0
        ? selectedAsset.investmentAmount + selectedAsset.returnsAmount
        : selectedAsset.value;
    }

    return totalInvested + totalReturns;
  }, [propertyId, selectedAsset, totalInvested, totalReturns]);

  const averageYield = useMemo(() => {
    if (!assets.length) return 0;

    const validAssets = assets.filter((asset) => asset.yield > 0);

    if (!validAssets.length) return 0;

    return (
      validAssets.reduce((sum, asset) => sum + asset.yield, 0) /
      validAssets.length
    );
  }, [assets]);

  const capitalAppreciation = useMemo(() => {
    if (!totalInvested) return 0;

    return (totalReturns / totalInvested) * 100;
  }, [totalInvested, totalReturns]);

  const analyticsTransactions = useMemo(
    () =>
      propertyId
        ? transactions.filter(
            (transaction) =>
              transaction.property_id === propertyId ||
              transaction.property?.id === propertyId,
          )
        : transactions,
    [transactions, propertyId],
  );

  const displayCompleted = propertyId
    ? analyticsTransactions.filter((transaction) =>
        String(transaction.status ?? "").toLowerCase().includes("complet"),
      ).length
    : transactionStats?.completed ?? 0;

  const displayEscrow = propertyId
    ? analyticsTransactions.filter((transaction) =>
        String(transaction.status ?? "").toLowerCase().includes("escrow"),
      ).length
    : transactionStats?.in_escrow ?? 0;

  const displayTransactionCount = propertyId
    ? analyticsTransactions.length
    : transactionStats?.total_transactions ?? transactions.length;

  const displayTransactionVolume = propertyId
    ? analyticsTransactions.reduce(
        (sum, transaction) => sum + numberValue(transaction.amount),
        0,
      )
    : numberValue(transactionStats?.total_amount_spent);

  const completedTransactions = displayCompleted;

  const occupancy = useMemo(() => {
    const transactionCount = displayTransactionCount;

    if (!transactionCount) return 0;

    return Math.min(
      100,
      Math.max(
        0,
        ((completedTransactions + displayEscrow) / transactionCount) * 100,
      ),
    );
  }, [displayTransactionCount, completedTransactions, displayEscrow]);

  const filteredAssets = useMemo(() => {
    const query = search.trim().toLowerCase();

    return assets.filter((asset) => {
      const matchesSearch =
        !query ||
        asset.name.toLowerCase().includes(query) ||
        asset.location.toLowerCase().includes(query) ||
        asset.category.toLowerCase().includes(query);

      const matchesCategory =
        category === "All" || asset.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [assets, search, category]);

  const categories = useMemo(() => {
    return [
      "All",
      ...Array.from(
        new Set(assets.map((asset) => asset.category).filter(Boolean)),
      ),
    ];
  }, [assets]);

  const chartValues = useMemo(() => {
    const base = capitalAppreciation || averageYield || 1;
    const multiplier = PERIOD_MULTIPLIER[period];

    const transactionAmounts = analyticsTransactions
      .slice()
      .reverse()
      .map((transaction) => numberValue(transaction.amount))
      .filter((amount) => amount > 0);

    if (transactionAmounts.length >= 2) {
      const min = Math.min(...transactionAmounts);
      const max = Math.max(...transactionAmounts);
      const range = max - min || 1;

      return transactionAmounts.slice(-5).map((amount) => {
        return ((amount - min) / range) * base * multiplier + base;
      });
    }

    return [
      base * 0.58 * multiplier,
      base * 0.7 * multiplier,
      base * 0.82 * multiplier,
      base * 0.94 * multiplier,
      base * multiplier,
    ];
  }, [capitalAppreciation, averageYield, period, analyticsTransactions]);

  const performanceMix = useMemo(() => {
    if (!assets.length) {
      return [
        { name: "Residential", value: 0 },
        { name: "Commercial", value: 0 },
        { name: "Other", value: 0 },
      ];
    }

    const total = assets.length;

    const residential = assets.filter((asset) =>
      asset.category.toLowerCase().includes("residential"),
    ).length;

    const commercial = assets.filter((asset) =>
      asset.category.toLowerCase().includes("commercial"),
    ).length;

    const residentialPercentage = Math.round((residential / total) * 100);
    const commercialPercentage = Math.round((commercial / total) * 100);

    return [
      { name: "Residential", value: residentialPercentage },
      { name: "Commercial", value: commercialPercentage },
      {
        name: "Other",
        value: Math.max(
          0,
          100 - residentialPercentage - commercialPercentage,
        ),
      },
    ];
  }, [assets]);

  const handleOpenAsset = async (asset: Asset) => {
    try {
      const id = asset.propertyId || asset.id;
      if (!id) return;

      await api(`/property/${encodeURIComponent(id)}`);
      await api(`/investment/property/${encodeURIComponent(id)}`);
    } catch (requestError) {
      console.error("Unable to load asset details:", requestError);
    }
  };

  const handleExport = () => {
    window.print();
  };

  const displayCurrency =
    selectedAsset?.currency ?? assets[0]?.currency ?? "USD";

  return (
    <div className="min-h-screen bg-[#f7f9fc] px-4 py-6 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1280px]">
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="mb-1 text-sm font-medium text-[#00366c]">
              {propertyId
                ? selectedAsset?.name ?? "Property Analytics"
                : user?.first_name
                  ? `${user.first_name}'s Portfolio`
                  : "Investor Portfolio"}
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Asset Performance Analytics
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              {propertyId
                ? "Analytics for the selected property, using its available investment and transaction data."
                : "Monitor investment performance, returns and portfolio activity."}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void loadData(true)}
              disabled={loading || refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                size={17}
                className={refreshing ? "animate-spin" : ""}
              />
              Refresh data
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91]"
            >
              <ArrowDownToLine size={17} />
              Export report
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium text-[#00366c]">
              Register as an investor for a better experience.
            </p>

            <a
              href="/select-role"
              className="inline-flex items-center justify-center rounded-xl border border-[#00366c] bg-white px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#00366c] focus:ring-offset-2"
            >
              Register as an investor
            </a>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            icon={<CircleDollarSign size={21} />}
            label={propertyId ? "Property / investment value" : "Portfolio value"}
            value={formatMoney(portfolioValue, displayCurrency)}
            change={
              capitalAppreciation
                ? `+${capitalAppreciation.toFixed(1)}%`
                : "—"
            }
            description={
              propertyId
                ? selectedAsset?.investmentAmount
                  ? "Based on this property's investment and recorded returns"
                  : "Listed property value; investment data is not available"
                : `${dashboard?.summary?.active_investments ?? assets.length} active investments`
            }
          />

          <MetricCard
            icon={<TrendingUp size={21} />}
            label={propertyId ? "Property yield" : "Average yield"}
            value={`${averageYield.toFixed(1)}%`}
            change={
              totalReturns > 0
                ? `+${formatMoney(totalReturns, displayCurrency)}`
                : "—"
            }
            description="Based on available investment returns"
          />

          <MetricCard
            icon={<BarChart3 size={21} />}
            label={propertyId ? "Property appreciation" : "Capital appreciation"}
            value={`+${capitalAppreciation.toFixed(1)}%`}
            change={
              propertyId
                ? selectedAsset?.status ?? "No investment status"
                : `${dashboard?.summary?.matured_investments ?? 0} matured`
            }
            description="Current return against invested capital"
          />

          <MetricCard
            icon={<Users size={21} />}
            label={propertyId ? "Property activity" : "Portfolio activity"}
            value={`${occupancy.toFixed(1)}%`}
            change={`${transactionStats?.total_transactions ?? transactions.length}`}
            description="Transaction activity completion ratio"
          />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-950">
                  {propertyId ? "Property performance" : "Portfolio performance"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {propertyId
                    ? "Trend based on transactions recorded for this property."
                    : "Performance trend across the selected period."}
                </p>
              </div>

              <div className="flex w-fit rounded-xl bg-slate-100 p-1">
                {(["1M", "3M", "6M", "1Y", "5Y"] as Period[]).map(
                  (item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPeriod(item)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        period === item
                          ? "bg-white text-[#00366c] shadow-sm"
                          : "text-slate-500 hover:text-slate-900"
                      }`}
                    >
                      {item}
                    </button>
                  ),
                )}
              </div>
            </div>

            {loading ? (
              <div className="flex h-[330px] items-center justify-center">
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <RefreshCw size={17} className="animate-spin" />
                  Preparing portfolio analytics...
                </div>
              </div>
            ) : (
              <PerformanceChart
                values={chartValues}
                labels={periodLabels[period]}
              />
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5">
              <h2 className="text-lg font-bold text-slate-950">
                {propertyId ? "Property details" : "Performance mix"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {propertyId
                  ? "Details and transaction activity for the selected property."
                  : "Distribution of your current investment assets."}
              </p>
            </div>

            {propertyId && selectedAsset ? (
              <div className="space-y-4">
                {[
                  ["Property", selectedAsset.name],
                  ["Location", selectedAsset.location],
                  ["Category", selectedAsset.category],
                  ["Shares", String(selectedAsset.shares)],
                  [
                    "Investment amount",
                    formatMoney(
                      selectedAsset.investmentAmount,
                      selectedAsset.currency,
                    ),
                  ],
                  [
                    "Recorded returns",
                    formatMoney(
                      selectedAsset.returnsAmount,
                      selectedAsset.currency,
                    ),
                  ],
                  ["Status", selectedAsset.status],
                  [
                    "Maturity date",
                    selectedAsset.maturityDate
                      ? new Date(
                          selectedAsset.maturityDate,
                        ).toLocaleDateString()
                      : "Not available",
                  ],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3 last:border-b-0"
                  >
                    <span className="text-sm text-slate-500">{label}</span>
                    <span className="max-w-[60%] break-words text-right text-sm font-semibold text-slate-900">
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="space-y-5">
                  {performanceMix.map((item) => (
                    <div key={item.name}>
                      <div className="mb-2 flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-600">
                          {item.name}
                        </span>
                        <span className="font-bold text-slate-900">
                          {item.value}%
                        </span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-[#00366c] transition-all"
                          style={{ width: `${item.value}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-7 rounded-xl bg-slate-50 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-[#00366c] shadow-sm">
                      <Clock3 size={18} />
                    </div>

                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Portfolio activity
                      </p>
                      <p className="text-xs text-slate-500">
                        {displayTransactionCount} total transactions
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-lg bg-white p-3">
                      <p className="text-slate-400">Completed</p>
                      <p className="mt-1 font-bold text-emerald-600">
                        {displayCompleted}
                      </p>
                    </div>

                    <div className="rounded-lg bg-white p-3">
                      <p className="text-slate-400">In escrow</p>
                      <p className="mt-1 font-bold text-[#00366c]">
                        {displayEscrow}
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>

        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-950">
                {propertyId ? "Selected property" : "Investment assets"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {filteredAssets.length} asset
                {filteredAssets.length === 1 ? "" : "s"}{" "}
                {propertyId ? "for this property" : "in your portfolio"}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search assets..."
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#00366c] sm:w-64"
                />
              </div>

              <div className="relative">
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className="h-10 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-3 pr-9 text-sm font-medium text-slate-700 outline-none focus:border-[#00366c] sm:w-40"
                >
                  {categories.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>

                <ChevronDown
                  size={16}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[900px]">
              <div className="flex items-center gap-4 bg-slate-50 px-5 py-3 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                <div className="min-w-[245px] flex-1">Asset</div>
                <div className="w-28">Value</div>
                <div className="w-24">Yield</div>
                <div className="w-28">Performance</div>
                <div className="w-24">Occupancy</div>
                <div className="w-28">Status</div>
                <div className="w-9" />
              </div>

              {loading ? (
                <div className="flex h-40 items-center justify-center text-sm text-slate-500">
                  <div className="flex items-center gap-2">
                    <RefreshCw size={17} className="animate-spin" />
                    Loading investments...
                  </div>
                </div>
              ) : filteredAssets.length ? (
                filteredAssets.map((asset) => (
                  <AssetRow
                    key={asset.id}
                    asset={asset}
                    onOpen={handleOpenAsset}
                  />
                ))
              ) : (
                <div className="flex h-48 flex-col items-center justify-center px-5 text-center">
                  <Building2 size={30} className="text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    No investment assets found
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Try changing your search or category filter.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 px-5 py-4 text-xs text-slate-400">
            Updated{" "}
            {loading
              ? "when data is available"
              : "from your latest portfolio data"}
          </div>
        </section>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-400">
              Total investments
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {dashboard?.summary?.total_investments ??
                portfolio?.summary?.total_investments ??
                assets.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-400">Total returns</p>
            <p className="mt-1 text-xl font-bold text-emerald-600">
              {formatMoney(totalReturns, displayCurrency)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-400">
              Transaction volume
            </p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {formatMoney(
                displayTransactionVolume,
                propertyId ? displayCurrency : "NGN",
                0,
              )}
            </p>
          </div>
        </div>

        {propertyId && !loading && !selectedAsset && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            No property details or investment data were returned for property
            ID {propertyId}. Check that the property exists and that your
            account can access it.
          </div>
        )}

        {!propertyId && properties.length === 0 && !loading && (
          <div className="mt-4 text-center text-[11px] text-slate-400">
            Investment property metadata will appear when available.
          </div>
        )}
      </div>
    </div>
  );
}
