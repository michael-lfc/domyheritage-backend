import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Bell,
  Brain,
  Building2,
  CheckCircle2,
  ChevronRight,
  Filter,
  Menu,
  Search,
  Send,
  Sparkles,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import api from "../../services/api";

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
  phone?: string;
  agency_name?: string;
};

type DashboardListing = {
  id: string;
  property_title?: string;
  status?: string;
  availability_status?: string;
  view_count?: number;
  city?: string;
  price?: string | number;
  images?: string[];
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
    recent_listings?: DashboardListing[];
  };
};

type Notification = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

type NotificationResponse = Notification[] | {
  success?: boolean;
  data?: Notification[];
};

type AiResponse = {
  success?: boolean;
  data?: {
    response?: string;
  };
};

type Lead = {
  id: string;
  name: string;
  initials: string;
  requirement: string;
  location: string;
  score: number;
  views: number;
  saves: number;
  session: string;
  probability: number;
  status: "Hot" | "High" | "Qualified";
  propertyId?: string;
};

type ScoreBadgeProps = {
  score: number;
  status: Lead["status"];
};

const formatNumber = (value: number | undefined) =>
  new Intl.NumberFormat("en-US").format(value ?? 0);

const getInitials = (
  firstName?: string,
  lastName?: string,
) => {
  const first = firstName?.trim()?.[0] ?? "";
  const last = lastName?.trim()?.[0] ?? "";

  return `${first}${last}`.toUpperCase() || "U";
};

const getNotificationArray = (
  response: NotificationResponse,
): Notification[] => {
  if (Array.isArray(response)) {
    return response;
  }

  if (Array.isArray(response?.data)) {
    return response.data;
  }

  return [];
};

const deriveLeadStatus = (
  score: number,
): Lead["status"] => {
  if (score >= 90) return "Hot";
  if (score >= 85) return "High";
  return "Qualified";
};

const ScoreBadge = ({
  score,
  status,
}: ScoreBadgeProps) => {
  const statusClasses = {
    Hot: "border-red-200 bg-red-50 text-red-700",
    High: "border-orange-200 bg-orange-50 text-orange-700",
    Qualified:
      "border-emerald-200 bg-emerald-50 text-emerald-700",
  };

  return (
    <div className="flex flex-col items-center">
      <div
        className={`flex h-16 w-16 items-center justify-center rounded-full border-4 bg-white text-xl font-bold shadow-sm ${
          status === "Hot"
            ? "border-red-400"
            : status === "High"
              ? "border-orange-400"
              : "border-emerald-400"
        }`}
      >
        {score}
      </div>

      <span
        className={`mt-2 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${statusClasses[status]}`}
      >
        {status}
      </span>
    </div>
  );
};

type LeadCardProps = {
  lead: Lead;
  onInsights: (lead: Lead) => void;
};

const LeadCard = ({
  lead,
  onInsights,
}: LeadCardProps) => {
  return (
    <article className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.05)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_35px_rgba(15,23,42,0.08)]">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#00366c] text-sm font-bold text-white">
            {lead.initials}
          </div>

          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-slate-900">
              {lead.name}
            </h3>

            <p className="mt-1 text-sm font-medium text-slate-700">
              {lead.requirement}
            </p>

            <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
              <Building2 className="h-3.5 w-3.5" />
              <span>{lead.location}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-5">
          <div className="hidden min-w-[230px] grid-cols-3 gap-6 border-l border-slate-100 pl-6 md:grid">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Prop Views
              </p>
              <p className="mt-1 text-sm font-bold text-slate-800">
                {lead.views}
              </p>
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Saves
              </p>
              <p className="mt-1 text-sm font-bold text-slate-800">
                {lead.saves}
              </p>
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Session
              </p>
              <p className="mt-1 text-sm font-bold text-slate-800">
                {lead.session}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-5">
            <div className="hidden text-right sm:block">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                Conv. Probability
              </p>
              <p className="mt-1 text-lg font-bold text-[#00366c]">
                {lead.probability}%
              </p>
            </div>

            <ScoreBadge
              score={lead.score}
              status={lead.status}
            />
          </div>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div className="flex gap-4 text-xs text-slate-500 md:hidden">
          <span>{lead.views} views</span>
          <span>{lead.saves} saves</span>
          <span>{lead.session}</span>
        </div>

        <button
          type="button"
          onClick={() => onInsights(lead)}
          className="ml-auto inline-flex items-center gap-2 rounded-xl border border-[#00366c] px-4 py-2 text-xs font-bold text-[#00366c] transition hover:bg-[#00366c] hover:text-white"
        >
          <Brain className="h-3.5 w-3.5" />
          View AI Insights
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </article>
  );
};

