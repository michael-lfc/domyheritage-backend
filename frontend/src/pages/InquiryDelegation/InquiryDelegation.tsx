import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CircleCheck,
  Edit3,
  Search,
  Send,
  Sparkles,
  UserRound,
  Users,
  Verified,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { api } from "../../services/api";

type Agent = {
  id: number;
  name: string;
  initials: string;
  specialty: string;
  location: string;
  status: "Available" | "Busy" | "At Capacity";
  capacity: "High Capacity" | "Med Capacity" | "At Capacity";
  verified?: boolean;
};

type AgentDashboardResponse = {
  success?: boolean;
  data?: {
    role?: string;
    summary?: {
      total_listings?: number;
      approved_listings?: number;
      pending_listings?: number;
      total_views?: number;
      total_favorites?: number;
    };
    recent_listings?: Array<{
      id?: string;
      property_title?: string;
      status?: string;
      availability_status?: string;
      view_count?: number;
      city?: string;
      price?: string | number;
      images?: unknown[];
    }>;
  };
};

type UserProfileResponse = {
  success?: boolean;
  data?: {
    id?: string;
    first_name?: string;
    last_name?: string;
    email?: string;
    role?: string;
    avatar?: string | null;
    city?: string;
    state?: string;
    agency_name?: string;
  };
};

type PropertyResponse = {
  success?: boolean;
  data?: {
    id?: string;
    property_title?: string;
    property_type?: string;
    property_category?: string;
    price?: string;
    currency?: string;
    address?: string;
    city?: string;
    state?: string;
    country?: string;
    bedrooms?: number;
    bathrooms?: number;
    parking_spaces?: number;
    property_description?: string;
    images?: unknown[];
    amenities?: unknown[];
    reviews?: unknown[];
    avg_rating?: number;
    view_count?: number;
    status?: string;
    availability_status?: string;
    is_verified?: boolean;
    user?: unknown;
    created_at?: string;
  };
};

type AiAssistantResponse = {
  success?: boolean;
  data?: {
    response?: string;
  };
};

const agents: Agent[] = [
  {
    id: 1,
    name: "Sarah Jenkins",
    initials: "SJ",
    specialty: "Luxury Residential",
    location: "Downtown",
    status: "Available",
    capacity: "High Capacity",
    verified: true,
  },
  {
    id: 2,
    name: "Michael Chen",
    initials: "MC",
    specialty: "Commercial",
    location: "Westside",
    status: "Available",
    capacity: "Med Capacity",
  },
  {
    id: 3,
    name: "Robert Johnson",
    initials: "RJ",
    specialty: "Residential",
    location: "Suburbs",
    status: "At Capacity",
    capacity: "At Capacity",
  },
  {
    id: 4,
    name: "Amelia Brooks",
    initials: "AB",
    specialty: "Luxury Residential",
    location: "Midtown",
    status: "Available",
    capacity: "High Capacity",
    verified: true,
  },
];

const filters = [
  "Available Now",
  "Luxury Residential",
  "Commercial",
];

const initialSummary =
  "Based on the available lead information, the client is actively interested in the property. Review the latest property details and communication history before continuing the engagement.";

