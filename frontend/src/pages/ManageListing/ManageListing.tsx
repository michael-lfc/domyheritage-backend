import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  Clock3,
  Home,
  Menu,
  Plus,
  RefreshCw,
  Users,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import PropertyManagementCard from "./components/PropertyManagementCard";
import EmptyListings from "./components/EmptyListings";
import MessageAdminDialog from "./components/MessageAdminDialog";
import SupportHistory from "./components/SupportHistory";

import {
  deleteProperty,
  fetchApprovedProperties,
  fetchLandlordDashboard,
  fetchMyProperties,
} from "./services/manageListingApi";

import type {
  LandlordDashboardResponse,
  LandlordSummary,
  ManagedProperty,
} from "./types";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
}

function StatCard({ title, value, icon }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {value}
          </p>
        </div>

        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
          {icon}
        </div>
      </div>
    </div>
  );
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

function getSelectedRole(): string {
  return (localStorage.getItem("domyheritage_role") || "")
    .trim()
    .toLowerCase();
}

function extractLandlordSummary(
  response: unknown,
): LandlordSummary | null {
  let current: unknown = response;

  for (let depth = 0; depth < 6; depth += 1) {
    if (
      typeof current !== "object" ||
      current === null ||
      Array.isArray(current)
    ) {
      return null;
    }

    const record = current as Record<string, unknown>;
    const candidate = record.summary;

    if (
      typeof candidate === "object" &&
      candidate !== null &&
      !Array.isArray(candidate)
    ) {
      return candidate as LandlordSummary;
    }

    if (!("data" in record)) {
      return null;
    }

    current = record.data;
  }

  return null;
}

