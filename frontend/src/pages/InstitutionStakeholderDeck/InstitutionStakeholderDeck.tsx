import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  FileCheck2,
  Globe2,
  Landmark,
  LockKeyhole,
  PieChart,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type DeckSection =
  | "summary"
  | "market"
  | "platform"
  | "trust"
  | "opportunity";

type UserRole =
  | "user"
  | "investor"
  | "developer"
  | "landlord"
  | "agent"
  | "tenant"
  | "admin"
  | "guest";

interface UserProfile {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: UserRole;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
}

interface UserResponse {
  success?: boolean;
  data?: UserProfile;
}

interface PropertyImage {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
}

interface PropertyItem {
  id?: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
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
  images?: PropertyImage[];
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
  };
  created_at?: string;
}

interface PropertyResponse {
  success?: boolean;
  data?: {
    success?: boolean;
    data?: {
      data?: PropertyItem[];
      meta?: {
        total?: number;
        page?: number;
        limit?: number;
        total_pages?: number;
      };
    };
  };
}

interface InvestmentItem {
  id?: string;
  shares?: number;
  amount?: string | number;
  status?: string;
  returns?: string | number | null;
  maturity_date?: string;
  property_id?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price_per_share?: string | number;
  };
}

interface InvestmentResponse {
  success?: boolean;
  data?: {
    data?: InvestmentItem[];
    summary?: {
      total_investments?: number;
      total_invested?: number;
    };
  };
}

interface InvestmentPropertyResponse {
  success?: boolean;
  data?: {
    id?: string;
    property_title?: string;
    total_shares?: number;
    price_per_share?: string | number;
    purchased_shares?: number;
    available_shares?: number;
    total_investors?: number;
    percentage_sold?: number;
  };
}

interface VerificationDocument {
  id?: string;
  document_type?: string;
  status?: string;
  created_at?: string;
}

interface VerificationStatus {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: VerificationDocument[];
}

interface VaultDocument {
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
}

interface VaultResponse {
  success?: boolean;
  data?: {
    data?: VaultDocument[];
    total?: number;
  };
}

interface PropertyVaultResponse {
  success?: boolean;
  data?: {
    property_id?: string;
    property_title?: string;
    data?: VaultDocument[];
    total?: number;
  };
}

interface TransactionItem {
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
    images?: PropertyImage[];
  };
}

interface TransactionHistoryResponse {
  data?: TransactionItem[];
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
  total_amount_spent?: number;
}

interface DashboardSummary {
  total_investments?: number;
  active_investments?: number;
  matured_investments?: number;
  total_invested?: number;
  total_returns?: number;

  total_properties?: number;
  active_constructions?: number;
  completed_constructions?: number;
  total_investors?: number;
  active_properties?: number;
  pending_properties?: number;
  total_tenants?: number;
  active_tenants?: number;
  total_revenue?: number;
  pending_maintenance_tickets?: number;
  total_listings?: number;
  approved_listings?: number;
  pending_listings?: number;
  total_views?: number;
  total_favorites?: number;
}

interface DashboardResponse {
  success?: boolean;
  data?: {
    role?: string;
    summary?: DashboardSummary;
    recent_investments?: InvestmentItem[];
    recent_properties?: PropertyItem[];
    recent_listings?: PropertyItem[];
  };
}

interface RoleDashboard {
  role: UserRole;
  summary: DashboardSummary;
}

interface MarketMetric {
  label: string;
  value: string;
  detail: string;
  icon: typeof Globe2;
}

const sections: Array<{
  id: DeckSection;
  label: string;
}> = [
  { id: "summary", label: "Executive Summary" },
  { id: "market", label: "Market Opportunity" },
  { id: "platform", label: "Platform" },
  { id: "trust", label: "Trust & Governance" },
  { id: "opportunity", label: "Institutional Opportunity" },
];

