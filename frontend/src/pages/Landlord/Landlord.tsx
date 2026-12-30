import { useEffect, useMemo, useState } from "react";
import {
  Add,
  AccountBalanceWallet,
  Build,
  ChevronRight,
  Close,
  Dashboard,
  Description,
  Domain,
  Group,
  Home,
  LocationOn,
  Payments,
  Person,
  ReceiptLong,
  Search,
  TrendingUp,
  WarningAmber,
} from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import RentalApplications from "../../components/RentalApplications/RentalApplications";

interface PropertyImage {
  id?: string;
  image_url?: string;
  url?: string;
  is_primary?: boolean;
}

interface UserProfile {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  phone?: string;
  date_of_birth?: string;
  gender?: string;
  nationality?: string;
  state_of_origin?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  bio?: string;
  agency_name?: string;
  agency_address?: string;
  years_experience?: number;
  license_number?: string;
}

interface UserProfileResponse {
  success?: boolean;
  data?: UserProfile | { user?: UserProfile };
}

interface PropertyResponseItem {
  id?: string;
  property_id?: string;
  property_title?: string;
  title?: string;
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
  status?: string;
  availability_status?: string;
  view_count?: number;
  avg_rating?: number;
  images?: PropertyImage[];
  created_at?: string;
}

interface MyPropertiesResponse {
  success?: boolean;
  data?:
    | PropertyResponseItem[]
    | {
        success?: boolean;
        data?:
          | PropertyResponseItem[]
          | {
              data?: PropertyResponseItem[];
              meta?: {
                total?: number;
                page?: number;
                limit?: number;
                total_pages?: number;
              };
            };
      };
}

interface Transaction {
  id: string;
  reference?: string;
  amount: string | number;
  currency?: string;
  status?: string;
  type?: string;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    title?: string;
  };
  escrow?: Record<string, unknown>;
}

interface TransactionsResponse {
  success?: boolean;
  data?:
    | Transaction[]
    | Transaction
    | {
        data?: Transaction[];
        transactions?: Transaction[];
      };
}

interface LandlordRentalNegotiation {
  id: string;
  property_id?: string;
  tenant_id?: string;
  landlord_id?: string;
  status?: string;
  agreed_amount?: number;
  currency?: string;
  created_at?: string;
  updated_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    title?: string;
    address?: string;
    city?: string;
  };
  tenant?: {
    first_name?: string;
    last_name?: string;
    email?: string;
  };
}

interface LandlordNegotiationsResponse {
  success?: boolean;
  data?: LandlordRentalNegotiation[] | {
    data?: LandlordRentalNegotiation[];
  };
}

const unwrapLandlordNegotiations = (
  response: LandlordNegotiationsResponse | LandlordRentalNegotiation[],
): LandlordRentalNegotiation[] => {
  if (Array.isArray(response)) return response;

  const data = response?.data;
  if (Array.isArray(data)) return data;

  if (data && typeof data === "object" && Array.isArray(data.data)) {
    return data.data;
  }

  return [];
}

interface NormalizedProperty {
  id: string;
  property_title: string;
  property_type?: string;
  property_category?: string;
  status: string;
  availability_status: string;
  city: string;
  state?: string;
  address?: string;
  price: string | number;
  currency: string;
  is_verified: boolean;
  images?: PropertyImage[];
  created_at?: string;
  view_count?: number;
  avg_rating?: number;
  bedrooms?: number;
  bathrooms?: number;
}

const desktopNavigation = [
  { label: "Dashboard", icon: Dashboard, path: "/dashboard" },
  { label: "Properties", icon: Domain, path: "/properties" },
  { label: "Negotiation Requests", icon: Group, path: "/landlord/negotiations" },
  { label: "Investments", icon: TrendingUp, path: "/invest" },
  { label: "Transactions", icon: ReceiptLong, path: "/transactions" },
  { label: "Documents", icon: Description, path: "/documents" },
];

const mobileNavigation = [
  { label: "Home", icon: Home, path: "/dashboard" },
  { label: "Search", icon: Search, path: "/property-search-filters" },
  { label: "Wallet", icon: AccountBalanceWallet, path: "/wallet" },
  { label: "Negotiations", icon: Group, path: "/landlord/negotiations" },
  { label: "Profile", icon: Person, path: "/profile" },
];

const fallbackImage =
  "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=900&q=85";

const formatCurrency = (
  amount: number | string | undefined,
  currency = "NGN",
) => {
  const numericAmount = Number(amount ?? 0);

  if (!Number.isFinite(numericAmount)) return "—";

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: /^[A-Z]{3}$/.test(currency) ? currency : "NGN",
      maximumFractionDigits: 0,
    }).format(numericAmount);
  } catch {
    return new Intl.NumberFormat("en-NG", {
      style: "decimal",
      maximumFractionDigits: 0,
    }).format(numericAmount);
  }
};

const formatPropertyPrice = (
  amount: number | string | undefined,
  currency = "NGN",
) => formatCurrency(amount, currency);

