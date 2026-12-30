import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowLeft,
  Bell,
  CheckCircle2,
  ChevronDown,
  Download,
  FileCheck2,
  HelpCircle,
  Lock,
  Menu,
  MoreHorizontal,
  PanelLeft,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type Period = "1M" | "3M" | "1Y" | "ALL";

interface PropertyImage {
  id?: string;
  url?: string;
  is_primary?: boolean;
}

interface Property {
  id: string;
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
  property_description?: string;
  images?: PropertyImage[];
  amenities?: unknown[];
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  created_at?: string;
  acquisition_date?: string;
}

interface DocumentRecord {
  id: string;
  user_id?: string;
  property_id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
}

interface InvestmentDetails {
  id?: string;
  property_title?: string;
  total_shares?: number;
  price_per_share?: string | number;
  purchased_shares?: number;
  available_shares?: number;
  total_investors?: number;
  percentage_sold?: number;
}

interface UserInvestment {
  id?: string;
  property_id?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
  };
  shares_purchased?: number;
  shares?: number;
  price_per_share?: string | number;
  total_amount?: string | number;
  status?: string;
  created_at?: string;
}

interface Transaction {
  id: string;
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
    images?: PropertyImage[];
  };
}

interface UserProfile {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
}

interface WalletData {
  id?: string;
  user_id?: string;
  balance?: string | number;
  currency?: string;
  is_active?: boolean;
}

interface ApiEnvelope<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

interface PropertyDocumentsResponse {
  property_id?: string;
  property_title?: string;
  data?: DocumentRecord[];
  total?: number;
}