const pillars = [
  {
    title: "Fractional ownership",
    description:
      "Create access to institutional-grade real estate through structured fractional participation and digital ownership records.",
    icon: PieChart,
  },
  {
    title: "Verified assets",
    description:
      "Centralize property, title, valuation and compliance evidence so stakeholders can make decisions from a trusted asset record.",
    icon: FileCheck2,
  },
  {
    title: "Transparent performance",
    description:
      "Give investors a clear view of income, valuation movement, distributions and portfolio-level performance.",
    icon: BarChart3,
  },
  {
    title: "Institutional governance",
    description:
      "Support controlled access, auditability, security oversight and accountable workflows across the investment lifecycle.",
    icon: Landmark,
  },
];

const governanceItems = [
  "KYC and identity verification workflows",
  "Property and ownership verification",
  "Transaction and distribution records",
  "Role-based institutional access",
  "Security and audit monitoring",
  "AI-assisted market intelligence with human oversight",
];

const fallbackOpportunityRows = [
  {
    title: "Institutional portfolios",
    description:
      "Curated exposure across prime residential and commercial assets.",
    metric: "Diversified",
  },
  {
    title: "Family offices",
    description:
      "Private-market access with consolidated reporting and oversight.",
    metric: "Private",
  },
  {
    title: "Developers & asset owners",
    description:
      "Structured capital formation and transparent asset distribution.",
    metric: "Scalable",
  },
];

function formatMoney(
  value: number | string | undefined,
  currency = "NGN",
): string {
  const numericValue =
    typeof value === "number"
      ? value
      : Number.parseFloat(String(value ?? 0));

  if (!Number.isFinite(numericValue)) {
    return `${currency} 0`;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(numericValue);
}

function formatCompactMoney(value: number | string | undefined): string {
  const numericValue =
    typeof value === "number"
      ? value
      : Number.parseFloat(String(value ?? 0));

  if (!Number.isFinite(numericValue)) {
    return "₦0";
  }

  if (Math.abs(numericValue) >= 1_000_000_000) {
    return `₦${(numericValue / 1_000_000_000).toFixed(1)}B`;
  }

  if (Math.abs(numericValue) >= 1_000_000) {
    return `₦${(numericValue / 1_000_000).toFixed(1)}M`;
  }

  if (Math.abs(numericValue) >= 1_000) {
    return `₦${(numericValue / 1_000).toFixed(1)}K`;
  }

  return formatMoney(numericValue);
}

function formatDate(value?: string): string {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof Globe2;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-5 flex items-center justify-between">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <Icon size={21} />
        </div>

        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
          Live
        </span>
      </div>

      <p className="text-sm font-medium text-slate-500">{label}</p>

      <p className="mt-1 text-3xl font-bold tracking-tight text-slate-950">
        {value}
      </p>

      <p className="mt-2 text-sm text-slate-500">{detail}</p>
    </div>
  );
}

function PillarCard({
  title,
  description,
  icon: Icon,
}: {
  title: string;
  description: string;
  icon: typeof PieChart;
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-blue-800">
        <Icon size={21} />
      </div>

      <h3 className="text-lg font-bold text-slate-950">{title}</h3>

      <p className="mt-2 text-sm leading-6 text-slate-600">
        {description}
      </p>
    </article>
  );
}

