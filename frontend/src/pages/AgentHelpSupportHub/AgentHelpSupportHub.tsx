import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  FileText,
  Headphones,
  LifeBuoy,
  Menu,
  MessageCircle,
  Search,
  Send,
  Settings,
  ShieldCheck,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import api from "../../services/api";

interface AgentDashboardResponse {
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
    recent_listings: Array<{
      id: string;
      property_title: string;
      status: string;
      availability_status: string;
      view_count: number;
      city: string;
      price: string;
      images: string[];
    }>;
  };
}

interface UserProfileResponse {
  success: boolean;
  data: {
    id: string;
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
    agency_address?: string;
    years_experience?: number;
    license_number?: string;
    bio?: string;
  };
}

interface SupportTicket {
  id: string;
  email: string;
  issue_title: string;
  issue_description: string;
  user_id: string;
  status: string;
  created_at: string;
  updated_at: string;
}

interface SupportResponse {
  data: SupportTicket[];
  meta: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
}

interface NewTicketResponse {
  message: string;
  ticket: SupportTicket;
}

const supportCategories = [
  {
    id: "legal-compliance",
    title: "Legal & Compliance",
    description:
      "Guidance on documentation, verification, compliance requirements and agent responsibilities.",
    icon: ShieldCheck,
  },
  {
    id: "financial-commissions",
    title: "Financial & Commissions",
    description:
      "Get help with commissions, payouts, transactions and financial questions.",
    icon: Wallet,
  },
  {
    id: "technical-support",
    title: "Technical Support",
    description:
      "Resolve account, dashboard, listing and platform-related technical issues.",
    icon: Settings,
  },
];

const quickTopics = [
  {
    title: "Contract Templates",
    query: "Contract Templates",
    icon: FileText,
  },
  {
    title: "Commission Payouts",
    query: "Commission Payouts",
    icon: Wallet,
  },
  {
    title: "Agent Training",
    query: "Agent Training",
    icon: BookOpen,
  },
];

const navigationItems = [
  { label: "Dashboard", path: "/dashboard" },
  { label: "Training", path: "/agent-training-modules" },
  { label: "Resources", path: "/resources" },
  { label: "Support", path: "/agent-help-support-hub" },
  { label: "Profile", path: "/profile" },
];

const formatDate = (value: string) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const getStatusClasses = (status: string) => {
  const normalized = status.toLowerCase();

  if (normalized === "open") {
    return "bg-blue-50 text-[#00366c]";
  }

  if (
    normalized === "resolved" ||
    normalized === "closed" ||
    normalized === "completed"
  ) {
    return "bg-green-50 text-green-700";
  }

  if (normalized === "pending" || normalized === "in_progress") {
    return "bg-amber-50 text-amber-700";
  }

  return "bg-slate-100 text-slate-600";
};