interface TransactionHistoryResponse {
  data?: Transaction[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
}

interface TransactionStats {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  total_amount_spent?: string | number;
}

interface ValuationPoint {
  label: string;
  value: string;
  x: number;
  y: number;
}

const valuationData: Record<Period, ValuationPoint[]> = {
  "1M": [
    { label: "Week 1", value: "$4.16M", x: 0, y: 64 },
    { label: "Week 2", value: "$4.19M", x: 25, y: 55 },
    { label: "Week 3", value: "$4.22M", x: 50, y: 43 },
    { label: "Current", value: "$4.25M", x: 100, y: 31 },
  ],
  "3M": [
    { label: "Month 1", value: "$4.05M", x: 0, y: 76 },
    { label: "Month 2", value: "$4.12M", x: 33, y: 61 },
    { label: "Month 3", value: "$4.19M", x: 66, y: 44 },
    { label: "Current", value: "$4.25M", x: 100, y: 29 },
  ],
  "1Y": [
    { label: "Q1", value: "$3.82M", x: 0, y: 82 },
    { label: "Q2", value: "$3.96M", x: 33, y: 65 },
    { label: "Q3", value: "$4.12M", x: 66, y: 42 },
    { label: "Current", value: "$4.25M", x: 100, y: 18 },
  ],
  ALL: [
    { label: "2023", value: "$3.52M", x: 0, y: 91 },
    { label: "2024", value: "$3.76M", x: 33, y: 72 },
    { label: "2025", value: "$4.03M", x: 66, y: 49 },
    { label: "Current", value: "$4.25M", x: 100, y: 18 },
  ],
};

const sidebarItems = [
  { label: "User Management", icon: "group", href: "/admin" },
  {
    label: "Property Verification",
    icon: "verified",
    href: "/digital-land-registry",
  },
  {
    label: "Financial Oversight",
    icon: "payments",
    href: "/transactions",
  },
  {
    label: "AI Governance",
    icon: "psychology",
    href: "/ai-assistant",
  },
];

function MaterialIcon({
  children,
  className = "",
}: {
  children: string;
  className?: string;
}) {
  return (
    <span
      className={`material-symbols-outlined select-none ${className}`}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}

function getResponseData<T>(response: ApiEnvelope<T> | T): T | undefined {
  if (
    typeof response === "object" &&
    response !== null &&
    "data" in response
  ) {
    return (response as ApiEnvelope<T>).data;
  }

  return response as T;
}

function formatCurrency(
  amount: string | number | undefined,
  currency = "USD",
) {
  if (amount === undefined || amount === null || amount === "") {
    return "—";
  }

  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount)) {
    return `${amount}`;
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(numericAmount);
}

function formatDate(date: string | undefined) {
  if (!date) {
    return "—";
  }

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ValuationChart({ period }: { period: Period }) {
  const data = valuationData[period];

  const points = data
    .map((point) => `${point.x},${point.y}`)
    .join(" ");

  const areaPoints = `0,100 ${points} 100,100`;

  return (
    <div className="relative mt-5 min-h-[280px] flex-1">
      <div className="absolute bottom-8 left-0 top-0 flex w-12 flex-col justify-between text-[11px] font-medium text-slate-400">
        <span>$4.3M</span>
        <span>$4.1M</span>
        <span>$3.9M</span>
        <span>$3.7M</span>
      </div>

      <div className="absolute bottom-8 left-14 right-2 top-0 overflow-visible border-b border-l border-slate-200">
        <div className="absolute inset-x-0 top-1/4 border-t border-dashed border-slate-200" />
        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-slate-200" />
        <div className="absolute inset-x-0 top-3/4 border-t border-dashed border-slate-200" />

        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          role="img"
          aria-label="Digital deed valuation trend"
        >
          <defs>
            <linearGradient
              id="valuationGradient"
              x1="0"
              x2="0"
              y1="0"
              y2="1"
            >
              <stop offset="0%" stopColor="#00366c" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#00366c" stopOpacity="0" />
            </linearGradient>
          </defs>

          <polygon points={areaPoints} fill="url(#valuationGradient)" />

          <polyline
            points={points}
            fill="none"
            stroke="#00366c"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />

          {data.map((point, index) => (
            <circle
              key={`${point.label}-${index}`}
              cx={point.x}
              cy={point.y}
              r="2.7"
              fill="white"
              stroke={index === data.length - 1 ? "#ffc641" : "#00366c"}
              strokeWidth="1.8"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>

        <div className="absolute -top-12 right-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-sm">
          <p className="font-semibold text-[#00366c]">
            {data[data.length - 1].value}
          </p>
          <p className="text-slate-500">Current stake value</p>
        </div>
      </div>

      <div className="absolute bottom-0 left-14 right-2 flex justify-between text-[11px] font-medium text-slate-400">
        {data.map((point) => (
          <span key={point.label}>{point.label}</span>
        ))}
      </div>
    </div>
  );
}

export default function DigitalDeedAnalyticsDesktop() {
  const params = useParams<{ id?: string; propertyId?: string }>();
  const location = useLocation();

  const [period, setPeriod] = useState<Period>("1Y");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [actionMessage, setActionMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const [property, setProperty] = useState<Property | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [investment, setInvestment] =
    useState<InvestmentDetails | null>(null);
  const [myInvestments, setMyInvestments] = useState<UserInvestment[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [selectedDocument, setSelectedDocument] =
    useState<DocumentRecord | null>(null);

  const [errorMessage, setErrorMessage] = useState("");

  const searchParams = useMemo(
    () => new URLSearchParams(location.search),
    [location.search],
  );

  const propertyId =
    params.propertyId ||
    params.id ||
    searchParams.get("propertyId") ||
    searchParams.get("id") ||
    "";

  const showActionMessage = (message: string) => {
    setActionMessage(message);

    window.setTimeout(() => {
      setActionMessage("");
    }, 2500);
  };

  useEffect(() => {
    let mounted = true;

    const loadPageData = async () => {
      setLoading(true);
      setErrorMessage("");

      try {
        const [
          userResponse,
          walletResponse,
          transactionHistoryResponse,
          transactionStatsResponse,
          investmentsResponse,
        ] = await Promise.all([
          api<ApiEnvelope<UserProfile>>("/user/fetch-user"),
          api<ApiEnvelope<WalletData>>("/user/my-wallet"),
          api<TransactionHistoryResponse>("/transaction/my-history"),
          api<TransactionStats>("/transaction/stats/my-stat"),
          api<ApiEnvelope<{ data?: UserInvestment[]; summary?: unknown }>>(
            "/investment/my-investments",
          ),
        ]);

        if (!mounted) {
          return;
        }

        setUser(getResponseData(userResponse) || null);
        setWallet(getResponseData(walletResponse) || null);

        const transactionData =
          getResponseData<Transaction[]>(transactionHistoryResponse) ||
          transactionHistoryResponse?.data ||
          [];

        setTransactions(
          Array.isArray(transactionData) ? transactionData : [],
        );

        setTransactionStats(
          getResponseData<TransactionStats>(transactionStatsResponse) ||
            transactionStatsResponse ||
            null,
        );

        const investmentData = getResponseData<{
          data?: UserInvestment[];
          summary?: unknown;
        }>(investmentsResponse);

        setMyInvestments(
          Array.isArray(investmentData?.data) ? investmentData.data : [],
        );

        if (!propertyId) {
          setErrorMessage(
            "No property ID was provided for this digital deed.",
          );
          setLoading(false);
          return;
        }

        const [
          propertyResponse,
          documentsResponse,
          investmentDetailsResponse,
        ] = await Promise.all([
          api<ApiEnvelope<Property>>(`/property/${propertyId}`),
          api<ApiEnvelope<PropertyDocumentsResponse>>(
            `/document-vault/property/${propertyId}`,
          ),
          api<ApiEnvelope<InvestmentDetails>>(
            `/investment/property/${propertyId}`,
          ),
        ]);

        if (!mounted) {
          return;
        }

        setProperty(getResponseData(propertyResponse) || null);

        const documentData =
          getResponseData<PropertyDocumentsResponse>(
            documentsResponse,
          );

        setDocuments(
          Array.isArray(documentData?.data) ? documentData.data : [],
        );

        setInvestment(
          getResponseData<InvestmentDetails>(
            investmentDetailsResponse,
          ) || null,
        );
      } catch (error) {
        if (!mounted) {
          return;
        }

        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Unable to load digital deed information.",
        );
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
  }, [propertyId]);

  const propertyTransactions = useMemo(() => {
    if (!propertyId) {
      return transactions.slice(0, 3);
    }

    return transactions
      .filter(
        (transaction) =>
          transaction.property_id === propertyId ||
          transaction.property?.id === propertyId,
      )
      .slice(0, 3);
  }, [propertyId, transactions]);

  const ownershipInvestment = useMemo(() => {
    return myInvestments.find(
      (item) =>
        item.property_id === propertyId ||
        item.property?.id === propertyId,
    );
  }, [myInvestments, propertyId]);

  const totalShares = investment?.total_shares || 0;

  const ownedShares =
    ownershipInvestment?.shares_purchased ??
    ownershipInvestment?.shares ??
    investment?.purchased_shares ??
    0;

  const ownershipPercentage =
    totalShares > 0 ? (ownedShares / totalShares) * 100 : 0;

  const assetValue = Number(property?.price || 0);

  const stakeValue =
    assetValue > 0 && ownedShares > 0 && totalShares > 0
      ? (assetValue * ownedShares) / totalShares
      : 0;

  const latestDocument =
    selectedDocument || documents.find((document) => document.is_verified) || documents[0];

  const latestTransaction = propertyTransactions[0];

  const displayTitle =
    property?.property_title || "Digital Deed: The Waldorf Penthouse";

  const displayLocation = [
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const displayPropertyType =
    property?.property_type ||
    property?.property_category ||
    "Luxury Residential";

  const displayAssetValue =
    assetValue > 0
      ? formatCurrency(assetValue, property?.currency || "USD")
      : "—";

  const displayStakeValue =
    stakeValue > 0
      ? formatCurrency(stakeValue, property?.currency || "USD")
      : "—";

  const displayOwnership =
    ownershipPercentage > 0
      ? `${ownershipPercentage.toFixed(2)}%`
      : "—";

  const displayShares =
    totalShares > 0
      ? `${ownedShares.toLocaleString()} / ${totalShares.toLocaleString()}`
      : "—";

  const handleDownloadCertificate = () => {
    if (!latestDocument?.document_url) {
      showActionMessage("No certificate document is available");
      return;
    }

    window.open(
      latestDocument.document_url,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const handleOpenDocument = async (documentId: string) => {
    try {
      const response = await api<ApiEnvelope<DocumentRecord>>(
        `/document-vault/${documentId}`,
      );

      const documentData = getResponseData<DocumentRecord>(response);

      if (documentData) {
        setSelectedDocument(documentData);

        if (documentData.document_url) {
          window.open(
            documentData.document_url,
            "_blank",
            "noopener,noreferrer",
          );
        } else {
          showActionMessage("Document details loaded");
        }
      }
    } catch (error) {
      showActionMessage(
        error instanceof Error
          ? error.message
          : "Unable to open document",
      );
    }
  };

  const handleAuditRecord = () => {
    if (latestTransaction?.id) {
      void (async () => {
        try {
          const response = await api<Transaction>(
            `/transaction/${latestTransaction.id}`,
          );

          if (response) {
            showActionMessage(
              `Transaction ${response.reference || response.id} loaded`,
            );
          }
        } catch (error) {
          showActionMessage(
            error instanceof Error
              ? error.message
              : "Unable to load audit record",
          );
        }
      })();

      return;
    }

    if (latestDocument?.id) {
      void handleOpenDocument(latestDocument.id);
      return;
    }

    showActionMessage("No audit record is available");
  };

  const handleTransferAsset = () => {
    showActionMessage(
      "Transfer workflow is not provided by the documented backend APIs",
    );
  };

  const handleLiquidatePosition = () => {
    showActionMessage(
      "Liquidation workflow is not provided by the documented backend APIs",
    );
  };

  const handleViewTransactions = () => {
    if (propertyTransactions.length > 0) {
      showActionMessage(
        `${propertyTransactions.length} recent transaction(s) loaded`,
      );
    } else {
      showActionMessage("No transactions found for this asset");
    }
  };

  const displayUserName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
    "PH";

  const avatarInitials =
    [user?.first_name?.[0], user?.last_name?.[0]]
      .filter(Boolean)
      .join("")
      .toUpperCase() || "PH";

  const walletBalance =
    wallet?.balance !== undefined
      ? formatCurrency(wallet.balance, wallet.currency || "NGN")
      : "—";

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f9fc] font-sans text-[#191c1e]">
      <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-slate-200 bg-white">
        <div className="flex h-full items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              to="/admin"
              className="truncate text-sm font-bold tracking-tight text-[#00366c] sm:text-base"
            >
              PRESTIGE HERITAGE ADMIN
            </Link>

            <div className="relative ml-4 hidden w-56 lg:block xl:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                placeholder="Search assets..."
                className="h-10 w-full rounded-xl border-0 bg-[#f2f4f7] pl-10 pr-4 text-sm outline-none ring-0 placeholder:text-slate-400 focus:ring-2 focus:ring-[#00366c]/20"
              />
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => showActionMessage("Notifications opened")}
              className="rounded-full p-2 text-slate-600 transition hover:bg-slate-100"
            >
              <Bell className="h-5 w-5" />
            </button>

            <Link
              to="/security"
              aria-label="Security"
              className="rounded-full p-2 text-slate-600 transition hover:bg-slate-100"
            >
              <ShieldCheck className="h-5 w-5" />
            </Link>

            <Link
              to="/settings"
              aria-label="Settings"
              className="rounded-full p-2 text-slate-600 transition hover:bg-slate-100"
            >
              <Settings className="h-5 w-5" />
            </Link>

            <div className="mx-2 hidden h-6 w-px bg-slate-200 sm:block" />

            <div className="hidden text-right lg:block">
              <span className="block text-xs font-medium text-slate-500">
                {user?.first_name ? displayUserName : "System Status"}
              </span>
              <span className="text-[10px] font-semibold text-[#00366c]">
                {walletBalance !== "—" ? walletBalance : "Institutional Access"}
              </span>
            </div>

            {user?.avatar ? (
              <img
                src={user.avatar}
                alt={displayUserName}
                className="ml-1 h-8 w-8 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div
                className="ml-1 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-[#00366c] text-xs font-bold text-white"
                title={displayUserName}
              >
                {avatarInitials}
              </div>
            )}
          </div>
        </div>
      </header>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-[70] md:hidden">
          <button
            type="button"
            aria-label="Close navigation overlay"
            className="absolute inset-0 bg-slate-950/40"
            onClick={() => setMobileNavOpen(false)}
          />

          <aside className="relative flex h-full w-[280px] max-w-[85vw] flex-col bg-white p-5 shadow-2xl">
            <div className="mb-8 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#00366c]">
                  Command Center
                </h2>
                <p className="text-xs text-slate-500">
                  Institutional Access
                </p>
              </div>

              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex flex-1 flex-col gap-2">
              {sidebarItems.map((item) => (
                <Link
                  key={item.label}
                  to={item.href}
                  onClick={() => setMobileNavOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                    item.label === "Property Verification"
                      ? "bg-[#ffc641] text-[#715300]"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <MaterialIcon>{item.icon}</MaterialIcon>
                  {item.label}
                </Link>
              ))}
            </nav>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() =>
                  showActionMessage("Investment grade access verified")
                }
                className="w-full rounded-xl bg-[#ffc641] px-4 py-3 text-sm font-bold text-[#715300]"
              >
                Investment Grade Access
              </button>

              <Link
                to="/security"
                className="flex items-center gap-3 rounded-xl px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                <MaterialIcon>policy</MaterialIcon>
                Security Logs
              </Link>

              <Link
                to="/help"
                className="flex items-center gap-3 rounded-xl px-4 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                <HelpCircle className="h-5 w-5" />
                Help Center
              </Link>
            </div>
          </aside>
        </div>
      )}

      <aside className="fixed bottom-0 left-0 top-16 z-40 hidden w-72 flex-col border-r border-slate-200 bg-[#f2f4f7] md:flex">
        <div className="px-6 pb-7 pt-7">
          <h2 className="text-xl font-bold tracking-tight text-[#00366c]">
            Command Center
          </h2>
          <p className="mt-1 text-xs font-medium text-slate-500">
            Institutional Access
          </p>
        </div>

        <nav className="flex flex-1 flex-col gap-2 px-4">
          {sidebarItems.map((item) => (
            <Link
              key={item.label}
              to={item.href}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm transition ${
                item.label === "Property Verification"
                  ? "bg-[#ffc641] font-bold text-[#715300] shadow-sm"
                  : "font-medium text-slate-600 hover:bg-white hover:text-[#00366c]"
              }`}
            >
              <MaterialIcon>{item.icon}</MaterialIcon>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="space-y-4 px-4 pb-7">
          <button
            type="button"
            onClick={() =>
              showActionMessage("Investment grade access verified")
            }
            className="w-full rounded-xl bg-[#ffc641] px-4 py-3 text-sm font-bold text-[#715300] shadow-sm transition hover:opacity-90"
          >
            Investment Grade Access
          </button>

          <div className="h-px bg-slate-200" />

          <Link
            to="/security"
            className="flex items-center gap-3 rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-white"
          >
            <MaterialIcon>policy</MaterialIcon>
            Security Logs
          </Link>

          <Link
            to="/help"
            className="flex items-center gap-3 rounded-xl px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-white"
          >
            <HelpCircle className="h-4 w-4" />
            Help Center
          </Link>
        </div>
      </aside>

      <main className="min-h-screen pt-16 md:pl-72">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
          {errorMessage && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {errorMessage}
            </div>
          )}

          {loading && (
            <div className="mb-6 flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-[#00366c]">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#ffc641]" />
              Preparing for DomyHeritage
            </div>
          )}

          <div className="mb-8 flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
            <div className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#d5e3ff] px-3 py-1 text-xs font-semibold text-[#004689]">
                  {property?.status || "Active Asset"}
                </span>

                <span className="rounded-full bg-[#ffdfa0] px-3 py-1 text-xs font-semibold text-[#5c4300]">
                  Investment Grade
                </span>
              </div>

              <div className="mb-2 flex items-center gap-3">
                <Link
                  to="/digital-land-registry"
                  className="rounded-lg p-2 text-slate-500 transition hover:bg-white hover:text-[#00366c]"
                  aria-label="Back to digital land registry"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Link>

                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl lg:text-[40px] lg:leading-tight">
                  {displayTitle}
                </h1>
              </div>

              <p className="pl-11 text-sm text-slate-500 sm:text-base">
                Asset ID: {property?.id || propertyId || "Not provided"}
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row xl:shrink-0">
              <button
                type="button"
                onClick={handleTransferAsset}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-[#00366c] px-5 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-[#00366c]/5"
              >
                <ArrowDownToLine className="h-4 w-4" />
                Transfer Asset
              </button>

              <button
                type="button"
                onClick={handleLiquidatePosition}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#ffc641] px-5 py-3 text-sm font-bold text-[#715300] shadow-sm transition hover:opacity-90"
              >
                <Wallet className="h-4 w-4" />
                Liquidate Position
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className="flex min-w-0 flex-col gap-6 lg:col-span-5">
              <article className="relative overflow-hidden rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.03)] sm:p-6">
                <div className="absolute -right-8 -top-8 h-32 w-32 rounded-bl-full bg-[#d5e3ff]/60" />

                <div className="relative flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-semibold text-[#00366c]">
                      Certificate of Ownership
                    </h2>
                    <p className="mt-1 text-sm font-medium text-slate-500">
                      {latestDocument?.is_verified
                        ? "Verified on Blockchain"
                        : "Ownership document record"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-[#ffdfa0]/50 p-2.5 text-[#795900]">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                </div>

                <div className="my-7 flex justify-center">
                  <div className="relative flex h-40 w-40 items-center justify-center rounded-xl border border-slate-200 bg-[#f2f4f7]">
                    <div className="flex h-32 w-32 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-[#e6e8eb]">
                      <div className="grid grid-cols-7 gap-1 p-3 opacity-70">
                        {Array.from({ length: 49 }).map((_, index) => (
                          <span
                            key={index}
                            className={`h-2 w-2 rounded-[1px] ${
                              [
                                0, 1, 3, 7, 8, 10, 14, 15, 16, 20, 22, 24,
                                25, 28, 31, 32, 34, 36, 38, 40, 41, 43, 47,
                                48,
                              ].includes(index)
                                ? "bg-[#00366c]"
                                : "bg-slate-300"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="absolute -bottom-2 -right-2 rounded-full border-2 border-white bg-[#00366c] p-2 text-white shadow-sm">
                      <Lock className="h-3.5 w-3.5" />
                    </div>
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="mb-1 text-xs font-medium text-slate-500">
                        Ownership Stake
                      </p>
                      <p className="text-3xl font-bold text-slate-900">
                        {displayOwnership}
                      </p>
                    </div>

                    <div className="sm:text-right">
                      <p className="mb-1 text-xs font-medium text-slate-500">
                        Shares
                      </p>
                      <p className="text-base font-semibold text-slate-900">
                        {displayShares}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="mb-1 text-xs font-medium text-slate-500">
                        Current Valuation (Stake)
                      </p>
                      <p className="text-2xl font-bold text-[#00366c]">
                        {displayStakeValue}
                      </p>
                    </div>

                    <div className="sm:text-right">
                      <p className="mb-1 text-xs font-medium text-slate-500">
                        Total Asset Value
                      </p>
                      <p className="text-base font-semibold text-slate-900">
                        {displayAssetValue}
                      </p>
                    </div>
                  </div>
                </div>
              </article>

              <article className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-[0_10px_20px_rgba(11,77,145,0.03)]">
                <div className="relative h-48 overflow-hidden bg-gradient-to-br from-[#0b4d91] via-[#315b82] to-[#d9a62e]">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_35%,rgba(255,255,255,0.25),transparent_25%),linear-gradient(135deg,transparent_45%,rgba(255,255,255,0.08)_45%,rgba(255,255,255,0.08)_55%,transparent_55%)]" />

                  <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3">
                    <span className="rounded-full bg-slate-950/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
                      {displayLocation || "Property Location"}
                    </span>

                    <span className="rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#00366c]">
                      {property?.is_verified ? "Verified Property" : "Property"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      Property Type
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {displayPropertyType}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      Acquisition Date
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {formatDate(
                        ownershipInvestment?.created_at ||
                          property?.acquisition_date ||
                          property?.created_at,
                      )}
                    </p>
                  </div>
                </div>
              </article>

              <article className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.03)] sm:p-6">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      Blockchain Verification
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Immutable ownership record
                    </p>
                  </div>

                  <CheckCircle2 className="h-6 w-6 text-[#00366c]" />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl bg-[#f2f4f7] px-4 py-3">
                    <span className="text-xs font-medium text-slate-500">
                      Network
                    </span>
                    <span className="text-xs font-bold text-slate-900">
                      Ethereum
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-[#f2f4f7] px-4 py-3">
                    <span className="text-xs font-medium text-slate-500">
                      Status
                    </span>

                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#00366c]">
                      <span className="h-2 w-2 rounded-full bg-[#00366c]" />
                      {latestDocument?.is_verified
                        ? "Verified"
                        : "Document Recorded"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleDownloadCertificate}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4" />
                    Download Certificate
                  </button>

                  {latestDocument?.id && (
                    <button
                      type="button"
                      onClick={() => void handleOpenDocument(latestDocument.id)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f2f4f7] px-4 py-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                      <FileCheck2 className="h-4 w-4" />
                      View Document Record
                    </button>
                  )}
                </div>
              </article>
            </section>

            <section className="flex min-w-0 flex-col gap-6 lg:col-span-7">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <article className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.03)]">
                  <div className="mb-2 flex items-center gap-2 text-slate-500">
                    <TrendingUp className="h-4 w-4 text-[#00366c]" />
                    <span className="text-xs font-medium">YTD Return</span>
                  </div>

                  <p className="text-3xl font-bold text-slate-900">
                    {investment?.percentage_sold !== undefined
                      ? `${Number(investment.percentage_sold).toFixed(1)}%`
                      : "—"}
                  </p>

                  <p className="mt-1 text-xs font-semibold text-[#00366c]">
                    Property investment position
                  </p>
                </article>

                <article className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.03)]">
                  <div className="mb-2 flex items-center gap-2 text-slate-500">
                    <Wallet className="h-4 w-4 text-[#00366c]" />
                    <span className="text-xs font-medium">Total Transactions</span>
                  </div>

                  <p className="text-3xl font-bold text-slate-900">
                    {transactionStats?.total_transactions ?? "—"}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Completed: {transactionStats?.completed ?? 0}
                  </p>
                </article>

                <article className="rounded-[20px] border border-l-4 border-slate-200 border-l-[#ffc641] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.03)]">
                  <div className="mb-2 flex items-center gap-2 text-slate-500">
                    <ShieldCheck className="h-4 w-4 text-[#00366c]" />
                    <span className="text-xs font-medium">Risk Profile</span>
                  </div>

                  <p className="text-xl font-bold text-slate-900">
                    {investment?.percentage_sold !== undefined
                      ? investment.percentage_sold < 70
                        ? "Low / Stable"
                        : "Moderate"
                      : "—"}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Institutional Grade
                  </p>
                </article>
              </div>

              <article className="flex min-h-[470px] flex-col rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.03)] sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold text-slate-900">
                      Valuation Trend
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Historical value of your ownership stake
                    </p>
                  </div>

                  <div className="flex w-full overflow-x-auto rounded-xl bg-[#f2f4f7] p-1 sm:w-auto">
                    {(["1M", "3M", "1Y", "ALL"] as Period[]).map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setPeriod(item)}
                        className={`min-w-12 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                          period === item
                            ? "bg-white text-[#00366c] shadow-sm"
                            : "text-slate-500 hover:text-slate-900"
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>

                <ValuationChart period={period} />

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#00366c]" />
                    Stake valuation
                  </div>

                  <div className="flex items-center gap-2 text-xs font-semibold text-[#00366c]">
                    <TrendingUp className="h-4 w-4" />
                    {displayStakeValue}
                  </div>
                </div>
              </article>

              <article className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.03)] sm:p-6">
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-semibold text-slate-900">
                      Recent Distributions
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Transaction and yield distribution history
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleViewTransactions}
                    className="hidden items-center gap-1 text-xs font-semibold text-[#00366c] sm:flex"
                  >
                    View all
                    <ChevronDown className="h-4 w-4 -rotate-90" />
                  </button>
                </div>

                <div className="space-y-3">
                  {propertyTransactions.length > 0 ? (
                    propertyTransactions.map((transaction) => (
                      <div
                        key={transaction.id}
                        className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 transition hover:shadow-md sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ffdfa0] text-[#715300]">
                            <ArrowDownToLine className="h-4 w-4" />
                          </div>

                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {transaction.type
                                ?.replaceAll("_", " ")
                                .replace(/\b\w/g, (letter) =>
                                  letter.toUpperCase(),
                                ) || "Asset Transaction"}
                            </p>

                            <p className="mt-1 text-xs text-slate-500">
                              {formatDate(transaction.created_at)}
                              {transaction.reference
                                ? ` • ${transaction.reference}`
                                : ""}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-5 sm:block sm:text-right">
                          <p className="text-sm font-bold text-[#00366c]">
                            {formatCurrency(
                              transaction.amount,
                              transaction.currency || "NGN",
                            )}
                          </p>

                          <p className="mt-1 text-xs capitalize text-slate-500">
                            {transaction.status?.replaceAll("_", " ") ||
                              "Recorded"}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
                      <p className="text-sm font-semibold text-slate-700">
                        No transactions found for this asset
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Transaction history will appear here when available.
                      </p>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleViewTransactions}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50 sm:hidden"
                >
                  View all distributions
                  <ChevronDown className="h-4 w-4 -rotate-90" />
                </button>
              </article>

              <article className="rounded-[20px] border border-slate-200 bg-[#f2f4f7] p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-3">
                    <div className="rounded-xl bg-white p-2.5 text-[#00366c] shadow-sm">
                      <FileCheck2 className="h-5 w-5" />
                    </div>

                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Institutional Asset Record
                      </h3>

                      <p className="mt-1 max-w-xl text-xs leading-5 text-slate-500">
                        This digital deed contains the verified ownership,
                        property, investment, transaction and document records
                        for the asset.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAuditRecord}
                    className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#0b4d91]"
                  >
                    <PanelLeft className="h-4 w-4" />
                    Audit Record
                  </button>
                </div>
              </article>
            </section>
          </div>
        </div>
      </main>

      {actionMessage && (
        <div className="fixed bottom-5 left-1/2 z-[80] -translate-x-1/2 rounded-xl bg-[#191c1e] px-4 py-3 text-sm font-medium text-white shadow-xl">
          {actionMessage}
        </div>
      )}

      <button
        type="button"
        className="fixed bottom-5 right-5 hidden rounded-full border border-slate-200 bg-white p-3 text-slate-500 shadow-lg transition hover:text-[#00366c] lg:block"
        aria-label="More options"
        onClick={() => showActionMessage("More options")}
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>
    </div>
  );
}
