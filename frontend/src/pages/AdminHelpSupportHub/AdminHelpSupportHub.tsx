import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { FormEvent, ReactNode } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Headphones,
  LoaderCircle,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Ticket,
  UserRound,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

interface SupportUser {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
}

interface SupportTicket {
  id: string;
  email?: string;
  issue_title?: string;
  issue_description?: string;
  user_id?: string;
  status?: string;
  created_at?: string;
  updated_at?: string;
  user?: SupportUser;
}

interface SupportMetrics {
  total: number;
  open: number;
  in_progress: number;
  resolved: number;
  closed: number;
}

interface SupportNotification {
  id: string;
  title?: string;
  message?: string;
  body?: string;
  type?: string;
  is_read?: boolean;
  read?: boolean;
  created_at?: string;
  updated_at?: string;
}

interface CurrentUser {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
}

const PAGE_SIZE = 10;

const EMPTY_METRICS: SupportMetrics = {
  total: 0,
  open: 0,
  in_progress: 0,
  resolved: 0,
  closed: 0,
};

const STATUS_OPTIONS: { value: TicketStatus; label: string }[] = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unwrapPayload(value: unknown): unknown {
  let current = value;

  for (let depth = 0; depth < 4; depth += 1) {
    if (!isRecord(current) || !("data" in current)) break;
    if (current.data === undefined) break;
    current = current.data;
  }

  return current;
}

function getArray(value: unknown, keys: string[] = []): unknown[] {
  if (Array.isArray(value)) return value;
  if (!isRecord(value)) return [];

  for (const key of keys) {
    if (Array.isArray(value[key])) return value[key] as unknown[];
  }

  for (const key of ["data", "results", "items", "tickets", "notifications"]) {
    if (key in value) {
      const result = getArray(value[key], keys);
      if (result.length > 0 || Array.isArray(value[key])) return result;
    }
  }

  return [];
}

function getString(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : fallback;
}

function getNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  return fallback;
}

function normalizeStatus(value: unknown): TicketStatus {
  const status = getString(value).toLowerCase().replace(/[\s-]+/g, "_");

  if (
    status === "open" ||
    status === "in_progress" ||
    status === "resolved" ||
    status === "closed"
  ) {
    return status;
  }

  return "open";
}

function normalizeTicket(value: unknown): SupportTicket | null {
  if (!isRecord(value)) return null;

  const id = getString(value.id);
  if (!id) return null;

  const user = isRecord(value.user)
    ? {
        id: getString(value.user.id),
        first_name: getString(value.user.first_name),
        last_name: getString(value.user.last_name),
        email: getString(value.user.email),
      }
    : undefined;

  return {
    id,
    email: getString(value.email),
    issue_title: getString(value.issue_title, "Untitled support ticket"),
    issue_description: getString(value.issue_description),
    user_id: getString(value.user_id),
    status: normalizeStatus(value.status),
    created_at: getString(value.created_at),
    updated_at: getString(value.updated_at),
    user,
  };
}

function normalizeNotification(
  value: unknown,
): SupportNotification | null {
  if (!isRecord(value)) return null;

  const id = getString(value.id);
  if (!id) return null;

  const isRead = Boolean(value.is_read ?? value.read ?? false);

  return {
    id,
    title: getString(value.title),
    message: getString(value.message),
    body: getString(value.body),
    type: getString(value.type),
    is_read: isRead,
    read: isRead,
    created_at: getString(value.created_at),
    updated_at: getString(value.updated_at),
  };
}

function normalizeMetrics(value: unknown): SupportMetrics {
  const payload = unwrapPayload(value);
  if (!isRecord(payload)) return EMPTY_METRICS;

  return {
    total: getNumber(payload.total),
    open: getNumber(payload.open),
    in_progress: getNumber(payload.in_progress ?? payload.inProgress),
    resolved: getNumber(payload.resolved),
    closed: getNumber(payload.closed),
  };
}

function normalizeUser(value: unknown): CurrentUser | null {
  const payload = unwrapPayload(value);
  if (!isRecord(payload)) return null;

  const user = isRecord(payload.user) ? payload.user : payload;

  return {
    id: getString(user.id),
    first_name: getString(user.first_name),
    last_name: getString(user.last_name),
    email: getString(user.email),
    role: getString(user.role),
  };
}

function extractErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;

  if (isRecord(error)) {
    if (typeof error.message === "string" && error.message.trim()) {
      return error.message;
    }

    if (Array.isArray(error.message)) {
      return error.message.map(String).join(", ");
    }
  }

  return "Something went wrong. Please try again.";
}

function formatDate(value?: string): string {
  if (!value) return "Date unavailable";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function statusLabel(status?: string): string {
  const normalized = normalizeStatus(status);

  return (
    STATUS_OPTIONS.find((option) => option.value === normalized)?.label ??
    "Open"
  );
}

function statusClasses(status?: string): string {
  switch (normalizeStatus(status)) {
    case "open":
      return "bg-amber-50 text-amber-700 ring-amber-200";
    case "in_progress":
      return "bg-blue-50 text-blue-700 ring-blue-200";
    case "resolved":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "closed":
      return "bg-slate-100 text-slate-600 ring-slate-200";
    default:
      return "bg-slate-100 text-slate-600 ring-slate-200";
  }
}

function getTicketMeta(value: unknown, itemCount: number) {
  let current: unknown = value;
  let meta: Record<string, unknown> | undefined;

  // Preserve pagination metadata from the actual API envelope:
  // { success: true, data: { data: [...], meta: {...} } }
  for (let depth = 0; depth < 5; depth += 1) {
    if (!isRecord(current)) break;

    if (isRecord(current.meta)) {
      meta = current.meta;
      break;
    }

    if (!("data" in current) || current.data === undefined) break;

    current = current.data;
  }

  const pagination = meta ?? {};
  const total = getNumber(pagination.total, itemCount);
  const page = getNumber(pagination.page, 1);
  const limit = getNumber(pagination.limit, PAGE_SIZE);

  return {
    total,
    page,
    limit,
    totalPages: getNumber(
      pagination.total_pages ?? pagination.totalPages,
      Math.max(1, Math.ceil(total / Math.max(1, limit))),
    ),
  };
}

export default function AdminHelpSupportHub() {
  const navigate = useNavigate();

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [metrics, setMetrics] = useState<SupportMetrics>(EMPTY_METRICS);
  const [notifications, setNotifications] = useState<SupportNotification[]>([]);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ticketError, setTicketError] = useState("");
  const [metricsError, setMetricsError] = useState("");
  const [notificationError, setNotificationError] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalTickets, setTotalTickets] = useState(0);

  const [updatingTicketIds, setUpdatingTicketIds] = useState<string[]>([]);
  const [notificationAction, setNotificationAction] = useState<
    "all" | string | null
  >(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creatingTicket, setCreatingTicket] = useState(false);
  const [newTicketEmail, setNewTicketEmail] = useState("");
  const [newTicketTitle, setNewTicketTitle] = useState("");
  const [newTicketDescription, setNewTicketDescription] = useState("");

  const unreadCount = useMemo(
    () =>
      notifications.filter(
        (notification) =>
          !Boolean(notification.is_read ?? notification.read),
      ).length,
    [notifications],
  );

  const loadTickets = useCallback(async () => {
    const query = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
      order: "desc",
    });

    if (search.trim()) query.set("search", search.trim());

    const response = await api<unknown>(
      `/support/all-support?${query.toString()}`,
    );

    const ticketItems = getArray(response, ["tickets", "items", "results"]);
    const normalized = ticketItems
      .map(normalizeTicket)
      .filter((ticket): ticket is SupportTicket => ticket !== null);

    const meta = getTicketMeta(response, normalized.length);

    setTickets(normalized);
    setTotalTickets(meta.total);
    setTotalPages(Math.max(1, meta.totalPages));
    setTicketError("");
  }, [page, search]);

  const loadMetrics = useCallback(async () => {
    const response = await api<unknown>("/support/support-metrics");
    setMetrics(normalizeMetrics(response));
    setMetricsError("");
  }, []);

  const loadNotifications = useCallback(async () => {
    const response = await api<unknown>("/notification/my-notifications");

    const normalized = getArray(response, [
      "notifications",
      "items",
      "results",
    ])
      .map(normalizeNotification)
      .filter(
        (notification): notification is SupportNotification =>
          notification !== null,
      );

    setNotifications(normalized);
    setNotificationError("");
  }, []);

  const loadProfile = useCallback(async () => {
    const response = await api<unknown>("/user/fetch-user");
    const user = normalizeUser(response);

    setCurrentUser(user);

    if (user?.email) {
      setNewTicketEmail((current) => current.trim() || user.email || "");
    }
  }, []);

  const refreshDashboard = useCallback(
    async (showRefreshIndicator = false) => {
      if (showRefreshIndicator) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setActionError("");
      setSuccessMessage("");

      const results = await Promise.allSettled([
        loadTickets(),
        loadMetrics(),
        loadNotifications(),
        loadProfile(),
      ]);

      if (results[0].status === "rejected") {
        setTicketError(extractErrorMessage(results[0].reason));
      }

      if (results[1].status === "rejected") {
        setMetricsError(extractErrorMessage(results[1].reason));
      }

      if (results[2].status === "rejected") {
        setNotificationError(extractErrorMessage(results[2].reason));
      }

      if (results[3].status === "rejected") {
        setCurrentUser(null);
      }

      setLoading(false);
      setRefreshing(false);
    },
    [loadMetrics, loadNotifications, loadProfile, loadTickets],
  );

  useEffect(() => {
    void refreshDashboard();
  }, [refreshDashboard]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 350);

    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  const handleStatusChange = async (
    ticket: SupportTicket,
    nextStatus: TicketStatus,
  ) => {
    if (normalizeStatus(ticket.status) === nextStatus) return;

    setActionError("");
    setSuccessMessage("");
    setUpdatingTicketIds((current) =>
      current.includes(ticket.id) ? current : [...current, ticket.id],
    );

    try {
      const query = new URLSearchParams({ status: nextStatus });

      await api<unknown>(
        `/support/${encodeURIComponent(ticket.id)}/status?${query.toString()}`,
        { method: "PATCH" },
      );

      setTickets((current) =>
        current.map((item) =>
          item.id === ticket.id ? { ...item, status: nextStatus } : item,
        ),
      );

      setSuccessMessage(
        `Ticket "${ticket.issue_title || ticket.id}" updated to ${statusLabel(nextStatus)}.`,
      );

      try {
        await loadMetrics();
      } catch {
        setMetricsError(
          "Ticket status changed, but metrics could not refresh.",
        );
      }
    } catch (error) {
      setActionError(
        `Could not update ticket status: ${extractErrorMessage(error)}`,
      );
    } finally {
      setUpdatingTicketIds((current) =>
        current.filter((id) => id !== ticket.id),
      );
    }
  };

  const handleCreateTicket = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError("");
    setSuccessMessage("");

    const email = newTicketEmail.trim();
    const title = newTicketTitle.trim();
    const description = newTicketDescription.trim();

    if (!email || !title || !description) {
      setActionError("Email, issue title, and description are required.");
      return;
    }

    setCreatingTicket(true);

    try {
      await api<unknown>("/support/new-ticket", {
        method: "POST",
        body: JSON.stringify({
          email,
          issue_title: title,
          issue_description: description,
        }),
      });

      setNewTicketTitle("");
      setNewTicketDescription("");
      setShowCreateForm(false);
      setSuccessMessage("Support ticket created successfully.");

      setPage(1);
      setSearch("");
      setSearchInput("");
      setStatusFilter("all");

      const results = await Promise.allSettled([
        loadTickets(),
        loadMetrics(),
      ]);

      if (results[0].status === "rejected") {
        setTicketError(extractErrorMessage(results[0].reason));
      }

      if (results[1].status === "rejected") {
        setMetricsError(extractErrorMessage(results[1].reason));
      }
    } catch (error) {
      setActionError(
        `Could not create support ticket: ${extractErrorMessage(error)}`,
      );
    } finally {
      setCreatingTicket(false);
    }
  };

  const handleMarkNotificationRead = async (
    notification: SupportNotification,
  ) => {
    if (Boolean(notification.is_read ?? notification.read)) return;

    setActionError("");
    setSuccessMessage("");
    setNotificationAction(notification.id);

    try {
      await api<unknown>(
        `/notification/${encodeURIComponent(notification.id)}/read`,
        { method: "PATCH" },
      );

      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, is_read: true, read: true }
            : item,
        ),
      );
    } catch (error) {
      setActionError(
        `Could not mark notification as read: ${extractErrorMessage(error)}`,
      );
    } finally {
      setNotificationAction(null);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (unreadCount === 0) return;

    setActionError("");
    setSuccessMessage("");
    setNotificationAction("all");

    try {
      await api<unknown>("/notification/read-all", { method: "PATCH" });

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
          read: true,
        })),
      );

      setSuccessMessage("All notifications marked as read.");
    } catch (error) {
      setActionError(
        `Could not mark all notifications as read: ${extractErrorMessage(error)}`,
      );
    } finally {
      setNotificationAction(null);
    }
  };

  const visibleTickets = useMemo(() => {
    if (statusFilter === "all") return tickets;

    return tickets.filter(
      (ticket) => normalizeStatus(ticket.status) === statusFilter,
    );
  }, [tickets, statusFilter]);

  const displayName = [
    currentUser?.first_name,
    currentUser?.last_name,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <main className="min-h-screen bg-[#f7f9fc] px-4 py-6 text-slate-800 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              title="Go back"
              className="mt-1 inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-[#00366c] shadow-sm transition hover:border-[#0b4d91] hover:bg-[#0b4d91]/5 focus:outline-none focus:ring-2 focus:ring-[#0b4d91] focus:ring-offset-2"
            >
              <ArrowLeft size={20} />
            </button>

            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#00366c] text-white shadow-sm">
              <Headphones size={24} />
            </div>

            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0b4d91]">
                ADMINISTRATION
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Help &amp; Support
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Manage support tickets and notifications.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshDashboard(true)}
              disabled={refreshing || loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {refreshing ? (
                <LoaderCircle size={16} className="animate-spin" />
              ) : (
                <RefreshCw size={16} />
              )}
              Refresh
            </button>

            <button
              type="button"
              onClick={() => {
                setShowCreateForm((current) => !current);
                setActionError("");
                setSuccessMessage("");
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0b4d91] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#00366c]"
            >
              <Ticket size={16} />
              Create ticket
            </button>
          </div>
        </header>

        {(actionError || successMessage) && (
          <div
            role={actionError ? "alert" : "status"}
            className={`flex items-start gap-3 rounded-xl border p-4 ${
              actionError
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {actionError ? (
              <AlertCircle size={19} className="mt-0.5 shrink-0" />
            ) : (
              <Check size={19} className="mt-0.5 shrink-0" />
            )}
            <p className="min-w-0 flex-1 text-sm">
              {actionError || successMessage}
            </p>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => {
                setActionError("");
                setSuccessMessage("");
              }}
              className="rounded-md p-1 transition hover:bg-black/5"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {showCreateForm && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Create support ticket
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Submit a ticket using the documented support endpoint.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close ticket form"
                onClick={() => setShowCreateForm(false)}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Contact email
                  </span>
                  <input
                    type="email"
                    required
                    value={newTicketEmail}
                    onChange={(event) => setNewTicketEmail(event.target.value)}
                    placeholder="user@example.com"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-[#0b4d91] focus:ring-2 focus:ring-blue-100"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                    Issue title
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={180}
                    value={newTicketTitle}
                    onChange={(event) => setNewTicketTitle(event.target.value)}
                    placeholder="Briefly describe the issue"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-[#0b4d91] focus:ring-2 focus:ring-blue-100"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">
                  Issue description
                </span>
                <textarea
                  required
                  rows={4}
                  maxLength={5000}
                  value={newTicketDescription}
                  onChange={(event) =>
                    setNewTicketDescription(event.target.value)
                  }
                  placeholder="Describe the issue and relevant details..."
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm outline-none transition focus:border-[#0b4d91] focus:ring-2 focus:ring-blue-100"
                />
              </label>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingTicket}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0b4d91] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#00366c] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {creatingTicket ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <Send size={16} />
                  )}
                  {creatingTicket ? "Creating..." : "Create ticket"}
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            title="Total tickets"
            value={metrics.total}
            icon={<Ticket size={20} />}
            accent="blue"
            loading={loading && metrics.total === 0}
          />
          <MetricCard
            title="Open tickets"
            value={metrics.open}
            icon={<MessageSquare size={20} />}
            accent="amber"
            loading={loading && metrics.total === 0}
          />
          <MetricCard
            title="In progress"
            value={metrics.in_progress}
            icon={<Clock size={20} />}
            accent="indigo"
            loading={loading && metrics.total === 0}
          />
          <MetricCard
            title="Resolved"
            value={metrics.resolved}
            icon={<ShieldCheck size={20} />}
            accent="green"
            loading={loading && metrics.total === 0}
          />
        </section>

        {metricsError && (
          <InlineError
            message={`Support metrics could not be loaded: ${metricsError}`}
            onRetry={() =>
              void loadMetrics().catch((error) =>
                setMetricsError(extractErrorMessage(error)),
              )
            }
          />
        )}

        <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 p-5 sm:p-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Support tickets
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {totalTickets} ticket{totalTickets === 1 ? "" : "s"} in the
                    backend result.
                  </p>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <label className="relative block min-w-0 sm:w-64">
                    <Search
                      size={17}
                      className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="search"
                      value={searchInput}
                      onChange={(event) => setSearchInput(event.target.value)}
                      placeholder="Search tickets..."
                      className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-[#0b4d91] focus:ring-2 focus:ring-blue-100"
                    />
                  </label>

                  <select
                    aria-label="Filter tickets by status"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[#0b4d91] focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="all">All statuses</option>
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {ticketError ? (
              <div className="p-5 sm:p-6">
                <InlineError
                  message={`Support tickets could not be loaded: ${ticketError}`}
                  onRetry={() =>
                    void loadTickets().catch((error) =>
                      setTicketError(extractErrorMessage(error)),
                    )
                  }
                />
              </div>
            ) : loading ? (
              <LoadingState label="Loading support tickets..." />
            ) : visibleTickets.length === 0 ? (
              <EmptyState
                icon={<MessageSquare size={25} />}
                title="No support tickets found"
                description={
                  search || statusFilter !== "all"
                    ? "Try changing your search or status filter."
                    : "There are no support tickets to display."
                }
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {visibleTickets.map((ticket) => {
                  const isUpdating = updatingTicketIds.includes(ticket.id);
                  const customerName = [
                    ticket.user?.first_name,
                    ticket.user?.last_name,
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <article key={ticket.id} className="p-5 sm:p-6">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs text-slate-400">
                              {ticket.id}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${statusClasses(ticket.status)}`}
                            >
                              {statusLabel(ticket.status)}
                            </span>
                          </div>

                          <h3 className="mt-2 break-words text-base font-bold text-slate-900">
                            {ticket.issue_title || "Untitled support ticket"}
                          </h3>

                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                            {ticket.issue_description ||
                              "No description provided."}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <label
                            className="sr-only"
                            htmlFor={`ticket-status-${ticket.id}`}
                          >
                            Update ticket status
                          </label>
                          <select
                            id={`ticket-status-${ticket.id}`}
                            value={normalizeStatus(ticket.status)}
                            disabled={isUpdating}
                            onChange={(event) =>
                              void handleStatusChange(
                                ticket,
                                event.target.value as TicketStatus,
                              )
                            }
                            className="max-w-40 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold outline-none transition focus:border-[#0b4d91] focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {STATUS_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>

                          {isUpdating && (
                            <LoaderCircle
                              size={17}
                              className="animate-spin text-[#0b4d91]"
                            />
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex min-w-0 items-center gap-2">
                          <UserRound size={15} className="shrink-0" />
                          <span className="truncate">
                            {customerName || ticket.email || "Customer"}
                          </span>
                          {customerName && ticket.email && (
                            <span className="hidden truncate text-slate-400 sm:inline">
                              · {ticket.email}
                            </span>
                          )}
                        </div>

                        <span className="shrink-0">
                          Created {formatDate(ticket.created_at)}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-sm text-slate-500">
                Page {page} of {totalPages}
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1 || loading}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft size={16} />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPage((current) => Math.min(totalPages, current + 1))
                  }
                  disabled={page >= totalPages || loading}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>

          <aside className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <Bell size={19} className="text-[#0b4d91]" />
                  <h2 className="text-lg font-bold text-slate-900">
                    Notifications
                  </h2>
                  {unreadCount > 0 && (
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-bold text-[#0b4d91]">
                      {unreadCount}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-500">
                  Account notifications
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  void loadNotifications().catch((error) =>
                    setNotificationError(extractErrorMessage(error)),
                  )
                }
                disabled={notificationAction !== null}
                aria-label="Refresh notifications"
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 disabled:opacity-50"
              >
                <RefreshCw size={16} />
              </button>
            </div>

            {unreadCount > 0 && (
              <div className="border-b border-slate-100 px-5 py-3">
                <button
                  type="button"
                  onClick={() => void handleMarkAllNotificationsRead()}
                  disabled={notificationAction !== null}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#0b4d91] transition hover:text-[#00366c] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {notificationAction === "all" ? (
                    <LoaderCircle size={15} className="animate-spin" />
                  ) : (
                    <CheckCheck size={15} />
                  )}
                  Mark all as read
                </button>
              </div>
            )}

            {notificationError ? (
              <div className="p-5">
                <InlineError
                  message={notificationError}
                  onRetry={() =>
                    void loadNotifications().catch((error) =>
                      setNotificationError(extractErrorMessage(error)),
                    )
                  }
                />
              </div>
            ) : loading && notifications.length === 0 ? (
              <LoadingState label="Loading notifications..." />
            ) : notifications.length === 0 ? (
              <EmptyState
                icon={<Bell size={24} />}
                title="No notifications"
                description="Notifications returned by the API will appear here."
              />
            ) : (
              <div className="max-h-[640px] divide-y divide-slate-100 overflow-y-auto">
                {notifications.map((notification) => {
                  const isRead = Boolean(
                    notification.is_read ?? notification.read,
                  );
                  const isUpdating = notificationAction === notification.id;

                  return (
                    <article
                      key={notification.id}
                      className={`p-4 transition ${
                        isRead ? "bg-white" : "bg-blue-50/50"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                            isRead
                              ? "bg-slate-100 text-slate-500"
                              : "bg-blue-100 text-[#0b4d91]"
                          }`}
                        >
                          {isRead ? (
                            <Check size={17} />
                          ) : (
                            <Bell size={17} />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <h3 className="break-words text-sm font-semibold text-slate-800">
                            {notification.title ||
                              notification.type ||
                              "Notification"}
                          </h3>

                          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5 text-slate-600">
                            {notification.message ||
                              notification.body ||
                              "No notification details provided."}
                          </p>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-slate-400">
                              {formatDate(notification.created_at)}
                            </span>

                            {!isRead && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleMarkNotificationRead(notification)
                                }
                                disabled={
                                  isUpdating || notificationAction !== null
                                }
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0b4d91] transition hover:text-[#00366c] disabled:opacity-50"
                              >
                                {isUpdating ? (
                                  <LoaderCircle
                                    size={13}
                                    className="animate-spin"
                                  />
                                ) : (
                                  <Check size={13} />
                                )}
                                Mark read
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </aside>
        </section>

        <footer className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck size={17} className="text-emerald-600" />
            <span>
              Administrative actions use the authenticated API session.
            </span>
          </div>

          {displayName && (
            <span className="text-xs">
              Signed in as {displayName}
              {currentUser?.role ? ` · ${currentUser.role}` : ""}
            </span>
          )}
        </footer>
      </div>
    </main>
  );
}

function MetricCard({
  title,
  value,
  icon,
  accent,
  loading,
}: {
  title: string;
  value: number;
  icon: ReactNode;
  accent: "blue" | "amber" | "indigo" | "green";
  loading: boolean;
}) {
  const accentClasses = {
    blue: "bg-blue-50 text-[#0b4d91]",
    amber: "bg-amber-50 text-amber-700",
    indigo: "bg-indigo-50 text-indigo-700",
    green: "bg-emerald-50 text-emerald-700",
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <div className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
            {loading ? (
              <span className="inline-block h-8 w-14 animate-pulse rounded-md bg-slate-100" />
            ) : (
              value.toLocaleString()
            )}
          </div>
        </div>

        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${accentClasses[accent]}`}
        >
          {icon}
        </div>
      </div>
    </article>
  );
}

function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex min-h-36 flex-col items-center justify-center gap-3 p-6 text-center">
      <LoaderCircle size={24} className="animate-spin text-[#0b4d91]" />
      <p className="text-sm text-slate-500">{label}</p>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
        {icon}
      </div>
      <h3 className="text-sm font-bold text-slate-800">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>
    </div>
  );
}

function InlineError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4">
      <div className="flex items-start gap-3">
        <AlertCircle size={18} className="mt-0.5 shrink-0 text-red-600" />
        <div className="min-w-0 flex-1">
          <p className="break-words text-sm text-red-800">{message}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-red-800 underline underline-offset-2 hover:text-red-950"
          >
            <RefreshCw size={13} />
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}
