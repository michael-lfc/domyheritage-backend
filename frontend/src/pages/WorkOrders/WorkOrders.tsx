import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../../services/api";
import WorkOrdersMobileNav from "./components/WorkOrdersMobileNav";

type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

type SupportTicket = {
  id: string;
  email: string;
  issue_title: string;
  issue_description: string;
  user_id?: string;
  status: TicketStatus | string;
  created_at: string;
  updated_at: string;
};

type SupportResponse = {
  data: SupportTicket[];
  meta?: {
    total: number;
    page: number;
    limit: number;
    total_pages: number;
  };
};

type SupportMetrics = {
  total: number;
  open: number;
  in_progress: number;
  resolved: number;
  closed: number;
};

type UserResponse = {
  success?: boolean;
  data?: {
    id: string;
    first_name?: string;
    last_name?: string;
    email?: string;
  };
};

type Notification = {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
};

type Filter = "All Tickets" | "Open" | "In Progress" | "Resolved" | "Closed";

const filters: Filter[] = [
  "All Tickets",
  "Open",
  "In Progress",
  "Resolved",
  "Closed",
];

function normalizeStatus(status: string): TicketStatus | string {
  return status.toLowerCase().replace(/-/g, "_").replace(/ /g, "_");
}

function formatStatus(status: string) {
  switch (normalizeStatus(status)) {
    case "in_progress":
      return "In Progress";
    case "resolved":
      return "Resolved";
    case "closed":
      return "Closed";
    case "open":
      return "Open";
    default:
      return status;
  }
}

