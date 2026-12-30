import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import RentalApplications from "../../components/RentalApplications/RentalApplications";

type TenantProfile = {
  id: string;
  monthly_rent: string | number;
  lease_start: string;
  lease_end: string;
  is_active: boolean;
  property?: {
    property_title?: string;
    address?: string;
    city?: string;
  } | null;
};

type TenantSummary = {
  total_rent_payments: number;
  pending_rent_payments: number;
  total_maintenance_tickets: number;
  lease_documents: number;
};

type MaintenanceTicket = {
  id?: string;
  issue_title?: string;
  issue_description?: string;
  title?: string;
  description?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
};

type LeaseDocument = {
  id: string;
  document_name: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
  property?: {
    property_title?: string;
    city?: string;
    state?: string;
  };
};

type Viewing = {
  id: string;
  scheduled_date: string;
  status: string;
  notes?: string;
  property?: {
    id?: string;
    property_title?: string;
    address?: string;
    city?: string;
  };
};

type TenantDashboardResponse = {
  success?: boolean;
  data?: {
    role?: string;
    tenant_profile?: TenantProfile | null;
    summary?: TenantSummary;
    recent_maintenance_tickets?: MaintenanceTicket[];
    lease_documents?: LeaseDocument[];
    upcoming_viewings?: Viewing[];
  };
};

type DocumentsResponse = {
  success?: boolean;
  data?: {
    data?: LeaseDocument[];
    total?: number;
  };
};

type ViewingsResponse = Viewing[];

interface RentalNegotiation {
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
}

interface RentalNegotiationsResponse {
  success?: boolean;
  data?: RentalNegotiation[] | { data?: RentalNegotiation[] };
}

const unwrapRentalNegotiations = (
  response: RentalNegotiationsResponse | RentalNegotiation[],
): RentalNegotiation[] => {
  if (Array.isArray(response)) return response;

  const data = response?.data;
  if (Array.isArray(data)) return data;

  if (data && typeof data === "object" && Array.isArray(data.data)) {
    return data.data;
  }

  return [];
};

