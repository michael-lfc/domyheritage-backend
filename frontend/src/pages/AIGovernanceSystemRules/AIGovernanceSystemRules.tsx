import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  FileText,
  Menu,
  RefreshCw,
  Settings,
  Shield,
  ShieldCheck,
  TrendingUp,
  UserRound,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { api } from "../../services/api";

interface UserProfile {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
  avatar?: string | null;
  profile_image?: string | null;
  profile_picture?: string | null;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type?: string;
  is_read: boolean;
  created_at: string;
  updated_at?: string;
}

interface Holding {
  property_id: string;
  property_title: string;
  shares: number;
  power_percent: number;
}

interface GovernanceOverview {
  live_proposals: number;
  completed_proposals: number;
  active_in: number;
  participation_rate: number;
  consensus_alignment: number;
  holdings: Holding[];
}

interface VoteResults {
  approve: { power: number; percent: number };
  reject: { power: number; percent: number };
  abstain: { power: number; percent: number };
  total_voted_power: number;
  total_voting_power: number;
  voters_count: number;
}

interface Quorum {
  required_percent: number;
  reached_percent: number;
  met: boolean;
}

interface Proposal {
  id: string;
  reference?: string;
  title: string;
  description: string;
  category: string;
  status: string;
  status_label?: string;
  property?: {
    id: string;
    property_title: string;
    city?: string;
    state?: string;
  };
  created_by?: {
    id: string;
    name: string;
  };
  starts_at?: string;
  ends_at?: string;
  time_remaining?: {
    total_seconds: number;
    days: number;
    hours: number;
    minutes: number;
    label: string;
  } | null;
  quorum?: Quorum;
  approval_threshold_percent?: number;
  results?: VoteResults;
  my?: {
    voting_power: number;
    voting_power_percent: number;
    vote: string | null;
    receipt_hash?: string | null;
    can_vote: boolean;
    can_change_vote: boolean;
    blocked_reason?: string | null;
  };
  outcome?: {
    decided_at?: string;
    participation_percent?: number;
    approval_percent?: number;
    reason?: string;
  } | null;
  cancel_reason?: string | null;
  documents?: { url: string; name: string }[];
  created_at?: string;
}

interface ProposalListResponse {
  data?: Proposal[];
  meta?: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
  counts?: {
    live: number;
    completed: number;
  };
}

interface VoteRecord {
  user_id: string;
  name?: string;
  choice: string;
  weight: number;
  receipt_hash: string;
  change_count?: number;
  updated_at: string;
}

interface VoteLog {
  user_id: string;
  choice: string;
  previous?: string | null;
  weight: number;
  receipt_hash: string;
  created_at: string;
}

interface ProposalRecords {
  proposal?: Proposal;
  votes?: VoteRecord[];
  log?: VoteLog[];
}

interface DocumentInput {
  url: string;
  name: string;
}

