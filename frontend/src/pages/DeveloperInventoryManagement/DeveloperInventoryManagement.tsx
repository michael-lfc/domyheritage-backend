import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Globe2,
  Headphones,
  LayoutDashboard,
  Menu,
  MoreHorizontal,
  Package,
  Scale,
  Search,
  SlidersHorizontal,
  User,
  UserCircle,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type InventoryStatus =
  | "Available"
  | "Reserved"
  | "Sold"
  | "Unavailable"
  | "Rented"
  | "Booked";

type PropertyImage = {
  id?: string;
  image_url?: string;
  is_primary?: boolean;
};

type PropertyUser = {
  id?: string;
  first_name?: string;
  last_name?: string;
};

type Property = {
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
  interior_features?: string[];
  images?: PropertyImage[];
  amenities?: unknown[];
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
  user?: PropertyUser;
  created_at?: string;
};

type PropertyListResponse = {
  success?: boolean;
  data?: {
    success?: boolean;
    data?: {
      data?: Property[];
      meta?: {
        total?: number;
        page?: number;
        limit?: number;
        total_pages?: number;
      };
    };
  };
};

type DeveloperDashboardResponse = {
  success?: boolean;
  data?: {
    role?: string;
    summary?: {
      total_properties?: number;
      active_constructions?: number;
      completed_constructions?: number;
      total_investors?: number;
    };
    recent_properties?: Property[];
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
    avatar?: string | null;
  };
};

type InventoryUnit = {
  id: string;
  property: Property;
  unit: string;
  project: string;
  beds: number;
  baths: number;
  size: string;
  price: string;
  status: InventoryStatus;
  image: string;
};

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80";

const statusStyles: Record<InventoryStatus, string> = {
  Available: "bg-[#00366c]/90 text-white",
  Reserved: "bg-[#ffc641]/95 text-[#5c4300]",
  Sold: "bg-[#474d5b]/95 text-white",
  Unavailable: "bg-[#737782]/95 text-white",
  Rented: "bg-[#0b4d91]/90 text-white",
  Booked: "bg-[#795900]/95 text-white",
};

const normalizeStatus = (
  availabilityStatus?: string,
  propertyStatus?: string,
): InventoryStatus => {
  const value = (
    availabilityStatus ||
    propertyStatus ||
    "available"
  ).toLowerCase();

  if (value === "reserved") return "Reserved";
  if (value === "sold") return "Sold";
  if (value === "unavailable") return "Unavailable";
  if (value === "rented") return "Rented";
  if (value === "booked") return "Booked";

  return "Available";
};

const getPropertyImage = (property: Property) => {
  const primaryImage = property.images?.find(
    (image) => image.is_primary && image.image_url,
  );

  return (
    primaryImage?.image_url ||
    property.images?.find((image) => image.image_url)?.image_url ||
    FALLBACK_IMAGE
  );
};

const formatPrice = (
  price?: string | number,
  currency = "NGN",
) => {
  if (price === undefined || price === null || price === "") {
    return "Price unavailable";
  }

  const numericPrice =
    typeof price === "number"
      ? price
      : Number(String(price).replace(/,/g, ""));

  if (Number.isNaN(numericPrice)) {
    return `${currency} ${price}`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(numericPrice);
  } catch {
    return `${currency} ${numericPrice.toLocaleString()}`;
  }
};

const getUnitName = (property: Property) => {
  const title = property.property_title?.trim();

  if (!title) {
    return `Property ${property.id.slice(0, 8)}`;
  }

  return title;
};

const getProjectName = (property: Property) => {
  if (property.address?.trim()) {
    return property.address;
  }

  if (property.city?.trim()) {
    return `${property.city} Development`;
  }

  return property.property_type || "Property Development";
};

const toInventoryUnit = (
  property: Property,
): InventoryUnit => ({
  id: property.id,
  property,
  unit: getUnitName(property),
  project: getProjectName(property),
  beds: property.bedrooms ?? 0,
  baths: property.bathrooms ?? 0,
  size: property.property_type || "Property",
  price: formatPrice(
    property.price,
    property.currency || "NGN",
  ),
  status: normalizeStatus(
    property.availability_status,
    property.status,
  ),
  image: getPropertyImage(property),
});