const getPropertyImage = (property?: {
  images?: PropertyImage[];
}) => {
  const images = property?.images ?? [];
  const primaryImage = images.find((image) => image.is_primary);

  return (
    primaryImage?.image_url ||
    primaryImage?.url ||
    images[0]?.image_url ||
    images[0]?.url ||
    fallbackImage
  );
};

const getStatusLabel = (status?: string) => {
  if (!status) return "Unknown";

  return status
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const unwrapProfile = (
  response: UserProfileResponse | undefined,
): UserProfile | null => {
  if (!response?.data) return null;

  const data = response.data;

  if ("user" in data && data.user) {
    return data.user;
  }

  if ("id" in data) {
    return data as UserProfile;
  }

  return null;
};

const unwrapProperties = (
  response: MyPropertiesResponse | undefined,
): PropertyResponseItem[] => {
  const root = response?.data;

  if (Array.isArray(root)) return root;
  if (!root) return [];

  const firstLevel = root.data;

  if (Array.isArray(firstLevel)) return firstLevel;
  if (!firstLevel) return [];

  return firstLevel.data ?? [];
};

const unwrapTransactions = (
  response: TransactionsResponse | undefined,
): Transaction[] => {
  const root = response?.data;

  if (Array.isArray(root)) return root;
  if (!root) return [];

  if ("id" in root && typeof root.id === "string") {
    return [root as Transaction];
  }

  const nested = root as {
    data?: Transaction[];
    transactions?: Transaction[];
  };

  return nested.data ?? nested.transactions ?? [];
};

const normalizeProperty = (
  property: PropertyResponseItem,
): NormalizedProperty | null => {
  const id = property.id || property.property_id;

  if (!id) return null;

  const isVerified = Boolean(property.is_verified);
  const status =
    property.status ||
    (isVerified ? "approved" : "pending");

  return {
    id,
    property_title:
      property.property_title || property.title || "Untitled property",
    property_type: property.property_type,
    property_category: property.property_category,
    status,
    availability_status:
      property.availability_status || "unknown",
    city: property.city || property.state || "Location unavailable",
    state: property.state,
    address: property.address,
    price: property.price ?? 0,
    currency: property.currency || "NGN",
    is_verified: isVerified,
    images: property.images ?? [],
    created_at: property.created_at,
    view_count: property.view_count,
    avg_rating: property.avg_rating,
    bedrooms: property.bedrooms,
    bathrooms: property.bathrooms,
  };
};

interface LandlordDashboardSummary {
  total_properties: number;
  active_properties: number;
  pending_properties: number;
  total_tenants: number;
  active_tenants: number;
  total_revenue: number | string;
  pending_maintenance_tickets: number;
}

interface LandlordDashboardResponse {
  success?: boolean;
  data?: {
    role?: string;
    summary?: Partial<LandlordDashboardSummary>;
    recent_properties?: PropertyResponseItem[];
  };
}

interface LandlordNotification {
  id?: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
}

interface LandlordNotificationsResponse {
  success?: boolean;
  data?: LandlordNotification | LandlordNotification[] | null;
}

function Landlord() {
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [propertiesError, setPropertiesError] = useState("");
  const [transactionsError, setTransactionsError] = useState("");

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [myProperties, setMyProperties] = useState<NormalizedProperty[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [dashboardSummary, setDashboardSummary] =
    useState<Partial<LandlordDashboardSummary> | null>(null);
  const [dashboardRecentProperties, setDashboardRecentProperties] =
    useState<NormalizedProperty[]>([]);
  const [notifications, setNotifications] =
    useState<LandlordNotification[]>([]);
  const [notificationsError, setNotificationsError] = useState("");
  const [rentalNegotiations, setRentalNegotiations] =
    useState<LandlordRentalNegotiation[]>([]);



  const goTo = (path: string) => {
    setSidebarOpen(false);
    navigate(path);
  };

  useEffect(() => {
    let mounted = true;

    const loadDashboard = async () => {
      setLoading(true);
      setErrorMessage("");
      setProfileError("");
      setPropertiesError("");
      setTransactionsError("");

      const [profileResult, propertiesResult, transactionsResult] =
        await Promise.allSettled([
          api<UserProfileResponse>("/user/fetch-user"),
          api<MyPropertiesResponse>("/user/my-properties"),
          api<TransactionsResponse>("/user/my-transactions"),
        ]);

      if (!mounted) return;

      if (profileResult.status === "fulfilled") {
        setProfile(unwrapProfile(profileResult.value));
      } else {
        setProfileError(
          profileResult.reason instanceof Error
            ? profileResult.reason.message
            : "Unable to load your profile.",
        );
      }

      if (propertiesResult.status === "fulfilled") {
        const normalized = unwrapProperties(
          propertiesResult.value,
        )
          .map(normalizeProperty)
          .filter(
            (property): property is NormalizedProperty =>
              property !== null,
          );

        setMyProperties(normalized);
      } else {
        setPropertiesError(
          propertiesResult.reason instanceof Error
            ? propertiesResult.reason.message
            : "Unable to load your properties.",
        );
      }

      if (transactionsResult.status === "fulfilled") {
        setTransactions(
          unwrapTransactions(transactionsResult.value),
        );
      } else {
        setTransactionsError(
          transactionsResult.reason instanceof Error
            ? transactionsResult.reason.message
            : "Unable to load your transactions.",
        );
      }

      if (
        profileResult.status === "rejected" &&
        propertiesResult.status === "rejected" &&
        transactionsResult.status === "rejected"
      ) {
        setErrorMessage(
          "Your dashboard could not load. Please check your connection and sign-in status, then try again.",
        );
      }

      setLoading(false);
    };

    void loadDashboard();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    async function loadDashboardExtras() {
      const [dashboardResult, notificationsResult] = await Promise.allSettled([
        api<LandlordDashboardResponse>("/dashboard/landlord"),
        api<LandlordNotificationsResponse>("/user/my-notifications"),
      ]);

      if (!mounted) return;

      if (dashboardResult.status === "fulfilled") {
        const dashboard = dashboardResult.value?.data;

        if (dashboard?.summary) {
          setDashboardSummary(dashboard.summary);
        }

        const recent = Array.isArray(dashboard?.recent_properties)
          ? dashboard.recent_properties
          : [];

        setDashboardRecentProperties(
          recent
            .map((property) => normalizeProperty(property))
            .filter(
              (property): property is NormalizedProperty => property !== null,
            ),
        );
      }

      if (notificationsResult.status === "fulfilled") {
        const responseData = notificationsResult.value?.data;
        const items = Array.isArray(responseData)
          ? responseData
          : responseData && typeof responseData === "object"
            ? [responseData]
            : [];

        setNotifications(items);
        setNotificationsError("");
      } else {
        setNotificationsError("Notifications are temporarily unavailable.");
      }
    }

    void loadDashboardExtras();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadRentalNegotiations = async () => {
      try {
        const response = await api<LandlordNegotiationsResponse>(
          "/booking/my-negotiations",
        );

        if (mounted) {
          setRentalNegotiations(unwrapLandlordNegotiations(response));
        }
      } catch {
        // Negotiation loading must not interrupt the landlord dashboard.
        if (mounted) setRentalNegotiations([]);
      }
    };

    void loadRentalNegotiations();

    return () => {
      mounted = false;
    };
  }, []);

  const displayName = useMemo(() => {
    const firstName = profile?.first_name?.trim() || "";
    const lastName = profile?.last_name?.trim() || "";
    const fullName = `${firstName} ${lastName}`.trim();

    return fullName || "Landlord";
  }, [profile]);

  const propertySummary = useMemo(() => {
    const total = myProperties.length;

    const active = myProperties.filter((property) => {
      const status = property.status.toLowerCase();
      const availability = property.availability_status.toLowerCase();

      return (
        ["approved", "active", "published"].includes(status) &&
        !["unavailable", "rented", "sold", "inactive"].includes(
          availability,
        )
      );
    }).length;

    const pending = myProperties.filter((property) =>
      ["pending", "under_review", "under review"].includes(
        property.status.toLowerCase(),
      ),
    ).length;

    return { total, active, pending };
  }, [myProperties]);

  const latestProperty = myProperties[0] || dashboardRecentProperties[0];

  const latestPropertyImage = getPropertyImage(latestProperty);

  const latestPropertyPrice = latestProperty
    ? formatPropertyPrice(
        latestProperty.price,
        latestProperty.currency,
      )
    : "—";

  const recentTransactions = transactions.slice(0, 5);

  const totalRecentTransactionAmount = recentTransactions.reduce(
    (total, transaction) => {
      const amount = Number(transaction.amount ?? 0);
      return total + (Number.isFinite(amount) ? amount : 0);
    },
    0,
  );

  const transactionCount = transactions.length;

  const hasProfile = Boolean(profile);

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-[70] hidden w-[280px] flex-col border-r border-[#c2c6d2] bg-white px-4 py-6 xl:flex">
        <div className="mb-9 px-3">
          <button
            type="button"
            onClick={() => goTo("/dashboard")}
            className="text-2xl font-bold tracking-tight text-[#00366c]"
          >
            DomyHeritage
          </button>
        </div>

        <div className="mb-7 flex items-center gap-3 rounded-xl bg-[#f2f4f7] p-4">
          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-[#00366c]/20">
            <img
              src={
                profile?.avatar ||
                "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=120&q=80"
              }
              alt={displayName}
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0">
            <p className="truncate text-sm font-bold">
              {loading ? "Loading..." : displayName}
            </p>
            <p className="text-xs text-[#424751]">
              {profile?.is_verified ? "Verified Landlord" : "Landlord"}
            </p>
          </div>
        </div>

        <nav className="flex flex-1 flex-col gap-1.5">
          {desktopNavigation.map((item) => {
            const Icon = item.icon;
            const active = item.label === "Dashboard";

            return (
              <button
                key={item.label}
                type="button"
                onClick={() => goTo(item.path)}
                className={`flex items-center gap-4 rounded-lg p-4 text-left text-sm transition-colors ${
                  active
                    ? "bg-[#0b4d91] font-bold text-white"
                    : "text-[#424751] hover:bg-[#eceef1]"
                }`}
              >
                <Icon fontSize="small" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#c2c6d2] pt-4">
          <button
            type="button"
            onClick={() => goTo("/help")}
            className="flex w-full items-center gap-4 rounded-lg p-4 text-left text-sm text-[#424751] transition-colors hover:bg-[#eceef1]"
          >
            <Build fontSize="small" />
            <span>Support</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-[100] xl:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setSidebarOpen(false)}
            className="absolute inset-0 bg-black/40"
          />

          <aside className="relative flex h-full w-[285px] flex-col bg-white p-5 shadow-2xl">
            <div className="mb-8 flex items-center justify-between">
              <button
                type="button"
                onClick={() => goTo("/dashboard")}
                className="text-xl font-bold text-[#00366c]"
              >
                DomyHeritage
              </button>

              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setSidebarOpen(false)}
                className="rounded-full p-2 text-[#424751] hover:bg-[#f2f4f7]"
              >
                <Close />
              </button>
            </div>

            <div className="mb-6 flex items-center gap-3 rounded-xl bg-[#f2f4f7] p-3">
              <div className="h-11 w-11 overflow-hidden rounded-full">
                <img
                  src={
                    profile?.avatar ||
                    "https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=120&q=80"
                  }
                  alt={displayName}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="min-w-0">
                <p className="truncate text-sm font-bold">
                  {loading ? "Loading..." : displayName}
                </p>
                <p className="text-xs text-[#424751]">
                  {profile?.is_verified ? "Verified Landlord" : "Landlord"}
                </p>
              </div>
            </div>

            <nav className="flex flex-col gap-1.5">
              {desktopNavigation.map((item) => {
                const Icon = item.icon;
                const active = item.label === "Dashboard";

                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => goTo(item.path)}
                    className={`flex items-center gap-4 rounded-lg p-4 text-left ${
                      active
                        ? "bg-[#0b4d91] font-bold text-white"
                        : "text-[#424751] hover:bg-[#eceef1]"
                    }`}
                  >
                    <Icon fontSize="small" />
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => goTo("/help")}
              className="mt-4 flex items-center gap-4 rounded-lg p-4 text-left text-sm text-[#424751] hover:bg-[#eceef1]"
            >
              <Build fontSize="small" />
              Support
            </button>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="min-h-screen xl:pl-[280px]">
        <main className="mx-auto max-w-[1280px] px-5 py-7 pb-28 md:px-8 md:py-10 md:pb-12">
          {errorMessage && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-[#ba1a1a]/20 bg-[#ba1a1a]/5 p-4"
            >
              <p className="font-semibold text-[#ba1a1a]">
                Unable to load your dashboard
              </p>
              <p className="mt-1 text-sm leading-6 text-[#424751]">
                {errorMessage}
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-3 rounded-xl border border-[#00366c] px-4 py-2 text-sm font-semibold text-[#00366c] hover:bg-[#00366c]/5"
              >
                Try again
              </button>
            </div>
          )}

          {profileError && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-[#e2e8f0] bg-white p-3 text-sm text-[#424751]"
            >
              Profile information is temporarily unavailable.
              <span className="sr-only"> {profileError}</span>
            </div>
          )}

          {/* Page Header */}
          <section className="mb-9 flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="mb-1 text-xs font-bold tracking-[0.16em] text-[#00366c]">
                LANDLORD DASHBOARD
              </p>

              <h1 className="text-2xl font-bold tracking-tight text-[#191c1e] md:text-[32px]">
                Welcome back, {loading ? "..." : displayName}
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#424751] md:text-base">
                Monitor your property listings and transaction activity from
                one place.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => goTo("/create-property")}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91] active:scale-[0.98]"
              >
                <Add fontSize="small" />
                Add Property
              </button>

              <button
                type="button"
                onClick={() => goTo("/properties")}
                className="flex items-center justify-center gap-2 rounded-xl border-2 border-[#00366c] bg-white px-5 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-[#00366c]/5 active:scale-[0.98]"
              >
                <Group fontSize="small" />
                View Properties
              </button>
              <button
                type="button"
                onClick={() => goTo("/landlord/negotiation")}
                className="flex items-center justify-center gap-2 rounded-xl border-2 border-[#D4A017] bg-white px-5 py-3 text-sm font-semibold text-[#795900] transition hover:bg-[#fff8e6] active:scale-[0.98]"
              >
                <Group fontSize="small" />
                Negotiations
              </button>
            </div>
          </section>

          {/* Statistics based on documented API data */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-[20px] border border-[#e2e8f0] bg-white p-5 shadow-sm md:p-6 lg:col-span-8">
              <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-[#191c1e]">
                    Property Overview
                  </h2>
                  <p className="mt-1 text-sm text-[#424751]">
                    Listing statistics calculated from your properties API.
                  </p>
                </div>

                <Domain className="text-[#00366c]" />
              </div>

              <div className="flex min-h-[250px] flex-col justify-center rounded-2xl bg-[#f7f9fc] p-6">
                <p className="text-sm text-[#424751]">Total Properties</p>

                <p className="mt-2 text-4xl font-bold text-[#00366c]">
                  {loading ? "Loading..." : (dashboardSummary?.total_properties ?? propertySummary.total)}
                </p>

                <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[#424751]">
                      Active properties
                    </p>
                    <p className="mt-1 text-lg font-semibold">
                      {loading
                        ? "—"
                        : (dashboardSummary?.active_properties ??
                          propertySummary.active)}
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs text-[#424751]">
                      Pending properties
                    </p>
                    <p className="mt-1 text-lg font-semibold">
                      {loading
                        ? "—"
                        : (dashboardSummary?.pending_properties ??
                          propertySummary.pending)}
                    </p>
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs text-[#424751]">Transactions</p>
                    <p className="mt-1 text-lg font-semibold">
                      {loading ? "—" : transactionCount}
                    </p>
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="min-w-0 rounded-xl border border-[#e2e8f0] bg-white p-3">
                    <p className="text-xs text-[#424751]">Total Tenants</p>
                    <p className="mt-1 text-lg font-semibold">
                      {dashboardSummary?.total_tenants ?? "—"}
                    </p>
                  </div>

                  <div className="min-w-0 rounded-xl border border-[#e2e8f0] bg-white p-3">
                    <p className="text-xs text-[#424751]">Active Tenants</p>
                    <p className="mt-1 text-lg font-semibold">
                      {dashboardSummary?.active_tenants ?? "—"}
                    </p>
                  </div>

                  <div className="min-w-0 rounded-xl border border-[#e2e8f0] bg-white p-3">
                    <p className="text-xs text-[#424751]">Total Revenue</p>
                    <p className="mt-1 break-words text-sm font-semibold">
                      {dashboardSummary?.total_revenue != null
                        ? formatCurrency(
                            dashboardSummary.total_revenue,
                            "NGN",
                          )
                        : "—"}
                    </p>
                  </div>

                  <div className="min-w-0 rounded-xl border border-[#e2e8f0] bg-white p-3">
                    <p className="text-xs text-[#424751]">
                      Pending Maintenance
                    </p>
                    <p className="mt-1 text-lg font-semibold">
                      {dashboardSummary?.pending_maintenance_tickets ?? "—"}
                    </p>
                  </div>
                </div>

                {propertiesError && (
                  <p className="mt-4 text-xs text-[#ba1a1a]">
                    Property statistics could not be loaded.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-6 lg:col-span-4">
              <div className="flex items-center gap-4 rounded-[20px] border border-[#e2e8f0] bg-white p-5 shadow-sm">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#00366c]/5 text-[#00366c]">
                  <Domain />
                </div>

                <div>
                  <p className="text-xs text-[#424751]">Verified Properties</p>
                  <p className="mt-1 text-2xl font-semibold">
                    {loading
                      ? "..."
                      : myProperties.filter((property) => property.is_verified)
                          .length}
                  </p>
                </div>
              </div>

              <div className="rounded-[20px] border border-[#e2e8f0] bg-white p-5 shadow-sm">
                <div className="mb-2 flex items-start justify-between">
                  <p className="text-xs text-[#424751]">Property Availability</p>
                  <span className="text-sm font-bold text-[#795900]">
                    {propertySummary.total > 0
                      ? Math.round(
                          (myProperties.filter(
                            (property) =>
                              property.availability_status.toLowerCase() ===
                              "available",
                          ).length /
                            propertySummary.total) *
                            100,
                        )
                      : 0}
                    %
                  </span>
                </div>

                <p className="mb-4 text-2xl font-semibold">
                  {loading
                    ? "..."
                    : myProperties.filter(
                        (property) =>
                          property.availability_status.toLowerCase() ===
                          "available",
                      ).length + " available"}
                </p>

                <div className="h-2 overflow-hidden rounded-full bg-[#e0e3e6]">
                  <div
                    className="h-full rounded-full bg-[#795900] transition-all"
                    style={{
                      width: `${
                        propertySummary.total > 0
                          ? (myProperties.filter(
                              (property) =>
                                property.availability_status.toLowerCase() ===
                                "available",
                            ).length /
                              propertySummary.total) *
                            100
                          : 0
                      }%`,
                    }}
                  />
                </div>

                <p className="mt-2 text-xs text-[#424751]">
                  Based on your loaded property listings
                </p>
              </div>

              <div className="rounded-[20px] border border-[#f6be39]/30 bg-[#ffc641]/10 p-5 shadow-sm">
                <div className="mb-2 flex items-center gap-3 text-[#795900]">
                  <WarningAmber />
                  <p className="text-xs font-bold uppercase tracking-wide">
                    Account Status
                  </p>
                </div>

                <p className="text-2xl font-semibold">
                  {loading
                    ? "..."
                    : getStatusLabel(profile?.status)}
                </p>

                <p className="mt-1 text-xs text-[#424751]">
                  {profile?.is_verified
                    ? "Your account is marked as verified."
                    : "Account verification has not been confirmed."}
                </p>
              </div>
            </div>
          </section>

          {/* Properties + Transactions */}
          <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="overflow-hidden rounded-[20px] border border-[#e2e8f0] bg-white shadow-sm lg:col-span-7">
              <div className="flex items-center justify-between border-b border-[#e2e8f0] p-5 md:p-6">
                <div>
                  <h2 className="text-xl font-semibold">Recent Properties</h2>
                  <p className="mt-1 text-xs text-[#424751]">
                    Your property listings returned by the API.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => goTo("/properties")}
                  className="text-sm font-semibold text-[#00366c] hover:underline"
                >
                  View all
                </button>
              </div>

              {loading ? (
                <div className="p-8 text-center text-sm text-[#424751]">
                  Loading properties...
                </div>
              ) : propertiesError ? (
                <div className="p-8 text-center">
                  <Domain className="text-[#737782]" />
                  <p className="mt-3 text-sm font-semibold">
                    Unable to load properties
                  </p>
                  <p className="mt-1 text-xs text-[#424751]">
                    {propertiesError}
                  </p>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="mt-4 rounded-xl border border-[#00366c] px-4 py-2 text-sm font-semibold text-[#00366c]"
                  >
                    Try again
                  </button>
                </div>
              ) : myProperties.length === 0 ? (
                <div className="p-8 text-center">
                  <Domain className="text-[#737782]" />
                  <p className="mt-3 text-sm font-semibold">
                    No properties found
                  </p>
                  <p className="mt-1 text-xs text-[#424751]">
                    Add your first property to see it here.
                  </p>
                  <button
                    type="button"
                    onClick={() => goTo("/create-property")}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    <Add fontSize="small" />
                    Add Property
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#e2e8f0]">
                  {myProperties.slice(0, 4).map((property) => (
                    <button
                      key={property.id}
                      type="button"
                      onClick={() =>
                        goTo(`/property-details/${property.id}`)
                      }
                      className="group flex w-full items-center gap-4 p-4 text-left transition hover:bg-[#f2f4f7]"
                    >
                      <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl">
                        <img
                          src={getPropertyImage(property)}
                          alt={property.property_title}
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-bold">
                          {property.property_title}
                        </h3>

                        <p className="mt-1 flex items-center gap-1 text-xs text-[#424751]">
                          <LocationOn sx={{ fontSize: 15 }} />
                          {property.city}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#00366c]/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-[#00366c]">
                            {getStatusLabel(property.status)}
                          </span>

                          <span className="rounded-full bg-[#e0e3e6] px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-[#424751]">
                            {getStatusLabel(property.availability_status)}
                          </span>
                        </div>
                      </div>

                      <div className="hidden text-right sm:block">
                        <p className="text-xs text-[#424751]">Price</p>
                        <p className="mt-1 text-sm font-bold text-[#00366c]">
                          {formatPropertyPrice(
                            property.price,
                            property.currency,
                          )}
                        </p>
                      </div>

                      <ChevronRight className="shrink-0 text-[#737782] transition group-hover:text-[#00366c]" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Transactions */}
            <div className="overflow-hidden rounded-[20px] border border-[#e2e8f0] bg-white shadow-sm lg:col-span-5">
              <div className="flex items-center justify-between border-b border-[#e2e8f0] p-5 md:p-6">
                <div>
                  <h2 className="text-xl font-semibold">Recent Transactions</h2>
                  <p className="mt-1 text-xs text-[#424751]">
                    Your latest transaction activity.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => goTo("/transactions")}
                  className="text-sm font-semibold text-[#00366c] hover:underline"
                >
                  View all
                </button>
              </div>

              <div className="p-5">
                {loading ? (
                  <div className="py-8 text-center text-sm text-[#424751]">
                    Loading transactions...
                  </div>
                ) : transactionsError ? (
                  <div className="py-8 text-center">
                    <ReceiptLong className="text-[#737782]" />
                    <p className="mt-3 text-sm font-semibold">
                      Unable to load transactions
                    </p>
                    <p className="mt-1 text-xs text-[#424751]">
                      {transactionsError}
                    </p>
                  </div>
                ) : recentTransactions.length === 0 ? (
                  <div className="py-8 text-center">
                    <ReceiptLong className="text-[#737782]" />
                    <p className="mt-3 text-sm font-semibold">
                      No transactions found
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">
                      {recentTransactions.map((transaction) => (
                        <button
                          key={transaction.id}
                          type="button"
                          onClick={() =>
                            goTo(`/transactions/${transaction.id}`)
                          }
                          className="flex w-full items-center gap-3 rounded-xl bg-[#f7f9fc] p-3 text-left transition hover:bg-[#eceef1]"
                        >
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#00366c]/5 text-[#00366c]">
                            <ReceiptLong fontSize="small" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">
                              {transaction.reference ||
                                transaction.type ||
                                "Transaction"}
                            </p>

                            <p className="mt-1 text-xs text-[#424751]">
                              {getStatusLabel(transaction.status)}
                            </p>

                            {transaction.created_at && (
                              <p className="mt-1 text-[10px] text-[#737782]">
                                {new Date(
                                  transaction.created_at,
                                ).toLocaleDateString("en-NG")}
                              </p>
                            )}
                          </div>

                          <p className="shrink-0 text-sm font-bold text-[#00366c]">
                            {formatCurrency(
                              transaction.amount,
                              transaction.currency || "NGN",
                            )}
                          </p>
                        </button>
                      ))}
                    </div>

                    <div className="mt-5 border-t border-[#e2e8f0] pt-4">
                      <p className="text-xs text-[#424751]">
                        Total value of displayed transactions
                      </p>
                      <p className="mt-1 text-lg font-bold">
                        {formatCurrency(totalRecentTransactionAmount)}
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* Landlord Notifications */}
          <section className="mt-6 overflow-hidden rounded-[20px] border border-[#e2e8f0] bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-[#e2e8f0] p-5">
              <div>
                <h2 className="text-xl font-semibold text-[#191c1e]">Notifications</h2>
                <p className="mt-1 text-sm text-[#424751]">
                  Updates and alerts for your landlord account.
                </p>
              </div>
              <span className="rounded-full bg-[#00366c]/10 px-3 py-1 text-xs font-bold text-[#00366c]">
                {notifications.filter((item) => item.is_read === false).length} unread
              </span>
            </div>
            <div className="divide-y divide-[#e2e8f0]">
              {notificationsError ? (
                <p className="p-5 text-sm text-[#424751]">{notificationsError}</p>
              ) : notifications.length === 0 ? (
                <p className="p-5 text-sm text-[#424751]">No notifications to display.</p>
              ) : (
                notifications.slice(0, 5).map((notification, index) => (
                  <div
                    key={notification.id || `${notification.created_at || "notification"}-${index}`}
                    className={`p-4 ${notification.is_read === false ? "bg-[#00366c]/[0.035]" : "bg-white"}`}
                  >
                    <div className="flex items-start gap-3">
                      <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${notification.is_read === false ? "bg-[#00366c]" : "bg-[#c2c6d2]"}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#191c1e]">
                          {notification.title || "Notification"}
                        </p>
                        {notification.message && (
                          <p className="mt-1 text-sm leading-6 text-[#424751]">
                            {notification.message}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#737782]">
                          {notification.type && (
                            <span className="rounded-full bg-[#f2f4f7] px-2 py-1">
                              {notification.type.replace(/_/g, " ")}
                            </span>
                          )}
                          {notification.created_at && (
                            <span>
                              {Number.isNaN(Date.parse(notification.created_at))
                                ? notification.created_at
                                : new Date(notification.created_at).toLocaleString("en-NG")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

                    {rentalNegotiations.length > 0 && (
            <section className="mt-6 overflow-hidden rounded-[20px] border border-[#d8c28a] bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eee4c9] p-5">
                <div>
                  <h2 className="text-xl font-semibold text-[#00366c]">
                    Rental Proposals
                  </h2>
                  <p className="mt-1 text-sm text-[#424751]">
                    Tenants who have started rental negotiations. These are not approved applications or active leases.
                  </p>
                </div>
                <span className="rounded-full bg-[#fff4d6] px-3 py-1 text-xs font-semibold text-[#795900]">
                  {rentalNegotiations.length} {rentalNegotiations.length === 1 ? "proposal" : "proposals"}
                </span>
              </div>

              <div className="divide-y divide-[#e2e8f0]">
                {rentalNegotiations.map((negotiation) => {
                  const propertyId =
                    negotiation.property_id || negotiation.property?.id || "";
                  const tenantName = [
                    negotiation.tenant?.first_name,
                    negotiation.tenant?.last_name,
                  ].filter(Boolean).join(" ") || negotiation.tenant?.email || "Tenant";
                  const propertyName =
                    negotiation.property?.property_title ||
                    negotiation.property?.title ||
                    "Property negotiation";
                  const status = (negotiation.status || "open").toLowerCase();
                  const statusLabel =
                    status === "agreed"
                      ? "Terms agreed — tenancy not confirmed"
                      : status === "closed"
                        ? "Negotiation closed"
                        : "Negotiation in progress";

                  return (
                    <div
                      key={negotiation.id}
                      className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#191c1e]">
                          {propertyName}
                        </p>
                        <p className="mt-1 text-sm text-[#424751]">
                          Proposal from {tenantName}
                        </p>
                        <span className="mt-2 inline-flex rounded-full bg-[#fff4d6] px-3 py-1 text-xs font-semibold text-[#795900]">
                          {statusLabel}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          goTo(
                            `/negotiation-details?propertyId=${encodeURIComponent(propertyId)}&negotiationId=${encodeURIComponent(negotiation.id)}`,
                          )
                        }
                        className="shrink-0 rounded-lg bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                      >
                        Review Proposal
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <RentalApplications role="landlord" />

          {/* Property Spotlight */}
          <section className="mt-6">
            <div className="group overflow-hidden rounded-[20px] border border-[#e2e8f0] bg-white shadow-sm">
              <div className="grid grid-cols-1 md:grid-cols-5">
                <div className="relative h-56 overflow-hidden md:col-span-2 md:h-full">
                  <img
                    src={latestPropertyImage}
                    alt={latestProperty?.property_title || "Property"}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />

                  {latestProperty && (
                    <div className="absolute left-4 top-4">
                      <span className="rounded-full bg-[#795900] px-3 py-1.5 text-[10px] font-bold tracking-wide text-white">
                        PROPERTY
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-5 md:col-span-3 md:p-7">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#00366c]">
                    Property Spotlight
                  </p>

                  <h2 className="mt-2 text-2xl font-semibold">
                    {latestProperty?.property_title || "No property available"}
                  </h2>

                  {latestProperty ? (
                    <>
                      <p className="mt-2 flex items-center gap-1 text-sm text-[#424751]">
                        <LocationOn sx={{ fontSize: 18 }} />
                        {latestProperty.city}
                      </p>

                      <div className="mt-5 grid grid-cols-2 gap-4">
                        <div className="rounded-xl bg-[#f2f4f7] p-3">
                          <p className="text-xs text-[#424751]">Price</p>
                          <p className="mt-1 text-sm font-bold text-[#00366c]">
                            {latestPropertyPrice}
                          </p>
                        </div>

                        <div className="rounded-xl bg-[#f2f4f7] p-3">
                          <p className="text-xs text-[#424751]">Availability</p>
                          <p className="mt-1 text-sm font-bold text-[#795900]">
                            {getStatusLabel(
                              latestProperty.availability_status,
                            )}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          goTo(`/property-details/${latestProperty.id}`)
                        }
                        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-[#c2c6d2] px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-[#00366c]/5"
                      >
                        View Property
                        <ChevronRight fontSize="small" />
                      </button>
                    </>
                  ) : (
                    <div>
                      <p className="mt-3 text-sm text-[#424751]">
                        Your property information will appear here once the
                        API returns a property.
                      </p>

                      <button
                        type="button"
                        onClick={() => goTo("/create-property")}
                        className="mt-4 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                      >
                        Add your first property
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Quick status strip */}
          <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="flex items-center gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4">
              <div className="rounded-xl bg-[#00366c]/5 p-2 text-[#00366c]">
                <Payments fontSize="small" />
              </div>

              <div>
                <p className="text-xs text-[#424751]">
                  Transaction activity
                </p>
                <p className="font-semibold">
                  {loading ? "Loading..." : `${transactionCount} transactions`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4">
              <div className="rounded-xl bg-[#795900]/10 p-2 text-[#795900]">
                <Group fontSize="small" />
              </div>

              <div>
                <p className="text-xs text-[#424751]">Profile</p>
                <p className="font-semibold">
                  {loading
                    ? "Loading..."
                    : hasProfile
                      ? getStatusLabel(profile?.status)
                      : "Unavailable"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-[#e2e8f0] bg-white p-4">
              <div className="rounded-xl bg-[#ba1a1a]/10 p-2 text-[#ba1a1a]">
                <WarningAmber fontSize="small" />
              </div>

              <div>
                <p className="text-xs text-[#424751]">Needs attention</p>
                <p className="font-semibold">
                  {propertySummary.pending} pending properties
                </p>
              </div>
            </div>
          </section>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-[80] border-t border-[#c2c6d2] bg-white/95 px-2 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] backdrop-blur-lg xl:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around">
          {mobileNavigation.map((item) => {
            const Icon = item.icon;
            const active = item.label === "Home";

            return (
              <button
                key={item.label}
                type="button"
                onClick={() => goTo(item.path)}
                className={`flex min-w-[68px] flex-col items-center justify-center gap-1 rounded-xl px-3 py-1.5 transition ${
                  active
                    ? "bg-[#00366c]/10 text-[#00366c]"
                    : "text-[#424751] hover:bg-[#f2f4f7]"
                }`}
              >
                <Icon
                  sx={{
                    fontSize: 21,
                    fontVariationSettings: active
                      ? "'FILL' 1"
                      : "'FILL' 0",
                  }}
                />

                <span
                  className={`text-[10px] ${
                    active ? "font-bold" : "font-medium"
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default Landlord;