function formatDate(date: string) {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return date;
  }

  return parsed.toLocaleDateString("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function WorkOrders() {
  const navigate = useNavigate();

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [metrics, setMetrics] = useState<SupportMetrics | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [userEmail, setUserEmail] = useState("");

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("All Tickets");

  const [selectedTicket, setSelectedTicket] =
    useState<SupportTicket | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);

  const [issueTitle, setIssueTitle] = useState("");
  const [issueDescription, setIssueDescription] = useState("");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [error, setError] = useState("");

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const loadTickets = useCallback(async () => {
    try {
      setError("");

      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
        order: "desc",
      });

      if (query.trim()) {
        params.set("search", query.trim());
      }

      const response = await api<SupportResponse>(
        `/support/my-support?${params.toString()}`,
      );

      setTickets(Array.isArray(response?.data) ? response.data : []);

      if (response?.meta) {
        setTotalPages(response.meta.total_pages || 1);
      }
    } catch (err) {
      console.error("Failed to load support tickets:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load support tickets.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, query]);

  const loadMetrics = useCallback(async () => {
    try {
      const response = await api<SupportMetrics>(
        "/support/support-metrics",
      );

      setMetrics(response);
    } catch (err) {
      /*
       * support-metrics is Admin only.
       * A normal user may receive 401/403, so the ticket page
       * should continue working without metrics.
       */
      console.warn("Support metrics unavailable:", err);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      const response = await api<Notification[]>(
        "/notification/my-notifications",
      );

      setNotifications(Array.isArray(response) ? response : []);
    } catch (err) {
      console.warn("Failed to load notifications:", err);
    }
  }, []);

  const loadUser = useCallback(async () => {
    try {
      const response = await api<UserResponse>("/user/fetch-user");

      setUserEmail(response?.data?.email || "");
    } catch (err) {
      console.warn("Failed to load logged-in user:", err);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    void loadMetrics();
    void loadNotifications();
    void loadUser();
  }, [loadMetrics, loadNotifications, loadUser]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((ticket) => {
      const normalizedStatus = normalizeStatus(ticket.status);

      if (filter === "All Tickets") {
        return true;
      }

      if (filter === "Open") {
        return normalizedStatus === "open";
      }

      if (filter === "In Progress") {
        return normalizedStatus === "in_progress";
      }

      if (filter === "Resolved") {
        return normalizedStatus === "resolved";
      }

      if (filter === "Closed") {
        return normalizedStatus === "closed";
      }

      return true;
    });
  }, [tickets, filter]);

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const handleCreateTicket = async () => {
    const title = issueTitle.trim();
    const description = issueDescription.trim();

    if (!title || !description) {
      setError("Please provide an issue title and description.");
      return;
    }

    if (!userEmail) {
      setError(
        "Your email could not be loaded. Please refresh the page and try again.",
      );
      return;
    }

    try {
      setCreating(true);
      setError("");

      await api<{
        message: string;
        ticket: SupportTicket;
      }>("/support/new-ticket", {
        method: "POST",
        body: JSON.stringify({
          email: userEmail,
          issue_title: title,
          issue_description: description,
        }),
      });

      setIssueTitle("");
      setIssueDescription("");
      setShowCreateModal(false);
      setPage(1);

      await loadTickets();
      await loadMetrics();
    } catch (err) {
      console.error("Failed to create support ticket:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to create support ticket.",
      );
    } finally {
      setCreating(false);
    }
  };

  const handleStatusUpdate = async (
    ticket: SupportTicket,
    status: TicketStatus,
  ) => {
    try {
      setUpdatingStatus(true);
      setError("");

      await api<{ message: string }>(
        `/support/${encodeURIComponent(ticket.id)}/status?status=${encodeURIComponent(status)}`,
        {
          method: "PATCH",
        },
      );

      setSelectedTicket((current) =>
        current
          ? {
              ...current,
              status,
              updated_at: new Date().toISOString(),
            }
          : current,
      );

      await loadTickets();
      await loadMetrics();
    } catch (err) {
      console.error("Failed to update ticket status:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to update ticket status.",
      );
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-sans text-[#191c1e]">
      <style>
        {`
          .material-symbols-outlined {
            font-variation-settings:
              'FILL' 0,
              'wght' 400,
              'GRAD' 0,
              'opsz' 24;
          }
        `}
      </style>

      {/* Desktop navigation */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-80 flex-col rounded-r-xl border-r border-slate-300 bg-white p-4 shadow-xl md:flex">
        <div className="mb-10">
          <h1 className="text-2xl font-bold text-[#00366c]">
            DomyHeritage
          </h1>

          <p className="mt-1 text-xs text-slate-500">
            Enterprise Asset Management
          </p>
        </div>

        <nav className="flex-1 space-y-1">
          {[
            ["dashboard", "Dashboard", "/dashboard"],
            ["receipt_long", "Work Orders", "/work-orders"],
            ["domain", "Properties", "/properties"],
            ["trending_up", "InvestmentOpportunitiess", "/invest"],
            ["description", "Documents", "/documents"],
            ["help_outline", "Support", "/help"],
          ].map(([icon, label, path]) => (
            <button
              key={path}
              type="button"
              onClick={() => navigate(path)}
              className={`flex w-full items-center gap-4 rounded-lg px-4 py-3 text-left transition ${
                path === "/work-orders"
                  ? "bg-[#0b4d91] font-bold text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span className="material-symbols-outlined">
                {icon}
              </span>

              <span className="text-sm">{label}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 border-t border-slate-300 pt-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-200">
            <span className="material-symbols-outlined text-slate-500">
              person
            </span>
          </div>

          <div>
            <p className="text-sm font-bold text-slate-900">
              Heritage Member
            </p>

            <p className="text-xs text-slate-500">
              InvestmentOpportunities Grade • Verified
            </p>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="pb-24 md:ml-80 md:pb-0">
        {/* Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-300 bg-white/85 px-5 py-3 backdrop-blur-md md:px-12">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="p-2 text-[#00366c] md:hidden"
              aria-label="Back to dashboard"
            >
              <span className="material-symbols-outlined">
                arrow_back
              </span>
            </button>

            <h2 className="text-xl font-bold text-[#00366c] md:text-2xl">
              Work Orders
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/notifications")}
              className="relative rounded-full p-2 text-slate-500 transition hover:bg-slate-100"
              aria-label="Notifications"
            >
              <span className="material-symbols-outlined">
                notifications
              </span>

              {unreadNotifications > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-2 w-2 rounded-full bg-red-500" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="hidden items-center gap-2 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91] active:scale-95 md:flex"
            >
              <span className="material-symbols-outlined text-[20px]">
                add
              </span>

              New Support Ticket
            </button>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1280px] space-y-8 p-5 md:p-12">
          {error && (
            <div className="flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <p>{error}</p>

              <button
                type="button"
                onClick={() => setError("")}
                className="font-bold"
              >
                ×
              </button>
            </div>
          )}

          {/* Stats */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Tickets"
              value={
                metrics
                  ? String(metrics.total)
                  : loading
                    ? "..."
                    : String(tickets.length)
              }
              icon="confirmation_number"
            />

            <StatCard
              label="Open Tickets"
              value={
                metrics
                  ? String(metrics.open)
                  : tickets.filter(
                      (ticket) =>
                        normalizeStatus(ticket.status) === "open",
                    ).length.toString()
              }
              icon="radio_button_checked"
              valueClass="text-amber-700"
            />

            <StatCard
              label="In Progress"
              value={
                metrics
                  ? String(metrics.in_progress)
                  : tickets.filter(
                      (ticket) =>
                        normalizeStatus(ticket.status) ===
                        "in_progress",
                    ).length.toString()
              }
              icon="pending"
              valueClass="text-[#00366c]"
            />

            <StatCard
              label="Resolved"
              value={
                metrics
                  ? String(metrics.resolved)
                  : tickets.filter(
                      (ticket) =>
                        normalizeStatus(ticket.status) === "resolved",
                    ).length.toString()
              }
              icon="check_circle"
              valueClass="text-green-700"
            />
          </section>

          {/* Search + filters */}
          <section className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="relative w-full md:max-w-md">
              <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-slate-500">
                search
              </span>

              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                type="search"
                placeholder="Search tickets..."
                className="w-full rounded-xl border-0 bg-slate-100 py-3 pl-12 pr-4 text-sm outline-none ring-[#00366c] transition focus:ring-2"
              />
            </div>

            <div className="flex w-full gap-2 overflow-x-auto pb-1 md:w-auto">
              {filters.map((item) => {
                const active = filter === item;

                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setFilter(item)}
                    className={`whitespace-nowrap rounded-full border px-5 py-2 text-sm font-semibold transition ${
                      active
                        ? "border-[#00366c] bg-[#0b4d91] text-white"
                        : "border-slate-300 bg-white text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Results */}
          {loading ? (
            <section className="rounded-[20px] border border-slate-300 bg-white px-6 py-16 text-center">
              <span className="material-symbols-outlined animate-spin text-4xl text-[#00366c]">
                progress_activity
              </span>

              <p className="mt-4 text-sm text-slate-500">
                Loading support tickets...
              </p>
            </section>
          ) : filteredTickets.length > 0 ? (
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {filteredTickets.map((ticket) => (
                <TicketCard
                  key={ticket.id}
                  ticket={ticket}
                  onDetails={() => setSelectedTicket(ticket)}
                />
              ))}
            </section>
          ) : (
            <section className="rounded-[20px] border border-slate-300 bg-white px-6 py-16 text-center">
              <span className="material-symbols-outlined text-5xl text-slate-400">
                search_off
              </span>

              <h3 className="mt-4 text-lg font-bold text-slate-900">
                No support tickets found
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Try another search term or select a different filter.
              </p>

              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setFilter("All Tickets");
                  setPage(1);
                }}
                className="mt-5 rounded-lg bg-[#00366c] px-4 py-2 text-sm font-semibold text-white"
              >
                Clear filters
              </button>
            </section>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <span className="text-sm font-semibold text-slate-600">
                Page {page} of {totalPages}
              </span>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Mobile FAB */}
      <button
        type="button"
        onClick={() => setShowCreateModal(true)}
        className="fixed bottom-24 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#00366c] text-white shadow-2xl transition active:scale-90 md:hidden"
        aria-label="Create support ticket"
      >
        <span className="material-symbols-outlined">add</span>
      </button>

      <WorkOrdersMobileNav />

      {/* Ticket details */}
      {selectedTicket && (
        <Modal
          onClose={() => {
            if (!updatingStatus) {
              setSelectedTicket(null);
            }
          }}
        >
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  #{selectedTicket.id}
                </p>

                <h3 className="mt-1 text-2xl font-bold text-slate-900">
                  {selectedTicket.issue_title}
                </h3>
              </div>

              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => setSelectedTicket(null)}
                className="rounded-full p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <span className="material-symbols-outlined">
                  close
                </span>
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Status
              </p>

              <p className="mt-1 text-sm font-bold text-slate-900">
                {formatStatus(selectedTicket.status)}
              </p>
            </div>

            <div>
              <p className="text-sm font-semibold text-slate-500">
                Issue
              </p>

              <p className="mt-1 text-sm leading-6 text-slate-800">
                {selectedTicket.issue_description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Info
                label="Email"
                value={selectedTicket.email}
              />

              <Info
                label="Created"
                value={formatDate(selectedTicket.created_at)}
              />

              <Info
                label="Updated"
                value={formatDate(selectedTicket.updated_at)}
              />

              <Info
                label="Ticket ID"
                value={selectedTicket.id}
              />
            </div>

            <div className="border-t border-slate-200 pt-5">
              <p className="mb-3 text-sm font-semibold text-slate-700">
                Update Status
              </p>

              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ["open", "Open"],
                    ["in_progress", "In Progress"],
                    ["resolved", "Resolved"],
                    ["closed", "Closed"],
                  ] as const
                ).map(([status, label]) => (
                  <button
                    key={status}
                    type="button"
                    disabled={
                      updatingStatus ||
                      normalizeStatus(selectedTicket.status) === status
                    }
                    onClick={() =>
                      void handleStatusUpdate(selectedTicket, status)
                    }
                    className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                      normalizeStatus(selectedTicket.status) === status
                        ? "border-[#00366c] bg-[#00366c] text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    } disabled:cursor-not-allowed disabled:opacity-60`}
                  >
                    {updatingStatus &&
                    normalizeStatus(selectedTicket.status) !== status
                      ? "Updating..."
                      : label}
                  </button>
                ))}
              </div>

              <p className="mt-3 text-xs text-slate-500">
                Status changes require the admin permission provided by
                the backend.
              </p>
            </div>
          </div>
        </Modal>
      )}

      {/* Create ticket modal */}
      {showCreateModal && (
        <Modal
          onClose={() => {
            if (!creating) {
              setShowCreateModal(false);
            }
          }}
        >
          <div className="space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#00366c]">
                  Support
                </p>

                <h3 className="mt-1 text-2xl font-bold text-slate-900">
                  New Support Ticket
                </h3>
              </div>

              <button
                type="button"
                disabled={creating}
                onClick={() => setShowCreateModal(false)}
                className="rounded-full p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <span className="material-symbols-outlined">
                  close
                </span>
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs text-slate-500">
                Ticket will be created using your account email.
              </p>

              <p className="mt-1 text-sm font-semibold text-slate-900">
                {userEmail || "Loading email..."}
              </p>
            </div>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                Issue Title
              </span>

              <input
                value={issueTitle}
                onChange={(event) => setIssueTitle(event.target.value)}
                type="text"
                placeholder="Payment not reflecting"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/20"
              />
            </label>

            <label className="block">
              <span className="mb-2 block text-sm font-semibold text-slate-700">
                Issue Description
              </span>

              <textarea
                value={issueDescription}
                onChange={(event) =>
                  setIssueDescription(event.target.value)
                }
                rows={5}
                placeholder="Describe the issue you are experiencing..."
                className="w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/20"
              />
            </label>

            <button
              type="button"
              disabled={
                creating ||
                !issueTitle.trim() ||
                !issueDescription.trim()
              }
              onClick={() => void handleCreateTicket()}
              className="w-full rounded-xl bg-[#00366c] py-3 font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? "Creating Ticket..." : "Create Ticket"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function TicketCard({
  ticket,
  onDetails,
}: {
  ticket: SupportTicket;
  onDetails: () => void;
}) {
  const status = normalizeStatus(ticket.status);

  const statusClass =
    status === "resolved"
      ? "bg-green-100 text-green-700"
      : status === "closed"
        ? "bg-slate-200 text-slate-700"
        : status === "in_progress"
          ? "bg-blue-100 text-blue-700"
          : "bg-amber-100 text-amber-700";

  return (
    <article className="rounded-[20px] border border-slate-300 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            #{ticket.id}
          </p>

          <h3 className="mt-1 truncate text-xl font-bold text-slate-900">
            {ticket.issue_title}
          </h3>
        </div>

        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${statusClass}`}
        >
          {formatStatus(ticket.status)}
        </span>
      </div>

      <p className="mt-4 line-clamp-3 text-sm leading-6 text-slate-600">
        {ticket.issue_description}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <Info
          label="Created"
          value={formatDate(ticket.created_at)}
        />

        <Info
          label="Last Updated"
          value={formatDate(ticket.updated_at)}
        />
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <span className="truncate text-xs text-slate-500">
          {ticket.email}
        </span>

        <button
          type="button"
          onClick={onDetails}
          className="shrink-0 rounded-lg bg-[#00366c] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
        >
          Details
        </button>
      </div>
    </article>
  );
}

function StatCard({
  label,
  value,
  icon,
  valueClass = "text-[#00366c]",
}: {
  label: string;
  value: string;
  icon?: string;
  valueClass?: string;
}) {
  return (
    <div className="rounded-[20px] border border-slate-300 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-500">
          {label}
        </p>

        {icon && (
          <span className="material-symbols-outlined text-slate-400">
            {icon}
          </span>
        )}
      </div>

      <div className="mt-2">
        <span className={`text-3xl font-bold ${valueClass}`}>
          {value}
        </span>
      </div>
    </div>
  );
}

function Modal({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        {children}
      </div>
    </div>
  );
}

function Info({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-xs text-slate-500">{label}</p>

      <p className="mt-1 truncate text-sm font-semibold text-slate-900">
        {value}
      </p>
    </div>
  );
}