export default function ManageListing() {
  const navigate = useNavigate();

  const [listedProperties, setListedProperties] =
    useState<ManagedProperty[]>([]);

  const [approvedProperties, setApprovedProperties] =
    useState<ManagedProperty[]>([]);

  const [summary, setSummary] =
    useState<LandlordSummary | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [activeTab, setActiveTab] =
    useState<"all" | "approved">("all");

  const [deletingId, setDeletingId] =
    useState<string | null>(null);

  const [adminProperty, setAdminProperty] =
    useState<ManagedProperty | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);

  const [selectedRole, setSelectedRole] =
    useState<string>(getSelectedRole);

  const canViewLandlordStats =
    selectedRole === "landlord" || selectedRole === "admin";

  const properties = useMemo(
    () =>
      activeTab === "approved"
        ? approvedProperties
        : listedProperties,
    [activeTab, approvedProperties, listedProperties],
  );

  function handleAddProperty() {
    setMobileMenuOpen(false);
    navigate("/create-property");
  }

  async function loadData(showRefresh = false) {
    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    const currentRole = getSelectedRole();
    setSelectedRole(currentRole);

    const canLoadDashboard =
      currentRole === "landlord" || currentRole === "admin";

    try {
      const [
        propertiesResult,
        approvedPropertiesResult,
        dashboardResult,
      ] = await Promise.allSettled([
        fetchMyProperties(),
        fetchApprovedProperties(),
        canLoadDashboard
          ? fetchLandlordDashboard()
          : Promise.resolve(null),
      ]);

      let properties: ManagedProperty[] = [];
      let approvedProperties: ManagedProperty[] = [];
      let dashboard: LandlordDashboardResponse | null = null;

      if (propertiesResult.status === "fulfilled") {
        properties = Array.isArray(propertiesResult.value)
          ? propertiesResult.value
          : [];
      } else {
        console.error(
          "Failed to load /user/my-properties:",
          propertiesResult.reason,
        );
      }

      if (approvedPropertiesResult.status === "fulfilled") {
        const fetchedApprovedProperties = Array.isArray(
          approvedPropertiesResult.value,
        )
          ? approvedPropertiesResult.value
          : [];

        const listedPropertyIds = new Set(
          properties.map((property) => String(property.id)),
        );

        approvedProperties = fetchedApprovedProperties.filter(
          (property) => listedPropertyIds.has(String(property.id)),
        );
      } else {
        console.error(
          "Failed to load /property/fetch-approve-property:",
          approvedPropertiesResult.reason,
        );
      }

      if (dashboardResult.status === "fulfilled") {
        dashboard = dashboardResult.value;
      } else {
        console.error(
          "Failed to load /dashboard/landlord:",
          dashboardResult.reason,
        );
      }

      setListedProperties(properties);
      setApprovedProperties(approvedProperties);

      setSummary(
        canLoadDashboard
          ? extractLandlordSummary(dashboard)
          : null,
      );

      if (propertiesResult.status === "rejected") {
        setError(
          propertiesResult.reason instanceof Error
            ? propertiesResult.reason.message
            : "Unable to load your property listings.",
        );
      }
    } catch (err) {
      console.error("Failed to load manage listings:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your property listings.",
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, []);

  function handleView(property: ManagedProperty) {
    navigate(
      `/property-details/${encodeURIComponent(property.id)}`,
    );
  }

  function handleEdit(property: ManagedProperty) {
    navigate(
      `/property-information?id=${encodeURIComponent(property.id)}`,
    );
  }

  function handleAnalytics(property: ManagedProperty) {
    const propertyId = String(property.id ?? "").trim();

    if (!propertyId) {
      setError(
        "This listing has no property ID, so its analytics cannot be opened.",
      );
      return;
    }

    navigate(
      `/asset-performance-analytics?propertyId=${encodeURIComponent(propertyId)}`,
    );
  }

  async function handleDelete(property: ManagedProperty) {
    const confirmed = window.confirm(
      `Delete "${property.property_title}"?\n\nThis action cannot be undone.`,
    );

    if (!confirmed) {
      return;
    }

    setDeletingId(property.id);
    setError("");

    try {
      await deleteProperty(property.id);

      setListedProperties((current) =>
        current.filter((item) => item.id !== property.id),
      );

      setApprovedProperties((current) =>
        current.filter((item) => item.id !== property.id),
      );

      setSummary((current) =>
        current
          ? {
              ...current,
              total_properties: Math.max(
                0,
                current.total_properties - 1,
              ),
            }
          : current,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete the property.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>

            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Building2 size={21} />
            </div>

            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Manage Listings
              </h1>

              <p className="hidden text-xs text-slate-500 sm:block">
                Manage your properties and listing activity
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={refreshing ? "animate-spin" : ""}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/notifications")}
              className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell size={21} />
            </button>

            <button
              type="button"
              onClick={handleAddProperty}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <Plus size={17} />
              <span className="hidden sm:inline">Add Property</span>
              <span className="sm:hidden">Add</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {error && (
          <div className="mb-6 flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError("")}
              className="shrink-0"
              aria-label="Dismiss error"
            >
              <X size={18} />
            </button>
          </div>
        )}

        {canViewLandlordStats ? (
          <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                title="Total Properties"
                value={
                  summary?.total_properties ??
                  listedProperties.length
                }
                icon={<Building2 size={20} />}
              />

              <StatCard
                title="Active Properties"
                value={summary?.active_properties ?? 0}
                icon={<CheckCircle2 size={20} />}
              />

              <StatCard
                title="Pending Properties"
                value={summary?.pending_properties ?? 0}
                icon={<Clock3 size={20} />}
              />

              <StatCard
                title="Total Revenue"
                value={formatCurrency(
                  summary?.total_revenue ?? 0,
                )}
                icon={<Wallet size={20} />}
              />
            </section>

            <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard
                title="Total Tenants"
                value={summary?.total_tenants ?? 0}
                icon={<Users size={20} />}
              />

              <StatCard
                title="Active Tenants"
                value={summary?.active_tenants ?? 0}
                icon={<Users size={20} />}
              />

              <StatCard
                title="Maintenance Tickets"
                value={
                  summary?.pending_maintenance_tickets ?? 0
                }
                icon={<Wrench size={20} />}
              />
            </section>
          </>
        ) : (
          <section className="rounded-2xl border border-blue-100 bg-blue-50 p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-blue-800">
                <Building2 size={21} />
              </div>

              <div>
                <h2 className="font-semibold text-slate-900">
                  Detailed property information
                </h2>

                <p className="mt-1 text-sm leading-6 text-slate-600">
                  Login as Landlord to see more detailed property
                  information, including property activity, revenue,
                  tenant statistics, and maintenance tickets.
                </p>
              </div>
            </div>
          </section>
        )}

        <section className="mt-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Your Properties
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                View and manage your property listings.
              </p>
            </div>

            <div className="flex w-fit rounded-xl border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setActiveTab("all")}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                  activeTab === "all"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                All Listed ({listedProperties.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("approved")}
                className={`rounded-lg px-4 py-2 text-sm font-semibold ${
                  activeTab === "approved"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                Approved ({approvedProperties.length})
              </button>
            </div>
          </div>

          {loading ? (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-white py-16 text-center">
              <RefreshCw
                className="mx-auto animate-spin text-slate-500"
                size={28}
              />

              <p className="mt-3 text-sm text-slate-500">
                Loading your properties...
              </p>
            </div>
          ) : properties.length === 0 ? (
            activeTab === "approved" ? (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-white px-5 py-12 text-center shadow-sm sm:px-8">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                  <Clock3 size={32} />
                </div>

                <h3 className="mt-5 text-xl font-bold text-slate-900">
                  Your Properties Are Waiting for Approval
                </h3>

                <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">
                  You don't have any approved properties yet. Your
                  submitted listings will appear here once they have
                  been approved. You can also add another property
                  while you wait.
                </p>

                <button
                  type="button"
                  onClick={handleAddProperty}
                  className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
                >
                  <Plus size={18} />
                  Add Property
                </button>
              </div>
            ) : (
              <div className="mt-5">
                <EmptyListings
                  title="No listed properties"
                  description="You have not listed any properties yet. Add your first property to get started."
                />

                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={handleAddProperty}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
                  >
                    <Plus size={18} />
                    Add Property
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="mt-5 space-y-4">
              {properties.map((property) => (
                <PropertyManagementCard
                  key={property.id}
                  property={property}
                  approved={activeTab === "approved"}
                  deleting={deletingId === property.id}
                  onView={handleView}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  onMessageAdmin={setAdminProperty}
                  onAnalytics={handleAnalytics}
                />
              ))}
            </div>
          )}
        </section>

        {canViewLandlordStats && (
          <section className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100">
                  <BarChart3 size={20} />
                </div>

                <div>
                  <h2 className="font-bold text-slate-900">
                    Listing Analytics
                  </h2>

                  <p className="text-sm text-slate-500">
                    Current landlord dashboard performance.
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span className="text-sm text-slate-500">
                    Total properties
                  </span>

                  <span className="font-semibold text-slate-900">
                    {summary?.total_properties ??
                      listedProperties.length}
                  </span>
                </div>

                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span className="text-sm text-slate-500">
                    Active properties
                  </span>

                  <span className="font-semibold text-slate-900">
                    {summary?.active_properties ?? 0}
                  </span>
                </div>

                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <span className="text-sm text-slate-500">
                    Pending properties
                  </span>

                  <span className="font-semibold text-slate-900">
                    {summary?.pending_properties ?? 0}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-500">
                    Total revenue
                  </span>

                  <span className="font-semibold text-slate-900">
                    {formatCurrency(
                      summary?.total_revenue ?? 0,
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100">
                  <Home size={20} />
                </div>

                <div>
                  <h2 className="font-bold text-slate-900">
                    Property Overview
                  </h2>

                  <p className="text-sm text-slate-500">
                    Quick overview of your listing inventory.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Listed</p>

                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {listedProperties.length}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Approved</p>

                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {approvedProperties.length}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Available</p>

                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {
                      listedProperties.filter(
                        (property) =>
                          property.availability_status?.toLowerCase() ===
                          "available",
                      ).length
                    }
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Verified</p>

                  <p className="mt-1 text-xl font-bold text-slate-900">
                    {
                      listedProperties.filter(
                        (property) => property.is_verified,
                      ).length
                    }
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="mt-8">
          <SupportHistory />
        </div>
      </main>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />

          <aside className="relative h-full w-80 max-w-[85vw] bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900">
                Manage Listing
              </h2>

              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-2 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X size={20} />
              </button>
            </div>

            <nav className="mt-6 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate("/dashboard");
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <BarChart3 size={18} />
                Dashboard
              </button>

              <button
                type="button"
                onClick={handleAddProperty}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <Building2 size={18} />
                Add Property
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate("/notifications");
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                <Bell size={18} />
                Notifications
              </button>
            </nav>
          </aside>
        </div>
      )}

      <MessageAdminDialog
        property={adminProperty}
        onClose={() => setAdminProperty(null)}
        onSuccess={() => undefined}
      />
    </div>
  );
}