export default function AgentHelpSupportHub() {
  const navigate = useNavigate();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [ticketSearch, setTicketSearch] = useState("");
  const [profile, setProfile] = useState<UserProfileResponse["data"] | null>(
    null,
  );
  const [dashboard, setDashboard] =
    useState<AgentDashboardResponse["data"] | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketMeta, setTicketMeta] = useState<SupportResponse["meta"]>({
    total: 0,
    page: 1,
    limit: 10,
    total_pages: 1,
  });

  const [ticketPage, setTicketPage] = useState(1);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(true);
  const [isLoadingTickets, setIsLoadingTickets] = useState(true);

  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);
  const [issueTitle, setIssueTitle] = useState("");
  const [issueDescription, setIssueDescription] = useState("");
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);

  const [notice, setNotice] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const fetchProfile = useCallback(async () => {
    setIsLoadingProfile(true);

    try {
      const response = await api<UserProfileResponse>("/user/fetch-user");
      setProfile(response.data);
    } catch (error) {
      console.error("Failed to fetch agent profile:", error);
    } finally {
      setIsLoadingProfile(false);
    }
  }, []);

  const fetchDashboard = useCallback(async () => {
    setIsLoadingDashboard(true);

    try {
      const response =
        await api<AgentDashboardResponse>("/dashboard/agent");
      setDashboard(response.data);
    } catch (error) {
      console.error("Failed to fetch agent dashboard:", error);
    } finally {
      setIsLoadingDashboard(false);
    }
  }, []);

  const fetchTickets = useCallback(async () => {
    setIsLoadingTickets(true);

    try {
      const params = new URLSearchParams();

      params.set("page", String(ticketPage));
      params.set("limit", "10");

      if (ticketSearch.trim()) {
        params.set("search", ticketSearch.trim());
      }

      params.set("order", "desc");

      const response = await api<SupportResponse>(
        `/support/my-support?${params.toString()}`,
      );

      setTickets(Array.isArray(response.data) ? response.data : []);
      setTicketMeta(
        response.meta || {
          total: 0,
          page: ticketPage,
          limit: 10,
          total_pages: 1,
        },
      );
    } catch (error) {
      console.error("Failed to fetch support tickets:", error);
      setTickets([]);
      setTicketMeta({
        total: 0,
        page: ticketPage,
        limit: 10,
        total_pages: 1,
      });
    } finally {
      setIsLoadingTickets(false);
    }
  }, [ticketPage, ticketSearch]);

  useEffect(() => {
    void fetchProfile();
    void fetchDashboard();
  }, [fetchProfile, fetchDashboard]);

  useEffect(() => {
    void fetchTickets();
  }, [fetchTickets]);

  useEffect(() => {
    if (!notice) return;

    const timer = window.setTimeout(() => {
      setNotice(null);
    }, 5000);

    return () => window.clearTimeout(timer);
  }, [notice]);

  const displayName = useMemo(() => {
    const name = [profile?.first_name, profile?.last_name]
      .filter(Boolean)
      .join(" ");

    return name || profile?.agency_name || "Agent";
  }, [profile]);

  const filteredCategories = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) {
      return supportCategories;
    }

    return supportCategories.filter(
      (category) =>
        category.title.toLowerCase().includes(query) ||
        category.description.toLowerCase().includes(query),
    );
  }, [searchQuery]);

  const avatarUrl = profile?.avatar || "";

  const openSupportTicket = (topic?: string) => {
    if (topic) {
      setIssueTitle(topic);
    }

    setIsTicketModalOpen(true);
    setIsMenuOpen(false);
  };

  const handleSubmitTicket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const email = profile?.email?.trim();

    if (!email) {
      setNotice({
        type: "error",
        message: "Your account email could not be loaded. Please try again.",
      });
      return;
    }

    if (!issueTitle.trim() || !issueDescription.trim()) {
      setNotice({
        type: "error",
        message: "Please provide both a subject and a description.",
      });
      return;
    }

    setIsSubmittingTicket(true);

    try {
      const response = await api<NewTicketResponse>("/support/new-ticket", {
        method: "POST",
        body: JSON.stringify({
          email,
          issue_title: issueTitle.trim(),
          issue_description: issueDescription.trim(),
        }),
      });

      setIssueTitle("");
      setIssueDescription("");
      setIsTicketModalOpen(false);
      setTicketPage(1);

      setNotice({
        type: "success",
        message:
          response.message || "Support ticket created successfully.",
      });

      await fetchTickets();
    } catch (error) {
      console.error("Failed to create support ticket:", error);

      setNotice({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "Unable to create your support ticket.",
      });
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const handleTicketSearch = (value: string) => {
    setTicketSearch(value);
    setTicketPage(1);
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-20 border-r border-slate-200 bg-white lg:block">
        <div className="flex h-full flex-col items-center py-6">
          <Link
            to="/dashboard"
            className="mb-8 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#00366c] text-lg font-bold text-white shadow-sm"
            aria-label="DomyHeritage Dashboard"
          >
            D
          </Link>

          <nav className="flex flex-1 flex-col items-center gap-3">
            {navigationItems.map((item) => {
              const active = item.path === "/agent-help-support-hub";

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  title={item.label}
                  className={`flex h-11 w-11 items-center justify-center rounded-xl transition ${
                    active
                      ? "bg-[#00366c] text-white"
                      : "text-slate-500 hover:bg-slate-100 hover:text-[#00366c]"
                  }`}
                >
                  {item.label === "Dashboard" && <Headphones size={19} />}
                  {item.label === "Training" && <BookOpen size={19} />}
                  {item.label === "Resources" && <FileText size={19} />}
                  {item.label === "Support" && <LifeBuoy size={19} />}
                  {item.label === "Profile" && <UserRound size={19} />}
                </Link>
              );
            })}
          </nav>

          <Link
            to="/settings"
            title="Settings"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-[#00366c]"
          >
            <Settings size={19} />
          </Link>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden">
        <div className="flex h-16 items-center justify-between px-4">
          <button
            type="button"
            onClick={() => setIsMenuOpen(true)}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
            aria-label="Open navigation"
          >
            <Menu size={21} />
          </button>

          <Link
            to="/dashboard"
            className="text-lg font-bold tracking-tight text-[#00366c]"
          >
            DomyHeritage
          </Link>

          <button
            type="button"
            onClick={() => navigate("/profile")}
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-100"
            aria-label="Open profile"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            ) : (
              <UserRound size={19} className="text-[#00366c]" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-slate-950/40"
            onClick={() => setIsMenuOpen(false)}
          />

          <aside className="relative flex h-full w-[82%] max-w-sm flex-col bg-white p-5 shadow-2xl">
            <div className="mb-7 flex items-center justify-between">
              <Link
                to="/dashboard"
                onClick={() => setIsMenuOpen(false)}
                className="text-xl font-bold text-[#00366c]"
              >
                DomyHeritage
              </Link>

              <button
                type="button"
                onClick={() => setIsMenuOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation"
              >
                <X size={21} />
              </button>
            </div>

            <nav className="space-y-2">
              {navigationItems.map((item) => {
                const active = item.path === "/agent-help-support-hub";

                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsMenuOpen(false)}
                    className={`flex items-center rounded-xl px-4 py-3.5 text-sm font-medium transition ${
                      active
                        ? "bg-[#00366c] text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-[#00366c]"
                    }`}
                  >
                    {item.label === "Dashboard" && (
                      <Headphones size={18} className="mr-3" />
                    )}
                    {item.label === "Training" && (
                      <BookOpen size={18} className="mr-3" />
                    )}
                    {item.label === "Resources" && (
                      <FileText size={18} className="mr-3" />
                    )}
                    {item.label === "Support" && (
                      <LifeBuoy size={18} className="mr-3" />
                    )}
                    {item.label === "Profile" && (
                      <UserRound size={18} className="mr-3" />
                    )}
                    {item.label}
                  </Link>
                );
              })}

              <Link
                to="/settings"
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center rounded-xl px-4 py-3.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-[#00366c]"
              >
                <Settings size={18} className="mr-3" />
                Settings
              </Link>
            </nav>
          </aside>
        </div>
      )}

      <main className="pb-24 lg:ml-20 lg:pb-10">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {/* Hero */}
          <section className="overflow-hidden rounded-[24px] bg-[#00366c] shadow-sm">
            <div className="relative px-5 py-7 sm:px-8 sm:py-9">
              <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#0b4d91]/70 blur-2xl" />
              <div className="absolute -bottom-28 right-20 h-64 w-64 rounded-full bg-[#0b4d91]/60 blur-3xl" />

              <div className="relative max-w-3xl">
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-white">
                    <CircleHelp size={23} />
                  </div>

                  <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white">
                    Agent Support
                  </span>
                </div>

                <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-4xl">
                  How can we help you?
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-100 sm:text-base">
                  Find answers, access agent resources, or contact the
                  DomyHeritage support team.
                </p>

                <div className="mt-6 flex max-w-2xl items-center rounded-2xl bg-white p-2 shadow-lg">
                  <Search
                    size={20}
                    className="ml-3 shrink-0 text-slate-400"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search support topics..."
                    className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-slate-800 outline-none placeholder:text-slate-400"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="mr-1 flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                      aria-label="Clear search"
                    >
                      <X size={17} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Profile / Dashboard Summary */}
          <section className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-50">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <UserRound size={24} className="text-[#00366c]" />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Welcome back
                  </p>

                  <h2 className="truncate text-lg font-bold text-slate-900">
                    {isLoadingProfile ? "Loading..." : displayName}
                  </h2>

                  <p className="truncate text-sm text-slate-500">
                    {profile?.agency_name || "Real Estate Professional"}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Listings</p>
                  <p className="mt-1 text-lg font-bold text-[#00366c]">
                    {isLoadingDashboard
                      ? "—"
                      : dashboard?.summary.total_listings ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Approved</p>
                  <p className="mt-1 text-lg font-bold text-green-700">
                    {isLoadingDashboard
                      ? "—"
                      : dashboard?.summary.approved_listings ?? 0}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                <EyeIcon />
              </div>
              <p className="mt-4 text-sm text-slate-500">Property Views</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {isLoadingDashboard
                  ? "—"
                  : dashboard?.summary.total_views ?? 0}
              </p>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <CheckCircle2 size={20} />
              </div>
              <p className="mt-4 text-sm text-slate-500">Pending Listings</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {isLoadingDashboard
                  ? "—"
                  : dashboard?.summary.pending_listings ?? 0}
              </p>
            </div>
          </section>

          {/* Support Categories */}
          <section className="mt-8">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Support categories
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Browse help based on what you need.
                </p>
              </div>
            </div>

            {filteredCategories.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-3">
                {filteredCategories.map((category) => {
                  const Icon = category.icon;

                  return (
                    <Link
                      key={category.id}
                      to={`/help#${category.id}`}
                      className="group rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                          <Icon size={21} />
                        </div>

                        <ArrowRight
                          size={18}
                          className="text-slate-300 transition group-hover:translate-x-1 group-hover:text-[#00366c]"
                        />
                      </div>

                      <h3 className="mt-5 font-bold text-slate-900">
                        {category.title}
                      </h3>

                      <p className="mt-2 text-sm leading-6 text-slate-500">
                        {category.description}
                      </p>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-[20px] border border-dashed border-slate-300 bg-white p-8 text-center">
                <Search
                  size={28}
                  className="mx-auto text-slate-300"
                />
                <p className="mt-3 font-semibold text-slate-700">
                  No matching support category
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="mt-2 text-sm font-semibold text-[#00366c] hover:underline"
                >
                  Clear search
                </button>
              </div>
            )}
          </section>

          {/* Quick Topics */}
          <section className="mt-8">
            <h2 className="text-xl font-bold text-slate-900">
              Quick topics
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Start with one of the most common agent questions.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {quickTopics.map((topic) => {
                const Icon = topic.icon;

                return (
                  <button
                    key={topic.title}
                    type="button"
                    onClick={() => {
                      setSearchQuery(topic.query);
                      window.scrollTo({
                        top: 0,
                        behavior: "smooth",
                      });
                    }}
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-blue-200 hover:shadow-md"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-[#00366c]">
                      <Icon size={19} />
                    </div>

                    <span className="flex-1 text-sm font-semibold text-slate-700">
                      {topic.title}
                    </span>

                    <ChevronRight size={17} className="text-slate-300" />
                  </button>
                );
              })}
            </div>
          </section>

          {/* My Support Tickets */}
          <section className="mt-8 rounded-[20px] border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    My support requests
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Track requests submitted to the support team.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openSupportTicket()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
                >
                  <MessageCircle size={17} />
                  Contact Support
                </button>
              </div>

              <div className="mt-5 flex items-center rounded-xl border border-slate-200 bg-slate-50 px-3">
                <Search size={18} className="text-slate-400" />
                <input
                  type="search"
                  value={ticketSearch}
                  onChange={(event) =>
                    handleTicketSearch(event.target.value)
                  }
                  placeholder="Search your support requests..."
                  className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm outline-none placeholder:text-slate-400"
                />
                {ticketSearch && (
                  <button
                    type="button"
                    onClick={() => handleTicketSearch("")}
                    className="text-slate-400 hover:text-slate-600"
                    aria-label="Clear ticket search"
                  >
                    <X size={17} />
                  </button>
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {isLoadingTickets ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  Loading support requests...
                </div>
              ) : tickets.length === 0 ? (
                <div className="p-8 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
                    <MessageCircle size={22} />
                  </div>
                  <p className="mt-3 font-semibold text-slate-700">
                    No support requests found
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    Your submitted support requests will appear here.
                  </p>
                </div>
              ) : (
                tickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="p-5 transition hover:bg-slate-50/70 sm:p-6"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-slate-900">
                            {ticket.issue_title}
                          </h3>

                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusClasses(
                              ticket.status,
                            )}`}
                          >
                            {ticket.status.replace("_", " ")}
                          </span>
                        </div>

                        <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                          {ticket.issue_description}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock3 size={13} />
                            {formatDate(ticket.created_at)}
                          </span>

                          <span>#{ticket.id}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {ticketMeta.total_pages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 p-4">
                <button
                  type="button"
                  disabled={ticketPage <= 1 || isLoadingTickets}
                  onClick={() =>
                    setTicketPage((page) => Math.max(1, page - 1))
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={17} />
                  Previous
                </button>

                <span className="text-xs font-medium text-slate-500">
                  Page {ticketMeta.page} of {ticketMeta.total_pages}
                </span>

                <button
                  type="button"
                  disabled={
                    ticketPage >= ticketMeta.total_pages ||
                    isLoadingTickets
                  }
                  onClick={() =>
                    setTicketPage((page) =>
                      Math.min(ticketMeta.total_pages, page + 1),
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={17} />
                </button>
              </div>
            )}
          </section>

          {/* Contact Support CTA */}
          <section className="mt-8 overflow-hidden rounded-[20px] bg-white shadow-sm ring-1 ring-slate-200">
            <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-[#00366c]">
                  <Headphones size={22} />
                </div>

                <div>
                  <h2 className="font-bold text-slate-900">
                    Still need help?
                  </h2>
                  <p className="mt-1 max-w-xl text-sm leading-6 text-slate-500">
                    Submit a support request and the DomyHeritage support team
                    will review it.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openSupportTicket()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
              >
                <MessageCircle size={17} />
                Contact Support
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white lg:hidden">
        <div className="mx-auto grid h-[68px] max-w-lg grid-cols-4">
          <Link
            to="/dashboard"
            className="flex flex-col items-center justify-center gap-1 text-slate-400"
          >
            <Headphones size={19} />
            <span className="text-[10px] font-medium">Home</span>
          </Link>

          <Link
            to="/property-search-filters"
            className="flex flex-col items-center justify-center gap-1 text-slate-400"
          >
            <Search size={19} />
            <span className="text-[10px] font-medium">Search</span>
          </Link>

          <Link
            to="/wallet"
            className="flex flex-col items-center justify-center gap-1 text-slate-400"
          >
            <Wallet size={19} />
            <span className="text-[10px] font-medium">Wallet</span>
          </Link>

          <Link
            to="/profile"
            className="flex flex-col items-center justify-center gap-1 text-[#00366c]"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={displayName}
                className="h-5 w-5 rounded-full object-cover"
              />
            ) : (
              <UserRound size={19} />
            )}
            <span className="text-[10px] font-semibold">Profile</span>
          </Link>
        </div>
      </nav>

      {/* Status Notice */}
      {notice && (
        <div className="fixed bottom-24 left-4 right-4 z-[60] sm:left-auto sm:right-6 sm:w-[390px] lg:bottom-6">
          <div
            className={`flex items-start gap-3 rounded-2xl border bg-white p-4 shadow-xl ${
              notice.type === "success"
                ? "border-green-200"
                : notice.type === "error"
                  ? "border-red-200"
                  : "border-blue-200"
            }`}
          >
            {notice.type === "success" ? (
              <CheckCircle2
                size={20}
                className="mt-0.5 shrink-0 text-green-600"
              />
            ) : notice.type === "error" ? (
              <AlertCircle
                size={20}
                className="mt-0.5 shrink-0 text-red-600"
              />
            ) : (
              <CircleHelp
                size={20}
                className="mt-0.5 shrink-0 text-[#00366c]"
              />
            )}

            <p className="flex-1 text-sm font-medium leading-5 text-slate-700">
              {notice.message}
            </p>

            <button
              type="button"
              onClick={() => setNotice(null)}
              className="text-slate-400 hover:text-slate-600"
              aria-label="Dismiss notification"
            >
              <X size={17} />
            </button>
          </div>
        </div>
      )}

      {/* New Support Ticket Modal */}
      {isTicketModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4">
          <button
            type="button"
            aria-label="Close support form"
            className="absolute inset-0 cursor-default"
            onClick={() => {
              if (!isSubmittingTicket) {
                setIsTicketModalOpen(false);
              }
            }}
          />

          <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-[24px] bg-white p-5 shadow-2xl sm:rounded-[24px] sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                  <MessageCircle size={21} />
                </div>

                <h2 className="mt-4 text-xl font-bold text-slate-900">
                  Contact Support
                </h2>

                <p className="mt-1 text-sm leading-6 text-slate-500">
                  Tell us what you need help with and submit a support request.
                </p>
              </div>

              <button
                type="button"
                disabled={isSubmittingTicket}
                onClick={() => setIsTicketModalOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
                aria-label="Close support form"
              >
                <X size={19} />
              </button>
            </div>

            <form onSubmit={handleSubmitTicket} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="support-email"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Email
                </label>

                <input
                  id="support-email"
                  type="email"
                  value={profile?.email || ""}
                  readOnly
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600 outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="support-title"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Subject
                </label>

                <input
                  id="support-title"
                  type="text"
                  value={issueTitle}
                  onChange={(event) => setIssueTitle(event.target.value)}
                  placeholder="What do you need help with?"
                  maxLength={200}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div>
                <label
                  htmlFor="support-description"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Description
                </label>

                <textarea
                  id="support-description"
                  value={issueDescription}
                  onChange={(event) =>
                    setIssueDescription(event.target.value)
                  }
                  placeholder="Describe the issue and include any useful details..."
                  rows={6}
                  required
                  className="w-full resize-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  disabled={isSubmittingTicket}
                  onClick={() => setIsTicketModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={
                    isSubmittingTicket ||
                    !profile?.email ||
                    !issueTitle.trim() ||
                    !issueDescription.trim()
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send size={17} />
                  {isSubmittingTicket ? "Submitting..." : "Submit Request"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function EyeIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
