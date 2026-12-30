import { useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Filter,
  Landmark,
  MessageCircle,
  Plus,
  Search,
  TrendingUp,
  Users,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../services/api";

type AgentDashboardResponse = {
  success: boolean;
  data: {
    role: string;
    summary: {
      total_listings: number;
      approved_listings: number;
      pending_listings: number;
      total_views: number;
      total_favorites: number;
    };
    recent_listings: AgentListing[];
  };
};

type AgentListing = {
  id: string;
  property_title: string;
  property_type?: string;
  property_category?: string;
  price: string | number;
  currency?: string;
  address?: string;
  city: string;
  state?: string;
  bedrooms?: number;
  bathrooms?: number;
  is_verified?: boolean;
  status?: string;
  availability_status: string;
  view_count: number;
  avg_rating?: number;
  images: Array<{
    id?: string;
    image_url?: string;
    url?: string;
    is_primary?: boolean;
  }>;
  user?: {
    id?: string;
    first_name?: string;
    last_name?: string;
  };
  created_at?: string;
};

type DashboardResponse = {
  success: boolean;
  data: AgentDashboardResponse["data"];
};

type UserResponse = {
  success: boolean;
  data: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    role: string;
    status: string;
    is_verified: boolean;
    avatar?: string | null;
  };
};

type MyPropertiesResponse = {
  success: boolean;
  data: {
    success?: boolean;
    data: {
      data: AgentListing[];
      meta: {
        total: number;
        page: number;
        limit: number;
        total_pages: number;
      };
    };
  };
};

type PropertyResponse = {
  success: boolean;
  data: AgentListing;
};

const formatCurrency = (
  value: string | number,
  currency = "NGN",
) => {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return String(value);
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
};

const getImage = (listing: AgentListing) => {
  const primaryImage = listing.images?.find(
    (image) => image.is_primary,
  );

  return (
    primaryImage?.image_url ||
    primaryImage?.url ||
    listing.images?.[0]?.image_url ||
    listing.images?.[0]?.url ||
    ""
  );
};

const getListingStatus = (listing: AgentListing) => {
  if (listing.status) {
    return listing.status;
  }

  if (listing.is_verified) {
    return "approved";
  }

  return "pending";
};