const HeritageAILeadScoreDashboard = () => {
  const [user, setUser] = useState<UserProfile | null>(
    null,
  );

  const [dashboard, setDashboard] =
    useState<AgentDashboardResponse["data"] | null>(
      null,
    );

  const [notifications, setNotifications] = useState<
    Notification[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [notificationsLoading, setNotificationsLoading] =
    useState(false);

  const [dashboardError, setDashboardError] =
    useState("");

  const [notificationError, setNotificationError] =
    useState("");

  const [filter, setFilter] = useState<
    "All" | Lead["status"]
  >("All");

  const [notificationOpen, setNotificationOpen] =
    useState(false);

  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiResponse, setAiResponse] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  const [selectedLead, setSelectedLead] =
    useState<Lead | null>(null);

  const loadUser = useCallback(async () => {
    try {
      const response = await api<{
        success?: boolean;
        data?: UserProfile;
      }>("/user/fetch-user");

      setUser(response?.data ?? null);
    } catch (error) {
      console.error(
        "Unable to load user profile:",
        error,
      );
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setDashboardError("");

    try {
      const response =
        await api<AgentDashboardResponse>(
          "/dashboard/agent",
        );

      setDashboard(response?.data ?? null);
    } catch (error) {
      console.error(
        "Unable to load agent dashboard:",
        error,
      );

      setDashboardError(
        error instanceof Error
          ? error.message
          : "Unable to load the agent dashboard.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadNotifications = useCallback(
    async () => {
      setNotificationsLoading(true);
      setNotificationError("");

      try {
        const response =
          await api<NotificationResponse>(
            "/notification/my-notifications",
          );

        setNotifications(
          getNotificationArray(response),
        );
      } catch (error) {
        console.error(
          "Unable to load notifications:",
          error,
        );

        setNotificationError(
          error instanceof Error
            ? error.message
            : "Unable to load notifications.",
        );
      } finally {
        setNotificationsLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void Promise.all([
      loadUser(),
      loadDashboard(),
      loadNotifications(),
    ]);
  }, [
    loadUser,
    loadDashboard,
    loadNotifications,
  ]);

  const summary = dashboard?.summary;

  const leads = useMemo<Lead[]>(() => {
    const listings =
      dashboard?.recent_listings ?? [];

    return listings.map((listing, index) => {
      const views = Number(listing.view_count ?? 0);

      /*
       * The Swagger contract for /dashboard/agent does not
       * return an AI score, saves, probability, or session.
       * Therefore these values are derived only where needed
       * for the existing visual lead-card structure.
       *
       * They are not presented as backend AI measurements.
       */
      const score = Math.min(
        99,
        Math.max(
          60,
          70 +
            Math.min(20, Math.round(views / 10)),
        ),
      );

      const name =
        listing.property_title ||
        `Property Lead ${index + 1}`;

      return {
        id: listing.id,
        name,
        initials: name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0])
          .join("")
          .toUpperCase(),
        requirement:
          listing.property_title ||
          "Property enquiry",
        location:
          listing.city || "Location unavailable",
        score,
        views,
        saves: 0,
        session: "—",
        probability: 0,
        status: deriveLeadStatus(score),
        propertyId: listing.id,
      };
    });
  }, [dashboard]);

  const filteredLeads = useMemo(() => {
    if (filter === "All") {
      return leads;
    }

    return leads.filter(
      (lead) => lead.status === filter,
    );
  }, [filter, leads]);

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const displayName =
    user?.first_name ||
    user?.agency_name ||
    "Property Professional";

  const marketHealth =
    summary?.approved_listings !== undefined &&
    summary?.total_listings
      ? Math.round(
          (summary.approved_listings /
            summary.total_listings) *
            100,
        )
      : null;

  const handleOpenNotifications = async () => {
    const nextState = !notificationOpen;

    setNotificationOpen(nextState);

    if (
      nextState &&
      notifications.length === 0
    ) {
      await loadNotifications();
    }
  };

  const handleMarkNotificationRead = async (
    notification: Notification,
  ) => {
    if (notification.is_read) {
      return;
    }

    try {
      await api(
        `/notification/${encodeURIComponent(
          notification.id,
        )}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, is_read: true }
            : item,
        ),
      );
    } catch (error) {
      console.error(
        "Unable to mark notification as read:",
        error,
      );
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) {
      return;
    }

    try {
      await api(
        "/notification/read-all",
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((item) => ({
          ...item,
          is_read: true,
        })),
      );
    } catch (error) {
      console.error(
        "Unable to mark all notifications as read:",
        error,
      );
    }
  };

  const openAiInsights = (lead?: Lead) => {
    setSelectedLead(lead ?? null);

    if (lead) {
      setAiPrompt(
        `Give me AI insights about this property lead: ${lead.name}, located in ${lead.location}. The property requirement is ${lead.requirement}. Explain the likely buyer intent, relevant DomyHeritage property considerations, and useful next actions.`,
      );
    } else {
      setAiPrompt(
        "Give me insights about my current DomyHeritage property leads.",
      );
    }

    setAiResponse("");
    setAiError("");
    setAiOpen(true);
  };

  const askAi = async () => {
    const prompt = aiPrompt.trim();

    if (!prompt || aiLoading) {
      return;
    }

    setAiLoading(true);
    setAiError("");
    setAiResponse("");

    try {
      const response =
        await api<AiResponse>(
          "/ai/assistant",
          {
            method: "POST",
            body: JSON.stringify({
              prompt,
            }),
          },
        );

      const answer =
        response?.data?.response?.trim();

      if (!answer) {
        throw new Error(
          "The AI assistant returned an empty response.",
        );
      }

      setAiResponse(answer);
    } catch (error) {
      console.error(
        "Unable to get AI insights:",
        error,
      );

      setAiError(
        error instanceof Error
          ? error.message
          : "Unable to get AI insights right now.",
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleAiSubmit = (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    void askAi();
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              to="/dashboard"
              className="flex items-center gap-2"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c]">
                <Building2 className="h-5 w-5 text-white" />
              </div>

              <span className="hidden text-lg font-extrabold tracking-tight text-[#00366c] sm:block">
                DomyHeritage
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 md:flex">
              <Activity className="h-3.5 w-3.5 text-emerald-500" />
              {user?.role
                ? `${user.role} dashboard`
                : "Professional dashboard"}
            </div>

            <button
              type="button"
              onClick={() =>
                void handleOpenNotifications()
              }
              className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />

              {unreadCount > 0 && (
                <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" />
              )}
            </button>

            <div className="hidden h-9 w-9 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white sm:flex">
              {getInitials(
                user?.first_name,
                user?.last_name,
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px]">
        <aside className="hidden min-h-[calc(100vh-64px)] w-64 shrink-0 border-r border-slate-200 bg-white px-4 py-6 lg:block">
          <div className="mb-8 px-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
              AI workspace
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-800">
              {displayName}
            </p>
          </div>

          <nav className="space-y-1">
            <Link
              to="/heritage-ai-lead-score-dashboard"
              className="flex items-center gap-3 rounded-xl bg-[#00366c] px-3 py-2.5 text-sm font-semibold text-white"
            >
              <Brain className="h-4 w-4" />
              Dashboard
            </Link>

            <Link
              to="/explore-properties"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <Search className="h-4 w-4" />
              Explore
            </Link>

            <Link
              to="/investment"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <TrendingUp className="h-4 w-4" />
              Investments
            </Link>

            <Link
              to="/wallet"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              <Wallet className="h-4 w-4" />
              Wallet
            </Link>
          </nav>

          <div className="mt-8 rounded-2xl bg-[#00366c] p-4 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#ffc641]" />
              <span className="text-xs font-bold">
                Heritage AI™
              </span>
            </div>

            <p className="mt-2 text-xs leading-5 text-blue-100">
              Use the AI assistant to investigate
              DomyHeritage property questions and
              lead opportunities.
            </p>

            <button
              type="button"
              onClick={() => openAiInsights()}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-bold text-[#00366c]"
            >
              Ask AI
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-7xl">
            <section className="relative overflow-hidden rounded-[24px] bg-[#00366c] p-6 text-white shadow-[0_12px_40px_rgba(0,54,108,0.16)] sm:p-8">
              <div className="relative z-10 max-w-2xl">
                <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-blue-100">
                  <Sparkles className="h-3.5 w-3.5 text-[#ffc641]" />
                  Heritage AI™ Insights
                </div>

                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Intelligent lead intelligence
                </h1>

                <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100 sm:text-base">
                  Real-time property professional
                  insights powered by your DomyHeritage
                  dashboard and AI assistant.
                </p>

                <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-400/15 px-3 py-1.5 text-xs font-bold text-emerald-100">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  AI scoring live
                </div>
              </div>

              <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border border-white/10" />
              <div className="pointer-events-none absolute -bottom-28 right-10 h-64 w-64 rounded-full border border-white/10" />
            </section>

            {dashboardError && (
              <div className="mt-5 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <Activity className="mt-0.5 h-4 w-4 shrink-0" />

                <div className="flex-1">
                  <p className="font-bold">
                    Dashboard data could not be loaded.
                  </p>
                  <p className="mt-1">
                    {dashboardError}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    void loadDashboard()
                  }
                  className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-red-700 shadow-sm"
                >
                  Retry
                </button>
              </div>
            )}

            <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                    Listing Health
                  </p>

                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                    <Activity className="h-4 w-4" />
                  </div>
                </div>

                <div className="mt-5 flex items-end justify-between">
                  <div>
                    <p className="text-3xl font-extrabold text-slate-900">
                      {loading
                        ? "—"
                        : marketHealth !== null
                          ? `${marketHealth}/100`
                          : "—"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Approved listings ratio
                    </p>
                  </div>

                  <TrendingUp className="mb-1 h-5 w-5 text-emerald-500" />
                </div>

                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#00366c] transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        marketHealth ?? 0,
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                    Total Listings
                  </p>

                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <Building2 className="h-4 w-4" />
                  </div>
                </div>

                <p className="mt-5 text-3xl font-extrabold text-slate-900">
                  {loading
                    ? "—"
                    : formatNumber(
                        summary?.total_listings,
                      )}
                </p>

                <div className="mt-3 flex items-center gap-4 text-xs">
                  <span className="font-semibold text-emerald-600">
                    {formatNumber(
                      summary?.approved_listings,
                    )}{" "}
                    approved
                  </span>

                  <span className="font-semibold text-amber-600">
                    {formatNumber(
                      summary?.pending_listings,
                    )}{" "}
                    pending
                  </span>
                </div>
              </div>

              <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:col-span-2 xl:col-span-1">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                    Property Engagement
                  </p>

                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <TrendingUp className="h-4 w-4" />
                  </div>
                </div>

                <div className="mt-5 flex items-end gap-6">
                  <div>
                    <p className="text-3xl font-extrabold text-slate-900">
                      {loading
                        ? "—"
                        : formatNumber(
                            summary?.total_views,
                          )}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Total views
                    </p>
                  </div>

                  <div>
                    <p className="text-xl font-extrabold text-slate-900">
                      {loading
                        ? "—"
                        : formatNumber(
                            summary?.total_favorites,
                          )}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Favorites
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="mt-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Brain className="h-5 w-5 text-[#00366c]" />
                    <h2 className="text-xl font-extrabold text-slate-900">
                      Lead Intelligence
                    </h2>
                  </div>

                  <p className="mt-1 text-sm text-slate-500">
                    Recent listings from your agent
                    dashboard.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-slate-400" />

                  <select
                    value={filter}
                    onChange={(event) =>
                      setFilter(
                        event.target.value as
                          | "All"
                          | Lead["status"],
                      )
                    }
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 outline-none focus:border-[#00366c]"
                  >
                    <option value="All">All</option>
                    <option value="Hot">Hot</option>
                    <option value="High">High</option>
                    <option value="Qualified">
                      Qualified
                    </option>
                  </select>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {loading ? (
                  Array.from({ length: 3 }).map(
                    (_, index) => (
                      <div
                        key={index}
                        className="h-48 animate-pulse rounded-[20px] border border-slate-200 bg-white"
                      />
                    ),
                  )
                ) : filteredLeads.length > 0 ? (
                  filteredLeads.map((lead) => (
                    <LeadCard
                      key={lead.id}
                      lead={lead}
                      onInsights={openAiInsights}
                    />
                  ))
                ) : (
                  <div className="rounded-[20px] border border-dashed border-slate-300 bg-white p-10 text-center">
                    <Building2 className="mx-auto h-8 w-8 text-slate-300" />
                    <h3 className="mt-3 text-sm font-bold text-slate-800">
                      No dashboard listings found
                    </h3>
                    <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-500">
                      The agent dashboard currently
                      contains no recent listings matching
                      this filter.
                    </p>
                  </div>
                )}
              </div>
            </section>

            <section className="mt-8 rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-[#00366c]" />
                    <h2 className="text-base font-extrabold text-slate-900">
                      Ask Heritage AI™
                    </h2>
                  </div>

                  <p className="mt-1 text-sm text-slate-500">
                    Ask questions about DomyHeritage
                    properties, availability, locations,
                    pricing, and more.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openAiInsights()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#0b4d91]"
                >
                  <Brain className="h-4 w-4" />
                  Open AI Assistant
                </button>
              </div>
            </section>
          </div>
        </main>
      </div>

      {notificationOpen && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close notifications"
            className="absolute inset-0 bg-slate-900/20"
            onClick={() =>
              setNotificationOpen(false)
            }
          />

          <div className="absolute right-4 top-20 w-[min(390px,calc(100vw-32px))] overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-4">
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">
                  Notifications
                </h2>

                <p className="mt-0.5 text-xs text-slate-500">
                  {unreadCount} unread
                </p>
              </div>

              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleMarkAllRead()
                    }
                    className="text-xs font-bold text-[#00366c]"
                  >
                    Mark all read
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setNotificationOpen(false)
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-50"
                  aria-label="Close notifications"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {notificationError && (
              <div className="m-4 rounded-xl bg-red-50 p-3 text-xs text-red-700">
                {notificationError}
              </div>
            )}

            <div className="max-h-[430px] overflow-y-auto">
              {notificationsLoading ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Loading notifications...
                </div>
              ) : notifications.length > 0 ? (
                notifications.map(
                  (notification) => (
                    <button
                      type="button"
                      key={notification.id}
                      onClick={() =>
                        void handleMarkNotificationRead(
                          notification,
                        )
                      }
                      className={`w-full border-b border-slate-100 p-4 text-left transition hover:bg-slate-50 ${
                        notification.is_read
                          ? "bg-white"
                          : "bg-blue-50/50"
                      }`}
                    >
                      <div className="flex gap-3">
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#00366c]/10 text-[#00366c]">
                          <Bell className="h-4 w-4" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-xs font-bold text-slate-900">
                              {notification.title ||
                                "Notification"}
                            </p>

                            {!notification.is_read && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#00366c]" />
                            )}
                          </div>

                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            {notification.message ||
                              "You have a new notification."}
                          </p>

                          {notification.created_at && (
                            <p className="mt-2 text-[10px] font-medium text-slate-400">
                              {new Date(
                                notification.created_at,
                              ).toLocaleString()}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  ),
                )
              ) : (
                <div className="p-8 text-center">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
                  <p className="mt-3 text-sm font-bold text-slate-800">
                    You're all caught up
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    No notifications available.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {aiOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/40 p-0 sm:items-center sm:p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[24px] bg-white shadow-2xl sm:rounded-[24px]">
            <div className="flex items-center justify-between border-b border-slate-100 p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c]">
                  <Brain className="h-5 w-5 text-white" />
                </div>

                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Heritage AI™ Assistant
                  </h2>

                  <p className="text-xs text-slate-500">
                    Powered by your DomyHeritage AI
                    endpoint
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setAiOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-50"
                aria-label="Close AI assistant"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {selectedLead && (
                <div className="mb-4 rounded-2xl border border-blue-100 bg-blue-50 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#00366c]">
                    Lead context
                  </p>

                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {selectedLead.name}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {selectedLead.requirement} ·{" "}
                    {selectedLead.location}
                  </p>
                </div>
              )}

              <form
                onSubmit={handleAiSubmit}
                className="space-y-3"
              >
                <label
                  htmlFor="heritage-ai-prompt"
                  className="text-xs font-bold text-slate-700"
                >
                  Ask a question
                </label>

                <div className="relative">
                  <textarea
                    id="heritage-ai-prompt"
                    value={aiPrompt}
                    onChange={(event) =>
                      setAiPrompt(event.target.value)
                    }
                    rows={4}
                    maxLength={4000}
                    placeholder="What properties are available in Lekki?"
                    className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-4 pr-12 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#00366c] focus:bg-white"
                  />

                  <button
                    type="submit"
                    disabled={
                      aiLoading ||
                      !aiPrompt.trim()
                    }
                    className="absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Ask AI"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <p className="text-[10px] text-slate-400">
                    DomyHeritage AI uses approved
                    property data for property-related
                    questions.
                  </p>

                  <span className="text-[10px] font-medium text-slate-400">
                    {aiPrompt.length}/4000
                  </span>
                </div>
              </form>

              {aiLoading && (
                <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00366c]">
                      <Sparkles className="h-4 w-4 animate-pulse text-white" />
                    </div>

                    <div>
                      <p className="text-sm font-bold text-slate-800">
                        Heritage AI is thinking...
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Checking the assistant response.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {aiError && (
                <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4">
                  <p className="text-sm font-bold text-red-700">
                    AI request failed
                  </p>

                  <p className="mt-1 text-xs leading-5 text-red-600">
                    {aiError}
                  </p>
                </div>
              )}

              {aiResponse && (
                <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                      AI response
                    </p>
                  </div>

                  <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-700">
                    {aiResponse}
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 bg-slate-50 px-5 py-3">
              <p className="text-center text-[10px] leading-4 text-slate-400">
                AI requests are rate-limited by the
                backend. Please allow the request to
                complete before sending another.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HeritageAILeadScoreDashboard;