const navigation = [
  { label: "User Management", icon: Users, path: "/admin/users" },
  {
    label: "Property Verification",
    icon: ShieldCheck,
    path: "/admin/property-verification",
  },
  {
    label: "Financial Oversight",
    icon: TrendingUp,
    path: "/admin/financial-oversight",
  },
  {
    label: "AI Governance",
    icon: Activity,
    path: "/admin/ai-governance",
    active: true,
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unwrapData<T>(response: unknown): T | null {
  if (!isRecord(response)) return null;

  let value: unknown = response;

  for (let index = 0; index < 3; index += 1) {
    if (!isRecord(value) || !("data" in value)) break;
    value = value.data;
  }

  return (value ?? null) as T | null;
}

function extractProfile(response: unknown): UserProfile | null {
  if (!isRecord(response)) return null;
  const value = unwrapData<UserProfile>(response);
  return value ?? (response as UserProfile);
}

function extractNotifications(response: unknown): NotificationItem[] {
  if (Array.isArray(response)) return response as NotificationItem[];

  const value = unwrapData<unknown>(response);
  if (Array.isArray(value)) return value as NotificationItem[];

  return [];
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;

  if (isRecord(error)) {
    const data = error.data;

    if (isRecord(data)) {
      const message = data.message;
      if (typeof message === "string") return message;
      if (Array.isArray(message)) return message.join(", ");
    }
  }

  return "Something went wrong. Please try again.";
}

function formatDate(value?: string) {
  if (!value) return "Not specified";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatNumber(value?: number) {
  return new Intl.NumberFormat("en").format(value ?? 0);
}

function statusClasses(status: string) {
  switch (status.toLowerCase()) {
    case "active":
    case "approved":
      return "bg-emerald-100 text-emerald-800";
    case "scheduled":
      return "bg-blue-100 text-blue-800";
    case "rejected":
    case "cancelled":
      return "bg-red-100 text-red-800";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

function SectionTitle({
  title,
  icon: Icon = Shield,
}: {
  title: string;
  icon?: typeof Shield;
}) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="h-5 w-5 text-[#00366c]" />
      <h2 className="text-lg font-semibold text-[#191c1e]">{title}</h2>
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail: string;
}) {
  return (
    <div className="rounded-xl border border-[#c2c6d2] bg-white p-4">
      <p className="text-xs font-medium text-[#737782]">{label}</p>
      <p className="mt-2 text-2xl font-bold text-[#00366c]">{value}</p>
      <p className="mt-1 text-xs text-[#737782]">{detail}</p>
    </div>
  );
}

export default function AIGovernanceSystemRules() {
  const navigate = useNavigate();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState("");

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);
  const [notificationActionId, setNotificationActionId] = useState<string | null>(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [overview, setOverview] = useState<GovernanceOverview | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");

  const [tab, setTab] = useState<"live" | "completed" | "all">("live");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [listMeta, setListMeta] = useState<ProposalListResponse["meta"]>();
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");

  const [selectedProposal, setSelectedProposal] = useState<Proposal | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [voteLoading, setVoteLoading] = useState(false);
  const [voteError, setVoteError] = useState("");
  const [voteReceipt, setVoteReceipt] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createSuccess, setCreateSuccess] = useState("");
  const [createForm, setCreateForm] = useState({
    property_id: "",
    title: "",
    description: "",
    category: "renovation",
    starts_at: "",
    ends_at: "",
    quorum_percent: 50,
    approval_threshold_percent: 50,
  });
  const [documents, setDocuments] = useState<DocumentInput[]>([]);

  const [records, setRecords] = useState<ProposalRecords | null>(null);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsError, setRecordsError] = useState("");
  const [showRecords, setShowRecords] = useState(false);

  const [cancelLoading, setCancelLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState("");

  const isAdmin = (user?.role ?? "").toLowerCase().includes("admin");

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.is_read).length,
    [notifications],
  );

  const firstName = user?.first_name?.trim() ?? "";
  const lastName = user?.last_name?.trim() ?? "";
  const fullName = `${firstName} ${lastName}`.trim();
  const initials = `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || "AD";
  const avatar = user?.avatar || user?.profile_image || user?.profile_picture || null;

  const loadProfile = useCallback(async () => {
    try {
      setProfileLoading(true);
      setProfileError("");
      const response = await api<unknown>("/user/fetch-user");
      const profile = extractProfile(response);

      if (profile) setUser(profile);
      else setProfileError("Unable to read your profile.");
    } catch (error) {
      setProfileError(getErrorMessage(error));
    } finally {
      setProfileLoading(false);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      setNotificationsLoading(true);
      setNotificationsError("");
      const response = await api<unknown>("/notification/my-notifications");
      setNotifications(extractNotifications(response));
    } catch (error) {
      setNotificationsError(getErrorMessage(error));
    } finally {
      setNotificationsLoading(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      setOverviewLoading(true);
      setOverviewError("");
      const response = await api<unknown>("/governance/overview");
      const data = unwrapData<GovernanceOverview>(response);

      if (!data) throw new Error("The governance overview response was invalid.");
      setOverview(data);
    } catch (error) {
      setOverviewError(getErrorMessage(error));
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const loadProposals = useCallback(async () => {
    try {
      setListLoading(true);
      setListError("");

      const params = new URLSearchParams({
        status: tab,
        page: String(page),
        limit: "10",
      });

      if (search.trim()) params.set("search", search.trim());

      const response = await api<unknown>(
        `/governance/proposals?${params.toString()}`,
      );

      const data = unwrapData<ProposalListResponse>(response);

      if (!data || !Array.isArray(data.data)) {
        throw new Error("The proposal list response was invalid.");
      }

      setProposals(data.data);
      setListMeta(data.meta);
    } catch (error) {
      setListError(getErrorMessage(error));
      setProposals([]);
    } finally {
      setListLoading(false);
    }
  }, [tab, page, search]);

  const refreshGovernance = useCallback(async () => {
    await Promise.all([loadOverview(), loadProposals()]);
  }, [loadOverview, loadProposals]);

  useEffect(() => {
    void loadProfile();
    void loadNotifications();
  }, [loadProfile, loadNotifications]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProposals();
    }, 300);

    return () => window.clearTimeout(timer);
  }, [loadProposals]);

  const openProposal = async (proposal: Proposal) => {
    setSelectedProposal(proposal);
    setDetailsLoading(true);
    setDetailsError("");
    setVoteError("");
    setVoteReceipt("");
    setRecords(null);
    setShowRecords(false);

    try {
      const response = await api<unknown>(
        `/governance/proposals/${encodeURIComponent(proposal.id)}`,
      );

      const data = unwrapData<Proposal>(response);
      if (!data) throw new Error("Unable to load proposal details.");

      setSelectedProposal(data);
    } catch (error) {
      setDetailsError(getErrorMessage(error));
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleVote = async (choice: "approve" | "reject" | "abstain") => {
    if (!selectedProposal || voteLoading) return;

    setVoteLoading(true);
    setVoteError("");
    setVoteReceipt("");

    try {
      const response = await api<unknown>(
        `/governance/proposals/${encodeURIComponent(selectedProposal.id)}/vote`,
        {
          method: "POST",
          body: JSON.stringify({ choice }),
        },
      );

      const data = unwrapData<{
        message?: string;
        vote?: {
          choice: string;
          receipt_hash?: string;
          changed?: boolean;
        };
        results?: VoteResults;
        quorum?: Quorum;
      }>(response);

      if (!data) throw new Error("The voting response was invalid.");

      setSelectedProposal((current) => {
        if (!current) return current;

        return {
          ...current,
          results: data.results ?? current.results,
          quorum: data.quorum ?? current.quorum,
          my: current.my
            ? {
                ...current.my,
                vote: data.vote?.choice ?? choice,
                receipt_hash: data.vote?.receipt_hash ?? current.my.receipt_hash,
                can_change_vote: true,
              }
            : current.my,
        };
      });

      setVoteReceipt(
        data.vote?.receipt_hash ||
          data.message ||
          "Your vote was successfully recorded.",
      );

      setActionMessage(data.message || "Vote recorded successfully.");
      await loadProposals();
      await loadOverview();
    } catch (error) {
      setVoteError(getErrorMessage(error));
    } finally {
      setVoteLoading(false);
    }
  };

  const handleCreateProposal = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCreateError("");
    setCreateSuccess("");

    if (!createForm.property_id.trim()) {
      setCreateError("Enter the property ID.");
      return;
    }

    if (createForm.title.trim().length < 5) {
      setCreateError("The proposal title must contain at least 5 characters.");
      return;
    }

    if (createForm.description.trim().length < 20) {
      setCreateError("The description must contain at least 20 characters.");
      return;
    }

    if (!createForm.ends_at) {
      setCreateError("Select a voting deadline.");
      return;
    }

    const start = createForm.starts_at
      ? new Date(createForm.starts_at).getTime()
      : Date.now();
    const end = new Date(createForm.ends_at).getTime();
    const duration = end - start;

    if (!Number.isFinite(end) || duration < 60 * 60 * 1000) {
      setCreateError("Voting must last at least one hour.");
      return;
    }

    if (duration > 90 * 24 * 60 * 60 * 1000) {
      setCreateError("Voting cannot last longer than 90 days.");
      return;
    }

    if (documents.length > 5) {
      setCreateError("A maximum of five documents is allowed.");
      return;
    }

    for (const document of documents) {
      try {
        const parsed = new URL(document.url);
        if (parsed.protocol !== "https:") {
          setCreateError("Document links must use HTTPS.");
          return;
        }
      } catch {
        setCreateError("Enter valid HTTPS document URLs.");
        return;
      }

      if (!document.name.trim()) {
        setCreateError("Enter a name for each document.");
        return;
      }
    }

    setCreating(true);

    try {
      const body: Record<string, unknown> = {
        property_id: createForm.property_id.trim(),
        title: createForm.title.trim(),
        description: createForm.description.trim(),
        category: createForm.category,
        ends_at: new Date(createForm.ends_at).toISOString(),
        quorum_percent: Number(createForm.quorum_percent),
        approval_threshold_percent: Number(createForm.approval_threshold_percent),
        documents,
      };

      if (createForm.starts_at) {
        body.starts_at = new Date(createForm.starts_at).toISOString();
      }

      await api("/governance/proposals", {
        method: "POST",
        body: JSON.stringify(body),
      });

      setCreateSuccess("Proposal created successfully.");
      setCreateForm({
        property_id: "",
        title: "",
        description: "",
        category: "renovation",
        starts_at: "",
        ends_at: "",
        quorum_percent: 50,
        approval_threshold_percent: 50,
      });
      setDocuments([]);
      setShowCreate(false);
      setTab("live");
      setPage(1);
      await refreshGovernance();
    } catch (error) {
      setCreateError(getErrorMessage(error));
    } finally {
      setCreating(false);
    }
  };

  const handleCancelProposal = async () => {
    if (!selectedProposal || cancelLoading) return;

    const reason = window.prompt(
      "Optional: provide a reason for cancelling this proposal.",
    );

    if (reason === null) return;

    setCancelLoading(true);
    setVoteError("");

    try {
      await api(
        `/governance/proposals/${encodeURIComponent(selectedProposal.id)}/cancel`,
        {
          method: "POST",
          body: JSON.stringify({ reason: reason.trim() || undefined }),
        },
      );

      setActionMessage("Proposal cancelled successfully.");
      setSelectedProposal((current) =>
        current ? { ...current, status: "cancelled", status_label: "Cancelled" } : current,
      );

      await refreshGovernance();
    } catch (error) {
      setVoteError(getErrorMessage(error));
    } finally {
      setCancelLoading(false);
    }
  };

  const loadAdminRecords = async () => {
    if (!selectedProposal || !isAdmin) return;

    setRecordsLoading(true);
    setRecordsError("");

    try {
      const response = await api<unknown>(
        `/governance/proposals/${encodeURIComponent(selectedProposal.id)}/records`,
      );

      const data = unwrapData<ProposalRecords>(response);
      if (!data) throw new Error("The proposal records response was invalid.");

      setRecords(data);
      setShowRecords(true);
    } catch (error) {
      setRecordsError(getErrorMessage(error));
    } finally {
      setRecordsLoading(false);
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    if (!id || notificationActionId) return;

    try {
      setNotificationActionId(id);
      await api(`/notification/${id}/read`, { method: "PATCH" });

      setNotifications((current) =>
        current.map((item) => item.id === id ? { ...item, is_read: true } : item),
      );
    } catch (error) {
      setNotificationsError(getErrorMessage(error));
    } finally {
      setNotificationActionId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (markingAllRead || unreadCount === 0) return;

    try {
      setMarkingAllRead(true);
      await api("/notification/read-all", { method: "PATCH" });

      setNotifications((current) =>
        current.map((item) => ({ ...item, is_read: true })),
      );
    } catch (error) {
      setNotificationsError(getErrorMessage(error));
    } finally {
      setMarkingAllRead(false);
    }
  };

  const handleNavigation = (path: string) => {
    setMobileMenuOpen(false);
    setShowNotifications(false);
    navigate(path);
  };

  const canCancel =
    !!selectedProposal &&
    (selectedProposal.status === "active" ||
      selectedProposal.status === "scheduled") &&
    (isAdmin || selectedProposal.created_by?.id === user?.id);

  const closeProposal = () => {
    setSelectedProposal(null);
    setVoteError("");
    setVoteReceipt("");
    setRecords(null);
    setShowRecords(false);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f7f9fc] text-[#191c1e]">
      <header className="fixed inset-x-0 top-0 z-50 hidden h-16 items-center justify-between border-b border-[#c2c6d2] bg-white pl-72 pr-6 md:flex">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-[#00366c]" />
          <span className="font-bold tracking-tight text-[#00366c]">
            PRESTIGE HERITAGE ADMIN
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => setShowNotifications((value) => !value)}
              className="relative rounded-full p-2 hover:bg-[#f2f4f7]"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              )}
            </button>

            {showNotifications && (
              <NotificationPanel
                notifications={notifications}
                loading={notificationsLoading}
                error={notificationsError}
                actionId={notificationActionId}
                markingAllRead={markingAllRead}
                onClose={() => setShowNotifications(false)}
                onRead={handleMarkNotificationRead}
                onReadAll={handleMarkAllRead}
                onRefresh={loadNotifications}
              />
            )}
          </div>

          <button
            type="button"
            aria-label="Security logs"
            onClick={() => handleNavigation("/admin/security-logs")}
            className="rounded-full p-2 hover:bg-[#f2f4f7]"
          >
            <Shield className="h-5 w-5" />
          </button>

          <button
            type="button"
            aria-label="Settings"
            onClick={() => handleNavigation("/settings")}
            className="rounded-full p-2 hover:bg-[#f2f4f7]"
          >
            <Settings className="h-5 w-5" />
          </button>

          <button
            type="button"
            aria-label="Open profile"
            onClick={() => handleNavigation("/profile")}
            className="ml-2 flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border bg-[#d5e3ff] font-bold text-[#00366c]"
          >
            {avatar ? (
              <img src={avatar} alt={fullName || "Admin"} className="h-full w-full object-cover" />
            ) : profileLoading ? "..." : initials}
          </button>
        </div>
      </header>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col border-r border-[#c2c6d2] bg-[#f2f4f7] md:flex">
        <div className="px-4 pb-5 pt-20">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold text-[#00366c]">Command Center</h2>
              <p className="text-xs text-[#424751]">Institutional Access</p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-lg bg-[#ffc641] px-3 py-2 text-sm font-semibold text-[#5c4300]">
            <span>Investment Grade Access</span>
            <ShieldCheck className="h-4 w-4" />
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-2" aria-label="Admin navigation">
          {navigation.map(({ label, icon: Icon, active, path }) => (
            <button
              key={label}
              type="button"
              onClick={() => handleNavigation(path)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-semibold ${
                active ? "bg-[#ffc641] text-[#5c4300]" : "text-[#424751] hover:bg-white"
              }`}
            >
              <Icon className="h-5 w-5" />
              {label}
            </button>
          ))}
        </nav>

        <div className="space-y-1 border-t border-[#c2c6d2] px-2 pb-6 pt-4">
          <button
            type="button"
            onClick={() => handleNavigation("/admin/security-logs")}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold text-[#424751] hover:bg-white"
          >
            <FileText className="h-5 w-5" /> Security Logs
          </button>
          <button
            type="button"
            onClick={() => handleNavigation("/admin/help")}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold text-[#424751] hover:bg-white"
          >
            <CircleHelp className="h-5 w-5" /> Help Center
          </button>
        </div>
      </aside>

      <header className="fixed inset-x-0 top-0 z-50 flex h-16 items-center justify-between border-b border-[#c2c6d2] bg-white px-5 shadow-sm md:hidden">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#00366c]" />
          <span className="font-bold text-[#00366c]">Property Governance</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Notifications"
            onClick={() => setShowNotifications((value) => !value)}
            className="relative rounded-lg p-2 text-[#00366c] hover:bg-[#f2f4f7]"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Toggle navigation"
            onClick={() => setMobileMenuOpen((value) => !value)}
            className="rounded-lg p-2 text-[#00366c] hover:bg-[#f2f4f7]"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {showNotifications && (
          <NotificationPanel
            mobile
            notifications={notifications}
            loading={notificationsLoading}
            error={notificationsError}
            actionId={notificationActionId}
            markingAllRead={markingAllRead}
            onClose={() => setShowNotifications(false)}
            onRead={handleMarkNotificationRead}
            onReadAll={handleMarkAllRead}
            onRefresh={loadNotifications}
          />
        )}
      </header>

      {mobileMenuOpen && (
        <div className="fixed inset-x-0 top-16 z-40 border-b border-[#c2c6d2] bg-white p-3 shadow-lg md:hidden">
          <nav className="space-y-1">
            {navigation.map(({ label, icon: Icon, active, path }) => (
              <button
                key={label}
                type="button"
                onClick={() => handleNavigation(path)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-sm font-semibold ${
                  active ? "bg-[#ffc641] text-[#5c4300]" : "text-[#424751] hover:bg-[#f2f4f7]"
                }`}
              >
                <Icon className="h-5 w-5" /> {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNavigation("/admin/security-logs")}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold"
            >
              <FileText className="h-5 w-5" /> Security Logs
            </button>
            <button
              type="button"
              onClick={() => handleNavigation("/settings")}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold"
            >
              <Settings className="h-5 w-5" /> Settings
            </button>
            <button
              type="button"
              onClick={() => handleNavigation("/profile")}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-semibold"
            >
              <UserRound className="h-5 w-5" /> Profile
            </button>
          </nav>
        </div>
      )}

      <main className="w-full px-5 pb-10 pt-24 md:ml-72 md:w-[calc(100%-18rem)] md:px-8 lg:px-12">
        <div className="mx-auto w-full max-w-7xl">
          <div className="mb-8">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#737782]">
              <span>Administration</span>
              <ChevronRight className="h-3.5 w-3.5" />
              <span>Property Governance</span>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
                  Fractional Property Governance
                </h1>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-[#424751] sm:text-base">
                  Review shareholder proposals, exercise voting rights, monitor
                  participation, and inspect governance decisions.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void refreshGovernance()}
                disabled={overviewLoading || listLoading}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#c2c6d2] bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] hover:bg-[#f2f4f7] disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${overviewLoading || listLoading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
          </div>

          {profileError && (
            <ErrorBanner message={profileError} onRetry={() => void loadProfile()} />
          )}

          {overviewError && (
            <ErrorBanner message={overviewError} onRetry={() => void loadOverview()} />
          )}

          {createSuccess && (
            <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
              {createSuccess}
            </div>
          )}

          {actionMessage && (
            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">
              <span>{actionMessage}</span>
              <button type="button" onClick={() => setActionMessage("")} aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <section className="mb-6">
            <div className="mb-3 flex items-center justify-between">
              <SectionTitle title="Governance overview" icon={Activity} />
              {overviewLoading && <RefreshCw className="h-4 w-4 animate-spin text-[#00366c]" />}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Live proposals"
                value={overview ? formatNumber(overview.live_proposals) : "—"}
                detail="Proposals open or scheduled"
              />
              <StatCard
                label="Completed proposals"
                value={overview ? formatNumber(overview.completed_proposals) : "—"}
                detail="Finalized governance decisions"
              />
              <StatCard
                label="Active in"
                value={overview ? formatNumber(overview.active_in) : "—"}
                detail="Properties with active governance"
              />
              <StatCard
                label="Participation rate"
                value={overview ? `${overview.participation_rate}%` : "—"}
                detail="Reported governance participation"
              />
            </div>
          </section>

          <section className="mb-6 rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <SectionTitle title="Your voting power" icon={ShieldCheck} />
              <span className="text-xs text-[#737782]">
                Shareholder holdings returned by governance
              </span>
            </div>

            {overviewLoading ? (
              <LoadingState label="Loading your voting power..." />
            ) : !overview?.holdings?.length ? (
              <EmptyState
                title="No voting holdings returned"
                description="Your property voting power will appear here when the governance service returns eligible holdings."
              />
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {overview.holdings.map((holding) => (
                  <div
                    key={holding.property_id}
                    className="rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-4"
                  >
                    <p className="font-semibold text-[#191c1e]">{holding.property_title}</p>
                    <p className="mt-1 break-all text-xs text-[#737782]">
                      Property ID: {holding.property_id}
                    </p>
                    <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#737782]">Shares held</p>
                        <p className="text-xl font-bold text-[#00366c]">
                          {formatNumber(holding.shares)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-[#737782]">Voting power</p>
                        <p className="text-xl font-bold text-[#00366c]">
                          {holding.power_percent}%
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#c2c6d2] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <SectionTitle title="Shareholder proposals" icon={FileText} />

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setCreateError("");
                    setCreateSuccess("");
                    setShowCreate(true);
                  }}
                  className="rounded-lg bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                >
                  Create proposal
                </button>
              )}
            </div>

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-2">
                {(["live", "completed", "all"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setTab(value);
                      setPage(1);
                    }}
                    className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize ${
                      tab === value
                        ? "bg-[#00366c] text-white"
                        : "border border-[#c2c6d2] bg-white text-[#424751] hover:bg-[#f2f4f7]"
                    }`}
                  >
                    {value}
                    {value === "live" && overview && (
                      <span className="ml-2">{overview.live_proposals}</span>
                    )}
                    {value === "completed" && overview && (
                      <span className="ml-2">{overview.completed_proposals}</span>
                    )}
                  </button>
                ))}
              </div>

              <input
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search proposals..."
                className="w-full rounded-lg border border-[#c2c6d2] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#00366c] sm:max-w-xs"
              />
            </div>

            {listError && (
              <div className="mt-4">
                <ErrorBanner message={listError} onRetry={() => void loadProposals()} />
              </div>
            )}

            <div className="mt-5 space-y-3">
              {listLoading ? (
                <LoadingState label="Loading proposals..." />
              ) : proposals.length === 0 ? (
                <EmptyState
                  title="No proposals found"
                  description="There are no proposals matching this view or search."
                />
              ) : (
                proposals.map((proposal) => (
                  <button
                    key={proposal.id}
                    type="button"
                    onClick={() => void openProposal(proposal)}
                    className="w-full rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-4 text-left transition hover:border-[#00366c] hover:bg-white"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClasses(proposal.status)}`}>
                            {proposal.status_label || proposal.status}
                          </span>
                          <span className="text-xs text-[#737782]">
                            {proposal.reference || proposal.id}
                          </span>
                        </div>
                        <h3 className="font-semibold text-[#191c1e]">{proposal.title}</h3>
                        <p className="mt-1 line-clamp-2 text-sm leading-5 text-[#424751]">
                          {proposal.description}
                        </p>
                        <p className="mt-2 text-xs text-[#737782]">
                          {proposal.property?.property_title || "Property"}{" "}
                          {proposal.property?.city ? `· ${proposal.property.city}` : ""}
                        </p>
                      </div>

                      <div className="shrink-0 text-left sm:text-right">
                        <p className="text-xs text-[#737782]">Voting deadline</p>
                        <p className="mt-1 text-sm font-semibold text-[#00366c]">
                          {formatDate(proposal.ends_at)}
                        </p>
                        {proposal.time_remaining?.label && (
                          <p className="mt-1 text-xs text-amber-700">
                            {proposal.time_remaining.label}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-[#e0e3e6] pt-3 text-xs text-[#737782]">
                      <span className="capitalize">{proposal.category}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#00366c]">
                        View proposal <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>

            {listMeta && listMeta.total_pages > 1 && (
              <div className="mt-5 flex items-center justify-between border-t border-[#e0e3e6] pt-4">
                <p className="text-xs text-[#737782]">
                  Page {listMeta.page} of {listMeta.total_pages} · {listMeta.total} proposals
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1 || listLoading}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    className="rounded-lg border border-[#c2c6d2] px-3 py-2 text-xs font-semibold disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={page >= listMeta.total_pages || listLoading}
                    onClick={() => setPage((value) => value + 1)}
                    className="rounded-lg border border-[#c2c6d2] px-3 py-2 text-xs font-semibold disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </section>

          <footer className="mt-8 flex flex-col gap-2 border-t border-[#c2c6d2] pt-5 text-xs text-[#737782] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <UserRound className="h-4 w-4" />
              <span>Administrative governance workspace</span>
            </div>
            <span>DomyHeritage · Fractional Property Governance</span>
          </footer>
        </div>
      </main>

      {showCreate && (
        <Modal title="Create governance proposal" onClose={() => setShowCreate(false)}>
          <form onSubmit={handleCreateProposal} className="space-y-4">
            <p className="rounded-lg bg-blue-50 p-3 text-xs leading-5 text-blue-800">
              The backend verifies property eligibility and your owner/admin
              permissions. Enter the actual property ID; a holding alone does
              not establish permission to create a proposal.
            </p>

            <FormField label="Property ID">
              <input
                required
                value={createForm.property_id}
                onChange={(event) => setCreateForm((current) => ({ ...current, property_id: event.target.value }))}
                className="form-input"
                placeholder="Enter fractional property ID"
              />
            </FormField>

            <FormField label="Proposal title">
              <input
                required
                minLength={5}
                value={createForm.title}
                onChange={(event) => setCreateForm((current) => ({ ...current, title: event.target.value }))}
                className="form-input"
                placeholder="What should shareholders decide?"
              />
            </FormField>

            <FormField label="Description">
              <textarea
                required
                minLength={20}
                rows={4}
                value={createForm.description}
                onChange={(event) => setCreateForm((current) => ({ ...current, description: event.target.value }))}
                className="form-input"
                placeholder="Explain the proposal and its implications..."
              />
            </FormField>

            <FormField label="Category">
              <select
                value={createForm.category}
                onChange={(event) => setCreateForm((current) => ({ ...current, category: event.target.value }))}
                className="form-input"
              >
                <option value="renovation">Renovation</option>
                <option value="budget">Budget</option>
                <option value="liquidation">Liquidation</option>
                <option value="policy">Policy</option>
                <option value="other">Other</option>
              </select>
            </FormField>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Voting starts (optional)">
                <input
                  type="datetime-local"
                  value={createForm.starts_at}
                  onChange={(event) => setCreateForm((current) => ({ ...current, starts_at: event.target.value }))}
                  className="form-input"
                />
              </FormField>
              <FormField label="Voting deadline">
                <input
                  required
                  type="datetime-local"
                  value={createForm.ends_at}
                  onChange={(event) => setCreateForm((current) => ({ ...current, ends_at: event.target.value }))}
                  className="form-input"
                />
              </FormField>
              <FormField label="Quorum required (%)">
                <input
                  required
                  type="number"
                  min="1"
                  max="100"
                  value={createForm.quorum_percent}
                  onChange={(event) => setCreateForm((current) => ({ ...current, quorum_percent: Number(event.target.value) }))}
                  className="form-input"
                />
              </FormField>
              <FormField label="Approval threshold (%)">
                <input
                  required
                  type="number"
                  min="1"
                  max="100"
                  value={createForm.approval_threshold_percent}
                  onChange={(event) => setCreateForm((current) => ({ ...current, approval_threshold_percent: Number(event.target.value) }))}
                  className="form-input"
                />
              </FormField>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Supporting documents</p>
                <button
                  type="button"
                  disabled={documents.length >= 5}
                  onClick={() => setDocuments((current) => [...current, { url: "", name: "" }])}
                  className="text-xs font-semibold text-[#00366c] disabled:opacity-40"
                >
                  + Add document
                </button>
              </div>

              {documents.map((document, index) => (
                <div key={index} className="rounded-lg border border-[#e0e3e6] p-3">
                  <input
                    value={document.name}
                    onChange={(event) => setDocuments((current) => current.map((item, i) => i === index ? { ...item, name: event.target.value } : item))}
                    placeholder="Document name"
                    className="form-input mb-2"
                  />
                  <div className="flex gap-2">
                    <input
                      value={document.url}
                      onChange={(event) => setDocuments((current) => current.map((item, i) => i === index ? { ...item, url: event.target.value } : item))}
                      placeholder="https://..."
                      className="form-input min-w-0 flex-1"
                    />
                    <button
                      type="button"
                      aria-label="Remove document"
                      onClick={() => setDocuments((current) => current.filter((_, i) => i !== index))}
                      className="rounded-lg border border-red-200 px-3 text-red-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {createError && <InlineError message={createError} />}

            <div className="flex flex-col-reverse gap-2 border-t border-[#e0e3e6] pt-4 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border border-[#c2c6d2] px-4 py-2.5 text-sm font-semibold">
                Close
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-lg bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {creating ? "Creating..." : "Create proposal"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {selectedProposal && (
        <Modal title="Proposal details" onClose={closeProposal} wide>
          {detailsLoading ? (
            <LoadingState label="Loading proposal details..." />
          ) : detailsError ? (
            <InlineError message={detailsError} />
          ) : (
            <div className="space-y-5">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusClasses(selectedProposal.status)}`}>
                    {selectedProposal.status_label || selectedProposal.status}
                  </span>
                  <span className="text-xs text-[#737782]">
                    {selectedProposal.reference || selectedProposal.id}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-[#00366c]">
                  {selectedProposal.title}
                </h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#424751]">
                  {selectedProposal.description}
                </p>
                <p className="mt-3 text-xs text-[#737782]">
                  {selectedProposal.property?.property_title}{" "}
                  {selectedProposal.property?.city ? `· ${selectedProposal.property.city}` : ""}
                  {selectedProposal.property?.state ? `, ${selectedProposal.property.state}` : ""}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <StatCard
                  label="Your voting power"
                  value={`${selectedProposal.my?.voting_power_percent ?? 0}%`}
                  detail={`${formatNumber(selectedProposal.my?.voting_power)} shares / voting power`}
                />
                <StatCard
                  label="Voters"
                  value={formatNumber(selectedProposal.results?.voters_count)}
                  detail="Shareholders who voted"
                />
                <StatCard
                  label="Total voting power cast"
                  value={formatNumber(selectedProposal.results?.total_voted_power)}
                  detail={`Of ${formatNumber(selectedProposal.results?.total_voting_power)} total`}
                />
              </div>

              <section className="rounded-xl border border-[#e0e3e6] p-4">
                <h3 className="font-semibold">Voting results</h3>

                {(["approve", "reject", "abstain"] as const).map((choice) => {
                  const result = selectedProposal.results?.[choice];
                  const percent = Math.max(0, Math.min(100, result?.percent ?? 0));

                  return (
                    <div key={choice} className="mt-4">
                      <div className="mb-1 flex justify-between gap-3 text-sm">
                        <span className="font-medium capitalize">{choice}</span>
                        <span className="font-semibold">
                          {formatNumber(result?.power)} · {percent}%
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-[#e9edf3]">
                        <div
                          className={`h-full rounded-full ${
                            choice === "approve" ? "bg-emerald-600" :
                            choice === "reject" ? "bg-red-500" : "bg-amber-500"
                          }`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </section>

              <section className="rounded-xl border border-[#e0e3e6] p-4">
                <h3 className="font-semibold">Governance thresholds</h3>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-[#737782]">Quorum participation</p>
                    <p className="mt-1 text-lg font-bold text-[#00366c]">
                      {selectedProposal.quorum?.reached_percent ?? 0}% /{" "}
                      {selectedProposal.quorum?.required_percent ?? 0}%
                    </p>
                    <span className={`text-xs font-semibold ${selectedProposal.quorum?.met ? "text-emerald-700" : "text-amber-700"}`}>
                      {selectedProposal.quorum?.met ? "Quorum reached" : "Quorum not reached"}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs text-[#737782]">Approval threshold</p>
                    <p className="mt-1 text-lg font-bold text-[#00366c]">
                      {selectedProposal.approval_threshold_percent ?? 0}%
                    </p>
                    <p className="text-xs text-[#737782]">Required approve share of approve + reject power</p>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-[#e0e3e6] p-4">
                <h3 className="font-semibold">Voting information</h3>
                <div className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-[#737782]">Voting starts</p>
                    <p className="mt-1 font-medium">{formatDate(selectedProposal.starts_at)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#737782]">Voting deadline</p>
                    <p className="mt-1 font-medium">{formatDate(selectedProposal.ends_at)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#737782]">Time remaining</p>
                    <p className="mt-1 font-medium">
                      {selectedProposal.time_remaining?.label || "Voting period ended"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#737782]">Your current vote</p>
                    <p className="mt-1 font-medium capitalize">
                      {selectedProposal.my?.vote || "Not voted"}
                    </p>
                  </div>
                </div>
              </section>

              {selectedProposal.documents?.length ? (
                <section className="rounded-xl border border-[#e0e3e6] p-4">
                  <h3 className="font-semibold">Supporting documents</h3>
                  <div className="mt-2 space-y-2">
                    {selectedProposal.documents.map((document, index) => (
                      <a
                        key={`${document.url}-${index}`}
                        href={document.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-2 text-sm font-medium text-[#00366c] hover:underline"
                      >
                        <FileText className="h-4 w-4" />
                        {document.name}
                      </a>
                    ))}
                  </div>
                </section>
              ) : null}

              {selectedProposal.outcome && (
                <section className="rounded-xl border border-[#e0e3e6] bg-[#f7f9fc] p-4">
                  <h3 className="font-semibold">Final outcome</h3>
                  <p className="mt-2 text-sm leading-6">
                    {selectedProposal.outcome.reason || "The proposal has been finalized."}
                  </p>
                  <p className="mt-2 text-xs text-[#737782]">
                    Participation: {selectedProposal.outcome.participation_percent ?? 0}% ·
                    Approval: {selectedProposal.outcome.approval_percent ?? 0}%
                  </p>
                </section>
              )}

              {selectedProposal.my?.blocked_reason && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  {selectedProposal.my.blocked_reason}
                </div>
              )}

              {selectedProposal.my?.can_vote && (
                <section className="rounded-xl border border-[#c2c6d2] bg-[#f7f9fc] p-4">
                  <h3 className="font-semibold">
                    {selectedProposal.my.vote ? "Change your vote" : "Cast your vote"}
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-[#737782]">
                    Your voting weight is determined by the backend from your
                    eligible property shares. It is not supplied by this page.
                  </p>

                  {voteError && <div className="mt-3"><InlineError message={voteError} /></div>}

                  <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {(["approve", "reject", "abstain"] as const).map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        disabled={voteLoading || (!selectedProposal.my?.can_change_vote && !!selectedProposal.my?.vote)}
                        onClick={() => void handleVote(choice)}
                        className={`rounded-lg px-4 py-3 text-sm font-semibold capitalize disabled:opacity-50 ${
                          selectedProposal.my?.vote === choice
                            ? "bg-[#00366c] text-white"
                            : choice === "approve"
                              ? "border border-emerald-300 bg-emerald-50 text-emerald-800"
                              : choice === "reject"
                                ? "border border-red-300 bg-red-50 text-red-800"
                                : "border border-amber-300 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {voteLoading ? "Submitting..." : choice}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {voteReceipt && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-center gap-2 font-semibold text-emerald-800">
                    <CheckCircle2 className="h-5 w-5" />
                    Vote successfully recorded
                  </div>
                  <p className="mt-2 break-all text-xs text-emerald-800">
                    Receipt: {voteReceipt}
                  </p>
                </div>
              )}

              {voteError && !selectedProposal.my?.can_vote && (
                <InlineError message={voteError} />
              )}

              {canCancel && (
                <button
                  type="button"
                  disabled={cancelLoading}
                  onClick={() => void handleCancelProposal()}
                  className="rounded-lg border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  {cancelLoading ? "Cancelling..." : "Cancel proposal"}
                </button>
              )}

              {isAdmin && (
                <section className="rounded-xl border border-[#c2c6d2] p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="font-semibold">Administrative voting records</h3>
                      <p className="mt-1 text-xs text-[#737782]">
                        View shareholder votes and the chronological vote-change log.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={recordsLoading}
                      onClick={() => void loadAdminRecords()}
                      className="rounded-lg border border-[#c2c6d2] px-3 py-2 text-xs font-semibold text-[#00366c] disabled:opacity-50"
                    >
                      {recordsLoading ? "Loading..." : "Load records"}
                    </button>
                  </div>

                  {recordsError && <div className="mt-3"><InlineError message={recordsError} /></div>}

                  {showRecords && records && (
                    <div className="mt-4 space-y-5">
                      <div>
                        <h4 className="mb-2 text-sm font-semibold">Shareholder votes</h4>
                        {!records.votes?.length ? (
                          <p className="text-xs text-[#737782]">No vote records returned.</p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full min-w-[540px] text-left text-xs">
                              <thead className="bg-[#f2f4f7] text-[#424751]">
                                <tr>
                                  <th className="p-2">Shareholder</th>
                                  <th className="p-2">Choice</th>
                                  <th className="p-2">Weight</th>
                                  <th className="p-2">Changes</th>
                                  <th className="p-2">Updated</th>
                                </tr>
                              </thead>
                              <tbody>
                                {records.votes.map((vote, index) => (
                                  <tr key={`${vote.user_id}-${index}`} className="border-b border-[#e0e3e6]">
                                    <td className="p-2">{vote.name || vote.user_id}</td>
                                    <td className="p-2 capitalize">{vote.choice}</td>
                                    <td className="p-2">{formatNumber(vote.weight)}</td>
                                    <td className="p-2">{vote.change_count ?? 0}</td>
                                    <td className="p-2">{formatDate(vote.updated_at)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      <div>
                        <h4 className="mb-2 text-sm font-semibold">Vote and change history</h4>
                        {!records.log?.length ? (
                          <p className="text-xs text-[#737782]">No vote history returned.</p>
                        ) : (
                          <div className="space-y-2">
                            {records.log.map((entry, index) => (
                              <div key={`${entry.receipt_hash}-${index}`} className="rounded-lg bg-[#f7f9fc] p-3 text-xs">
                                <p className="font-semibold capitalize">
                                  {entry.previous
                                    ? `${entry.previous} → ${entry.choice}`
                                    : entry.choice}
                                </p>
                                <p className="mt-1 text-[#737782]">
                                  {entry.user_id} · Weight {formatNumber(entry.weight)} · {formatDate(entry.created_at)}
                                </p>
                                <p className="mt-1 break-all text-[#00366c]">
                                  {entry.receipt_hash}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

function FormField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-[#424751]">{label}</span>
      {children}
    </label>
  );
}

function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/50 p-3 pt-16 sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`w-full ${wide ? "max-w-3xl" : "max-w-xl"} rounded-2xl bg-white shadow-2xl`}>
        <div className="sticky top-0 z-10 flex items-center justify-between rounded-t-2xl border-b border-[#e0e3e6] bg-white px-5 py-4">
          <h2 className="font-bold text-[#00366c]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-lg p-2 text-[#737782] hover:bg-[#f2f4f7]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[calc(100vh-9rem)] overflow-y-auto p-5">
          {children}
        </div>
      </div>
    </div>
  );
}

function LoadingState({ label }: { label: string }) {
  return (
    <div className="py-10 text-center text-sm text-[#737782]">
      <RefreshCw className="mx-auto h-6 w-6 animate-spin text-[#00366c]" />
      <p className="mt-2">{label}</p>
    </div>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#c2c6d2] px-5 py-9 text-center">
      <FileText className="mx-auto h-7 w-7 text-[#737782]" />
      <p className="mt-2 text-sm font-semibold text-[#424751]">{title}</p>
      <p className="mt-1 text-xs leading-5 text-[#737782]">{description}</p>
    </div>
  );
}

function InlineError({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2 text-sm text-red-800">
        <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#00366c] ring-1 ring-red-200 hover:bg-red-50"
      >
        <RefreshCw className="h-3.5 w-3.5" /> Retry
      </button>
    </div>
  );
}

function NotificationPanel({
  notifications,
  loading,
  error,
  actionId,
  markingAllRead,
  onClose,
  onRead,
  onReadAll,
  onRefresh,
  mobile = false,
}: {
  notifications: NotificationItem[];
  loading: boolean;
  error: string;
  actionId: string | null;
  markingAllRead: boolean;
  onClose: () => void;
  onRead: (id: string) => Promise<void>;
  onReadAll: () => Promise<void>;
  onRefresh: () => Promise<void>;
  mobile?: boolean;
}) {
  const unreadCount = notifications.filter((item) => !item.is_read).length;

  return (
    <div
      className={
        mobile
          ? "fixed left-3 right-3 top-14 z-[110] max-h-[70vh] overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white shadow-xl"
          : "absolute right-0 top-12 z-[110] w-[380px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white shadow-xl"
      }
    >
      <div className="flex items-center justify-between border-b border-[#e0e3e6] px-4 py-3">
        <div>
          <p className="text-sm font-bold">Notifications</p>
          <p className="text-xs text-[#737782]">{unreadCount} unread</p>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Refresh notifications"
            disabled={loading}
            onClick={() => void onRefresh()}
            className="rounded-lg p-1.5 text-[#737782] hover:bg-[#f2f4f7] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markingAllRead}
              onClick={() => void onReadAll()}
              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#00366c] hover:bg-[#f2f4f7]"
            >
              {markingAllRead ? "Marking..." : "Mark all read"}
            </button>
          )}

          <button
            type="button"
            aria-label="Close notifications"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#737782] hover:bg-[#f2f4f7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="border-b border-red-100 bg-red-50 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <div className="max-h-[55vh] overflow-y-auto">
        {loading ? (
          <div className="px-4 py-8 text-center text-xs text-[#737782]">
            <RefreshCw className="mx-auto h-5 w-5 animate-spin text-[#00366c]" />
            <p className="mt-2">Loading notifications...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <Bell className="mx-auto h-6 w-6 text-[#737782]" />
            <p className="mt-2 text-sm font-semibold">No notifications</p>
            <p className="mt-1 text-xs text-[#737782]">You&apos;re all caught up.</p>
          </div>
        ) : (
          notifications.map((notification) => {
            const busy = actionId === notification.id;

            return (
              <button
                key={notification.id}
                type="button"
                disabled={notification.is_read || busy}
                onClick={() => {
                  if (!notification.is_read) void onRead(notification.id);
                }}
                className={`flex w-full gap-3 border-b border-[#e0e3e6] px-4 py-3 text-left last:border-b-0 hover:bg-[#f7f9fc] ${
                  !notification.is_read ? "bg-[#f7f9fc]" : "bg-white"
                }`}
              >
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                  notification.is_read ? "bg-transparent" : "bg-[#00366c]"
                }`} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-semibold">
                      {notification.title}
                    </span>
                    <span className="shrink-0 text-[10px] text-[#737782]">
                      {formatDate(notification.created_at)}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-[#424751]">
                    {busy ? "Marking as read..." : notification.message}
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