export default function InstitutionStakeholderDeck() {
  const [activeSection, setActiveSection] =
    useState<DeckSection>("summary");

  const [showGovernance, setShowGovernance] = useState(false);

  const [loading, setLoading] = useState(true);

  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState("");

  const [user, setUser] = useState<UserProfile | null>(null);

  const [properties, setProperties] = useState<PropertyItem[]>([]);

  const [investments, setInvestments] = useState<InvestmentItem[]>([]);

  const [investmentSummary, setInvestmentSummary] = useState<{
    total_investments: number;
    total_invested: number;
  }>({
    total_investments: 0,
    total_invested: 0,
  });

  const [verification, setVerification] =
    useState<VerificationStatus | null>(null);

  const [documents, setDocuments] = useState<VaultDocument[]>([]);

  const [transactions, setTransactions] = useState<TransactionItem[]>([]);

  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);

  const [roleDashboard, setRoleDashboard] =
    useState<RoleDashboard | null>(null);

  const [propertyInvestment, setPropertyInvestment] =
    useState<InvestmentPropertyResponse["data"] | null>(null);

  const [propertyDocuments, setPropertyDocuments] =
    useState<VaultDocument[]>([]);

  const [propertyDetailsId, setPropertyDetailsId] = useState("");

  const [adminPendingCount, setAdminPendingCount] = useState(0);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const userResponse = await api<UserResponse>(
        "/user/fetch-user",
      );

      const currentUser = userResponse?.data ?? null;

      setUser(currentUser);

      const role = currentUser?.role ?? "user";

      const baseRequests: Promise<unknown>[] = [
        api<PropertyResponse>(
          "/property/fetch-approve-property?page=1&limit=10&order=desc&sort=newest",
        ),
        api<InvestmentResponse>(
          "/investment/my-investments",
        ),
        api<VerificationStatus>(
          "/verification/my-status",
        ),
        api<VaultResponse>(
          "/document-vault/my-documents",
        ),
        api<TransactionHistoryResponse>(
          "/transaction/my-history?page=1&limit=10&order=desc",
        ),
        api<TransactionStats>(
          "/transaction/stats/my-stat",
        ),
      ];

      if (role === "investor") {
        baseRequests.push(
          api<DashboardResponse>(
            "/dashboard/investor",
          ),
        );
      } else if (role === "developer") {
        baseRequests.push(
          api<DashboardResponse>(
            "/dashboard/developer",
          ),
        );
      } else if (role === "landlord") {
        baseRequests.push(
          api<DashboardResponse>(
            "/dashboard/landlord",
          ),
        );
      } else if (role === "agent") {
        baseRequests.push(
          api<DashboardResponse>(
            "/dashboard/agent",
          ),
        );
      }

      /*
       * Pending verification is intentionally only requested
       * for administrators because the Swagger documentation
       * explicitly marks this endpoint as Admin-only.
       */
      if (role === "admin") {
        baseRequests.push(
          api<VerificationDocument[]>(
            "/verification/pending",
          ),
        );
      }

      const results = await Promise.allSettled(baseRequests);

      const propertyResult = results[0];
      const investmentResult = results[1];
      const verificationResult = results[2];
      const documentsResult = results[3];
      const transactionsResult = results[4];
      const transactionStatsResult = results[5];

      if (propertyResult.status === "fulfilled") {
        const response =
          propertyResult.value as PropertyResponse;

        setProperties(
          response.data?.data?.data ?? [],
        );
      }

      if (investmentResult.status === "fulfilled") {
        const response =
          investmentResult.value as InvestmentResponse;

        setInvestments(
          response.data?.data ?? [],
        );

        setInvestmentSummary({
          total_investments:
            response.data?.summary?.total_investments ?? 0,
          total_invested:
            Number(
              response.data?.summary?.total_invested ?? 0,
            ) || 0,
        });
      }

      if (verificationResult.status === "fulfilled") {
        setVerification(
          verificationResult.value as VerificationStatus,
        );
      }

      if (documentsResult.status === "fulfilled") {
        const response =
          documentsResult.value as VaultResponse;

        setDocuments(
          response.data?.data ?? [],
        );
      }

      if (transactionsResult.status === "fulfilled") {
        const response =
          transactionsResult.value as TransactionHistoryResponse;

        setTransactions(
          response.data ?? [],
        );
      }

      if (transactionStatsResult.status === "fulfilled") {
        setTransactionStats(
          transactionStatsResult.value as TransactionStats,
        );
      }

      const dashboardResult = results[6];

      if (
        dashboardResult &&
        dashboardResult.status === "fulfilled"
      ) {
        const response =
          dashboardResult.value as DashboardResponse;

        setRoleDashboard({
          role,
          summary: response.data?.summary ?? {},
        });
      }

      const pendingResult =
        role === "admin" ? results[7] : undefined;

      if (
        pendingResult &&
        pendingResult.status === "fulfilled"
      ) {
        const pending =
          pendingResult.value as VerificationDocument[];

        setAdminPendingCount(
          Array.isArray(pending)
            ? pending.length
            : 0,
        );
      }

      const firstInvestment =
        investments[0] ??
        (
          investmentResult.status === "fulfilled"
            ? (
                investmentResult.value as InvestmentResponse
              ).data?.data?.[0]
            : undefined
        );

      const propertyId =
        firstInvestment?.property_id ??
        firstInvestment?.property?.id ??
        properties[0]?.id ??
        "";

      if (propertyId) {
        setPropertyDetailsId(propertyId);

        const [investmentPropertyResult, propertyDocumentResult] =
          await Promise.allSettled([
            api<InvestmentPropertyResponse>(
              `/investment/property/${propertyId}`,
            ),
            api<PropertyVaultResponse>(
              `/document-vault/property/${propertyId}`,
            ),
          ]);

        if (
          investmentPropertyResult.status ===
          "fulfilled"
        ) {
          setPropertyInvestment(
            investmentPropertyResult.value.data ?? null,
          );
        }

        if (
          propertyDocumentResult.status ===
          "fulfilled"
        ) {
          setPropertyDocuments(
            propertyDocumentResult.value.data?.data ?? [],
          );
        }
      }
    } catch (requestError) {
      const message =
        requestError instanceof Error
          ? requestError.message
          : "Unable to load institutional data.";

      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [investments, properties]);

  useEffect(() => {
    void loadData();
  }, []);

  const scrollToSection = (id: DeckSection) => {
    setActiveSection(id);

    document
      .getElementById(id)
      ?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
  };

  const handleDownload = () => {
    window.print();
  };

  const handleRefresh = () => {
    void loadData(true);
  };

  const totalInvested =
    investmentSummary.total_invested ||
    Number(
      roleDashboard?.summary?.total_invested ?? 0,
    ) ||
    0;

  const totalInvestments =
    investmentSummary.total_investments ||
    roleDashboard?.summary?.total_investments ||
    investments.length;

  const totalReturns =
    Number(
      roleDashboard?.summary?.total_returns ?? 0,
    ) || 0;

  const portfolioYield =
    totalInvested > 0
      ? (totalReturns / totalInvested) * 100
      : 0;

  const verifiedProperties = useMemo(
    () =>
      properties.filter(
        (property) =>
          property.is_verified === true,
      ).length,
    [properties],
  );

  const availableProperties = useMemo(
    () =>
      properties.filter(
        (property) =>
          property.availability_status ===
          "available",
      ).length,
    [properties],
  );

  const marketMetrics: MarketMetric[] = useMemo(
    () => [
      {
        label: "Approved assets",
        value: properties.length.toString(),
        detail:
          properties.length > 0
            ? `${verifiedProperties} verified in the current sample`
            : "No approved assets returned",
        icon: Globe2,
      },
      {
        label: "Investment participation",
        value: totalInvestments.toString(),
        detail:
          totalInvested > 0
            ? `${formatCompactMoney(totalInvested)} invested`
            : "No investment value returned",
        icon: TrendingUp,
      },
      {
        label: "Digital ownership",
        value: "24/7",
        detail:
          availableProperties > 0
            ? `${availableProperties} available assets in current sample`
            : "Transparent portfolio access",
        icon: PieChart,
      },
    ],
    [
      properties.length,
      verifiedProperties,
      totalInvestments,
      totalInvested,
      availableProperties,
    ],
  );

  const stakeholderRows = useMemo(() => {
    const summary =
      roleDashboard?.summary ?? {};

    if (user?.role === "investor") {
      return [
        {
          title: "Institutional portfolios",
          description:
            "Portfolio participation, investment positions and performance visibility.",
          metric: `${summary.total_investments ?? totalInvestments} investments`,
        },
        {
          title: "Family offices",
          description:
            "Private-market access with consolidated transaction and verification records.",
          metric: formatCompactMoney(totalInvested),
        },
        {
          title: "Developers & asset owners",
          description:
            "Structured property exposure through approved digital asset records.",
          metric: `${properties.length} assets`,
        },
      ];
    }

    if (user?.role === "developer") {
      return [
        {
          title: "Institutional portfolios",
          description:
            "Connect approved development assets with investment participants.",
          metric: `${summary.total_investors ?? 0} investors`,
        },
        {
          title: "Family offices",
          description:
            "Present verified development opportunities through a digital property record.",
          metric: `${summary.total_properties ?? properties.length} properties`,
        },
        {
          title: "Developers & asset owners",
          description:
            "Monitor construction activity and completed development assets.",
          metric: `${summary.active_constructions ?? 0} active`,
        },
      ];
    }

    if (user?.role === "landlord") {
      return [
        {
          title: "Institutional portfolios",
          description:
            "Maintain visibility across managed property assets and occupancy.",
          metric: `${summary.total_properties ?? properties.length} properties`,
        },
        {
          title: "Family offices",
          description:
            "Consolidated visibility into rental performance and property records.",
          metric: formatCompactMoney(summary.total_revenue),
        },
        {
          title: "Developers & asset owners",
          description:
            "Track tenants, property availability and operational requirements.",
          metric: `${summary.active_tenants ?? 0} active tenants`,
        },
      ];
    }

    if (user?.role === "agent") {
      return [
        {
          title: "Institutional portfolios",
          description:
            "Curate approved listings and connect stakeholders with available assets.",
          metric: `${summary.approved_listings ?? 0} approved`,
        },
        {
          title: "Family offices",
          description:
            "Provide structured property discovery and transparent listing information.",
          metric: `${summary.total_views ?? 0} views`,
        },
        {
          title: "Developers & asset owners",
          description:
            "Manage listings and monitor engagement across the property pipeline.",
          metric: `${summary.total_listings ?? 0} listings`,
        },
      ];
    }

    return fallbackOpportunityRows;
  }, [
    user?.role,
    roleDashboard,
    totalInvestments,
    totalInvested,
    properties.length,
  ]);

  const governanceStatus = useMemo(() => {
    if (!verification) {
      return "Not available";
    }

    if (verification.is_verified) {
      return "Verified";
    }

    return verification.kyc_status
      ? verification.kyc_status.replace(
          /_/g,
          " ",
        )
      : "Pending";
  }, [verification]);

  const recentTransactions = transactions.slice(
    0,
    5,
  );

  const transactionVolume =
    Number(
      transactionStats?.total_amount_spent ?? 0,
    ) || 0;

  const primaryProperty =
    properties.find(
      (property) =>
        property.id === propertyDetailsId,
    ) ??
    properties[0];

  const primaryPropertyTitle =
    propertyInvestment?.property_title ??
    primaryProperty?.property_title ??
    "Institutional property";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950">
      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <div className="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-blue-800">
              <Building2 size={17} />

              <span>DomyHeritage</span>

              <span className="text-slate-300">
                /
              </span>

              <span className="text-slate-500">
                Institutional
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Institutional Stakeholder Deck
            </h1>

            <p className="mt-1 max-w-2xl text-sm text-slate-500 sm:text-base">
              A concise view of the DomyHeritage
              institutional proposition, market
              opportunity, platform capabilities and
              governance model.
            </p>

            {user && (
              <p className="mt-2 text-xs font-medium capitalize text-slate-400">
                {user.role ?? "stakeholder"} ·{" "}
                {user.first_name ?? ""}{" "}
                {user.last_name ?? ""}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                size={17}
                className={
                  refreshing
                    ? "animate-spin"
                    : ""
                }
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-800 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2"
            >
              <Download size={17} />
              Download Deck
            </button>
          </div>
        </div>

        {loading ? (
          <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <RefreshCw
                size={19}
                className="animate-spin text-blue-800"
              />
              <span className="text-sm font-semibold text-slate-600">
                Preparing for DomyHeritage
              </span>
            </div>
          </div>
        ) : error ? (
          <div className="mb-8 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-semibold text-red-900">
                Some institutional data could not be
                loaded.
              </p>
              <p className="mt-1 text-sm text-red-700">
                {error}
              </p>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-900 px-4 py-2.5 text-sm font-semibold text-white"
            >
              <RefreshCw size={16} />
              Retry
            </button>
          </div>
        ) : null}

        <div className="mb-8 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
          <nav
            className="flex min-w-max gap-1"
            aria-label="Deck sections"
          >
            {sections.map((section) => {
              const active =
                activeSection === section.id;

              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() =>
                    scrollToSection(section.id)
                  }
                  className={`rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                    active
                      ? "bg-blue-50 text-blue-800"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  {section.label}
                </button>
              );
            })}
          </nav>
        </div>

        <section
          id="summary"
          className="scroll-mt-6 overflow-hidden rounded-3xl border border-slate-200 bg-slate-950 shadow-sm"
        >
          <div className="relative isolate px-6 py-12 sm:px-10 lg:px-14 lg:py-16">
            <div className="absolute -right-20 -top-32 -z-10 h-80 w-80 rounded-full bg-blue-700/30 blur-3xl" />

            <div className="absolute -bottom-32 -left-20 -z-10 h-80 w-80 rounded-full bg-amber-400/10 blur-3xl" />

            <div className="max-w-4xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-blue-200">
                <Sparkles size={14} />
                Executive Summary
              </div>

              <h2 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
                Institutional-grade trust for
                modern real estate.
              </h2>

              <p className="mt-6 max-w-3xl text-base leading-7 text-slate-300 sm:text-lg">
                DomyHeritage brings property
                discovery, verification, investment
                workflows, portfolio intelligence and
                digital ownership into one controlled
                ecosystem designed for sophisticated
                stakeholders.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() =>
                    scrollToSection("opportunity")
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
                >
                  Explore the opportunity
                  <ArrowRight size={17} />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setShowGovernance(true)
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <ShieldCheck size={17} />
                  View governance
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-px border-t border-white/10 bg-white/10 sm:grid-cols-3">
            <div className="bg-slate-900 p-6">
              <p className="text-sm text-slate-400">
                Asset ecosystem
              </p>

              <p className="mt-2 text-2xl font-bold text-white">
                {properties.length > 0
                  ? "Active"
                  : "Digital"}
              </p>
            </div>

            <div className="bg-slate-900 p-6">
              <p className="text-sm text-slate-400">
                Operating model
              </p>

              <p className="mt-2 text-2xl font-bold text-white">
                Digital-first
              </p>
            </div>

            <div className="bg-slate-900 p-6">
              <p className="text-sm text-slate-400">
                Core principle
              </p>

              <p className="mt-2 text-2xl font-bold text-white">
                Verified trust
              </p>
            </div>
          </div>
        </section>

        <section
          id="market"
          className="scroll-mt-6 py-12 lg:py-16"
        >
          <div className="mb-7 max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-800">
              Market Opportunity
            </p>

            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              Built around the shift toward
              accessible private markets.
            </h2>

            <p className="mt-3 text-base leading-7 text-slate-600">
              The platform is designed to connect
              high-quality real estate supply with
              investors and institutions seeking
              transparency, diversification and
              efficient digital workflows.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {marketMetrics.map((metric) => (
              <MetricCard
                key={metric.label}
                {...metric}
              />
            ))}
          </div>
        </section>

        <section
          id="platform"
          className="scroll-mt-6 border-t border-slate-200 py-12 lg:py-16"
        >
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-800">
                Platform
              </p>

              <h2 className="mt-2 text-3xl font-bold tracking-tight">
                One operating layer for the asset
                lifecycle.
              </h2>

              <p className="mt-3 text-base leading-7 text-slate-600">
                From asset onboarding and verification
                to investment, reporting and portfolio
                oversight, the ecosystem keeps critical
                workflows connected.
              </p>
            </div>

            <div className="hidden rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600 shadow-sm sm:flex sm:items-center sm:gap-2">
              <LockKeyhole
                size={17}
                className="text-blue-800"
              />
              Controlled access
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {pillars.map((pillar) => (
              <PillarCard
                key={pillar.title}
                {...pillar}
              />
            ))}
          </div>
        </section>

        <section
          id="trust"
          className="scroll-mt-6 border-t border-slate-200 py-12 lg:py-16"
        >
          <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-stretch">
            <div className="rounded-3xl bg-blue-900 p-7 text-white sm:p-9">
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
                <ShieldCheck size={24} />
              </div>

              <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200">
                Trust & Governance
              </p>

              <h2 className="mt-3 text-3xl font-bold tracking-tight">
                Designed for accountable
                institutional participation.
              </h2>

              <p className="mt-4 leading-7 text-blue-100">
                Governance is treated as a platform
                capability, not an afterthought.
                Stakeholders can work within defined
                verification, security and
                access-control workflows.
              </p>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <p className="text-xs text-blue-200">
                    KYC status
                  </p>

                  <p className="mt-1 text-sm font-bold capitalize">
                    {governanceStatus}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <p className="text-xs text-blue-200">
                    Vault documents
                  </p>

                  <p className="mt-1 text-sm font-bold">
                    {documents.length}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowGovernance(true)
                }
                className="mt-7 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-900 transition hover:bg-blue-50"
              >
                Review controls
                <ArrowRight size={17} />
              </button>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <CheckCircle2 size={21} />
                </div>

                <div>
                  <h3 className="font-bold text-slate-950">
                    Governance framework
                  </h3>

                  <p className="text-sm text-slate-500">
                    Core institutional controls
                  </p>
                </div>
              </div>

              <ul className="space-y-4">
                {governanceItems
                  .slice(0, 5)
                  .map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 text-sm leading-6 text-slate-600"
                    >
                      <CheckCircle2
                        size={18}
                        className="mt-0.5 shrink-0 text-emerald-600"
                      />

                      <span>{item}</span>
                    </li>
                  ))}
              </ul>

              <div className="mt-7 grid gap-3 border-t border-slate-200 pt-6 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Verified properties
                  </p>

                  <p className="mt-1 text-xl font-bold text-slate-950">
                    {verifiedProperties}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Property documents
                  </p>

                  <p className="mt-1 text-xl font-bold text-slate-950">
                    {propertyDocuments.length}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          id="opportunity"
          className="scroll-mt-6 border-t border-slate-200 py-12 lg:py-16"
        >
          <div className="mb-8 max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-800">
              Institutional Opportunity
            </p>

            <h2 className="mt-2 text-3xl font-bold tracking-tight">
              A platform for multiple capital and
              property stakeholders.
            </h2>

            <p className="mt-3 text-base leading-7 text-slate-600">
              DomyHeritage can support different
              institutional participants without
              forcing every stakeholder into the same
              workflow.
            </p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="hidden grid-cols-[1.1fr_1.8fr_0.6fr] border-b border-slate-200 bg-slate-50 px-6 py-4 text-xs font-bold uppercase tracking-[0.12em] text-slate-500 md:grid">
              <span>Stakeholder</span>
              <span>Platform value</span>
              <span>Model</span>
            </div>

            <div className="divide-y divide-slate-200">
              {stakeholderRows.map((row) => (
                <div
                  key={row.title}
                  className="grid gap-3 px-5 py-5 md:grid-cols-[1.1fr_1.8fr_0.6fr] md:px-6 md:py-6"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-blue-800">
                      <Users size={19} />
                    </div>

                    <div>
                      <p className="font-bold text-slate-950">
                        {row.title}
                      </p>

                      <p className="mt-1 text-xs text-slate-400 md:hidden">
                        {row.metric}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm leading-6 text-slate-600">
                    {row.description}
                  </p>

                  <span className="hidden self-center text-sm font-semibold text-blue-800 md:block">
                    {row.metric}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                Transactions
              </p>

              <p className="mt-2 text-2xl font-bold text-slate-950">
                {transactionStats?.total_transactions ??
                  transactions.length}
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Recorded transactions
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                Transaction volume
              </p>

              <p className="mt-2 text-2xl font-bold text-slate-950">
                {formatCompactMoney(
                  transactionVolume,
                )}
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Total amount spent
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                Portfolio yield
              </p>

              <p className="mt-2 text-2xl font-bold text-slate-950">
                {portfolioYield.toFixed(2)}%
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Based on available investment return data
              </p>
            </div>
          </div>

          {recentTransactions.length > 0 && (
            <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
                <h3 className="font-bold text-slate-950">
                  Recent institutional activity
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Latest transactions returned by the
                  platform.
                </p>
              </div>

              <div className="divide-y divide-slate-200">
                {recentTransactions.map(
                  (transaction) => (
                    <div
                      key={
                        transaction.id ??
                        transaction.reference
                      }
                      className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-950">
                          {transaction.property
                            ?.property_title ??
                            transaction.type ??
                            "Transaction"}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {transaction.reference ??
                            transaction.id ??
                            "—"}{" "}
                          ·{" "}
                          {formatDate(
                            transaction.created_at,
                          )}
                        </p>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="text-left sm:text-right">
                          <p className="font-bold text-slate-950">
                            {formatMoney(
                              transaction.amount,
                              transaction.currency ??
                                "NGN",
                            )}
                          </p>

                          <p className="mt-1 text-xs capitalize text-slate-500">
                            {transaction.status?.replace(
                              /_/g,
                              " ",
                            ) ?? "unknown"}
                          </p>
                        </div>

                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                          <BarChart3 size={17} />
                        </div>
                      </div>
                    </div>
                  ),
                )}
              </div>
            </div>
          )}

          {propertyInvestment && (
            <div className="mt-8 rounded-2xl border border-blue-100 bg-blue-50 p-5 sm:p-6">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-700">
                    Investment asset
                  </p>

                  <h3 className="mt-1 text-xl font-bold text-slate-950">
                    {primaryPropertyTitle}
                  </h3>

                  <p className="mt-1 text-sm text-slate-600">
                    {propertyInvestment.total_investors ??
                      0}{" "}
                    investors ·{" "}
                    {propertyInvestment.percentage_sold ??
                      0}
                    % sold
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-slate-500">
                      Shares
                    </p>

                    <p className="mt-1 font-bold text-slate-950">
                      {propertyInvestment.purchased_shares ??
                        0}
                      /
                      {propertyInvestment.total_shares ??
                        0}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Price/share
                    </p>

                    <p className="mt-1 font-bold text-slate-950">
                      {formatMoney(
                        propertyInvestment.price_per_share,
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
            <strong>Important:</strong> Financial
            figures and projected returns shown in
            this presentation are platform data or
            illustrative positioning metrics where
            applicable, not investment guarantees or
            financial advice.
          </div>

          {user?.role === "admin" &&
            adminPendingCount > 0 && (
              <div className="mt-4 rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm text-blue-950">
                <strong>
                  {adminPendingCount}
                </strong>{" "}
                verification record
                {adminPendingCount === 1
                  ? ""
                  : "s"} currently pending administrative
                review.
              </div>
            )}
        </section>

        <footer className="border-t border-slate-200 py-8 text-sm text-slate-500">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>
              DomyHeritage · Institutional
              Stakeholder Deck
            </p>

            <div className="flex items-center gap-2">
              <ShieldCheck size={16} />

              <span>
                Built for transparent digital property
                workflows
              </span>
            </div>
          </div>
        </footer>
      </main>

      {showGovernance && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="governance-dialog-title"
          onClick={() => setShowGovernance(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-800">
                  Institutional controls
                </p>

                <h3
                  id="governance-dialog-title"
                  className="mt-1 text-xl font-bold text-slate-950"
                >
                  Trust & governance framework
                </h3>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowGovernance(false)
                }
                aria-label="Close governance dialog"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4 p-6">
              {governanceItems.map(
                (item, index) => (
                  <div
                    key={item}
                    className="flex gap-4 rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-800">
                      {index + 1}
                    </div>

                    <div>
                      <p className="font-semibold text-slate-950">
                        {item}
                      </p>

                      <p className="mt-1 text-sm leading-6 text-slate-500">
                        Designed to support traceable,
                        role-aware institutional
                        workflows.
                      </p>
                    </div>
                  </div>
                ),
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center gap-3">
                  <FileCheck2
                    size={20}
                    className="text-blue-800"
                  />

                  <div>
                    <p className="font-semibold text-slate-950">
                      Document vault
                    </p>

                    <p className="text-sm text-slate-500">
                      {documents.length} user document
                      {documents.length === 1
                        ? ""
                        : "s"} available
                    </p>
                  </div>
                </div>

                {propertyDocuments.length > 0 && (
                  <div className="mt-4 border-t border-slate-200 pt-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Current property
                    </p>

                    <p className="mt-1 font-semibold text-slate-950">
                      {primaryPropertyTitle}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      {propertyDocuments.length} property
                      document
                      {propertyDocuments.length === 1
                        ? ""
                        : "s"} available
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
