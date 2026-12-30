import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  HelpCircle,
  Landmark,
  LockKeyhole,
  Menu,
  PieChart,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import api from "../../services/api";

type VoteChoice = "approve" | "reject" | "abstain";
type ProposalStatus =
  | "scheduled"
  | "active"
  | "approved"
  | "rejected"
  | "cancelled";

type ProposalTab = "live" | "completed";

interface GovernanceHolding {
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
  holdings: GovernanceHolding[];
}

interface GovernanceProperty {
  id: string;
  property_title: string;
  city?: string;
  state?: string;
}

interface GovernanceResults {
  approve: {
    power: number;
    percent: number;
  };
  reject: {
    power: number;
    percent: number;
  };
  abstain: {
    power: number;
    percent: number;
  };
  total_voted_power: number;
  total_voting_power: number;
  voters_count: number;
}

interface GovernanceQuorum {
  required_percent: number;
  reached_percent: number;
  met: boolean;
}

interface MyGovernanceVote {
  voting_power: number;
  voting_power_percent: number;
  vote: VoteChoice | null;
  receipt_hash: string | null;
  can_vote: boolean;
  can_change_vote: boolean;
  blocked_reason: string | null;
}

interface GovernanceOutcome {
  decided_at?: string;
  participation_percent?: number;
  approval_percent?: number;
  reason?: string;
}

interface GovernanceDocument {
  url: string;
  name: string;
}

interface Proposal {
  id: string;
  reference?: string;
  title: string;
  description: string;
  category: string;
  status: ProposalStatus;
  status_label?: string;
  property?: GovernanceProperty;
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
  quorum?: GovernanceQuorum;
  approval_threshold_percent?: number;
  results?: GovernanceResults;
  my?: MyGovernanceVote;
  outcome?: GovernanceOutcome | null;
  cancel_reason?: string | null;
  documents?: GovernanceDocument[];
  created_at?: string;
}

interface ProposalListResponse {
  data: Proposal[];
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

interface GovernanceVoteResponse {
  message: string;
  vote: {
    choice: VoteChoice;
    weight: number;
    voting_power_percent: number;
    receipt_hash: string;
    changed: boolean;
    previous_choice: VoteChoice | null;
    change_count: number;
    updated_at: string;
  };
  results: GovernanceResults;
  quorum: GovernanceQuorum;
}

interface InvestorDashboard {
  role?: string;
  summary?: {
    total_investments?: number;
    active_investments?: number;
    matured_investments?: number;
    total_invested?: number | string;
    total_returns?: number | string;
  };
}

interface InvestmentSummary {
  total_investments?: number | string;
  total_invested?: number | string;
}

interface InvestmentPortfolio {
  data?: unknown[];
  summary?: InvestmentSummary;
}

interface TransactionStats {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  total_amount_spent?: number | string;
}

interface UserProfile {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  avatar?: string | null;
  phone?: string;
}

interface NotificationItem {
  id?: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
}


const navigation = [
  { label: "Dashboard", icon: BarChart3, to: "/dashboard" },
  { label: "Portfolio", icon: Wallet, to: "/institution-portfolio" },
  { label: "Transactions", icon: FileText, to: "/transactions" },
  { label: "Governance", icon: Landmark, to: "/governance-voting-portal" },
  {
    label: "Analytics",
    icon: PieChart,
    to: "/asset-performance-analytics",
  },
  { label: "Settings", icon: Settings, to: "/settings" },
];

/**
 * The API client returns the parsed JSON response directly.
 * This helper unwraps the standard API envelope without losing
 * nested pagination or metadata objects.
 */
function unwrap<T>(response: unknown): T {
  // api() already extracts the standard response envelope.
  // Preserve nested data, pagination metadata and counts.
  return response as T;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (
    error &&
    typeof error === "object" &&
    "message" in error
  ) {
    const message = (error as { message: unknown }).message;

    if (Array.isArray(message)) {
      return message.join(", ");
    }

    if (typeof message === "string") {
      return message;
    }
  }

  return "Something went wrong. Please try again.";
}

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string") {
    const parsed = Number(value.replace(/,/g, ""));
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  return fallback;
}

function formatNumber(value: unknown): string {
  return new Intl.NumberFormat("en-US").format(toNumber(value));
}

function formatCurrency(value: unknown): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(toNumber(value));
}