const AgentCollaborationPortal = () => {
  const navigate = useNavigate();

  const [showFab, setShowFab] = useState(false);

  const [dashboard, setDashboard] =
    useState<AgentDashboardResponse["data"] | null>(null);

  const [properties, setProperties] = useState<AgentListing[]>([]);

  const [user, setUser] =
    useState<UserResponse["data"] | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [showAllListings, setShowAllListings] =
    useState(false);

  const [selectedProperty, setSelectedProperty] =
    useState<AgentListing | null>(null);

  const [propertyLoading, setPropertyLoading] =
    useState(false);

  const [propertyError, setPropertyError] =
    useState("");

  useEffect(() => {
    const handleScroll = () => {
      setShowFab(window.scrollY > 120);
    };

    window.addEventListener("scroll", handleScroll, {
      passive: true,
    });

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  useEffect(() => {
    const accessToken = localStorage.getItem("access_token");

    if (!accessToken) {
      setError("Please log in to access the agent portal.");
      setLoading(false);
      return;
    }

    const fetchAgentData = async () => {
      try {
        setLoading(true);
        setError("");

        const [
          dashboardResponse,
          propertiesResponse,
          userResponse,
        ] = await Promise.all([
          api<DashboardResponse>("/dashboard/agent"),
          api<MyPropertiesResponse>("/user/my-properties"),
          api<UserResponse>("/user/fetch-user"),
        ]);

        if (!dashboardResponse?.success) {
          throw new Error("Unable to load the agent dashboard.");
        }

        if (!propertiesResponse?.success) {
          throw new Error("Unable to load your properties.");
        }

        if (!userResponse?.success) {
          throw new Error("Unable to load your profile.");
        }

        setDashboard(dashboardResponse.data);

        setProperties(
          propertiesResponse.data?.data?.data || [],
        );

        setUser(userResponse.data);
      } catch (requestError) {
        console.error(
          "Failed to load agent portal:",
          requestError,
        );

        const errorMessage =
          requestError instanceof Error
            ? requestError.message
            : "Unable to load agent dashboard.";

        setError(
          errorMessage.toLowerCase().includes("forbidden resource")
            ? "Register as an Agent for better experience."
            : errorMessage,
        );
      } finally {
        setLoading(false);
      }
    };

    void fetchAgentData();
  }, []);

  const listings = useMemo(() => {
    if (showAllListings) {
      return properties;
    }

    if (properties.length > 0) {
      return properties.slice(0, 6);
    }

    return dashboard?.recent_listings || [];
  }, [
    dashboard?.recent_listings,
    properties,
    showAllListings,
  ]);

  const summary = dashboard?.summary;

  const agentName = user
    ? `${user.first_name} ${user.last_name}`.trim()
    : "Agent";

  const portfolioLabel = summary
    ? `${summary.total_listings} Total Listings`
    : "Loading...";

  const openProperty = async (propertyId: string) => {
    try {
      setPropertyLoading(true);
      setPropertyError("");

      const response = await api<PropertyResponse>(
        `/property/${propertyId}`,
      );

      if (!response?.success || !response?.data) {
        throw new Error("Unable to load property details.");
      }

      setSelectedProperty(response.data);
    } catch (requestError) {
      console.error(
        "Failed to load property:",
        requestError,
      );

      setPropertyError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to load property details.",
      );
    } finally {
      setPropertyLoading(false);
    }
  };

  const openAgentMessagingHub = () => {
    navigate("/agent-messaging-hub");
  };

  const handleCommunicationKeyDown = (
    event: React.KeyboardEvent<HTMLDivElement>,
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openAgentMessagingHub();
    }
  };

  return (
    <div className="min-h-screen bg-background font-sans text-on-surface">
      <main className="mx-auto max-w-container-max pb-28">
        {/* Hero / Portfolio Summary */}
        <section className="px-margin-mobile pt-unit-lg">
          <div className="mb-unit-md flex flex-col gap-unit-xs">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-secondary-container px-2 py-1 text-[10px] font-bold text-on-secondary-container">
                AGENT PORTAL
              </span>

              {loading && (
                <span className="text-xs text-on-surface-variant">
                  Loading...
                </span>
              )}
            </div>

            <h2 className="text-headline-lg-mobile font-bold text-primary">
              Welcome, {agentName}
            </h2>

            <p className="text-body-md text-on-surface-variant">
              Your market overview for today.
            </p>
          </div>

          {error && (
            <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-medium text-[#00366c]">
                {error}
              </p>

              {error.toLowerCase().includes("register as an agent") && (
                <Link
                  to="/register"
                  className="inline-flex w-fit shrink-0 items-center justify-center rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91] focus:outline-none focus:ring-2 focus:ring-[#00366c] focus:ring-offset-2"
                >
                  Register as an Agent
                </Link>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            {/* Main Portfolio Card */}
            <div className="relative col-span-2 flex h-40 flex-col justify-between overflow-hidden rounded-[20px] bg-primary-container p-unit-md text-white shadow-sm">
              <div className="relative z-10">
                <p className="text-label-md text-on-primary-container">
                  Total Listings
                </p>

                <h3 className="mt-1 text-[32px] font-extrabold tracking-tight">
                  {loading ? "—" : summary?.total_listings ?? 0}
                </h3>
              </div>

              <div className="relative z-10 flex items-end justify-between">
                <div className="flex items-center gap-1 rounded-full bg-white/20 px-2 py-1 text-xs font-medium backdrop-blur-sm">
                  <TrendingUp size={14} />
                  <span>
                    {summary?.approved_listings ?? 0} approved
                  </span>
                </div>

                <span className="text-xs opacity-70">
                  {portfolioLabel}
                </span>
              </div>

              <div className="absolute -bottom-4 -right-4 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
            </div>

            {/* Total Views */}
            <div className="flex flex-col gap-2 rounded-[20px] border border-outline-variant bg-surface-container-lowest p-unit-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary-container/20">
                <TrendingUp
                  size={19}
                  className="text-secondary"
                />
              </div>

              <div>
                <p className="text-label-sm text-on-surface-variant">
                  Total Views
                </p>

                <p className="text-headline-md font-bold">
                  {loading ? "—" : summary?.total_views ?? 0}
                </p>
              </div>
            </div>

            {/* Favorites */}
            <div className="flex flex-col gap-2 rounded-[20px] border border-outline-variant bg-surface-container-lowest p-unit-md">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-tertiary-fixed">
                <MessageCircle
                  size={19}
                  className="text-tertiary"
                />
              </div>

              <div>
                <p className="text-label-sm text-on-surface-variant">
                  Favorites
                </p>

                <p className="text-headline-md font-bold">
                  {loading ? "—" : summary?.total_favorites ?? 0}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Agent Listing Status */}
        <section className="mt-unit-xl px-margin-mobile">
          <div className="mb-unit-md flex items-center justify-between">
            <h2 className="text-headline-md font-semibold text-primary">
              Listing Overview
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-outline-variant bg-white p-4">
              <p className="text-[11px] text-on-surface-variant">
                Total
              </p>

              <p className="mt-1 text-xl font-bold">
                {summary?.total_listings ?? 0}
              </p>
            </div>

            <div className="rounded-2xl border border-outline-variant bg-white p-4">
              <p className="text-[11px] text-on-surface-variant">
                Approved
              </p>

              <p className="mt-1 text-xl font-bold">
                {summary?.approved_listings ?? 0}
              </p>
            </div>

            <div className="rounded-2xl border border-outline-variant bg-white p-4">
              <p className="text-[11px] text-on-surface-variant">
                Pending
              </p>

              <p className="mt-1 text-xl font-bold">
                {summary?.pending_listings ?? 0}
              </p>
            </div>
          </div>
        </section>

        {/* New Inquiries */}
        <section className="mt-unit-xl px-margin-mobile">
          <div className="mb-unit-md flex items-center justify-between">
            <h2 className="text-headline-md font-semibold text-primary">
              New Inquiries
            </h2>

            <Link
              to="/agent-help-support-hub"
              className="text-label-md font-semibold text-primary hover:underline"
            >
              Contact Support
            </Link>
          </div>

          <div
            role="link"
            tabIndex={0}
            aria-label="Open Agent Messaging Hub"
            onClick={openAgentMessagingHub}
            onKeyDown={handleCommunicationKeyDown}
            className="group cursor-pointer rounded-[20px] border border-outline-variant bg-white p-5 transition-all hover:-translate-y-0.5 hover:border-primary hover:shadow-md focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
          >
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-primary-container text-white">
                <MessageCircle size={20} />
              </div>

              <div className="min-w-0 flex-1">
                <h4 className="text-label-md font-semibold">
                  Agent communication
                </h4>

                <p className="mt-1 text-label-sm text-on-surface-variant">
                  Connect with owners and partner brokers
                  through the collaboration hub.
                </p>
              </div>

              <ChevronRight
                size={18}
                className="mt-1 flex-shrink-0 transition-transform group-hover:translate-x-1"
              />
            </div>
          </div>
        </section>

        {/* Active Listings */}
        <section className="mt-unit-xl">
          <div className="mb-unit-md flex items-center justify-between px-margin-mobile">
            <h2 className="text-headline-md font-semibold text-primary">
              Active Listings
            </h2>

            <button
              type="button"
              onClick={() =>
                setShowAllListings((current) => !current)
              }
              className="rounded-lg bg-surface-container p-2 transition-colors hover:bg-surface-container-high"
              aria-label={
                showAllListings
                  ? "Show fewer listings"
                  : "Show all listings"
              }
              title={
                showAllListings
                  ? "Show fewer"
                  : "Show all"
              }
            >
              <Filter size={18} />
            </button>
          </div>

          {loading ? (
            <div className="px-margin-mobile">
              <div className="rounded-[20px] border border-outline-variant bg-white p-6 text-center text-sm text-on-surface-variant">
                Loading your listings...
              </div>
            </div>
          ) : listings.length === 0 ? (
            <div className="px-margin-mobile">
              <div className="rounded-[20px] border border-outline-variant bg-white p-6 text-center text-sm text-on-surface-variant">
                No listings found.
              </div>
            </div>
          ) : (
            <div className="hide-scrollbar flex gap-4 overflow-x-auto px-margin-mobile pb-4">
              {listings.map((listing) => {
                const image = getImage(listing);
                const status = getListingStatus(listing);

                return (
                  <article
                    key={listing.id}
                    className="min-w-[280px] overflow-hidden rounded-[20px] border border-outline-variant bg-white"
                  >
                    <div className="relative h-32 bg-surface-container">
                      {image ? (
                        <img
                          src={image}
                          alt={`${listing.property_title} property`}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-sm text-on-surface-variant">
                          No image
                        </div>
                      )}

                      <span
                        className={`absolute right-2 top-2 rounded-md bg-white/90 px-2 py-1 text-[10px] font-bold backdrop-blur-sm ${
                          status.toLowerCase() === "approved"
                            ? "text-primary"
                            : "text-tertiary"
                        }`}
                      >
                        {status.toUpperCase()}
                      </span>
                    </div>

                    <div className="p-unit-md">
                      <h4 className="truncate text-label-md font-semibold">
                        {listing.property_title}
                      </h4>

                      <p className="mt-1 truncate text-label-sm text-on-surface-variant">
                        {listing.city || "Location unavailable"}
                      </p>

                      <p className="mt-2 text-sm font-bold text-primary">
                        {formatCurrency(
                          listing.price,
                          listing.currency || "NGN",
                        )}
                      </p>

                      <div className="mt-3 grid grid-cols-3 gap-3">
                        <div className="flex flex-col">
                          <span className="text-[10px] uppercase text-on-surface-variant">
                            Views
                          </span>

                          <span className="text-label-md font-bold">
                            {listing.view_count ?? 0}
                          </span>
                        </div>

                        <div className="flex flex-col">
                          <span className="text-[10px] uppercase text-on-surface-variant">
                            Status
                          </span>

                          <span className="truncate text-label-md font-bold">
                            {listing.availability_status || "—"}
                          </span>
                        </div>

                        <div className="flex flex-col">
                          <span className="text-[10px] uppercase text-on-surface-variant">
                            ID
                          </span>

                          <span className="truncate text-label-md font-bold">
                            {listing.id.slice(0, 8)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void openProperty(listing.id)}
                        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-bold text-white transition hover:opacity-90"
                      >
                        View Property
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Collaboration Hub */}
        <section className="mt-unit-xl px-margin-mobile">
          <h2 className="mb-unit-md text-headline-md font-semibold text-primary">
            Collaborate
          </h2>

          <div className="relative overflow-hidden rounded-[24px] bg-tertiary-container p-unit-lg text-white shadow-lg">
            <div className="relative z-10">
              <div className="mb-2 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
                  <Users size={23} />
                </div>

                <h3 className="text-headline-md font-semibold">
                  Message Network
                </h3>
              </div>

              <p className="mb-4 max-w-xl text-label-md text-tertiary-fixed opacity-90">
                Direct contact with owners and partner
                brokers for faster closing.
              </p>

              <Link
                to="/messages"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-secondary-container py-3 font-bold text-on-secondary-container transition-transform hover:-translate-y-0.5 active:scale-[0.98]"
              >
                <MessageCircle size={18} />
                Open Collaboration Hub
              </Link>
            </div>

            <div className="absolute right-0 top-0 h-48 w-48 translate-x-1/4 -translate-y-1/2 rounded-full bg-white/5" />

            <div className="absolute bottom-0 left-0 h-32 w-32 rounded-full bg-secondary-container/10 blur-3xl" />
          </div>
        </section>

        {/* Agent Actions */}
        <section className="mt-unit-xl px-margin-mobile">
          <div className="grid grid-cols-2 gap-3">
            <Link
              to="/explore-properties"
              className="flex items-center gap-3 rounded-2xl border border-outline-variant bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-fixed">
                <Search size={19} className="text-primary" />
              </div>

              <div>
                <p className="text-sm font-bold text-primary">
                  Find Property
                </p>

                <p className="text-[11px] text-on-surface-variant">
                  Explore inventory
                </p>
              </div>
            </Link>

            <Link
              to="/invest"
              className="flex items-center gap-3 rounded-2xl border border-outline-variant bg-white p-4 transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary-container/30">
                <Landmark size={19} className="text-secondary" />
              </div>

              <div>
                <p className="text-sm font-bold text-primary">
                  Invest
                </p>

                <p className="text-[11px] text-on-surface-variant">
                  View opportunities
                </p>
              </div>
            </Link>
          </div>
        </section>
      </main>

      {/* Property Detail Loading / Error */}
      {(propertyLoading || propertyError) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-5">
          <div className="w-full max-w-md rounded-[24px] bg-white p-6 shadow-2xl">
            {propertyLoading ? (
              <div className="text-center">
                <p className="font-semibold text-primary">
                  Loading property...
                </p>

                <p className="mt-2 text-sm text-on-surface-variant">
                  Fetching the latest property details.
                </p>
              </div>
            ) : (
              <>
                <h3 className="font-semibold text-primary">
                  Unable to load property
                </h3>

                <p className="mt-2 text-sm text-red-600">
                  {propertyError}
                </p>

                <button
                  type="button"
                  onClick={() => setPropertyError("")}
                  className="mt-5 w-full rounded-xl bg-primary py-3 text-sm font-bold text-white"
                >
                  Close
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Property Detail Modal */}
      {selectedProperty && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 px-4 py-8">
          <div className="mx-auto max-w-2xl overflow-hidden rounded-[24px] bg-white shadow-2xl">
            <div className="relative h-56 bg-surface-container">
              {getImage(selectedProperty) ? (
                <img
                  src={getImage(selectedProperty)}
                  alt={`${selectedProperty.property_title} property`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-on-surface-variant">
                  No image
                </div>
              )}

              <button
                type="button"
                onClick={() => setSelectedProperty(null)}
                className="absolute right-4 top-4 rounded-full bg-white/90 px-4 py-2 text-sm font-bold text-primary shadow"
              >
                Close
              </button>
            </div>

            <div className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-secondary">
                    {selectedProperty.property_type || "Property"}
                  </p>

                  <h3 className="mt-1 text-2xl font-bold text-primary">
                    {selectedProperty.property_title}
                  </h3>

                  <p className="mt-1 text-sm text-on-surface-variant">
                    {selectedProperty.address ||
                      selectedProperty.city ||
                      "Location unavailable"}
                  </p>
                </div>

                <p className="text-lg font-bold text-primary">
                  {formatCurrency(
                    selectedProperty.price,
                    selectedProperty.currency || "NGN",
                  )}
                </p>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-surface-container p-3">
                  <p className="text-xs text-on-surface-variant">
                    Bedrooms
                  </p>
                  <p className="mt-1 font-bold">
                    {selectedProperty.bedrooms ?? "—"}
                  </p>
                </div>

                <div className="rounded-xl bg-surface-container p-3">
                  <p className="text-xs text-on-surface-variant">
                    Bathrooms
                  </p>
                  <p className="mt-1 font-bold">
                    {selectedProperty.bathrooms ?? "—"}
                  </p>
                </div>

                <div className="rounded-xl bg-surface-container p-3">
                  <p className="text-xs text-on-surface-variant">
                    Views
                  </p>
                  <p className="mt-1 font-bold">
                    {selectedProperty.view_count ?? 0}
                  </p>
                </div>

                <div className="rounded-xl bg-surface-container p-3">
                  <p className="text-xs text-on-surface-variant">
                    Rating
                  </p>
                  <p className="mt-1 font-bold">
                    {selectedProperty.avg_rating ?? "—"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedProperty(null);
                  navigate(`/property/${selectedProperty.id}`);
                }}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-bold text-white transition hover:opacity-90"
              >
                Open Full Property
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Action Button */}
      <button
        type="button"
        onClick={() =>
          window.scrollTo({
            top: 0,
            behavior: "smooth",
          })
        }
        className={`fixed bottom-24 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-2xl transition-all duration-300 active:scale-90 ${
          showFab
            ? "translate-y-0 scale-100 opacity-100"
            : "pointer-events-none translate-y-4 scale-90 opacity-0"
        }`}
        aria-label="Back to top"
      >
        <Plus size={30} />
      </button>
    </div>
  );
};

export default AgentCollaborationPortal;