export default function InquiryDelegation() {
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("Available Now");
  const [selectedAgentId, setSelectedAgentId] = useState(1);

  const [summary, setSummary] = useState(initialSummary);
  const [editingSummary, setEditingSummary] = useState(false);
  const [ccMe, setCcMe] = useState(true);
  const [delegated, setDelegated] = useState(false);

  const [dashboard, setDashboard] =
    useState<AgentDashboardResponse["data"] | null>(null);

  const [user, setUser] =
    useState<UserProfileResponse["data"] | null>(null);

  const [property, setProperty] =
    useState<PropertyResponse["data"] | null>(null);

  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [loadingProperty, setLoadingProperty] = useState(false);
  const [loadingAiSummary, setLoadingAiSummary] = useState(false);

  const selectedAgent =
    agents.find((agent) => agent.id === selectedAgentId) ?? agents[0];

  useEffect(() => {
    let mounted = true;

    const loadAgentData = async () => {
      setLoadingDashboard(true);

      try {
        const [dashboardResponse, userResponse] =
          await Promise.all([
            api<AgentDashboardResponse>(
              "/dashboard/agent",
            ),
            api<UserProfileResponse>(
              "/user/fetch-user",
            ),
          ]);

        if (!mounted) {
          return;
        }

        setDashboard(dashboardResponse.data ?? null);
        setUser(userResponse.data ?? null);
      } catch (error) {
        console.error(
          "Failed to load agent delegation data:",
          error,
        );
      } finally {
        if (mounted) {
          setLoadingDashboard(false);
        }
      }
    };

    void loadAgentData();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const propertyId =
      dashboard?.recent_listings?.[0]?.id;

    if (!propertyId) {
      setProperty(null);
      return;
    }

    let mounted = true;

    const loadProperty = async () => {
      setLoadingProperty(true);

      try {
        const response =
          await api<PropertyResponse>(
            `/property/${encodeURIComponent(propertyId)}`,
          );

        if (mounted) {
          setProperty(response.data ?? null);
        }
      } catch (error) {
        console.error(
          "Failed to load property details:",
          error,
        );

        if (mounted) {
          setProperty(null);
        }
      } finally {
        if (mounted) {
          setLoadingProperty(false);
        }
      }
    };

    void loadProperty();

    return () => {
      mounted = false;
    };
  }, [dashboard?.recent_listings]);

  useEffect(() => {
    const propertyId = property?.id;

    if (!propertyId || editingSummary) {
      return;
    }

    let mounted = true;

    const generateAiSummary = async () => {
      setLoadingAiSummary(true);

      try {
        const response =
          await api<AiAssistantResponse>(
            "/ai/assistant",
            {
              method: "POST",
              body: JSON.stringify({
                prompt: [
                  "Create a concise professional handover summary for an estate agent delegating a lead.",
                  "Use only the property information supplied below.",
                  "Do not invent client communications, negotiation history, preferences, budget, or facts that are not provided.",
                  "Mention the property type, location, price, availability, bedrooms, bathrooms, verification status, views, and relevant description when available.",
                  "Write one professional paragraph suitable for an internal agent handover.",
                  "",
                  `Property title: ${
                    property.property_title || "Not provided"
                  }`,
                  `Property type: ${
                    property.property_type ||
                    property.property_category ||
                    "Not provided"
                  }`,
                  `Location: ${
                    [
                      property.address,
                      property.city,
                      property.state,
                      property.country,
                    ]
                      .filter(Boolean)
                      .join(", ") || "Not provided"
                  }`,
                  `Price: ${
                    property.price
                      ? `${property.currency || ""} ${
                          property.price
                        }`.trim()
                      : "Not provided"
                  }`,
                  `Bedrooms: ${
                    property.bedrooms ?? "Not provided"
                  }`,
                  `Bathrooms: ${
                    property.bathrooms ?? "Not provided"
                  }`,
                  `Availability: ${
                    property.availability_status ||
                    "Not provided"
                  }`,
                  `Status: ${
                    property.status || "Not provided"
                  }`,
                  `Verified: ${
                    property.is_verified === undefined
                      ? "Not provided"
                      : property.is_verified
                        ? "Yes"
                        : "No"
                  }`,
                  `Views: ${
                    property.view_count ?? "Not provided"
                  }`,
                  `Description: ${
                    property.property_description ||
                    "Not provided"
                  }`,
                ].join("\n"),
              }),
            },
          );

        const generatedSummary =
          response.data?.response?.trim();

        if (mounted && generatedSummary) {
          setSummary(generatedSummary);
        }
      } catch (error) {
        console.error(
          "Failed to generate AI handover summary:",
          error,
        );
      } finally {
        if (mounted) {
          setLoadingAiSummary(false);
        }
      }
    };

    void generateAiSummary();

    return () => {
      mounted = false;
    };
  }, [property?.id, editingSummary]);

  const filteredAgents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return agents.filter((agent) => {
      const matchesSearch =
        !query ||
        agent.name.toLowerCase().includes(query) ||
        agent.specialty.toLowerCase().includes(query) ||
        agent.location.toLowerCase().includes(query);

      const matchesFilter =
        activeFilter === "Available Now"
          ? agent.status === "Available"
          : agent.specialty === activeFilter;

      return matchesSearch && matchesFilter;
    });
  }, [search, activeFilter]);

  const onlineAgents = agents.filter(
    (agent) => agent.status !== "At Capacity",
  ).length;

  const propertyTitle =
    property?.property_title ||
    dashboard?.recent_listings?.[0]?.property_title ||
    "Property";

  const propertyLocation =
    [property?.city, property?.state]
      .filter(Boolean)
      .join(", ") ||
    dashboard?.recent_listings?.[0]?.city ||
    "Location unavailable";

  const propertyPrice =
    property?.price ||
    dashboard?.recent_listings?.[0]?.price;

  const propertyViews =
    property?.view_count ??
    dashboard?.recent_listings?.[0]?.view_count;

  const propertyStatus =
    property?.status ||
    dashboard?.recent_listings?.[0]?.status;

  const agentName =
    [user?.first_name, user?.last_name]
      .filter(Boolean)
      .join(" ") ||
    "Agent";

  const agentInitials =
    [user?.first_name?.[0], user?.last_name?.[0]]
      .filter(Boolean)
      .join("")
      .toUpperCase() || "AG";

  const dashboardSummary = dashboard?.summary;

  const handleDelegate = () => {
    /*
     * No delegation endpoint is currently documented in the supplied
     * backend Swagger/API list. Therefore this remains a UI state change
     * and does not pretend that ownership was persisted server-side.
     */
    setDelegated(true);
  };

  if (delegated) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto flex min-h-[70vh] max-w-2xl items-center justify-center">
          <section className="w-full rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm sm:p-12">
            <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
              <CircleCheck className="h-9 w-9 text-emerald-600" />
            </div>

            <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-emerald-600">
              Delegation Complete
            </p>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Lead delegation prepared
            </h1>

            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-slate-600 sm:text-base">
              {propertyTitle} is ready to be handed over to{" "}
              <span className="font-semibold text-slate-900">
                {selectedAgent.name}
              </span>
              .{" "}
              {ccMe
                ? "You will remain copied on future updates."
                : ""}
            </p>

            <div className="mt-8 rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-left text-xs leading-5 text-amber-800">
              The current backend API documentation does not expose
              an inquiry/lead delegation endpoint, so this action has
              not persisted ownership on the server.
            </div>

            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link
                to="/inquiry-management"
                className="inline-flex items-center justify-center rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
              >
                View Inquiry Management
              </Link>

              <button
                type="button"
                onClick={() => setDelegated(false)}
                className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Delegate Another Lead
              </button>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto w-full max-w-7xl px-4 py-6 pb-10 sm:px-6 lg:px-8 lg:py-10">
        <section className="mb-7">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
            <Link
              to="/inquiry-management"
              className="inline-flex items-center gap-1 transition hover:text-[#00366c]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Inquiry Management
            </Link>

            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />

            <span className="text-[#00366c]">
              Delegate Lead
            </span>
          </div>

          <div className="max-w-3xl">
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              Agent Team Delegation
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">
              Transfer ownership of hot leads or active
              negotiations to available team members while
              maintaining full institutional continuity.
            </p>
          </div>
        </section>

        <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">
              Agent
            </p>
            <p className="mt-1 truncate text-sm font-semibold text-slate-900">
              {loadingDashboard ? "Loading..." : agentName}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">
              Approved Listings
            </p>
            <p className="mt-1 text-lg font-bold text-[#00366c]">
              {loadingDashboard
                ? "—"
                : dashboardSummary?.approved_listings ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">
              Total Views
            </p>
            <p className="mt-1 text-lg font-bold text-[#00366c]">
              {loadingDashboard
                ? "—"
                : dashboardSummary?.total_views ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">
              Favorites
            </p>
            <p className="mt-1 text-lg font-bold text-[#00366c]">
              {loadingDashboard
                ? "—"
                : dashboardSummary?.total_favorites ?? 0}
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="flex min-h-0 flex-col gap-5 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center gap-2">
                <Users className="h-5 w-5 text-[#00366c]" />

                <label
                  htmlFor="agent-search"
                  className="text-sm font-semibold text-slate-900"
                >
                  Find Colleague
                </label>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                <input
                  id="agent-search"
                  type="search"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Search by name, expertise, or location..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#00366c] focus:bg-white focus:ring-2 focus:ring-[#00366c]/10"
                />
              </div>

              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {filters.map((filter) => {
                  const active = activeFilter === filter;

                  return (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setActiveFilter(filter)}
                      className={[
                        "whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition",
                        active
                          ? "bg-[#00366c] text-white"
                          : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100",
                      ].join(" ")}
                    >
                      {filter}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex min-h-[430px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="text-lg font-semibold text-slate-950">
                    Available Agents
                  </h2>

                  <p className="mt-0.5 text-xs text-slate-500">
                    Choose who should receive this lead.
                  </p>
                </div>

                <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                  {onlineAgents} Online
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-3">
                {filteredAgents.length === 0 ? (
                  <div className="flex h-full min-h-[300px] flex-col items-center justify-center px-6 text-center">
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                      <UserRound className="h-6 w-6 text-slate-400" />
                    </div>

                    <h3 className="font-semibold text-slate-900">
                      No matching agents
                    </h3>

                    <p className="mt-1 text-sm text-slate-500">
                      Try another name, expertise, location,
                      or filter.
                    </p>
                  </div>
                ) : (
                  filteredAgents.map((agent) => {
                    const selected =
                      agent.id === selectedAgentId;

                    const unavailable =
                      agent.status === "At Capacity";

                    return (
                      <button
                        key={agent.id}
                        type="button"
                        disabled={unavailable}
                        onClick={() =>
                          setSelectedAgentId(agent.id)
                        }
                        className={[
                          "relative mb-2 flex w-full items-center justify-between rounded-xl border p-3 text-left transition last:mb-0",
                          selected
                            ? "border-[#00366c]/20 bg-blue-50/70"
                            : "border-transparent hover:border-slate-200 hover:bg-slate-50",
                          unavailable
                            ? "cursor-not-allowed opacity-60"
                            : "cursor-pointer",
                        ].join(" ")}
                      >
                        {selected && (
                          <span className="absolute bottom-0 left-0 top-0 w-1 rounded-l-xl bg-[#00366c]" />
                        )}

                        <span className="flex min-w-0 items-center gap-3">
                          <span className="relative flex-shrink-0">
                            <span
                              className={[
                                "flex h-12 w-12 items-center justify-center rounded-full border text-sm font-bold",
                                selected
                                  ? "border-blue-200 bg-white text-[#00366c]"
                                  : "border-slate-200 bg-slate-100 text-slate-600",
                              ].join(" ")}
                            >
                              {agent.initials}
                            </span>

                            <span
                              className={[
                                "absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white",
                                agent.status === "Available"
                                  ? "bg-emerald-500"
                                  : "bg-red-500",
                              ].join(" ")}
                            />
                          </span>

                          <span className="min-w-0">
                            <span className="flex items-center gap-1 text-sm font-semibold text-slate-900">
                              {agent.name}

                              {agent.verified && (
                                <Verified className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                              )}
                            </span>

                            <span className="mt-0.5 block truncate text-xs text-slate-500">
                              {agent.specialty} •{" "}
                              {agent.location}
                            </span>
                          </span>
                        </span>

                        <span className="ml-3 flex flex-shrink-0 flex-col items-end gap-1">
                          <span
                            className={[
                              "rounded-full px-2 py-1 text-[10px] font-bold",
                              agent.capacity ===
                              "High Capacity"
                                ? "bg-emerald-50 text-emerald-700"
                                : agent.capacity ===
                                    "Med Capacity"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-red-50 text-red-700",
                            ].join(" ")}
                          >
                            {agent.capacity}
                          </span>

                          {selected ? (
                            <Check className="h-4 w-4 text-[#00366c]" />
                          ) : (
                            <span className="h-4 w-4 rounded-full border border-slate-300" />
                          )}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </section>

          <section className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
                  <div>
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-red-50 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-red-700">
                        Hot Lead
                      </span>

                      <span className="text-xs font-medium text-slate-500">
                        {property?.id
                          ? `ID: ${property.id}`
                          : "ID unavailable"}
                      </span>
                    </div>

                    <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
                      {propertyTitle}
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Client: Lead information unavailable
                      {" • "}
                      {propertyPrice
                        ? `Budget: ${
                            property?.currency || ""
                          } ${propertyPrice}`.trim()
                        : "Budget unavailable"}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                      {propertyLocation && (
                        <span>
                          Location: {propertyLocation}
                        </span>
                      )}

                      {propertyViews !== undefined && (
                        <span>
                          • Views: {propertyViews}
                        </span>
                      )}

                      {propertyStatus && (
                        <span>
                          • Status: {propertyStatus}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex w-fit min-w-[84px] flex-col items-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      Probability
                    </span>

                    <span className="mt-0.5 text-xl font-bold text-[#00366c]">
                      —
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                {loadingProperty && (
                  <div className="mb-5 rounded-xl border border-blue-100 bg-blue-50/50 px-4 py-3 text-xs font-medium text-[#00366c]">
                    Loading property details...
                  </div>
                )}

                {user && (
                  <div className="mb-5 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    {user.avatar ? (
                      <img
                        src={user.avatar}
                        alt={agentName}
                        className="h-11 w-11 rounded-full object-cover"
                      />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-sm font-bold text-[#00366c] shadow-sm ring-1 ring-slate-200">
                        {agentInitials}
                      </div>
                    )}

                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        Logged-in Agent
                      </p>

                      <p className="mt-0.5 font-semibold text-slate-900">
                        {agentName}
                      </p>

                      <p className="text-xs text-slate-500">
                        {user.role || "Agent"}
                        {user.agency_name
                          ? ` • ${user.agency_name}`
                          : ""}
                      </p>
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-[#00366c]">
                      <Sparkles className="h-5 w-5" />

                      <h3 className="text-sm font-bold">
                        Heritage AI Handover Summary
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setEditingSummary(
                          (value) => !value,
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-white hover:text-[#00366c]"
                    >
                      {editingSummary ? (
                        <>
                          <X className="h-3.5 w-3.5" />
                          Done
                        </>
                      ) : (
                        <>
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </>
                      )}
                    </button>
                  </div>

                  {loadingAiSummary && !editingSummary && (
                    <div className="mb-3 rounded-xl border border-blue-100 bg-white p-3 text-sm text-slate-500">
                      Generating an AI handover summary...
                    </div>
                  )}

                  {editingSummary ? (
                    <textarea
                      value={summary}
                      onChange={(event) =>
                        setSummary(event.target.value)
                      }
                      className="min-h-[170px] w-full resize-none rounded-xl border border-slate-200 bg-white p-3 text-sm leading-6 text-slate-700 outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                    />
                  ) : (
                    <div className="rounded-xl border border-slate-200/80 bg-white p-3">
                      <p className="text-sm leading-6 text-slate-700">
                        {summary}
                      </p>
                    </div>
                  )}

                  <p className="mt-2 text-right text-[11px] text-slate-500">
                    Review and edit the AI summary before
                    delegating.
                  </p>
                </div>

                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-sm font-bold text-[#00366c] shadow-sm ring-1 ring-slate-200">
                        {selectedAgent.initials}
                      </div>

                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                          Delegating to
                        </p>

                        <p className="mt-0.5 font-semibold text-slate-900">
                          {selectedAgent.name}
                        </p>

                        <p className="text-xs text-slate-500">
                          {selectedAgent.specialty} •{" "}
                          {selectedAgent.location}
                        </p>
                      </div>
                    </div>

                    <span
                      className={[
                        "hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold sm:flex",
                        selectedAgent.status === "Available"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700",
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "h-1.5 w-1.5 rounded-full",
                          selectedAgent.status === "Available"
                            ? "bg-emerald-500"
                            : "bg-red-500",
                        ].join(" ")}
                      />

                      {selectedAgent.status}
                    </span>
                  </div>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-5">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                    <label className="flex cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={ccMe}
                        onChange={(event) =>
                          setCcMe(event.target.checked)
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#00366c] focus:ring-[#00366c]"
                      />

                      <span className="text-sm font-medium text-slate-700">
                        CC me on future updates
                      </span>
                    </label>

                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                      <Link
                        to="/inquiry-management"
                        className="inline-flex items-center justify-center rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                      >
                        Cancel
                      </Link>

                      <button
                        type="button"
                        onClick={handleDelegate}
                        disabled={
                          selectedAgent.status ===
                          "At Capacity"
                        }
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" />
                        Delegate to{" "}
                        {selectedAgent.name.split(" ")[0]}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