function formatDate(value?: string): string {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getStatusColor(status: string): string {
  switch (status.toLowerCase()) {
    case "active":
      return "bg-emerald-100 text-emerald-700";
    case "approved":
      return "bg-green-100 text-green-700";
    case "rejected":
      return "bg-red-100 text-red-700";
    case "cancelled":
      return "bg-slate-200 text-slate-600";
    case "scheduled":
      return "bg-amber-100 text-amber-700";
    default:
      return "bg-slate-100 text-slate-600";
  }
}

function StatProgress({
  label,
  value,
  percentage,
  gold = false,
}: {
  label: string;
  value: string;
  percentage: number;
  gold?: boolean;
}) {
  const safePercentage = Math.min(
    100,
    Math.max(0, percentage),
  );

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-4 text-sm">
        <span className="text-slate-500">{label}</span>

        <span
          className={
            gold
              ? "font-bold text-amber-600"
              : "font-bold text-[#00366c]"
          }
        >
          {value}
        </span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-700 ${
            gold
              ? "bg-gradient-to-r from-[#d4a017] to-[#f6be39]"
              : "bg-[#00366c]"
          }`}
          style={{ width: `${safePercentage}%` }}
        />
      </div>
    </div>
  );
}

function ProposalArtwork({
  category,
}: {
  category: string;
}) {
  return (
    <div className="relative flex h-32 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#00366c] via-[#0b4d91] to-[#d4a017] sm:w-32">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.25),transparent_35%),radial-gradient(circle_at_80%_80%,rgba(255,255,255,0.15),transparent_35%)]" />

      <div className="relative text-center text-white">
        <Landmark className="mx-auto mb-2 h-8 w-8 opacity-90" />

        <span className="text-[10px] font-bold uppercase tracking-[0.18em]">
          {category}
        </span>
      </div>
    </div>
  );
}

function VoteModal({
  proposal,
  submitting,
  onClose,
  onSubmit,
}: {
  proposal: Proposal | null;
  submitting: boolean;
  onClose: () => void;
  onSubmit: (choice: VoteChoice) => void;
}) {
  const [choice, setChoice] = useState<VoteChoice>("approve");

  useEffect(() => {
    if (!proposal) return;

    setChoice(proposal.my?.vote || "approve");

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [proposal, onClose, submitting]);

  if (!proposal) return null;

  const canVote = proposal.my?.can_vote === true;
  const canChangeVote =
    proposal.my?.can_change_vote === true;
  const existingVote = proposal.my?.vote || null;

  const choices: {
    value: VoteChoice;
    label: string;
    description: string;
    icon: typeof CheckCircle2;
  }[] = [
    {
      value: "approve",
      label: "Approve Proposal",
      description:
        "Cast your voting power in favour of this proposal.",
      icon: CheckCircle2,
    },
    {
      value: "reject",
      label: "Reject Proposal",
      description:
        "Cast your voting power against this proposal.",
      icon: XCircle,
    },
    {
      value: "abstain",
      label: "Abstain",
      description:
        "Record participation without supporting either side.",
      icon: Activity,
    },
  ];

  const blocked =
    !canVote ||
    (existingVote !== null && !canChangeVote);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#00366c]/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (
          event.target === event.currentTarget &&
          !submitting
        ) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        <div className="border-b border-slate-100 p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-[#00366c]/10 px-3 py-1 text-xs font-bold text-[#00366c]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Governance Vote
              </div>

              <h3 className="text-xl font-bold text-[#00366c] sm:text-2xl">
                {existingVote ? "Change Your Vote" : "Cast Your Vote"}
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                {proposal.reference || proposal.id} ·{" "}
                {proposal.title}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
              aria-label="Close vote dialog"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-5 p-6 sm:p-8">
          <div className="rounded-2xl border border-[#00366c]/10 bg-[#00366c]/5 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-600">
                Your authorised voting power
              </span>

              <span className="text-lg font-extrabold text-[#00366c]">
                {formatNumber(proposal.my?.voting_power)} votes
              </span>
            </div>

            <p className="mt-1 text-xs text-slate-500">
              {toNumber(
                proposal.my?.voting_power_percent,
              ).toFixed(2)}
              % of this proposal's voting power
            </p>
          </div>

          {existingVote && (
            <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-xs leading-5 text-blue-800">
              Your current vote is{" "}
              <strong>{existingVote.toUpperCase()}</strong>.
              {canChangeVote
                ? " You may change it before voting closes."
                : " The backend currently does not allow this vote to be changed."}
            </div>
          )}

          <div className="space-y-3">
            {choices.map((item) => {
              const Icon = item.icon;
              const selected = choice === item.value;

              return (
                <button
                  key={item.value}
                  type="button"
                  disabled={blocked || submitting}
                  onClick={() => setChoice(item.value)}
                  className={`w-full rounded-2xl border-2 p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    selected
                      ? "border-[#00366c] bg-[#00366c]/5"
                      : "border-slate-200 hover:border-[#00366c]/30"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Icon
                      className={`mt-0.5 h-5 w-5 shrink-0 ${
                        selected
                          ? "text-[#00366c]"
                          : "text-slate-400"
                      }`}
                    />

                    <div className="min-w-0">
                      <p
                        className={`font-bold ${
                          selected
                            ? "text-[#00366c]"
                            : "text-slate-700"
                        }`}
                      >
                        {item.label}
                      </p>

                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {item.description}
                      </p>
                    </div>

                    {selected && (
                      <Check className="ml-auto h-5 w-5 shrink-0 text-[#00366c]" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {blocked && (
            <div className="rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">
              {proposal.my?.blocked_reason ||
                (existingVote
                  ? "You are not currently permitted to change your vote."
                  : "You are not currently eligible to vote on this proposal.")}
            </div>
          )}

          {!blocked && (
            <div className="rounded-xl bg-slate-50 p-4">
              <div className="flex items-center gap-2">
                <LockKeyhole className="h-4 w-4 text-[#00366c]" />
                <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Secure backend voting
                </p>
              </div>

              <p className="mt-2 text-xs leading-5 text-slate-500">
                Your vote and voting weight will be verified and
                recorded by the governance service.
              </p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="flex-1 rounded-xl border border-slate-200 px-5 py-3 font-bold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="button"
              disabled={blocked || submitting}
              onClick={() => onSubmit(choice)}
              className="flex-1 rounded-xl bg-gradient-to-r from-[#d4a017] to-[#f6be39] px-5 py-3 font-bold text-[#261a00] shadow-lg shadow-amber-200/50 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? "Submitting..."
                : existingVote
                  ? "Update Vote"
                  : "Submit Vote"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function GovernanceVotingPortal() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] =
    useState("All Categories");

  const [activeTab, setActiveTab] =
    useState<ProposalTab>("live");

  const [selectedProposal, setSelectedProposal] =
    useState<Proposal | null>(null);

  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [overview, setOverview] =
    useState<GovernanceOverview | null>(null);

  const [proposalLoading, setProposalLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [voteSubmitting, setVoteSubmitting] = useState(false);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [proposalCounts, setProposalCounts] = useState({
    live: 0,
    completed: 0,
  });

  const [toastVisible, setToastVisible] = useState(false);
  const [toastHash, setToastHash] = useState("");
  const [toastMessage, setToastMessage] =
    useState("Vote recorded successfully.");

  const [investorDashboard, setInvestorDashboard] =
    useState<InvestorDashboard | null>(null);

  const [investmentPortfolio, setInvestmentPortfolio] =
    useState<InvestmentPortfolio | null>(null);

  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);

  const [userProfile, setUserProfile] =
    useState<UserProfile | null>(null);

  const [notifications, setNotifications] =
    useState<NotificationItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [notificationLoading, setNotificationLoading] =
    useState(false);

  const [loadError, setLoadError] = useState("");
  const [governanceError, setGovernanceError] = useState("");
  const [actionError, setActionError] = useState("");

  const loadPortalData = async () => {
    setLoading(true);
    setLoadError("");

    const results = await Promise.allSettled([
      api<unknown>("/dashboard/investor"),
      api<unknown>("/investment/my-investments"),
      api<unknown>("/transaction/stats/my-stat"),
      api<unknown>("/user/fetch-user"),
      api<unknown>("/user/my-notifications"),
      api<unknown>("/governance/overview"),
    ]);

    const [
      investorResult,
      investmentResult,
      transactionResult,
      profileResult,
      notificationResult,
      overviewResult,
    ] = results;

    let failedRequests = 0;

    if (investorResult.status === "fulfilled") {
      setInvestorDashboard(
        unwrap<InvestorDashboard>(investorResult.value),
      );
    } else {
      failedRequests++;
    }

    if (investmentResult.status === "fulfilled") {
      setInvestmentPortfolio(
        unwrap<InvestmentPortfolio>(investmentResult.value),
      );
    } else {
      failedRequests++;
    }

    if (transactionResult.status === "fulfilled") {
      setTransactionStats(
        unwrap<TransactionStats>(transactionResult.value),
      );
    } else {
      failedRequests++;
    }

    if (profileResult.status === "fulfilled") {
      setUserProfile(unwrap<UserProfile>(profileResult.value));
    } else {
      failedRequests++;
    }

    if (notificationResult.status === "fulfilled") {
      const notificationData = unwrap<
        NotificationItem[] | NotificationItem
      >(notificationResult.value);

      if (Array.isArray(notificationData)) {
        setNotifications(notificationData);
      } else if (notificationData) {
        setNotifications([notificationData]);
      }
    } else {
      failedRequests++;
    }

    if (overviewResult.status === "fulfilled") {
      const data = unwrap<GovernanceOverview>(
        overviewResult.value,
      );

      setOverview(data);
    } else {
      setGovernanceError(
        getErrorMessage(overviewResult.reason),
      );
    }

    if (failedRequests > 0) {
      setLoadError(
        "Some investment dashboard information could not be loaded.",
      );
    }

    setLoading(false);
  };

  const loadProposals = useCallback(
    async (requestedPage = 1) => {
      setProposalLoading(true);
      setGovernanceError("");

      try {
        const params = new URLSearchParams({
          status: activeTab,
          page: String(requestedPage),
          limit: "10",
        });

        if (search.trim()) {
          params.set("search", search.trim());
        }

        const response = await api<unknown>(
          `/governance/proposals?${params.toString()}`,
        );

        // api() returns the payload containing data, meta and counts.
        const payload = response as
          | ProposalListResponse
          | Proposal[];

        let items: Proposal[] = [];
        let meta: ProposalListResponse["meta"] | undefined;
        let counts: ProposalListResponse["counts"] | undefined;

        if (Array.isArray(payload)) {
          items = payload;
        } else if (payload && typeof payload === "object") {
          items = Array.isArray(payload.data)
            ? payload.data
            : [];
          meta = payload.meta;
          counts = payload.counts;
        }

        const visibleItems =
          activeFilter === "All Categories"
            ? items
            : items.filter(
                (proposal) =>
                  String(proposal.category || "").toLowerCase() ===
                  activeFilter.toLowerCase(),
              );

        setProposals(visibleItems);
        setPage(meta?.page || requestedPage);
        setTotalPages(
          Math.max(1, meta?.total_pages || 1),
        );

        if (counts) {
          setProposalCounts({
            live: toNumber(counts.live),
            completed: toNumber(counts.completed),
          });
        }
      } catch (error) {
        setProposals([]);
        setGovernanceError(getErrorMessage(error));
      } finally {
        setProposalLoading(false);
      }
    },
    [activeTab, search, activeFilter],
  );

  useEffect(() => {
    void loadPortalData();
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadProposals(page);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [loadProposals, page]);

  const markAllNotificationsRead = async () => {
    const unreadNotifications = notifications.filter(
      (notification) =>
        notification.is_read === false && notification.id,
    );

    if (unreadNotifications.length === 0) return;

    setNotificationLoading(true);

    try {
      await Promise.all(
        unreadNotifications.map((notification) =>
          api(`/user/notifications/${notification.id}/read`, {
            method: "PATCH",
          }),
        ),
      );

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
        })),
      );
    } catch (error) {
      console.error(
        "Failed to mark notifications as read:",
        error,
      );
    } finally {
      setNotificationLoading(false);
    }
  };

  const unreadNotificationCount = useMemo(
    () =>
      notifications.filter(
        (notification) => notification.is_read === false,
      ).length,
    [notifications],
  );

  const totalInvestments = toNumber(
    investorDashboard?.summary?.total_investments ??
      investmentPortfolio?.summary?.total_investments,
  );

  const activeInvestments = toNumber(
    investorDashboard?.summary?.active_investments,
  );

  const totalInvested = toNumber(
    investorDashboard?.summary?.total_invested ??
      investmentPortfolio?.summary?.total_invested,
  );

  const totalReturns = toNumber(
    investorDashboard?.summary?.total_returns,
  );

  const totalTransactions = toNumber(
    transactionStats?.total_transactions,
  );

  const liveProposalCount =
    overview?.live_proposals ??
    proposalCounts.live;

  const completedProposalCount =
    overview?.completed_proposals ??
    proposalCounts.completed;

  const participationRate = toNumber(
    overview?.participation_rate,
  );

  const consensusAlignment = toNumber(
    overview?.consensus_alignment,
  );

  const holdings = overview?.holdings || [];

  const profileInitials = `${(
    userProfile?.first_name?.charAt(0) || "D"
  ).toUpperCase()}${(
    userProfile?.last_name?.charAt(0) || "P"
  ).toUpperCase()}`;

  const profileName =
    `${userProfile?.first_name || ""} ${
      userProfile?.last_name || ""
    }`.trim() || "DomyHeritage Member";

  const handleOpenProposal = async (
    proposal: Proposal,
  ) => {
    setActionError("");
    setDetailLoading(true);
    setSelectedProposal(proposal);

    try {
      const response = await api<unknown>(
        `/governance/proposals/${encodeURIComponent(
          proposal.id,
        )}`,
      );

      const detail = unwrap<Proposal>(response);

      setSelectedProposal(detail);
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSubmitVote = async (choice: VoteChoice) => {
    if (!selectedProposal || voteSubmitting) return;

    const proposalId = selectedProposal.id;

    setVoteSubmitting(true);
    setActionError("");

    try {
      const response = await api<unknown>(
        `/governance/proposals/${encodeURIComponent(
          proposalId,
        )}/vote`,
        {
          method: "POST",
          body: JSON.stringify({ choice }),
        },
      );

      const result = unwrap<GovernanceVoteResponse>(response);

      if (!result?.vote?.receipt_hash) {
        throw new Error(
          "The server did not return a voting receipt. Please refresh the proposal before trying again.",
        );
      }

      const updatedProposal: Proposal = {
        ...selectedProposal,
        results: result.results,
        quorum: result.quorum,
        my: {
          ...(selectedProposal.my || {
            voting_power: result.vote.weight,
            voting_power_percent:
              result.vote.voting_power_percent,
            vote: null,
            receipt_hash: null,
            can_vote: true,
            can_change_vote: true,
            blocked_reason: null,
          }),
          voting_power: result.vote.weight,
          voting_power_percent:
            result.vote.voting_power_percent,
          vote: result.vote.choice,
          receipt_hash: result.vote.receipt_hash,
          can_vote: true,
          can_change_vote: true,
          blocked_reason: null,
        },
      };

      setSelectedProposal(updatedProposal);

      setProposals((current) =>
        current.map((proposal) =>
          proposal.id === proposalId
            ? updatedProposal
            : proposal,
        ),
      );

      setToastHash(result.vote.receipt_hash);
      setToastMessage(
        result.message || "Vote recorded successfully.",
      );
      setToastVisible(true);

      window.setTimeout(() => {
        setToastVisible(false);
      }, 8000);

      // Keep the detail dialog open. The vote endpoint already
      // returned the authoritative vote, results and quorum.
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setVoteSubmitting(false);
    }
  };

  const selectedResultProposal =
    selectedProposal || proposals[0] || null;

  const results = selectedResultProposal?.results;
  const quorum = selectedResultProposal?.quorum;

  const handleVerifySignature = () => {
    window.alert(
      "Your governance votes are verified and recorded by the backend governance service. No separate signing-key verification endpoint is currently documented.",
    );
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-sans text-[#191c1e]">
      {/* Mobile header */}
      <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-xl lg:hidden">
        <Link to="/dashboard" className="min-w-0">
          <span className="block truncate text-lg font-extrabold text-[#00366c]">
            DomyHeritage
          </span>

          <span className="block text-[10px] font-medium text-slate-500">
            Institutional Portal
          </span>
        </Link>

        <button
          type="button"
          onClick={() =>
            setMobileMenuOpen((value) => !value)
          }
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? (
            <X className="h-6 w-6" />
          ) : (
            <Menu className="h-6 w-6" />
          )}
        </button>
      </header>

      {/* Mobile navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-x-0 top-16 z-40 border-b border-slate-200 bg-white p-4 shadow-xl lg:hidden">
          <nav className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active =
                item.to === "/governance-voting-portal";

              return (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold ${
                    active
                      ? "bg-[#00366c] text-white"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-slate-200 bg-white px-4 py-6 lg:flex">
        <div className="mb-10 px-2">
          <Link to="/dashboard">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#00366c]">
              DomyHeritage
            </h1>

            <p className="mt-1 text-xs font-medium text-slate-500">
              Institutional Portal
            </p>
          </Link>
        </div>

        <nav className="flex-1 space-y-1">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active =
              item.to === "/governance-voting-portal";

            return (
              <Link
                key={item.label}
                to={item.to}
                className={`group flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${
                  active
                    ? "border-r-4 border-[#00366c] bg-slate-100 text-[#00366c]"
                    : "text-slate-500 hover:bg-slate-50 hover:text-[#00366c]"
                }`}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="rounded-2xl bg-[#00366c] p-4 text-white">
          <div className="mb-2 flex items-center gap-2">
            <Zap className="h-4 w-4 text-[#f6be39]" />

            <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">
              Institutional Access
            </p>
          </div>

          <p className="mb-4 text-xs leading-5 text-white/70">
            Access fractional investment opportunities and
            portfolio decisions.
          </p>

          <Link
            to="/investment"
            className="flex w-full items-center justify-center rounded-xl bg-[#f6be39] px-4 py-2.5 text-sm font-bold text-[#261a00] transition hover:opacity-90"
          >
            New Investment
          </Link>
        </div>
      </aside>

      {/* Desktop top bar */}
      <header className="fixed right-0 top-0 z-30 hidden h-16 border-b border-slate-200 bg-white/80 px-6 backdrop-blur-xl lg:flex lg:w-[calc(100%-16rem)] lg:items-center lg:justify-between">
        <div className="flex w-full max-w-md items-center rounded-full border border-slate-200 bg-slate-50 px-4 py-2 focus-within:ring-2 focus-within:ring-[#00366c]/20">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />

          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search proposals or assets..."
            className="ml-2 w-full border-0 bg-transparent text-sm text-slate-700 outline-none ring-0 placeholder:text-slate-400 focus:border-0 focus:outline-none focus:ring-0"
          />
        </div>

        <div className="ml-6 flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => {
              void markAllNotificationsRead();
            }}
            disabled={notificationLoading}
            className="relative rounded-full p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#00366c] disabled:opacity-50"
            aria-label={
              unreadNotificationCount > 0
                ? `Notifications, ${unreadNotificationCount} unread`
                : "Notifications"
            }
          >
            <Activity className="h-5 w-5" />

            {unreadNotificationCount > 0 && (
              <span className="absolute right-2 top-2 flex h-2 min-w-2 rounded-full bg-red-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              window.alert(
                "Use the Governance navigation and proposal controls to review available decisions.",
              )
            }
            className="rounded-full p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-[#00366c]"
            aria-label="Help"
          >
            <HelpCircle className="h-5 w-5" />
          </button>

          <div className="mx-2 h-8 w-px bg-slate-200" />

          <Link
            to="/investment"
            className="rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
          >
            Invest Now
          </Link>

          <Link
            to="/profile"
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-[#00366c]/10 bg-slate-100 text-sm font-bold text-[#00366c]"
            aria-label={`Open profile for ${profileName}`}
          >
            {userProfile?.avatar ? (
              <img
                src={userProfile.avatar}
                alt={profileName}
                className="h-full w-full object-cover"
              />
            ) : (
              profileInitials
            )}
          </Link>
        </div>
      </header>

      {/* Main content */}
      <main className="px-4 pb-12 pt-6 sm:px-6 lg:ml-64 lg:px-8 lg:pt-24">
        <div className="mx-auto max-w-[1280px]">
          {/* Mobile search */}
          <div className="mb-6 flex items-center rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm lg:hidden">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />

            <input
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search proposals or assets..."
              className="ml-2 w-full border-0 bg-transparent text-sm outline-none ring-0 focus:border-0 focus:outline-none focus:ring-0"
            />
          </div>

          {loadError && (
            <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-4">
              <p className="text-sm font-medium text-[#00366c]">
                {loadError}
              </p>
            </div>
          )}

          {governanceError && (
            <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-red-700">
                {governanceError}
              </p>

              <button
                type="button"
                onClick={() => {
                  void loadProposals(page);
                  void loadPortalData();
                }}
                className="rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-50"
              >
                Retry
              </button>
            </div>
          )}

          {/* Page heading */}
          <section className="mb-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 transition hover:text-[#00366c]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Dashboard
                  </Link>

                  <span className="text-slate-300">/</span>

                  <span className="text-xs font-semibold text-[#00366c]">
                    Governance
                  </span>
                </div>

                <h2 className="text-3xl font-extrabold tracking-tight text-[#00366c] sm:text-4xl">
                  Fractional Governance
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
                  Exercise your voting rights across your
                  institutional portfolio and participate in
                  high-impact asset decisions.
                </p>
              </div>

              <div className="inline-flex w-fit items-center gap-2 rounded-full bg-slate-100 px-4 py-2 text-xs font-bold text-[#00366c]">
                <ShieldCheck className="h-4 w-4" />
                Backend Governance Active
              </div>
            </div>
          </section>

          {/* Governance statistics */}
          <section className="mb-8 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="absolute -right-12 -top-12 h-32 w-32 rounded-full bg-[#00366c]/5" />

              <div className="relative">
                <div className="mb-5 flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                    <Landmark className="h-5 w-5" />
                  </span>

                  <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-amber-600">
                    Shareholder Voting
                  </span>
                </div>

                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Your Property Holdings
                </p>

                <p className="mt-1 text-4xl font-extrabold tracking-tight text-[#00366c]">
                  {formatNumber(
                    holdings.reduce(
                      (sum, holding) =>
                        sum + toNumber(holding.shares),
                      0,
                    ),
                  )}
                </p>

                <p className="mt-2 text-sm text-slate-500">
                  Total shares across{" "}
                  {formatNumber(holdings.length)} properties
                </p>

                <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="text-xs font-medium text-slate-500">
                    Active in {liveProposalCount} proposals
                  </span>

                  <TrendingUp className="h-4 w-4 text-[#00366c]" />
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm md:col-span-2">
              <div className="mb-6">
                <h3 className="text-xl font-bold text-[#00366c]">
                  Governance Overview
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Current participation and consensus metrics
                </p>
              </div>

              <div className="space-y-5">
                <StatProgress
                  label="Participation Rate"
                  value={`${participationRate}%`}
                  percentage={participationRate}
                />

                <StatProgress
                  label="Consensus Alignment"
                  value={`${consensusAlignment}%`}
                  percentage={consensusAlignment}
                  gold
                />
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Live Proposals
                  </p>

                  <p className="mt-1 text-lg font-bold text-slate-800">
                    {formatNumber(liveProposalCount)}
                  </p>
                </div>

                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Completed Proposals
                  </p>

                  <p className="mt-1 text-lg font-bold text-slate-800">
                    {formatNumber(completedProposalCount)}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Voting holdings */}
          <section className="mb-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-xl font-bold text-[#00366c]">
                  Your Voting Power
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Your voting rights are determined separately for
                  each fractional property.
                </p>
              </div>

              <span className="rounded-full bg-[#00366c]/10 px-3 py-1.5 text-xs font-bold text-[#00366c]">
                {holdings.length} Properties
              </span>
            </div>

            {loading && holdings.length === 0 ? (
              <p className="py-5 text-sm text-slate-400">
                Loading your property voting power...
              </p>
            ) : holdings.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 p-6 text-center">
                <Landmark className="mx-auto h-8 w-8 text-slate-300" />

                <p className="mt-3 text-sm font-semibold text-slate-600">
                  No voting holdings available
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Property voting power appears here when the
                  backend confirms your shareholder holdings.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {holdings.map((holding) => (
                  <div
                    key={holding.property_id}
                    className="rounded-2xl border border-slate-100 bg-slate-50 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#00366c]">
                          {holding.property_title}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {formatNumber(holding.shares)} shares
                        </p>
                      </div>

                      <span className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-bold text-[#00366c]">
                        {toNumber(
                          holding.power_percent,
                        ).toFixed(2)}
                        %
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Investor data summary */}
          {(investorDashboard || transactionStats) && (
            <section className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">
                  Total Investments
                </p>

                <p className="mt-2 text-2xl font-extrabold text-[#00366c]">
                  {formatNumber(totalInvestments)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">
                  Active Investments
                </p>

                <p className="mt-2 text-2xl font-extrabold text-[#00366c]">
                  {formatNumber(activeInvestments)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">
                  Total Invested
                </p>

                <p className="mt-2 text-xl font-extrabold text-[#00366c]">
                  {formatCurrency(totalInvested)}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold text-slate-500">
                  Total Returns
                </p>

                <p className="mt-2 text-xl font-extrabold text-[#00366c]">
                  {formatCurrency(totalReturns)}
                </p>
              </div>
            </section>
          )}

          {/* Governance area */}
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Proposals */}
            <div className="space-y-5 xl:col-span-8">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-2xl font-bold text-[#00366c]">
                    Governance Proposals
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    Review proposals and exercise your property
                    voting rights.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500">
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    {liveProposalCount} Live
                  </span>

                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-slate-400" />
                    {completedProposalCount} Completed
                  </span>
                </div>
              </div>

              {/* Proposal tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3">
                <div className="flex gap-2">
                  {(
                    [
                      ["live", "Live Proposals"],
                      ["completed", "Completed"],
                    ] as const
                  ).map(([tab, label]) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab);
                        setPage(1);
                      }}
                      className={`rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                        activeTab === tab
                          ? "bg-[#00366c] text-white"
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <select
                  value={activeFilter}
                  onChange={(event) => {
                    setActiveFilter(event.target.value);
                    setPage(1);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-600 outline-none focus:border-[#00366c]"
                  aria-label="Filter proposal category"
                >
                  <option>All Categories</option>
                  <option value="renovation">Renovation</option>
                  <option value="budget">Budget</option>
                  <option value="liquidation">Liquidation</option>
                  <option value="policy">Policy</option>
                  <option value="other">Other</option>
                </select>
              </div>

              {actionError && (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {actionError}
                </div>
              )}

              {detailLoading && (
                <div className="rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-[#00366c]">
                  Loading proposal details...
                </div>
              )}

              {proposalLoading ? (
                <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center">
                  <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#00366c]" />

                  <p className="mt-4 text-sm font-medium text-slate-500">
                    Loading governance proposals...
                  </p>
                </div>
              ) : proposals.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
                  <Search className="mx-auto h-8 w-8 text-slate-300" />

                  <h4 className="mt-4 font-bold text-slate-700">
                    No proposals found
                  </h4>

                  <p className="mt-1 text-sm text-slate-500">
                    {activeTab === "live"
                      ? "There are currently no live proposals available to you."
                      : "There are currently no completed proposals available to you."}
                  </p>
                </div>
              ) : (
                proposals.map((proposal) => {
                  const proposalStatus =
                    proposal.status_label ||
                    proposal.status;

                  const canVote =
                    proposal.my?.can_vote === true;

                  return (
                    <article
                      key={proposal.id}
                      className="group rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:p-6"
                    >
                      <div className="flex flex-col gap-5 sm:flex-row">
                        <ProposalArtwork
                          category={proposal.category}
                        />

                        <div className="min-w-0 flex-1">
                          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="rounded bg-[#00366c] px-2 py-1 text-[10px] font-bold tracking-wider text-[#f6be39]">
                              {proposal.reference ||
                                proposal.id}
                            </span>

                            <span
                              className={`rounded-full px-3 py-1 text-[10px] font-bold ${getStatusColor(
                                proposal.status,
                              )}`}
                            >
                              {proposalStatus}
                            </span>
                          </div>

                          <h4 className="text-lg font-bold leading-7 text-[#00366c] sm:text-xl">
                            {proposal.title}
                          </h4>

                          <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-500">
                            {proposal.description}
                          </p>

                          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500">
                            {proposal.property?.property_title && (
                              <span className="flex items-center gap-1">
                                <Landmark className="h-3.5 w-3.5" />
                                {proposal.property.property_title}
                              </span>
                            )}

                            {proposal.ends_at && (
                              <span className="flex items-center gap-1">
                                <Clock3 className="h-3.5 w-3.5" />
                                Ends {formatDate(proposal.ends_at)}
                              </span>
                            )}
                          </div>

                          <div className="mt-5 flex flex-col gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500">
                              {proposal.quorum && (
                                <span className="flex items-center gap-2">
                                  <Users className="h-4 w-4 text-[#00366c]" />

                                  Quorum{" "}
                                  {proposal.quorum.reached_percent}%
                                  /{" "}
                                  {proposal.quorum.required_percent}%
                                </span>
                              )}

                              {proposal.time_remaining?.label && (
                                <span className="flex items-center gap-1">
                                  <Clock3 className="h-3.5 w-3.5" />
                                  {proposal.time_remaining.label}
                                </span>
                              )}
                            </div>

                            <div className="flex flex-col gap-2 sm:flex-row">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleOpenProposal(proposal)
                                }
                                className="rounded-xl border border-[#00366c] px-4 py-2.5 text-sm font-bold text-[#00366c] transition hover:bg-[#00366c]/5"
                              >
                                View Details
                              </button>

                              {proposal.status === "active" &&
                                canVote && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleOpenProposal(
                                        proposal,
                                      )
                                    }
                                    className="rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
                                  >
                                    {proposal.my?.vote
                                      ? "Change Vote"
                                      : "Vote Now"}
                                  </button>
                                )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}

              {/* Pagination */}
              {!proposalLoading && proposals.length > 0 && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs text-slate-500">
                    Page {page} of {totalPages}
                  </p>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() =>
                        setPage((current) =>
                          Math.max(1, current - 1),
                        )
                      }
                      className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Previous
                    </button>

                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() =>
                        setPage((current) =>
                          Math.min(totalPages, current + 1),
                        )
                      }
                      className="rounded-xl bg-[#00366c] px-4 py-2 text-xs font-bold text-white hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Results / Security */}
            <div className="space-y-6 xl:col-span-4">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                <div className="bg-[#00366c] p-6 text-white">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-bold">
                        Live Results
                      </h3>

                      <p className="mt-1 text-xs text-white/60">
                        {selectedResultProposal
                          ? selectedResultProposal.reference ||
                            selectedResultProposal.id
                          : "Proposal results"}
                      </p>
                    </div>

                    <Activity className="h-6 w-6 text-[#f6be39]" />
                  </div>
                </div>

                <div className="space-y-6 p-6">
                  {results ? (
                    <>
                      <StatProgress
                        label="Approve"
                        value={`${toNumber(
                          results.approve?.percent,
                        ).toFixed(1)}%`}
                        percentage={toNumber(
                          results.approve?.percent,
                        )}
                      />

                      <StatProgress
                        label="Reject"
                        value={`${toNumber(
                          results.reject?.percent,
                        ).toFixed(1)}%`}
                        percentage={toNumber(
                          results.reject?.percent,
                        )}
                        gold
                      />

                      <StatProgress
                        label="Abstain"
                        value={`${toNumber(
                          results.abstain?.percent,
                        ).toFixed(1)}%`}
                        percentage={toNumber(
                          results.abstain?.percent,
                        )}
                      />

                      <div className="space-y-4 border-t border-slate-100 pt-5">
                        <div className="flex items-center justify-between gap-4 text-sm">
                          <span className="text-slate-500">
                            Voting Power Cast
                          </span>

                          <span className="font-bold text-slate-800">
                            {formatNumber(
                              results.total_voted_power,
                            )}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-4 text-sm">
                          <span className="text-slate-500">
                            Total Voting Power
                          </span>

                          <span className="font-bold text-slate-800">
                            {formatNumber(
                              results.total_voting_power,
                            )}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-4 text-sm">
                          <span className="text-slate-500">
                            Voters
                          </span>

                          <span className="font-bold text-slate-800">
                            {formatNumber(results.voters_count)}
                          </span>
                        </div>

                        {quorum && (
                          <>
                            <div className="flex items-center justify-between gap-4 text-sm">
                              <span className="text-slate-500">
                                Quorum Reached
                              </span>

                              <span className="font-bold text-slate-800">
                                {quorum.reached_percent}%
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-4 text-sm">
                              <span className="text-slate-500">
                                Minimum Quorum
                              </span>

                              <span className="font-bold text-amber-600">
                                {quorum.required_percent}%
                                Required
                              </span>
                            </div>
                          </>
                        )}

                        {selectedResultProposal?.approval_threshold_percent !==
                          undefined && (
                          <div className="flex items-center justify-between gap-4 text-sm">
                            <span className="text-slate-500">
                              Approval Threshold
                            </span>

                            <span className="font-bold text-slate-800">
                              {
                                selectedResultProposal.approval_threshold_percent
                              }
                              %
                            </span>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="py-6 text-center">
                      <PieChart className="mx-auto h-8 w-8 text-slate-300" />

                      <p className="mt-3 text-sm font-semibold text-slate-600">
                        No voting results available
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        Select a proposal to view its results.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Security */}
              <div className="rounded-3xl border border-slate-200 bg-slate-100 p-6 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#00366c] shadow-sm">
                  <ShieldCheck className="h-7 w-7" />
                </span>

                <h4 className="mt-4 text-xl font-bold text-[#00366c]">
                  Institutional Security
                </h4>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Your voting eligibility and voting power are
                  verified by the governance backend. Each
                  successful vote receives a backend-generated
                  receipt.
                </p>

                <button
                  type="button"
                  onClick={handleVerifySignature}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-[#00366c] transition hover:bg-slate-50"
                >
                  <Check className="h-4 w-4" />
                  Security Information
                </button>
              </div>

              <div className="rounded-3xl border border-[#00366c]/10 bg-white p-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-[#00366c]/10 p-2 text-[#00366c]">
                    <LockKeyhole className="h-5 w-5" />
                  </div>

                  <div>
                    <p className="text-sm font-bold text-[#00366c]">
                      Voting integrity protected
                    </p>

                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      Each decision is associated with your
                      authorised voting weight and backend
                      governance audit trail.
                    </p>
                  </div>
                </div>
              </div>

              {userProfile && (
                <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-[#00366c]/10 text-sm font-bold text-[#00366c]">
                      {userProfile.avatar ? (
                        <img
                          src={userProfile.avatar}
                          alt={profileName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        profileInitials
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#00366c]">
                        {profileName}
                      </p>

                      <p className="truncate text-xs text-slate-500">
                        {userProfile.email ||
                          "Institutional member"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Transactions
                      </p>

                      <p className="mt-1 text-lg font-bold text-slate-800">
                        {formatNumber(totalTransactions)}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Notifications
                      </p>

                      <p className="mt-1 text-lg font-bold text-slate-800">
                        {formatNumber(notifications.length)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Proposal detail / voting dialog */}
      {selectedProposal && (
        <div className="fixed inset-0 z-[90] overflow-y-auto bg-[#00366c]/40 p-4 backdrop-blur-sm">
          <div className="mx-auto my-8 w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-6">
              <div>
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-[10px] font-bold ${getStatusColor(
                    selectedProposal.status,
                  )}`}
                >
                  {selectedProposal.status_label ||
                    selectedProposal.status}
                </span>

                <h3 className="mt-3 text-xl font-extrabold text-[#00366c] sm:text-2xl">
                  {selectedProposal.title}
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  {selectedProposal.reference ||
                    selectedProposal.id}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedProposal(null)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100"
                aria-label="Close proposal details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Proposal Description
                </p>

                <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-600">
                  {selectedProposal.description}
                </p>
              </div>

              {selectedProposal.property && (
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Fractional Property
                  </p>

                  <p className="mt-1 font-bold text-[#00366c]">
                    {selectedProposal.property.property_title}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {[
                      selectedProposal.property.city,
                      selectedProposal.property.state,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-slate-100 p-4">
                  <p className="text-xs text-slate-500">
                    Voting Deadline
                  </p>

                  <p className="mt-1 text-sm font-bold text-[#00366c]">
                    {formatDate(selectedProposal.ends_at)}
                  </p>

                  {selectedProposal.time_remaining?.label && (
                    <p className="mt-1 text-xs text-amber-600">
                      {selectedProposal.time_remaining.label}
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-100 p-4">
                  <p className="text-xs text-slate-500">
                    Approval Threshold
                  </p>

                  <p className="mt-1 text-sm font-bold text-[#00366c]">
                    {selectedProposal.approval_threshold_percent ??
                      0}
                    %
                  </p>
                </div>
              </div>

              {selectedProposal.quorum && (
                <div className="rounded-2xl bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-[#00366c]">
                      Quorum Progress
                    </p>

                    <span className="text-xs font-bold text-slate-600">
                      {selectedProposal.quorum.reached_percent}%
                      /{" "}
                      {selectedProposal.quorum.required_percent}%
                    </span>
                  </div>

                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[#00366c]"
                      style={{
                        width: `${Math.min(
                          100,
                          selectedProposal.quorum.reached_percent,
                        )}%`,
                      }}
                    />
                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    {selectedProposal.quorum.met
                      ? "Required quorum has been reached."
                      : "Required quorum has not yet been reached."}
                  </p>
                </div>
              )}

              {selectedProposal.my && (
                <div className="rounded-2xl border border-[#00366c]/10 bg-[#00366c]/5 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#00366c]">
                    Your Voting Eligibility
                  </p>

                  <p className="mt-2 text-lg font-extrabold text-[#00366c]">
                    {formatNumber(
                      selectedProposal.my.voting_power,
                    )}{" "}
                    votes
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {toNumber(
                      selectedProposal.my.voting_power_percent,
                    ).toFixed(2)}
                    % of total voting power
                  </p>

                  {selectedProposal.my.vote && (
                    <p className="mt-2 text-xs font-semibold text-slate-600">
                      Your recorded vote:{" "}
                      {selectedProposal.my.vote.toUpperCase()}
                    </p>
                  )}

                  {!selectedProposal.my.can_vote &&
                    selectedProposal.my.blocked_reason && (
                      <p className="mt-2 text-xs text-red-600">
                        {selectedProposal.my.blocked_reason}
                      </p>
                    )}
                </div>
              )}

              {selectedProposal.outcome && (
                <div className="rounded-2xl border border-slate-200 p-4">
                  <p className="text-sm font-bold text-[#00366c]">
                    Proposal Outcome
                  </p>

                  {selectedProposal.outcome.reason && (
                    <p className="mt-2 text-sm text-slate-600">
                      {selectedProposal.outcome.reason}
                    </p>
                  )}

                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-slate-400">
                        Participation
                      </p>

                      <p className="mt-1 font-bold text-slate-700">
                        {selectedProposal.outcome.participation_percent ??
                          0}
                        %
                      </p>
                    </div>

                    <div>
                      <p className="text-slate-400">
                        Approval
                      </p>

                      <p className="mt-1 font-bold text-slate-700">
                        {selectedProposal.outcome.approval_percent ??
                          0}
                        %
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {selectedProposal.documents &&
                selectedProposal.documents.length > 0 && (
                  <div>
                    <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
                      Supporting Documents
                    </p>

                    <div className="space-y-2">
                      {selectedProposal.documents.map(
                        (document, index) => (
                          <a
                            key={`${document.url}-${index}`}
                            href={document.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-3 rounded-xl border border-slate-100 p-3 text-sm font-semibold text-[#00366c] transition hover:bg-slate-50"
                          >
                            <FileText className="h-4 w-4" />
                            <span className="truncate">
                              {document.name}
                            </span>
                          </a>
                        ),
                      )}
                    </div>
                  </div>
                )}

              {selectedProposal.status === "active" &&
                selectedProposal.my?.can_vote === true && (
                  <button
                    type="button"
                    onClick={() => {
                      // The full proposal is already loaded.
                      // Open the vote modal below.
                      setSelectedProposal({
                        ...selectedProposal,
                      });
                    }}
                    className="w-full rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
                  >
                    {selectedProposal.my.vote
                      ? "Change My Vote"
                      : "Cast My Vote"}
                  </button>
                )}

              {selectedProposal.status === "active" &&
                selectedProposal.my?.can_vote !== true && (
                  <div className="rounded-xl border border-amber-100 bg-amber-50 p-4 text-sm text-amber-800">
                    {selectedProposal.my?.blocked_reason ||
                      "The backend has not authorised your vote on this proposal."}
                  </div>
                )}

              {selectedProposal.status !== "active" && (
                <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                  This proposal is not currently open for voting.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Vote modal */}
      <VoteModal
        proposal={
          selectedProposal?.status === "active" &&
          selectedProposal.my?.can_vote === true &&
          !detailLoading
            ? selectedProposal
            : null
        }
        submitting={voteSubmitting}
        onClose={() => setSelectedProposal(null)}
        onSubmit={handleSubmitVote}
      />

      {/* Success toast */}
      <div
        className={`fixed bottom-5 right-4 z-[110] w-[calc(100%-2rem)] max-w-sm transition-all duration-500 sm:right-6 ${
          toastVisible
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-24 opacity-0"
        }`}
      >
        <div className="flex items-center gap-3 rounded-2xl bg-[#00366c] px-5 py-4 text-white shadow-2xl">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f6be39] text-[#261a00]">
            <CheckCircle2 className="h-5 w-5" />
          </span>

          <div className="min-w-0">
            <p className="font-bold">{toastMessage}</p>

            <p className="truncate text-xs text-white/70">
              Backend receipt: {toastHash}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setToastVisible(false)}
            className="ml-auto rounded-lg p-1 text-white/60 hover:bg-white/10 hover:text-white"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
