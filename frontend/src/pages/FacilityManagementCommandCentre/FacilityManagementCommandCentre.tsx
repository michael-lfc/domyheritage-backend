import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Building2,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Bell,
  CircleHelp,
  Droplets,
  FileText,
  Layers3,
  Map,
  Menu,
  Minus,
  Plus,
  Power,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Thermometer,
  TrendingUp,
  Wallet,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import api from "../../services/api";

type SystemAlert = {
  title: string;
  location: string;
  detail: string;
  time: string;
  icon: "water" | "hvac" | "bolt";
  severity: "critical" | "warning" | "normal";
};

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
};

type DashboardData = {
  role?: string;
  summary?: {
    total_properties?: number;
    active_properties?: number;
    pending_properties?: number;
    total_tenants?: number;
    active_tenants?: number;
    total_revenue?: number | string;
    pending_maintenance_tickets?: number;
  };
  recent_properties?: Property[];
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
  bedrooms?: number;
  bathrooms?: number;
  availability_status?: string;
  status?: string;
  is_verified?: boolean;
  images?: PropertyImage[];
  created_at?: string;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
  };
};

type Transaction = {
  id?: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  type?: string;
  created_at?: string;
  property?: Property;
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

type Notification = {
  id?: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
};

type InvestmentSummary = {
  total_investments?: number;
  total_invested?: number | string;
};

type InvestmentResponse = {
  data?: unknown[];
  summary?: InvestmentSummary;
};

type Wallet = {
  id?: string;
  balance?: string | number;
  currency?: string;
  is_active?: boolean;
};

type DocumentResponse = {
  data?: unknown[];
  total?: number;
};

type FavoriteResponse = {
  data?: unknown[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

type PropertiesResponse = {
  data?: Property[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

type TransactionsResponse = {
  data?: Transaction[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
};

const systemAlerts: SystemAlert[] = [
  {
    title: "Leak Detected",
    location: "Tower B · Level 14 · Unit 1402",
    detail: "Main riser pressure drop detected by smart water sensors.",
    time: "2m ago",
    icon: "water",
    severity: "critical",
  },
  {
    title: "HVAC Efficiency Drop",
    location: "Central Mall · Chiller #2",
    detail: "Cooling system is operating at 65% capacity.",
    time: "15m ago",
    icon: "hvac",
    severity: "warning",
  },
  {
    title: "Surge Protection Active",
    location: "Substation 4",
    detail: "Electrical system stabilized after a grid variance.",
    time: "1h ago",
    icon: "bolt",
    severity: "normal",
  },
];

const repairFeed = [
  {
    decision: "DISPATCH_PLUMBING",
    icon: Droplets,
    text: "Cross-referencing Unit 1402 leak with nearby smart-valve status. Determined high probability of gasket failure. Autonomous work order #8821 created and sent to Apex Plumbing.",
    confidence: "99.4%",
  },
  {
    decision: "LOAD_BALANCE",
    icon: Thermometer,
    text: "Redirecting cooling capacity from South Wing to Center Atrium to compensate for Chiller #2 degradation. Peak occupancy is expected within 120 minutes.",
    confidence: "87.2%",
  },
  {
    decision: "PREVENTIVE_SERVICE",
    icon: Wrench,
    text: "Predictive maintenance model identified abnormal vibration on Pump 03. Inspection task queued before the next scheduled operating cycle.",
    confidence: "93.7%",
  },
];

const navItems = [
  { label: "Dashboard", icon: Activity, href: "/dashboard", active: true },
  { label: "Portfolio", icon: Wallet, href: "/investment" },
  { label: "Transactions", icon: FileText, href: "/transactions" },
  { label: "Documents", icon: FileText, href: "/shared-documents" },
  {
    label: "Analytics",
    icon: BarChart3,
    href: "/digital-deed-analytics-desktop",
  },
  { label: "Settings", icon: Settings, href: "/settings" },
];

function StatusIcon({ type }: { type: SystemAlert["icon"] }) {
  if (type === "water") return <Droplets className="h-5 w-5" />;
  if (type === "hvac") return <Thermometer className="h-5 w-5" />;
  return <Zap className="h-5 w-5" />;
}

function unwrap<T>(response: unknown): T | null {
  if (
    response &&
    typeof response === "object" &&
    "data" in response
  ) {
    return (response as ApiEnvelope<T>).data ?? null;
  }

  return response as T;
}

function getNestedData<T>(response: unknown): T | null {
  const first = unwrap<unknown>(response);

  if (
    first &&
    typeof first === "object" &&
    "data" in first
  ) {
    return (
      (first as { data?: T }).data ??
      null
    );
  }

  return first as T | null;
}

function formatCurrency(
  value: number | string | undefined,
  currency = "NGN",
) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "—";
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatNumber(value: number | undefined) {
  if (value === undefined || value === null) {
    return "—";
  }

  return new Intl.NumberFormat("en-NG").format(value);
}

function formatDate(value?: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function FacilityManagementCommandCentre() {
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mapMode, setMapMode] = useState<"map" | "layers" | "3d">("map");
  const [zoom, setZoom] = useState(1);
  const [feedIndex, setFeedIndex] = useState(0);
  const [search, setSearch] = useState("");
  const [showDispatch, setShowDispatch] = useState(false);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [notifications, setNotifications] =
    useState<Notification[]>([]);
  const [investments, setInvestments] =
    useState<InvestmentResponse | null>(null);
  const [favorites, setFavorites] =
    useState<FavoriteResponse | null>(null);
  const [documents, setDocuments] =
    useState<DocumentResponse | null>(null);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setFeedIndex((current) => (current + 1) % repairFeed.length);
    }, 15000);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadData = async () => {
      setLoading(true);

      const results = await Promise.allSettled([
        api<ApiEnvelope<UserProfile>>("/user/fetch-user"),
        api<ApiEnvelope<DashboardData>>("/dashboard/landlord"),
        api<ApiEnvelope<unknown>>("/user/my-properties"),
        api<ApiEnvelope<unknown>>(
          "/user/my-transactions",
        ),
        api<ApiEnvelope<Wallet>>("/user/my-wallet"),
        api<ApiEnvelope<unknown>>(
          "/user/my-favorites",
        ),
        api<ApiEnvelope<InvestmentResponse>>(
          "/investment/my-investments",
        ),
        api<TransactionsResponse>(
          "/transaction/my-history?page=1&limit=10&order=desc",
        ),
        api<TransactionStats>(
          "/transaction/stats/my-stat",
        ),
        api<Notification[]>(
          "/notification/my-notifications",
        ),
        api<ApiEnvelope<unknown>>(
          "/property/fetch-property?page=1&limit=20&order=desc&sort=newest",
        ),
        api<ApiEnvelope<DocumentResponse>>(
          "/document-vault/my-documents",
        ),
      ]);

      if (!mounted) return;

      const [
        userResult,
        dashboardResult,
        myPropertiesResult,
        myTransactionsResult,
        walletResult,
        favoritesResult,
        investmentResult,
        transactionHistoryResult,
        transactionStatsResult,
        notificationResult,
        propertiesResult,
        documentsResult,
      ] = results;

      if (userResult.status === "fulfilled") {
        const value = unwrap<UserProfile>(
          userResult.value,
        );

        if (value) setUser(value);
      }

      if (dashboardResult.status === "fulfilled") {
        const value = unwrap<DashboardData>(
          dashboardResult.value,
        );

        if (value) setDashboard(value);
      }

      if (myPropertiesResult.status === "fulfilled") {
        const value = getNestedData<PropertiesResponse>(
          myPropertiesResult.value,
        );

        if (value?.data) {
          setProperties(value.data);
        }
      }

      if (myTransactionsResult.status === "fulfilled") {
        const value = getNestedData<Transaction[]>(
          myTransactionsResult.value,
        );

        if (Array.isArray(value)) {
          setTransactions(value);
        }
      }

      if (walletResult.status === "fulfilled") {
        const value = unwrap<Wallet>(
          walletResult.value,
        );

        if (value) setWallet(value);
      }

      if (favoritesResult.status === "fulfilled") {
        const value = getNestedData<FavoriteResponse>(
          favoritesResult.value,
        );

        if (value) setFavorites(value);
      }

      if (investmentResult.status === "fulfilled") {
        const value = unwrap<InvestmentResponse>(
          investmentResult.value,
        );

        if (value) setInvestments(value);
      }

      if (
        transactionHistoryResult.status ===
        "fulfilled"
      ) {
        setTransactions(
          transactionHistoryResult.value.data ??
            [],
        );
      }

      if (
        transactionStatsResult.status ===
        "fulfilled"
      ) {
        setTransactionStats(
          transactionStatsResult.value,
        );
      }

      if (
        notificationResult.status === "fulfilled"
      ) {
        setNotifications(
          Array.isArray(notificationResult.value)
            ? notificationResult.value
            : [],
        );
      }

      if (propertiesResult.status === "fulfilled") {
        const value = getNestedData<PropertiesResponse>(
          propertiesResult.value,
        );

        if (value?.data?.length) {
          setProperties(value.data);
        }
      }

      if (documentsResult.status === "fulfilled") {
        const value = unwrap<DocumentResponse>(
          documentsResult.value,
        );

        if (value) setDocuments(value);
      }

      setLoading(false);
    };

    void loadData();

    return () => {
      mounted = false;
    };
  }, []);

  const filteredAlerts = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return systemAlerts;

    return systemAlerts.filter((alert) =>
      `${alert.title} ${alert.location} ${alert.detail}`
        .toLowerCase()
        .includes(query),
    );
  }, [search]);

  const filteredProperties = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return properties.slice(0, 5);
    }

    return properties
      .filter((property) =>
        [
          property.property_title,
          property.property_type,
          property.property_category,
          property.address,
          property.city,
          property.state,
          property.availability_status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(query),
      )
      .slice(0, 5);
  }, [properties, search]);

  const summary = dashboard?.summary;

  const managedFacilities =
    summary?.total_properties ??
    properties.length;

  const activeAlerts =
    summary?.pending_maintenance_tickets;

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const displayName =
    user?.first_name || user?.last_name
      ? `${user.first_name ?? ""} ${
          user.last_name ?? ""
        }`.trim()
      : "Facility Manager";

  const roleLabel =
    user?.role
      ? user.role.charAt(0).toUpperCase() +
        user.role.slice(1)
      : "Facility Manager";

  const primaryCurrency =
    wallet?.currency ||
    properties[0]?.currency ||
    transactions[0]?.currency ||
    "NGN";

  const portfolioValue =
    investments?.summary?.total_invested;

  const totalSpent =
    transactionStats?.total_amount_spent;

  const recentTransactions =
    transactions.length > 0
      ? transactions.slice(0, 3)
      : [];

  const documentCount =
    documents?.total ??
    documents?.data?.length ??
    0;

  const favoriteCount =
    favorites?.meta?.total ??
    favorites?.data?.length ??
    0;

  const handleNotificationClick = async () => {
    navigate("/notifications");
  };

  const handleHelpClick = () => {
    navigate("/maintenance-ticket");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-50 hidden w-64 flex-col border-r border-slate-200 bg-white px-4 py-6 lg:flex">
        <div className="mb-8 flex items-center gap-3 px-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white shadow-sm">
            <Building2 className="h-5 w-5" />
          </div>

          <div>
            <p className="text-lg font-bold tracking-tight text-[#00366c]">
              DomyHeritage
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              Command Centre
            </p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.label}
                to={item.href}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  item.active
                    ? "border-r-4 border-[#00366c] bg-slate-100 text-[#00366c]"
                    : "text-slate-500 hover:bg-slate-50 hover:text-[#00366c]"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => navigate("/investment")}
          className="flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b4d91] active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          New Investment
        </button>
      </aside>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-slate-900/40"
          />

          <aside className="relative flex h-full w-72 flex-col bg-white px-5 py-6 shadow-2xl">
            <div className="mb-8 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
                  <Building2 className="h-5 w-5" />
                </div>

                <p className="font-bold text-[#00366c]">
                  DomyHeritage
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setMobileMenuOpen(false)
                }
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex flex-1 flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.label}
                    to={item.href}
                    onClick={() =>
                      setMobileMenuOpen(false)
                    }
                    className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${
                      item.active
                        ? "bg-slate-100 text-[#00366c]"
                        : "text-slate-500 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate("/investment");
              }}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white"
            >
              <Plus className="h-4 w-4" />
              New Investment
            </button>
          </aside>
        </div>
      )}

      {/* Top bar */}
      <header className="fixed inset-x-0 top-0 z-40 h-16 border-b border-slate-200 bg-white/90 backdrop-blur lg:left-64">
        <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="relative hidden max-w-md flex-1 md:block">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

            <input
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search properties or assets..."
              className="h-10 w-full rounded-full border border-slate-200 bg-slate-50 pl-11 pr-4 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
            />

            {search.trim() &&
              filteredProperties.length > 0 && (
                <div className="absolute left-0 right-0 top-12 z-50 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                  {filteredProperties.map(
                    (property) => (
                      <button
                        key={property.id}
                        type="button"
                        onClick={() => {
                          if (property.id) {
                            navigate(
                              `/property-details/${property.id}`,
                            );
                          }
                          setSearch("");
                        }}
                        className="flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50"
                      >
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#00366c]/10 text-[#00366c]">
                          <Building2 className="h-4 w-4" />
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-800">
                            {property.property_title ||
                              "Property"}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {property.city ||
                              property.state ||
                              "Property details"}
                          </p>
                        </div>
                      </button>
                    ),
                  )}
                </div>
              )}
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={handleNotificationClick}
              className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-[#00366c]"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />

              {unreadNotifications > 0 && (
                <>
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[8px] font-bold text-white ring-2 ring-white">
                    {unreadNotifications > 9
                      ? "9+"
                      : unreadNotifications}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleHelpClick}
              className="hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-[#00366c] sm:block"
              aria-label="Help"
            >
              <CircleHelp className="h-5 w-5" />
            </button>

            <div className="hidden h-8 w-px bg-slate-200 sm:block" />

            <button
              type="button"
              onClick={() => navigate("/investment")}
              className="hidden rounded-xl bg-[#ffc641] px-4 py-2 text-sm font-bold text-[#261a00] transition hover:bg-[#f2ba20] sm:block"
            >
              Invest Now
            </button>

            <button
              type="button"
              onClick={() => navigate("/profile")}
              className="flex items-center gap-2"
              aria-label="Open profile"
            >
              <div className="hidden text-right md:block">
                <p className="text-sm font-bold text-slate-800">
                  {displayName}
                </p>
                <p className="text-xs text-slate-500">
                  {roleLabel}
                </p>
              </div>

              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={displayName}
                  className="h-9 w-9 rounded-full border-2 border-[#0b4d91] object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#0b4d91] bg-slate-100">
                  <ShieldCheck className="h-4 w-4 text-[#00366c]" />
                </div>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="min-h-screen pt-16 lg:ml-64">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-5 p-4 sm:p-6">
          {/* Heading + KPIs */}
          <section className="grid grid-cols-1 gap-5 xl:grid-cols-12 xl:items-end">
            <div className="xl:col-span-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />

                <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                  {loading
                    ? "Connecting..."
                    : "Operations online"}
                </span>
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
                Facility Command
              </h1>

              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">
                Real-time surveillance, predictive
                maintenance and automated operational
                oversight across your managed facilities.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:col-span-8">
              <KpiCard
                label="Total Revenue"
                value={formatCurrency(
                  summary?.total_revenue,
                  primaryCurrency,
                )}
                change={
                  summary?.active_properties !==
                    undefined &&
                  summary?.total_properties
                    ? `${summary.active_properties}/${summary.total_properties}`
                    : undefined
                }
                trend="up"
              />

              <KpiCard
                label="Active Properties"
                value={formatNumber(
                  summary?.active_properties,
                )}
                change={
                  summary?.pending_properties !==
                  undefined
                    ? `${summary.pending_properties} pending`
                    : undefined
                }
                trend="up"
              />

              <KpiCard
                label="Active Alerts"
                value={formatNumber(activeAlerts)}
                badge={
                  activeAlerts !== undefined &&
                  activeAlerts > 0
                    ? "CRITICAL"
                    : "STABLE"
                }
                critical={
                  activeAlerts !== undefined &&
                  activeAlerts > 0
                }
              />

              <KpiCard
                label="AI Uptime"
                value="—"
                badge="UNAVAILABLE"
              />
            </div>
          </section>

          {/* Main command grid */}
          <section className="grid min-h-[620px] grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Map */}
            <div className="relative min-h-[480px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:col-span-8 xl:min-h-0">
              <div
                className="absolute inset-0 transition-transform duration-700"
                style={{
                  transform: `scale(${zoom})`,
                }}
              >
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,#dce7f5_0,#edf2f7_42%,#d8e0e9_100%)]" />

                <div className="absolute inset-0 opacity-50">
                  <div className="absolute left-[7%] top-[10%] h-20 w-32 rotate-6 border border-slate-300 bg-white/50" />
                  <div className="absolute left-[25%] top-[25%] h-28 w-44 -rotate-12 border border-slate-300 bg-white/60" />
                  <div className="absolute right-[14%] top-[18%] h-24 w-40 rotate-12 border border-slate-300 bg-white/50" />
                  <div className="absolute bottom-[22%] left-[12%] h-28 w-48 rotate-3 border border-slate-300 bg-white/50" />
                  <div className="absolute bottom-[13%] right-[20%] h-32 w-52 -rotate-6 border border-slate-300 bg-white/50" />
                  <div className="absolute left-1/2 top-0 h-full w-px rotate-[25deg] bg-slate-300/70" />
                  <div className="absolute left-0 top-1/2 h-px w-full -rotate-[12deg] bg-slate-300/70" />
                  <div className="absolute left-0 top-[35%] h-px w-full rotate-[5deg] bg-slate-300/50" />
                </div>

                {filteredProperties
                  .slice(0, 3)
                  .map((property, index) => {
                    const positions = [
                      {
                        left: "27%",
                        top: "39%",
                      },
                      {
                        left: "67%",
                        top: "58%",
                      },
                      {
                        left: "53%",
                        top: "25%",
                      },
                    ];

                    const position =
                      positions[index];

                    const critical =
                      property.availability_status ===
                      "unavailable";

                    const scheduled =
                      property.availability_status ===
                      "booked";

                    return (
                      <div
                        key={
                          property.id ??
                          `${property.property_title}-${index}`
                        }
                        className="absolute"
                        style={position}
                      >
                        <MapPin
                          title={
                            property.property_title ||
                            "Managed Property"
                          }
                          status={
                            property.availability_status ||
                            property.status ||
                            "Managed"
                          }
                          health={
                            property.is_verified
                              ? "Verified"
                              : "Managed"
                          }
                          critical={critical}
                          scheduled={scheduled}
                          icon={
                            critical ? (
                              <AlertTriangle className="h-4 w-4" />
                            ) : (
                              <Building2 className="h-4 w-4" />
                            )
                          }
                          onClick={() => {
                            if (property.id) {
                              navigate(
                                `/property-details/${property.id}`,
                              );
                            }
                          }}
                        />
                      </div>
                    );
                  })}

                {filteredProperties.length === 0 && (
                  <>
                    <div className="absolute left-[27%] top-[39%]">
                      <MapPin
                        title="Managed Facilities"
                        status="No properties returned"
                        health="—"
                        icon={
                          <Building2 className="h-4 w-4" />
                        }
                      />
                    </div>
                  </>
                )}
              </div>

              {/* Map toolbar */}
              <div className="absolute left-4 top-4 z-20 flex max-w-[calc(100%-2rem)] flex-wrap items-center gap-3 rounded-xl border border-white/70 bg-white/85 p-2.5 shadow-lg backdrop-blur-md">
                <div className="flex items-center gap-2 pr-2">
                  <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#00366c]" />

                  <span className="text-xs font-bold text-[#00366c] sm:text-sm">
                    Live Operations
                  </span>
                </div>

                <div className="hidden h-5 w-px bg-slate-200 sm:block" />

                <div className="flex gap-1">
                  <MapToggle
                    active={mapMode === "map"}
                    onClick={() =>
                      setMapMode("map")
                    }
                    icon={
                      <Map className="h-4 w-4" />
                    }
                    label="Map"
                  />

                  <MapToggle
                    active={mapMode === "layers"}
                    onClick={() =>
                      setMapMode("layers")
                    }
                    icon={
                      <Layers3 className="h-4 w-4" />
                    }
                    label="Layers"
                  />

                  <MapToggle
                    active={mapMode === "3d"}
                    onClick={() =>
                      setMapMode("3d")
                    }
                    icon={
                      <Building2 className="h-4 w-4" />
                    }
                    label="3D"
                  />
                </div>
              </div>

              {/* Map legend */}
              <div className="absolute bottom-4 left-4 right-4 z-20 flex items-end justify-between gap-3">
                <div className="flex flex-wrap gap-x-4 gap-y-2 rounded-full border border-white/70 bg-white/85 px-4 py-2.5 text-[10px] font-bold text-slate-600 shadow-lg backdrop-blur-md sm:text-xs">
                  <LegendDot
                    label="Managed"
                    className="bg-[#00366c]"
                  />

                  <LegendDot
                    label="Scheduled"
                    className="bg-[#ffc641]"
                  />

                  <LegendDot
                    label="Alert"
                    className="bg-red-500"
                  />
                </div>

                <div className="flex shrink-0 flex-col rounded-xl border border-white/70 bg-white/85 p-1 shadow-lg backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((value) =>
                        Math.min(
                          1.18,
                          value + 0.05,
                        ),
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-white"
                    aria-label="Zoom in"
                  >
                    <Plus className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setZoom((value) =>
                        Math.max(
                          1,
                          value - 0.05,
                        ),
                      )
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-white"
                    aria-label="Zoom out"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Right column */}
            <div className="flex min-h-[620px] flex-col gap-5 xl:col-span-4">
              {/* System health */}
              <section className="flex min-h-[300px] flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center gap-2">
                    <Activity className="h-5 w-5 text-[#00366c]" />

                    <h2 className="font-bold text-[#00366c]">
                      System Health
                    </h2>
                  </div>

                  <span className="rounded-full bg-[#00366c]/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[#00366c]">
                    Real-time
                  </span>
                </div>

                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  {filteredAlerts.length > 0 ? (
                    filteredAlerts.map(
                      (alert) => (
                        <AlertCard
                          key={alert.title}
                          alert={alert}
                          onClick={() =>
                            setShowDispatch(true)
                          }
                        />
                      ),
                    )
                  ) : (
                    <div className="flex h-full min-h-32 items-center justify-center text-center text-sm text-slate-500">
                      No matching system alerts.
                    </div>
                  )}
                </div>
              </section>

              {/* AI repair feed */}
              <section className="flex min-h-[300px] flex-1 flex-col overflow-hidden rounded-2xl bg-[#0b4d91] text-white shadow-xl">
                <div className="flex items-center justify-between border-b border-white/10 bg-black/10 p-4">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5" />

                    <h2 className="font-bold">
                      Autonomous Repair Feed
                    </h2>
                  </div>

                  <div className="flex gap-1">
                    {[0, 1, 2].map((dot) => (
                      <span
                        key={dot}
                        className={`h-1.5 w-1.5 rounded-full bg-emerald-300 ${
                          dot === feedIndex
                            ? "animate-pulse"
                            : ""
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                  <div className="border-l-2 border-white/20 pl-4">
                    {(() => {
                      const item =
                        repairFeed[feedIndex];

                      const Icon = item.icon;

                      return (
                        <>
                          <div className="mb-2 flex items-center gap-2 text-[10px] font-bold tracking-wide sm:text-xs">
                            <Icon className="h-3.5 w-3.5" />
                            DECISION: {item.decision}
                          </div>

                          <p className="text-xs leading-5 text-white/75">
                            “{item.text}”
                          </p>

                          <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-white/45">
                            Confidence Score:{" "}
                            {item.confidence}
                          </p>
                        </>
                      );
                    })()}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setShowDispatch(true)
                  }
                  className="mx-4 mb-4 rounded-lg border border-white/20 bg-white/10 py-2.5 text-xs font-bold transition hover:bg-white/20"
                >
                  Review AI Strategy Log
                </button>
              </section>
            </div>
          </section>

          {/* Operational footer metrics */}
          <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <MiniMetric
              icon={
                <Wrench className="h-4 w-4" />
              }
              label="Pending Maintenance"
              value={formatNumber(
                summary?.pending_maintenance_tickets,
              )}
            />

            <MiniMetric
              icon={
                <Building2 className="h-4 w-4" />
              }
              label="Managed Facilities"
              value={formatNumber(
                managedFacilities,
              )}
            />

            <MiniMetric
              icon={
                <Power className="h-4 w-4" />
              }
              label="Active Tenants"
              value={formatNumber(
                summary?.active_tenants,
              )}
            />

            <MiniMetric
              icon={
                <TrendingUp className="h-4 w-4" />
              }
              label="Total Revenue"
              value={formatCurrency(
                summary?.total_revenue,
                primaryCurrency,
              )}
            />
          </section>

          {/* Connected account data */}
          <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <InfoCard
              title="Wallet"
              icon={
                <Wallet className="h-5 w-5" />
              }
              value={formatCurrency(
                wallet?.balance,
                wallet?.currency || "NGN",
              )}
              detail={
                wallet?.is_active
                  ? "Active wallet"
                  : "Wallet status unavailable"
              }
              onClick={() =>
                navigate("/wallet")
              }
            />

            <InfoCard
              title="Investment Portfolio"
              icon={
                <TrendingUp className="h-5 w-5" />
              }
              value={formatCurrency(
                portfolioValue,
                primaryCurrency,
              )}
              detail={`${formatNumber(
                investments?.summary
                  ?.total_investments,
              )} investments`}
              onClick={() =>
                navigate("/investment")
              }
            />

            <InfoCard
              title="Transaction Activity"
              icon={
                <FileText className="h-5 w-5" />
              }
              value={formatNumber(
                transactionStats?.total_transactions,
              )}
              detail={
                totalSpent !== undefined
                  ? `${formatCurrency(
                      totalSpent,
                      primaryCurrency,
                    )} total spent`
                  : "Transaction statistics"
              }
              onClick={() =>
                navigate("/transactions")
              }
            />
          </section>

          {/* Recent transactions */}
          {recentTransactions.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 p-4">
                <div>
                  <h2 className="font-bold text-[#00366c]">
                    Recent Transactions
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Latest authenticated transaction
                    activity.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    navigate("/transactions")
                  }
                  className="text-xs font-bold text-[#00366c] hover:underline"
                >
                  View all
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {recentTransactions.map(
                  (transaction) => (
                    <button
                      key={
                        transaction.id ??
                        transaction.reference
                      }
                      type="button"
                      onClick={() => {
                        if (transaction.id) {
                          navigate(
                            `/transactions/${transaction.id}`,
                          );
                        } else {
                          navigate(
                            "/transactions",
                          );
                        }
                      }}
                      className="flex w-full items-center justify-between gap-4 p-4 text-left transition hover:bg-slate-50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#00366c]/10 text-[#00366c]">
                          <FileText className="h-4 w-4" />
                        </div>

                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-800">
                            {transaction.property
                              ?.property_title ||
                              transaction.type ||
                              "Transaction"}
                          </p>

                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {transaction.reference ||
                              transaction.id ||
                              "—"}{" "}
                            ·{" "}
                            {formatDate(
                              transaction.created_at,
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-sm font-bold text-[#00366c]">
                          {formatCurrency(
                            transaction.amount,
                            transaction.currency ||
                              primaryCurrency,
                          )}
                        </p>

                        <p className="mt-0.5 text-[10px] font-semibold uppercase text-slate-400">
                          {transaction.status ||
                            "Unknown"}
                        </p>
                      </div>
                    </button>
                  ),
                )}
              </div>
            </section>
          )}

          {/* Connected resources */}
          <section className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <ResourceMetric
              icon={
                <Bell className="h-4 w-4" />
              }
              label="Notifications"
              value={formatNumber(
                notifications.length,
              )}
              onClick={() =>
                navigate("/notifications")
              }
            />

            <ResourceMetric
              icon={
                <ShieldCheck className="h-4 w-4" />
              }
              label="Favorites"
              value={formatNumber(
                favoriteCount,
              )}
              onClick={() =>
                navigate("/wishlist")
              }
            />

            <ResourceMetric
              icon={
                <FileText className="h-4 w-4" />
              }
              label="Documents"
              value={formatNumber(
                documentCount,
              )}
              onClick={() =>
                navigate("/shared-documents")
              }
            />
          </section>
        </div>
      </main>

      {/* Floating command action */}
      <button
        type="button"
        onClick={() => setShowDispatch(true)}
        className="fixed bottom-5 right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#00366c] text-white shadow-2xl transition hover:scale-105 hover:bg-[#0b4d91] active:scale-95 sm:bottom-7 sm:right-7"
        aria-label="New command dispatch"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Dispatch modal */}
      {showDispatch && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#00366c]">
                  Command Centre
                </p>

                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  New Command Dispatch
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Create an operational instruction
                  for your facility team.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowDispatch(false)
                }
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close dispatch dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Command type
                </span>

                <select className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10">
                  <option>
                    Maintenance dispatch
                  </option>
                  <option>
                    Emergency inspection
                  </option>
                  <option>
                    Vendor assignment
                  </option>
                  <option>
                    Preventive maintenance
                  </option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Facility
                </span>

                <select className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10">
                  {properties.length > 0 ? (
                    properties
                      .slice(0, 10)
                      .map((property) => (
                        <option
                          key={property.id}
                          value={property.id}
                        >
                          {property.property_title ||
                            "Managed Property"}
                        </option>
                      ))
                  ) : (
                    <>
                      <option>
                        No managed property available
                      </option>
                    </>
                  )}
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Instruction
                </span>

                <textarea
                  rows={4}
                  placeholder="Describe the operational instruction..."
                  className="w-full resize-none rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                />
              </label>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-700">
                Command dispatch is currently
                presentation-only because the supplied
                backend API list does not contain a
                facility command/work-order dispatch
                endpoint.
              </div>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() =>
                  setShowDispatch(false)
                }
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={() =>
                  setShowDispatch(false)
                }
                className="rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#0b4d91]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  change,
  trend,
  badge,
  critical,
  negative,
}: {
  label: string;
  value: string;
  change?: string;
  trend?: "up" | "down";
  badge?: string;
  critical?: boolean;
  negative?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:shadow-md sm:p-4">
      <p className="truncate text-[9px] font-bold uppercase tracking-wider text-slate-500 sm:text-[10px]">
        {label}
      </p>

      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="text-lg font-bold text-[#00366c] sm:text-xl">
          {value}
        </span>

        {badge ? (
          <span
            className={`rounded-full px-1.5 py-0.5 text-[8px] font-bold sm:px-2 sm:text-[10px] ${
              critical
                ? "bg-red-50 text-red-600"
                : badge === "UNAVAILABLE"
                  ? "bg-slate-100 text-slate-500"
                  : "bg-emerald-50 text-emerald-600"
            }`}
          >
            {badge}
          </span>
        ) : change ? (
          <span
            className={`flex items-center text-[9px] font-bold sm:text-[10px] ${
              negative
                ? "text-red-600"
                : "text-emerald-600"
            }`}
          >
            {trend === "up" ? (
              <ArrowUpRight className="mr-0.5 h-3 w-3" />
            ) : (
              <ArrowDownRight className="mr-0.5 h-3 w-3" />
            )}
            {change}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function AlertCard({
  alert,
  onClick,
}: {
  alert: SystemAlert;
  onClick: () => void;
}) {
  const critical =
    alert.severity === "critical";

  const warning =
    alert.severity === "warning";

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-[#00366c]/40 hover:shadow-sm"
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
          critical
            ? "bg-red-50 text-red-600"
            : warning
              ? "bg-amber-50 text-amber-600"
              : "bg-slate-100 text-slate-500"
        }`}
      >
        <StatusIcon type={alert.icon} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-bold text-slate-800">
            {alert.title}
          </p>

          <span className="shrink-0 text-[9px] text-slate-400">
            {alert.time}
          </span>
        </div>

        <p className="mt-0.5 text-[10px] font-semibold text-[#00366c]">
          {alert.location}
        </p>

        <p className="mt-1 text-xs leading-5 text-slate-500">
          {alert.detail}
        </p>
      </div>
    </button>
  );
}

function MapPin({
  title,
  status,
  health,
  icon,
  critical,
  scheduled,
  onClick,
}: {
  title: string;
  status: string;
  health: string;
  icon: ReactNode;
  critical?: boolean;
  scheduled?: boolean;
  onClick?: () => void;
}) {
  const background = critical
    ? "bg-red-500"
    : scheduled
      ? "bg-[#ffc641] text-[#261a00]"
      : "bg-[#00366c]";

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative cursor-pointer"
      aria-label={`Open ${title}`}
    >
      {!critical && (
        <span
          className={`absolute -inset-1.5 rounded-full ${
            scheduled
              ? "bg-[#ffc641]/20"
              : "bg-[#00366c]/20"
          } animate-ping`}
        />
      )}

      <div
        className={`relative flex h-9 w-9 items-center justify-center rounded-full border-2 border-white ${background} text-white shadow-xl`}
      >
        {icon}
      </div>

      <div className="pointer-events-none absolute bottom-full left-1/2 mb-3 w-52 -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-3 opacity-0 shadow-xl transition group-hover:opacity-100">
        <p className="text-sm font-bold text-[#00366c]">
          {title}
        </p>

        <div className="mt-1 flex items-center justify-between">
          <span className="text-[10px] font-semibold text-slate-500">
            {status}
          </span>

          <span className="text-[10px] font-bold text-slate-700">
            {health}
          </span>
        </div>

        <div className="mt-2 h-1 overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full ${
              critical
                ? "w-[35%] bg-red-500"
                : scheduled
                  ? "w-[65%] bg-[#ffc641]"
                  : "w-[98%] bg-[#00366c]"
            }`}
          />
        </div>
      </div>
    </button>
  );
}

function MapToggle({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 transition ${
        active
          ? "bg-[#00366c] text-white"
          : "text-slate-500 hover:bg-slate-100 hover:text-[#00366c]"
      }`}
    >
      {icon}

      <span className="hidden text-[10px] font-bold sm:inline">
        {label}
      </span>
    </button>
  );
}