const formatCurrency = (value: string | number | undefined) => {
  const amount = Number(value ?? 0);

  if (Number.isNaN(amount)) {
    return "₦0.00";
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

const formatDate = (
  value: string | undefined,
  fallback = "Not available",
) => {
  if (!value) {
    return fallback;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatDateTime = (
  value: string | undefined,
  fallback = "Not scheduled",
) => {
  if (!value) {
    return fallback;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
};

const formatStatus = (value: string | undefined) => {
  if (!value) {
    return "Unknown";
  }

  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};


function unwrapCollection<T>(value: unknown): T[] {
  if (Array.isArray(value)) {
    return value as T[];
  }

  if (!value || typeof value !== "object") {
    return [];
  }

  const record = value as Record<string, unknown>;

  for (const key of ["data", "items", "results", "documents", "viewings"]) {
    if (record[key] !== undefined && record[key] !== value) {
      const result = unwrapCollection<T>(record[key]);
      if (result.length > 0 || Array.isArray(record[key])) {
        return result;
      }
    }
  }

  return [];
}

const TenantDashboard = () => {
  const navigate = useNavigate();

  const [dashboard, setDashboard] =
    useState<TenantDashboardResponse["data"] | null>(null);

  const [documents, setDocuments] = useState<LeaseDocument[]>([]);
  const [viewings, setViewings] = useState<Viewing[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showMenu, setShowMenu] = useState(false);
  const [rentalNegotiations, setRentalNegotiations] = useState<RentalNegotiation[]>([]);


  useEffect(() => {
    let mounted = true;

    const loadTenantDashboard = async () => {
      setLoading(true);
      setError("");

      try {
        const [dashboardResponse, documentsResponse, viewingsResponse] =
          await Promise.allSettled([
            api<TenantDashboardResponse>("/dashboard/tenant"),
            api<DocumentsResponse>("/document-vault/my-documents"),
            api<ViewingsResponse>("/viewing/my-viewings"),
          ]);

        if (!mounted) {
          return;
        }

        if (dashboardResponse.status === "fulfilled") {
          setDashboard(dashboardResponse.value?.data ?? null);

          /*
           * The tenant dashboard already supplies these collections.
           * Keep them as the primary source when available.
           */
          setDocuments(unwrapCollection<LeaseDocument>(dashboardResponse.value?.data?.lease_documents ?? []));

          setViewings(unwrapCollection<Viewing>(dashboardResponse.value?.data?.upcoming_viewings ?? []));
        } else {
          throw dashboardResponse.reason;
        }

        /*
         * The dedicated endpoints are also used so the dashboard
         * remains compatible if the dashboard endpoint does not return
         * the full document/viewing collections.
         */
        if (documentsResponse.status === "fulfilled") {
          const dedicatedDocuments = unwrapCollection<LeaseDocument>(
            documentsResponse.value,
          );

          if (dedicatedDocuments.length > 0) {
            setDocuments(dedicatedDocuments);
          }
        }

        if (viewingsResponse.status === "fulfilled") {
          const dedicatedViewings = unwrapCollection<Viewing>(
            viewingsResponse.value,
          );

          if (dedicatedViewings.length > 0) {
            setViewings(dedicatedViewings);
          }
        }
      } catch (requestError) {
        if (!mounted) {
          return;
        }

        const message =
          requestError instanceof Error
            ? requestError.message
            : "Unable to load the tenant dashboard.";

        setError(message);
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    void loadTenantDashboard();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    const loadRentalNegotiations = async () => {
      try {
        const response = await api<RentalNegotiationsResponse>(
          "/booking/my-negotiations",
        );

        if (mounted) {
          setRentalNegotiations(unwrapRentalNegotiations(response));
        }
      } catch {
        // Negotiation loading must not interrupt the tenant dashboard.
        if (mounted) setRentalNegotiations([]);
      }
    };

    void loadRentalNegotiations();

    return () => {
      mounted = false;
    };
  }, []);

  const tenantProfile = dashboard?.tenant_profile;
  const summary = dashboard?.summary;

  const maintenanceItems =
    dashboard?.recent_maintenance_tickets ?? [];

  const displayDocuments = useMemo(() => {
    if (documents.length > 0) {
      return documents;
    }

    return dashboard?.lease_documents ?? [];
  }, [documents, dashboard?.lease_documents]);

  const displayViewings = useMemo(() => {
    if (viewings.length > 0) {
      return viewings;
    }

    return dashboard?.upcoming_viewings ?? [];
  }, [viewings, dashboard?.upcoming_viewings]);

  const propertyTitle =
    tenantProfile?.property?.property_title ||
    "Property details unavailable";

  const propertyLocation = [
    tenantProfile?.property?.address,
    tenantProfile?.property?.city,
  ]
    .filter(Boolean)
    .join(", ");

  const handlePayRent = () => {
    document
      .getElementById("rental-applications")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleViewDocuments = () => {
    document
      .getElementById("lease-documents")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] pb-28 text-[#191c1e]">
      {/* Header */}
      <header className="sticky top-0 z-50 relative flex w-full items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/90 px-5 py-2 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setShowMenu((open) => !open)}
            aria-expanded={showMenu}
            aria-controls="tenant-dashboard-menu"
            className="material-symbols-outlined rounded-full p-2 text-[#00366c] transition-colors hover:bg-[#e6e8eb]"
          >
            menu
          </button>

          <button
            type="button"
            onClick={() => navigate("/tenant-dashboard")}
            className="text-xl font-bold tracking-tight text-[#00366c]"
          >
            DomyHeritage
          </button>
        </div>

        {showMenu && (
          <nav
            id="tenant-dashboard-menu"
            aria-label="Tenant dashboard navigation"
            className="absolute left-5 top-full z-[60] mt-2 w-60 rounded-2xl border border-[#c2c6d2] bg-white p-2 shadow-xl"
          >
            {[
              { label: "Tenant Dashboard", path: "/tenant-dashboard" },
              { label: "Explore Properties", path: "/property-search-filters" },
              { label: "My Wallet", path: "/wallet" },
              { label: "My Documents", path: "/media-documents" },
              { label: "My Profile", path: "/profile" },
              { label: "Notifications", path: "/notifications" },
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  navigate(item.path);
                }}
                className="block w-full rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#00366c] transition-colors hover:bg-[#e7f0ff]"
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}

        <button
          type="button"
          aria-label="Notifications"
          onClick={() => navigate("/notifications")}
          className="material-symbols-outlined rounded-full p-2 text-[#00366c] transition-colors hover:bg-[#e6e8eb]"
        >
          notifications
        </button>
      </header>

      <main className="mx-auto max-w-[1280px] px-5 pt-6">
        {/* Loading */}
        {loading && (
          <div className="mb-6 rounded-2xl border border-[#c2c6d2] bg-white p-5 text-sm text-[#424751]">
            Loading your tenant dashboard...
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-[#ffb4ab] bg-[#ffdad6] p-5 text-sm text-[#93000a]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold">
                  Unable to load tenant dashboard
                </p>
                <p className="mt-1">{error}</p>
              </div>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="shrink-0 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#93000a]"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        {/* Welcome */}
        <section className="mb-10">
          <h1 className="text-2xl font-bold leading-8 tracking-tight text-[#00366c] sm:text-3xl">
            Welcome home
          </h1>

          <p className="mt-1 text-base leading-6 text-[#424751]">
            {propertyTitle}
            {propertyLocation ? ` • ${propertyLocation}` : ""}
          </p>

          {tenantProfile?.is_active === false && (
            <span className="mt-3 inline-flex rounded-full bg-[#ffdad6] px-3 py-1 text-xs font-semibold text-[#93000a]">
              Lease inactive
            </span>
          )}
        </section>

        {/* Main Bento Grid */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* Rent Due */}
          <section className="relative overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white p-6 shadow-sm transition-shadow hover:shadow-md md:col-span-8">
            <div className="pointer-events-none absolute right-0 top-0 p-4 opacity-[0.07]">
              <span className="material-symbols-outlined text-[120px] text-[#00366c]">
                payments
              </span>
            </div>

            <div className="relative z-10">
              <span className="mb-4 inline-block rounded-full bg-[#ffdad6] px-3 py-1 text-xs font-medium leading-4 text-[#93000a]">
                Monthly Rent
              </span>

              <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
                <div>
                  <p className="text-sm font-semibold leading-5 tracking-wide text-[#424751]">
                    Monthly Total
                  </p>

                  <h2 className="mt-1 text-4xl font-bold leading-tight tracking-tight text-[#00366c]">
                    {formatCurrency(tenantProfile?.monthly_rent)}
                  </h2>

                  <p className="mt-1 text-base leading-6 text-[#424751]">
                    Lease:{" "}
                    {formatDate(tenantProfile?.lease_start)}{" "}
                    –{" "}
                    {formatDate(tenantProfile?.lease_end)}
                  </p>

                  {summary && (
                    <p className="mt-2 text-sm text-[#424751]">
                      {summary.pending_rent_payments} pending rent{" "}
                      {summary.pending_rent_payments === 1
                        ? "payment"
                        : "payments"}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handlePayRent}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-[#0b4d91] active:scale-[0.98]"
                >View Rent Applications<span className="material-symbols-outlined text-[20px]">
                    arrow_forward
                  </span>
                </button>
              </div>
            </div>
          </section>

          {rentalNegotiations.length > 0 && (
            <section className="rounded-[20px] border border-[#d8c28a] bg-white p-6 shadow-sm md:col-span-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-[#00366c]">
                    Rental Proposals
                  </h2>
                  <p className="mt-1 text-sm text-[#424751]">
                    These are negotiation proposals, not confirmed tenancies or rent payments.
                  </p>
                </div>
                <span className="rounded-full bg-[#fff4d6] px-3 py-1 text-xs font-semibold text-[#795900]">
                  {rentalNegotiations.length} {rentalNegotiations.length === 1 ? "proposal" : "proposals"}
                </span>
              </div>

              <div className="space-y-3">
                {rentalNegotiations.map((negotiation) => {
                  const propertyId =
                    negotiation.property_id || negotiation.property?.id || "";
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
                      className="flex flex-col justify-between gap-3 rounded-xl border border-[#e2e8f0] bg-[#f7f9fc] p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#191c1e]">
                          {propertyName}
                        </p>
                        <p className="mt-1 text-sm text-[#424751]">
                          {negotiation.property?.address || negotiation.property?.city || "Property details"}
                        </p>
                        <span className="mt-2 inline-flex rounded-full bg-[#fff4d6] px-3 py-1 text-xs font-semibold text-[#795900]">
                          {statusLabel}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            `/negotiation-details?propertyId=${encodeURIComponent(propertyId)}&negotiationId=${encodeURIComponent(negotiation.id)}`,
                          )
                        }
                        className="shrink-0 rounded-lg border border-[#00366c] px-4 py-2 text-sm font-semibold text-[#00366c] transition hover:bg-[#00366c]/5"
                      >
                        View Proposal
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Lease Details */}
          <section className="flex flex-col justify-between rounded-[20px] border border-[#c2c6d2] bg-white p-6 md:col-span-4">
            <div>
              <div className="mb-6 flex items-start justify-between">
                <h2 className="text-xl font-semibold leading-8 text-[#00366c]">
                  Lease Details
                </h2>

                <span className="material-symbols-outlined text-[#737782]">
                  description
                </span>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between gap-4 border-b border-[#c2c6d2] pb-2">
                  <span className="text-sm text-[#424751]">
                    Start Date
                  </span>

                  <span className="text-right text-sm font-semibold">
                    {formatDate(tenantProfile?.lease_start)}
                  </span>
                </div>

                <div className="flex justify-between gap-4 border-b border-[#c2c6d2] pb-2">
                  <span className="text-sm text-[#424751]">
                    End Date
                  </span>

                  <span className="text-right text-sm font-semibold">
                    {formatDate(tenantProfile?.lease_end)}
                  </span>
                </div>

                <div className="flex justify-between gap-4">
                  <span className="text-sm text-[#424751]">
                    Lease Status
                  </span>

                  <span
                    className={`text-sm font-semibold ${
                      tenantProfile?.is_active
                        ? "text-[#18794e]"
                        : "text-[#93000a]"
                    }`}
                  >
                    {tenantProfile?.is_active ? "Active" : "Inactive"}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleViewDocuments}
              className="mt-6 flex items-center gap-1 text-left text-sm font-semibold text-[#00366c] hover:underline"
            >
              View Lease Documents
              <span className="material-symbols-outlined text-sm">
                open_in_new
              </span>
            </button>
          </section>

                    <div
                      id="rental-applications"
                      className="scroll-mt-24 md:col-span-12"
                    >
                      <RentalApplications role="tenant" />
                    </div>

          {/* Tenant Summary */}
          <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-6 md:col-span-5">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-xl font-semibold leading-8 text-[#00366c]">
                Tenant Summary
              </h2>

              <span className="material-symbols-outlined text-[#737782]">
                analytics
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#f2f4f7] p-4">
                <span className="material-symbols-outlined text-[#00366c]">
                  payments
                </span>

                <p className="mt-3 text-2xl font-bold text-[#00366c]">
                  {summary?.total_rent_payments ?? 0}
                </p>

                <p className="mt-1 text-xs text-[#424751]">
                  Rent payments
                </p>
              </div>

              <div className="rounded-xl bg-[#f2f4f7] p-4">
                <span className="material-symbols-outlined text-[#795900]">
                  pending_actions
                </span>

                <p className="mt-3 text-2xl font-bold text-[#00366c]">
                  {summary?.pending_rent_payments ?? 0}
                </p>

                <p className="mt-1 text-xs text-[#424751]">
                  Pending payments
                </p>
              </div>

              <div className="rounded-xl bg-[#f2f4f7] p-4">
                <span className="material-symbols-outlined text-[#00366c]">
                  build
                </span>

                <p className="mt-3 text-2xl font-bold text-[#00366c]">
                  {summary?.total_maintenance_tickets ?? 0}
                </p>

                <p className="mt-1 text-xs text-[#424751]">
                  Maintenance tickets
                </p>
              </div>

              <div className="rounded-xl bg-[#f2f4f7] p-4">
                <span className="material-symbols-outlined text-[#00366c]">
                  folder
                </span>

                <p className="mt-3 text-2xl font-bold text-[#00366c]">
                  {summary?.lease_documents ?? displayDocuments.length}
                </p>

                <p className="mt-1 text-xs text-[#424751]">
                  Lease documents
                </p>
              </div>
            </div>
          </section>

          {/* Maintenance */}
          <section className="rounded-[20px] border border-[#c2c6d2] bg-white p-6 md:col-span-7">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold leading-8 text-[#00366c]">
                  Maintenance
                </h2>

                <p className="mt-1 text-xs text-[#424751]">
                  Recent maintenance tickets
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigate("/support")}
                className="w-fit rounded-full bg-[#ffc641] px-4 py-2 text-sm font-semibold text-[#715300] transition-opacity hover:opacity-90"
              >
                Get Support
              </button>
            </div>

            {maintenanceItems.length > 0 ? (
              <div className="space-y-6">
                {maintenanceItems.map((item, index) => (
                  <div
                    key={item.id ?? `${item.title ?? "ticket"}-${index}`}
                    className="flex items-stretch gap-4"
                  >
                    <div className="w-1 shrink-0 rounded-full bg-[#795900]" />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm font-semibold text-[#191c1e]">
                          {item.issue_title ||
                            item.title ||
                            "Maintenance request"}
                        </p>

                        <span className="text-xs font-medium text-[#795900]">
                          {formatStatus(item.status)}
                        </span>
                      </div>

                      <p className="mt-1 text-sm text-[#424751]">
                        {item.issue_description ||
                          item.description ||
                          "No description provided."}
                      </p>

                      {item.created_at && (
                        <p className="mt-1 text-xs text-[#737782]">
                          Created {formatDate(item.created_at)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-[#f2f4f7] p-5 text-center">
                <span className="material-symbols-outlined text-3xl text-[#737782]">
                  build_circle
                </span>

                <p className="mt-2 text-sm font-semibold text-[#424751]">
                  No recent maintenance tickets
                </p>

                <p className="mt-1 text-xs text-[#737782]">
                  You currently have no maintenance tickets returned by the
                  tenant dashboard.
                </p>
              </div>
            )}

            {/* Concierge */}
            <div className="mt-10 flex items-center gap-4 rounded-2xl bg-[#0b4d91]/10 p-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#00366c] text-white">
                <span className="material-symbols-outlined">
                  support_agent
                </span>
              </div>

              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#00366c]">
                  Support Center
                </p>

                <p className="text-[13px] leading-5 text-[#424751]">
                  Need assistance? Create or view a support ticket.
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigate("/support")}
                aria-label="Open support"
                className="material-symbols-outlined ml-auto shrink-0 text-[#00366c]"
              >
                chat
              </button>
            </div>
          </section>
        </div>

        {/* Lease Documents */}
        <section id="lease-documents" className="mt-10 scroll-mt-24">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold leading-8 text-[#00366c]">
                Lease Documents
              </h2>

              <p className="mt-1 text-sm text-[#424751]">
                Documents available in your document vault
              </p>
            </div>

            <button
              type="button"
              onClick={() => navigate("/media-documents")}
              className="text-sm font-semibold text-[#00366c] hover:underline"
            >
              View all
            </button>
          </div>

          {displayDocuments.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {displayDocuments.map((document) => (
                <article
                  key={document.id}
                  className="rounded-[20px] border border-[#c2c6d2] bg-white p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e7f0ff] text-[#00366c]">
                      <span className="material-symbols-outlined">
                        description
                      </span>
                    </div>

                    {document.is_verified !== undefined && (
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          document.is_verified
                            ? "bg-[#d7f8e7] text-[#18794e]"
                            : "bg-[#fff0c2] text-[#795900]"
                        }`}
                      >
                        {document.is_verified
                          ? "Verified"
                          : "Pending verification"}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-4 text-sm font-semibold text-[#191c1e]">
                    {document.document_name}
                  </h3>

                  {document.document_type && (
                    <p className="mt-1 text-xs text-[#737782]">
                      {formatStatus(document.document_type)}
                    </p>
                  )}

                  <p className="mt-2 text-xs text-[#424751]">
                    Added {formatDate(document.created_at)}
                  </p>

                  {document.document_url && (
                    <a
                      href={document.document_url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#00366c] hover:underline"
                    >
                      Open document
                      <span className="material-symbols-outlined text-sm">
                        open_in_new
                      </span>
                    </a>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-[20px] border border-[#c2c6d2] bg-white p-8 text-center">
              <span className="material-symbols-outlined text-4xl text-[#737782]">
                folder_off
              </span>

              <p className="mt-3 text-sm font-semibold text-[#424751]">
                No lease documents found
              </p>

              <p className="mt-1 text-xs text-[#737782]">
                Documents returned by the document vault will appear here.
              </p>
            </div>
          )}
        </section>

        {/* Upcoming Viewings */}
        <section className="mt-10">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold leading-8 text-[#00366c]">
                Upcoming Viewings
              </h2>

              <p className="mt-1 text-sm text-[#424751]">
                Your scheduled property viewings
              </p>
            </div>
          </div>

          {displayViewings.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {displayViewings.map((viewing) => (
                <article
                  key={viewing.id}
                  className="rounded-[20px] border border-[#c2c6d2] bg-white p-5"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#fff0c2] text-[#795900]">
                      <span className="material-symbols-outlined">
                        calendar_month
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <h3 className="text-sm font-semibold text-[#191c1e]">
                            {viewing.property?.property_title ||
                              "Property viewing"}
                          </h3>

                          <p className="mt-1 text-xs text-[#424751]">
                            {viewing.property?.address
                              ? `${viewing.property.address}, `
                              : ""}
                            {viewing.property?.city || ""}
                          </p>
                        </div>

                        <span className="w-fit rounded-full bg-[#e7f0ff] px-2.5 py-1 text-xs font-semibold text-[#00366c]">
                          {formatStatus(viewing.status)}
                        </span>
                      </div>

                      <p className="mt-3 text-sm font-semibold text-[#00366c]">
                        {formatDateTime(viewing.scheduled_date)}
                      </p>

                      {viewing.notes && (
                        <p className="mt-2 text-xs leading-5 text-[#424751]">
                          {viewing.notes}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-[20px] border border-[#c2c6d2] bg-white p-8 text-center">
              <span className="material-symbols-outlined text-4xl text-[#737782]">
                event_busy
              </span>

              <p className="mt-3 text-sm font-semibold text-[#424751]">
                No upcoming viewings
              </p>

              <p className="mt-1 text-xs text-[#737782]">
                Scheduled viewings will appear here.
              </p>
            </div>
          )}
        </section>
      </main>

      {/* Tenant-owned mobile navigation */}
      <nav className="fixed bottom-0 left-0 z-50 flex w-full items-center justify-around border-t border-[#c2c6d2] bg-[#f7f9fc]/95 px-1 pb-2 pt-1 shadow-lg backdrop-blur-lg">
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-xl px-2 py-2 text-[#424751] transition-colors hover:bg-[#e6e8eb]"
        >
          <span className="material-symbols-outlined">home</span>
          <span className="mt-0.5 text-[11px] font-medium">Home</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/property-search-filters")}
          className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-xl px-2 py-2 text-[#424751] transition-colors hover:bg-[#e6e8eb]"
        >
          <span className="material-symbols-outlined">search</span>
          <span className="mt-0.5 text-[11px] font-medium">Search</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/tenant-dashboard")}
          className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-full bg-[#ffc641] px-3 py-2 text-[#715300] transition-transform active:scale-95"
        >
          <span
            className="material-symbols-outlined"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            account_balance
          </span>

          <span className="mt-0.5 text-[11px] font-semibold">
            Manage
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/wallet")}
          className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-xl px-2 py-2 text-[#424751] transition-colors hover:bg-[#e6e8eb]"
        >
          <span className="material-symbols-outlined">
            account_balance_wallet
          </span>

          <span className="mt-0.5 text-[11px] font-medium">
            Wallet
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-xl px-2 py-2 text-[#424751] transition-colors hover:bg-[#e6e8eb]"
        >
          <span className="material-symbols-outlined">person</span>

          <span className="mt-0.5 text-[11px] font-medium">
            Profile
          </span>
        </button>
      </nav>

      <style>{`
        .no-scrollbar::-webkit-scrollbar {
          display: none;
        }

        .no-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
};

export default TenantDashboard;