export default function DeveloperInventoryManagement() {
  const navigate = useNavigate();

  const [properties, setProperties] = useState<Property[]>([]);
  const [dashboard, setDashboard] =
    useState<DeveloperDashboardResponse["data"]>();
  const [user, setUser] =
    useState<UserResponse["data"]>();

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<
    "All" | InventoryStatus
  >("All");
  const [project, setProject] = useState("All Projects");

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);

  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);
  const [comparisonOpen, setComparisonOpen] =
    useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [activeUnitMenu, setActiveUnitMenu] =
    useState<string | null>(null);

  const fetchDashboard = useCallback(async () => {
    try {
      const response =
        await api<DeveloperDashboardResponse>(
          "/dashboard/developer",
        );

      setDashboard(response?.data);
    } catch (requestError) {
      console.error(
        "Failed to load developer dashboard:",
        requestError,
      );
    }
  }, []);

  const fetchUser = useCallback(async () => {
    try {
      const response =
        await api<UserResponse>(
          "/user/fetch-user",
        );

      setUser(response?.data);
    } catch (requestError) {
      console.error(
        "Failed to load developer profile:",
        requestError,
      );
    }
  }, []);

  const fetchProperties = useCallback(
    async (
      requestedPage = 1,
      append = false,
    ) => {
      try {
        if (append) {
          setLoadingMore(true);
        } else {
          setLoading(true);
        }

        setError("");

        const params = new URLSearchParams();

        params.set(
          "page",
          String(requestedPage),
        );
        params.set("limit", String(limit));
        params.set("order", "desc");

        if (search.trim()) {
          params.set(
            "search",
            search.trim(),
          );
        }

        if (status !== "All") {
          const apiStatus =
            status.toLowerCase();

          params.set(
            "availability_status",
            apiStatus,
          );
        }

        const response =
          await api<PropertyListResponse>(
            `/property/fetch-property?${params.toString()}`,
          );

        const list =
          response?.data?.data?.data || [];

        const meta =
          response?.data?.data?.meta;

        setProperties((current) =>
          append
            ? [...current, ...list]
            : list,
        );

        setPage(
          meta?.page ?? requestedPage,
        );

        setTotalPages(
          meta?.total_pages ?? 1,
        );
      } catch (requestError) {
        console.error(
          "Failed to load developer inventory:",
          requestError,
        );

        const message =
          requestError instanceof Error
            ? requestError.message
            : "Unable to load inventory.";

        setError(message);

        if (!append) {
          setProperties([]);
        }
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [limit, search, status],
  );

  useEffect(() => {
    void Promise.all([
      fetchDashboard(),
      fetchUser(),
    ]);
  }, [fetchDashboard, fetchUser]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchProperties(1, false);
    }, 300);

    return () => {
      window.clearTimeout(timer);
    };
  }, [fetchProperties]);

  const inventoryUnits = useMemo(
    () => properties.map(toInventoryUnit),
    [properties],
  );

  const projects = useMemo(() => {
    const values = Array.from(
      new Set(
        inventoryUnits
          .map((unit) => unit.project)
          .filter(Boolean),
      ),
    );

    return [
      "All Projects",
      ...values,
    ];
  }, [inventoryUnits]);

  const filteredUnits = useMemo(() => {
    if (project === "All Projects") {
      return inventoryUnits;
    }

    return inventoryUnits.filter(
      (unit) => unit.project === project,
    );
  }, [inventoryUnits, project]);

  const totalUnits =
    dashboard?.summary?.total_properties ??
    inventoryUnits.length;

  const availableCount = inventoryUnits.filter(
    (unit) => unit.status === "Available",
  ).length;

  const reservedCount = inventoryUnits.filter(
    (unit) => unit.status === "Reserved",
  ).length;

  const soldCount = inventoryUnits.filter(
    (unit) => unit.status === "Sold",
  ).length;

  const hasMore =
    page < totalPages;

  const toggleSelection = (id: string) => {
    setSelectedUnits((current) =>
      current.includes(id)
        ? current.filter(
            (item) => item !== id,
          )
        : [...current, id],
    );
  };

  const handleLoadMore = () => {
    if (!hasMore || loadingMore) {
      return;
    }

    void fetchProperties(
      page + 1,
      true,
    );
  };

  const handleClearFilters = () => {
    setSearch("");
    setStatus("All");
    setProject("All Projects");
  };

  const displayName =
    [user?.first_name, user?.last_name]
      .filter(Boolean)
      .join(" ") ||
    "Developer Account";

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-[#191c1e]">
      {/* Mobile Header */}
      <header className="fixed inset-x-0 top-0 z-50 flex h-16 items-center justify-between border-b border-[#c2c6d2] bg-[#f7f9fc]/95 px-5 backdrop-blur-md md:hidden">
        <button
          type="button"
          onClick={() =>
            setMobileMenuOpen(
              (value) => !value,
            )
          }
          className="rounded-full p-2 text-[#00366c] transition hover:bg-[#e6e8eb]"
          aria-label="Open navigation"
        >
          {mobileMenuOpen ? (
            <X size={22} />
          ) : (
            <Menu size={22} />
          )}
        </button>

        <h1 className="text-lg font-bold tracking-tight text-[#00366c]">
          DomyHeritage
        </h1>

        <Link
          to="/profile"
          className="rounded-full p-2 text-[#00366c] transition hover:bg-[#e6e8eb]"
          aria-label="Profile"
        >
          {user?.avatar ? (
            <img
              src={user.avatar}
              alt={displayName}
              className="h-7 w-7 rounded-full object-cover"
            />
          ) : (
            <UserCircle size={22} />
          )}
        </Link>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-[#191c1e]/30"
            onClick={() =>
              setMobileMenuOpen(false)
            }
          />

          <aside className="relative mt-16 h-[calc(100vh-4rem)] w-72 bg-white p-5 shadow-xl">
            <div className="mb-6 flex items-center gap-3">
              <div className="rounded-xl bg-[#00366c] p-2.5 text-white">
                <Building2 size={21} />
              </div>

              <div>
                <p className="font-semibold text-[#00366c]">
                  Developer Access
                </p>
                <p className="text-xs text-[#424751]">
                  Property Operations
                </p>
              </div>
            </div>

            <MobileNavLink
              to="/dashboard"
              icon={
                <LayoutDashboard
                  size={18}
                />
              }
              label="Dashboard"
              onClick={() =>
                setMobileMenuOpen(false)
              }
            />

            <MobileNavLink
              to="/properties"
              icon={
                <Building2 size={18} />
              }
              label="Property Portfolio"
              onClick={() =>
                setMobileMenuOpen(false)
              }
            />

            <MobileNavLink
              to="/developer-inventory-management"
              icon={<Package size={18} />}
              label="Inventory"
              active
              onClick={() =>
                setMobileMenuOpen(false)
              }
            />

            <MobileNavLink
              to="/transactions"
              icon={<Scale size={18} />}
              label="Transactions"
              onClick={() =>
                setMobileMenuOpen(false)
              }
            />

            <MobileNavLink
              to="/help"
              icon={
                <Headphones size={18} />
              }
              label="Support"
              onClick={() =>
                setMobileMenuOpen(false)
              }
            />
          </aside>
        </div>
      )}

      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-[#c2c6d2] bg-white px-4 py-7 md:flex lg:w-80">
          <div className="mb-8 flex items-center gap-4 px-3">
            <div className="rounded-xl bg-[#00366c] p-3 text-white shadow-sm">
              <Building2 size={25} />
            </div>

            <div>
              <h2 className="text-xl font-bold leading-tight text-[#00366c]">
                Developer Access
              </h2>

              <p className="mt-1 text-xs font-medium text-[#424751]">
                Property Operations
              </p>
            </div>
          </div>

          <nav className="flex-1 space-y-1.5">
            <DesktopNavLink
              to="/dashboard"
              icon={
                <LayoutDashboard
                  size={19}
                />
              }
              label="Dashboard"
            />

            <DesktopNavLink
              to="/properties"
              icon={
                <Building2 size={19} />
              }
              label="Property Portfolio"
            />

            <DesktopNavLink
              to="/developer-inventory-management"
              icon={<Package size={19} />}
              label="Inventory"
              active
            />

            <DesktopNavLink
              to="/transactions"
              icon={<Scale size={19} />}
              label="Transactions"
            />

            <DesktopNavLink
              to="/search"
              icon={<Globe2 size={19} />}
              label="Regional Reports"
            />

            <DesktopNavLink
              to="/help"
              icon={
                <Headphones size={19} />
              }
              label="Support"
            />
          </nav>

          <div className="border-t border-[#e0e3e6] pt-5">
            <Link
              to="/profile"
              className="flex items-center gap-3 rounded-xl p-3 text-[#424751] transition hover:bg-[#f2f4f7]"
            >
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={displayName}
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#dde2f3] text-[#00366c]">
                  <User size={18} />
                </div>
              )}

              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#191c1e]">
                  {displayName}
                </p>

                <p className="text-xs text-[#737782]">
                  Manage profile
                </p>
              </div>
            </Link>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-5 pb-28 pt-24 md:px-8 md:pb-10 md:pt-8 lg:px-12">
          <div className="mx-auto w-full max-w-[1280px]">
            {/* Page Heading */}
            <section className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#795900]">
                  <Package size={15} />
                  Developer Inventory
                </div>

                <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
                  Inventory Management
                </h1>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#424751] sm:text-base">
                  Manage and track property units across all developments.
                  Monitor availability, reservations, pricing, and sales from
                  one workspace.
                </p>
              </div>

              <div className="hidden gap-3 md:flex">
                <button
                  type="button"
                  onClick={() =>
                    setComparisonOpen(true)
                  }
                  disabled={
                    selectedUnits.length < 2
                  }
                  className="inline-flex items-center gap-2 rounded-xl border border-[#00366c] bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-[#f2f4f7] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <SlidersHorizontal
                    size={17}
                  />
                  Unit Comparison
                  {selectedUnits.length > 0 && (
                    <span className="rounded-full bg-[#00366c] px-2 py-0.5 text-xs text-white">
                      {selectedUnits.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setBulkOpen(
                      (value) => !value,
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91]"
                >
                  <Package size={17} />
                  Bulk Actions
                </button>
              </div>
            </section>

            {/* Desktop Bulk Actions */}
            {bulkOpen && (
              <section className="mb-6 rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#00366c]">
                      Bulk Selection
                    </p>

                    <p className="mt-1 text-xs text-[#737782]">
                      Select property units from the cards below.
                      Comparison is available when two or more units
                      are selected.
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedUnits(
                          filteredUnits.map(
                            (unit) => unit.id,
                          ),
                        )
                      }
                      className="rounded-xl border border-[#c2c6d2] px-3 py-2 text-xs font-semibold text-[#00366c] hover:bg-[#f2f4f7]"
                    >
                      Select Visible
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setSelectedUnits([])
                      }
                      className="rounded-xl border border-[#c2c6d2] px-3 py-2 text-xs font-semibold text-[#424751] hover:bg-[#f2f4f7]"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* Mobile Actions */}
            <div className="mb-6 flex gap-2 overflow-x-auto pb-1 md:hidden">
              <button
                type="button"
                onClick={() =>
                  setComparisonOpen(true)
                }
                disabled={
                  selectedUnits.length < 2
                }
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#00366c] bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <SlidersHorizontal
                  size={16}
                />
                Compare
              </button>

              <button
                type="button"
                onClick={() =>
                  setBulkOpen(
                    (value) => !value,
                  )
                }
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white"
              >
                <Package size={16} />
                Bulk Actions
              </button>
            </div>

            {/* Inventory Summary */}
            <section className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <SummaryCard
                label="Total Units"
                value={String(totalUnits)}
              />

              <SummaryCard
                label="Available"
                value={String(
                  availableCount,
                )}
              />

              <SummaryCard
                label="Reserved"
                value={String(
                  reservedCount,
                )}
              />

              <SummaryCard
                label="Sold"
                value={String(soldCount)}
              />
            </section>

            {/* Developer Summary */}
            {dashboard?.summary && (
              <section className="mb-6 rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
                  <div>
                    <span className="text-[#737782]">
                      Active constructions
                    </span>
                    <span className="ml-2 font-bold text-[#00366c]">
                      {
                        dashboard.summary
                          .active_constructions ??
                        0
                      }
                    </span>
                  </div>

                  <div>
                    <span className="text-[#737782]">
                      Completed constructions
                    </span>
                    <span className="ml-2 font-bold text-[#00366c]">
                      {
                        dashboard.summary
                          .completed_constructions ??
                        0
                      }
                    </span>
                  </div>

                  <div>
                    <span className="text-[#737782]">
                      Investors
                    </span>
                    <span className="ml-2 font-bold text-[#00366c]">
                      {
                        dashboard.summary
                          .total_investors ??
                        0
                      }
                    </span>
                  </div>
                </div>
              </section>
            )}

            {/* Filters */}
            <section className="mb-7 rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                <div className="relative w-full lg:max-w-md">
                  <Search
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#737782]"
                  />

                  <input
                    type="search"
                    value={search}
                    onChange={(event) =>
                      setSearch(
                        event.target.value,
                      )
                    }
                    placeholder="Search units, projects..."
                    className="w-full rounded-xl border border-transparent bg-[#f2f4f7] py-2.5 pl-10 pr-4 text-sm text-[#191c1e] outline-none transition placeholder:text-[#737782] focus:border-[#00366c] focus:bg-white"
                  />
                </div>

                <div className="flex min-w-0 gap-2 overflow-x-auto pb-1">
                  <FilterSelect
                    value={project}
                    onChange={(value) =>
                      setProject(value)
                    }
                    options={projects}
                  />

                  <FilterSelect
                    value={status}
                    onChange={(value) =>
                      setStatus(
                        value as
                          | "All"
                          | InventoryStatus,
                      )
                    }
                    options={[
                      "All",
                      "Available",
                      "Reserved",
                      "Sold",
                      "Unavailable",
                      "Rented",
                      "Booked",
                    ]}
                  />

                  {(search ||
                    status !== "All" ||
                    project !==
                      "All Projects") && (
                    <button
                      type="button"
                      onClick={
                        handleClearFilters
                      }
                      className="shrink-0 rounded-full border border-[#c2c6d2] bg-white px-4 py-2 text-sm font-semibold text-[#00366c] hover:bg-[#f2f4f7]"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Error */}
            {error && !loading && (
              <section className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5">
                <p className="text-sm font-semibold text-red-700">
                  {error}
                </p>

                <button
                  type="button"
                  onClick={() =>
                    void fetchProperties(
                      1,
                      false,
                    )
                  }
                  className="mt-3 rounded-xl bg-[#00366c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                >
                  Try Again
                </button>
              </section>
            )}

            {/* Loading */}
            {loading ? (
              <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({
                  length: 6,
                }).map((_, index) => (
                  <InventorySkeleton
                    key={index}
                  />
                ))}
              </section>
            ) : filteredUnits.length > 0 ? (
              <>
                <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {filteredUnits.map(
                    (unit) => (
                      <InventoryCard
                        key={unit.id}
                        unit={unit}
                        selected={selectedUnits.includes(
                          unit.id,
                        )}
                        menuOpen={
                          activeUnitMenu ===
                          unit.id
                        }
                        onSelect={() =>
                          toggleSelection(
                            unit.id,
                          )
                        }
                        onMenu={() =>
                          setActiveUnitMenu(
                            (current) =>
                              current ===
                              unit.id
                                ? null
                                : unit.id,
                          )
                        }
                        onCloseMenu={() =>
                          setActiveUnitMenu(
                            null,
                          )
                        }
                        onDetails={() =>
                          navigate(
                            `/property-details/${unit.id}`,
                          )
                        }
                      />
                    ),
                  )}
                </section>

                {hasMore && (
                  <div className="mt-7 flex justify-center">
                    <button
                      type="button"
                      onClick={
                        handleLoadMore
                      }
                      disabled={loadingMore}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#00366c] bg-white px-5 py-3 text-sm font-bold text-[#00366c] transition hover:bg-[#f2f4f7] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {loadingMore
                        ? "Loading..."
                        : "Load More"}
                      <ArrowRight
                        size={16}
                      />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <section className="rounded-2xl border border-dashed border-[#c2c6d2] bg-white px-6 py-16 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#e6e8eb] text-[#00366c]">
                  <Search size={23} />
                </div>

                <h2 className="text-lg font-bold text-[#00366c]">
                  No units found
                </h2>

                <p className="mx-auto mt-2 max-w-md text-sm text-[#737782]">
                  Try changing your search term, project,
                  or inventory status filter.
                </p>

                {(search ||
                  status !== "All" ||
                  project !==
                    "All Projects") && (
                  <button
                    type="button"
                    onClick={
                      handleClearFilters
                    }
                    className="mt-5 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                  >
                    Clear Filters
                  </button>
                )}
              </section>
            )}
          </div>
        </main>
      </div>

      {/* Comparison Modal */}
      {comparisonOpen && (
        <ComparisonModal
          units={inventoryUnits.filter(
            (unit) =>
              selectedUnits.includes(
                unit.id,
              ),
          )}
          onClose={() =>
            setComparisonOpen(false)
          }
          onRemove={(id) =>
            setSelectedUnits(
              (current) =>
                current.filter(
                  (item) => item !== id,
                ),
            )
          }
        />
      )}
    </div>
  );
}

function DesktopNavLink({
  to,
  icon,
  label,
  active = false,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  active?: boolean;
}) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm transition ${
        active
          ? "bg-[#0b4d91] font-bold text-white shadow-sm"
          : "font-medium text-[#424751] hover:bg-[#f2f4f7] hover:text-[#00366c]"
      }`}
    >
      {icon}
      <span>{label}</span>
    </Link>
  );
}

function MobileNavLink({
  to,
  icon,
  label,
  active = false,
  onClick,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={`mb-1 flex items-center gap-3 rounded-xl px-4 py-3 text-sm ${
        active
          ? "bg-[#0b4d91] font-bold text-white"
          : "text-[#424751] hover:bg-[#f2f4f7]"
      }`}
    >
      {icon}
      {label}
    </Link>
  );
}

function SummaryCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-2xl border border-[#c2c6d2] bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-[#737782]">
        {label}
      </p>

      <p className="mt-1 text-2xl font-bold text-[#00366c]">
        {value}
      </p>
    </div>
  );
}

function FilterSelect({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <label className="relative shrink-0">
      <select
        value={value}
        onChange={(event) =>
          onChange(event.target.value)
        }
        className="appearance-none rounded-full border border-transparent bg-[#e0e3e6] py-2 pl-4 pr-9 text-sm font-semibold text-[#191c1e] outline-none transition hover:border-[#c2c6d2] focus:border-[#00366c]"
      >
        {options.map((option) => (
          <option
            key={option}
            value={option}
          >
            {option}
          </option>
        ))}
      </select>

      <ChevronDown
        size={15}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#424751]"
      />
    </label>
  );
}

function InventoryCard({
  unit,
  selected,
  menuOpen,
  onSelect,
  onMenu,
  onCloseMenu,
  onDetails,
}: {
  unit: InventoryUnit;
  selected: boolean;
  menuOpen: boolean;
  onSelect: () => void;
  onMenu: () => void;
  onCloseMenu: () => void;
  onDetails: () => void;
}) {
  return (
    <article
      className={`group flex min-h-[430px] flex-col overflow-visible rounded-2xl border bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg ${
        selected
          ? "border-[#00366c] ring-2 ring-[#00366c]/15"
          : "border-[#c2c6d2]"
      }`}
    >
      <div className="relative h-52 overflow-hidden rounded-t-2xl bg-[#e6e8eb]">
        <img
          src={unit.image}
          alt={`${unit.project} ${unit.unit}`}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
        />

        <div
          className={`absolute left-4 top-4 rounded-full px-3 py-1.5 text-xs font-bold shadow-sm backdrop-blur ${
            statusStyles[unit.status]
          }`}
        >
          {unit.status}
        </div>

        <div className="absolute right-3 top-3 flex items-center gap-2">
          <button
            type="button"
            onClick={onSelect}
            aria-label={
              selected
                ? `Remove ${unit.unit} from selection`
                : `Select ${unit.unit}`
            }
            className={`rounded-full p-2 shadow-sm backdrop-blur transition ${
              selected
                ? "bg-[#00366c] text-white"
                : "bg-white/90 text-[#424751] hover:bg-white hover:text-[#00366c]"
            }`}
          >
            <CheckCircle2
              size={18}
            />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={onMenu}
              aria-label={`More options for ${unit.unit}`}
              className="rounded-full bg-white/90 p-2 text-[#424751] shadow-sm backdrop-blur transition hover:bg-white hover:text-[#00366c]"
            >
              <MoreHorizontal
                size={18}
              />
            </button>

            {menuOpen && (
              <>
                <button
                  type="button"
                  aria-label="Close options"
                  className="fixed inset-0 z-20 cursor-default"
                  onClick={onCloseMenu}
                />

                <div className="absolute right-0 z-30 mt-2 w-44 overflow-hidden rounded-xl border border-[#c2c6d2] bg-white py-1 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      onCloseMenu();
                      onDetails();
                    }}
                    className="block w-full px-4 py-2.5 text-left text-sm font-medium text-[#424751] hover:bg-[#f2f4f7] hover:text-[#00366c]"
                  >
                    View Details
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onCloseMenu();
                      onSelect();
                    }}
                    className="block w-full px-4 py-2.5 text-left text-sm font-medium text-[#424751] hover:bg-[#f2f4f7] hover:text-[#00366c]"
                  >
                    {selected
                      ? "Remove Selection"
                      : "Select Unit"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col rounded-b-2xl p-5">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#795900]">
            {unit.project}
          </p>

          <h2 className="text-lg font-bold text-[#00366c]">
            {unit.unit}
          </h2>

          <p className="mt-2 text-sm text-[#424751]">
            {unit.beds > 0
              ? `${unit.beds} Bed`
              : "Beds unavailable"}

            <span className="mx-1.5 text-[#c2c6d2]">
              •
            </span>

            {unit.baths > 0
              ? `${unit.baths} Bath`
              : "Baths unavailable"}

            <span className="mx-1.5 text-[#c2c6d2]">
              •
            </span>

            {unit.size}
          </p>
        </div>

        <div className="mt-auto flex items-end justify-between gap-4 border-t border-[#e0e3e6] pt-5">
          <div>
            <p className="text-xs font-medium text-[#737782]">
              {unit.status === "Reserved"
                ? "Reserved Price"
                : unit.status === "Sold"
                  ? "Sale Price"
                  : "Listed Price"}
            </p>

            <p className="mt-1 text-xl font-bold text-[#795900]">
              {unit.price}
            </p>
          </div>

          <button
            type="button"
            onClick={onDetails}
            className="inline-flex items-center gap-1 text-sm font-bold text-[#00366c] transition hover:gap-2"
          >
            Details
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}

function InventorySkeleton() {
  return (
    <article className="min-h-[430px] overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white shadow-sm">
      <div className="h-52 animate-pulse bg-[#e0e3e6]" />

      <div className="space-y-4 p-5">
        <div className="h-3 w-32 animate-pulse rounded bg-[#e0e3e6]" />
        <div className="h-6 w-40 animate-pulse rounded bg-[#e0e3e6]" />
        <div className="h-4 w-52 animate-pulse rounded bg-[#e0e3e6]" />

        <div className="mt-10 border-t border-[#e0e3e6] pt-5">
          <div className="h-3 w-20 animate-pulse rounded bg-[#e0e3e6]" />
          <div className="mt-2 h-6 w-28 animate-pulse rounded bg-[#e0e3e6]" />
        </div>
      </div>
    </article>
  );
}

function ComparisonModal({
  units,
  onClose,
  onRemove,
}: {
  units: InventoryUnit[];
  onClose: () => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close comparison"
        className="absolute inset-0 bg-[#191c1e]/50 backdrop-blur-sm"
        onClick={onClose}
      />

      <section className="relative z-10 max-h-[90vh] w-full max-w-5xl overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-[#e0e3e6] px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-[#00366c]">
              Unit Comparison
            </h2>

            <p className="mt-1 text-xs text-[#737782]">
              Compare the selected property units.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#424751] hover:bg-[#f2f4f7]"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </header>

        <div className="overflow-auto p-5">
          {units.length < 2 ? (
            <div className="py-12 text-center">
              <SlidersHorizontal
                size={32}
                className="mx-auto text-[#00366c]"
              />

              <h3 className="mt-3 font-bold text-[#00366c]">
                Select at least two units
              </h3>

              <p className="mt-1 text-sm text-[#737782]">
                Use the selection button on inventory cards to
                compare properties.
              </p>
            </div>
          ) : (
            <div className="min-w-[700px] overflow-hidden rounded-xl border border-[#c2c6d2]">
              <div
                className="grid border-b border-[#c2c6d2] bg-[#f7f9fc]"
                style={{
                  gridTemplateColumns: `180px repeat(${Math.min(
                    units.length,
                    4,
                  )}, minmax(180px, 1fr))`,
                }}
              >
                <div className="p-4 text-sm font-bold text-[#424751]">
                  Feature
                </div>

                {units.slice(0, 4).map(
                  (unit) => (
                    <div
                      key={unit.id}
                      className="border-l border-[#c2c6d2] p-4"
                    >
                      <p className="text-sm font-bold text-[#00366c]">
                        {unit.unit}
                      </p>

                      <button
                        type="button"
                        onClick={() =>
                          onRemove(
                            unit.id,
                          )
                        }
                        className="mt-1 text-xs font-semibold text-[#795900] hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  ),
                )}
              </div>

              {[
                {
                  label: "Project",
                  value: (unit: InventoryUnit) =>
                    unit.project,
                },
                {
                  label: "Status",
                  value: (unit: InventoryUnit) =>
                    unit.status,
                },
                {
                  label: "Price",
                  value: (unit: InventoryUnit) =>
                    unit.price,
                },
                {
                  label: "Bedrooms",
                  value: (unit: InventoryUnit) =>
                    String(unit.beds || "—"),
                },
                {
                  label: "Bathrooms",
                  value: (unit: InventoryUnit) =>
                    String(unit.baths || "—"),
                },
                {
                  label: "Property Type",
                  value: (unit: InventoryUnit) =>
                    unit.property
                      .property_type ||
                    "—",
                },
                {
                  label: "Location",
                  value: (unit: InventoryUnit) =>
                    [
                      unit.property.city,
                      unit.property.state,
                    ]
                      .filter(Boolean)
                      .join(", ") ||
                    "—",
                },
                {
                  label: "Verified",
                  value: (unit: InventoryUnit) =>
                    unit.property
                      .is_verified
                      ? "Yes"
                      : "No",
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="grid border-b border-[#e0e3e6] last:border-b-0"
                  style={{
                    gridTemplateColumns: `180px repeat(${Math.min(
                      units.length,
                      4,
                    )}, minmax(180px, 1fr))`,
                  }}
                >
                  <div className="bg-[#f7f9fc] p-4 text-xs font-bold uppercase tracking-wide text-[#737782]">
                    {row.label}
                  </div>

                  {units.slice(0, 4).map(
                    (unit) => (
                      <div
                        key={unit.id}
                        className="border-l border-[#e0e3e6] p-4 text-sm font-semibold text-[#191c1e]"
                      >
                        {row.value(unit)}
                      </div>
                    ),
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