function LegendDot({
  label,
  className,
}: {
  label: string;
  className: string;
}) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className={`h-2 w-2 rounded-full ${className}`}
      />
      {label}
    </span>
  );
}

function MiniMetric({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#00366c]">
        {icon}
      </div>

      <div className="min-w-0">
        <p className="truncate text-[10px] font-semibold text-slate-500">
          {label}
        </p>

        <p className="text-sm font-bold text-slate-800">
          {value}
        </p>
      </div>
    </div>
  );
}

function InfoCard({
  title,
  icon,
  value,
  detail,
  onClick,
}: {
  title: string;
  icon: ReactNode;
  value: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-center justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
          {icon}
        </div>

        <ArrowUpRight className="h-4 w-4 text-slate-400" />
      </div>

      <p className="mt-4 text-xs font-semibold text-slate-500">
        {title}
      </p>

      <p className="mt-1 truncate text-xl font-bold text-[#00366c]">
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-500">
        {detail}
      </p>
    </button>
  );
}

function ResourceMetric({
  icon,
  label,
  value,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:shadow-md"
    >
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#00366c]">
        {icon}
      </div>

      <div className="min-w-0">
        <p className="truncate text-[10px] font-semibold text-slate-500">
          {label}
        </p>

        <p className="text-sm font-bold text-slate-800">
          {value}
        </p>
      </div>
    </button>
  );
}
