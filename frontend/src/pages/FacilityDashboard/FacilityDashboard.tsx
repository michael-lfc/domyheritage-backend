import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

type Priority = "Critical" | "Medium" | "Low";

interface MaintenanceAlert {
  asset: string;
  location: string;
  issue: string;
  priority: Priority;
  timestamp: string;
}

interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role?: string;
  status?: string;
  is_verified?: boolean;
  kyc_status?: string;
}

interface TransactionStats {
  total_transactions: number;
  completed: number;
  pending: number;
  in_escrow: number;
  disputed: number;
  refunded: number;
  total_amount_spent: number | string;
}

interface Transaction {
  id: string;
  reference?: string;
  amount: number | string;
  currency?: string;
  status:
    | "pending"
    | "in_escrow"
    | "completed"
    | "disputed"
    | "failed"
    | "refunded";
  type?: string;
  created_at: string;
  updated_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price?: number | string;
    images?: {
      id?: string;
      url?: string;
      is_primary?: boolean;
    }[];
  };
}

interface Notification {
  id: string;
  title: string;
  message: string;
  type?: string;
  is_read: boolean;
  created_at: string;
  updated_at?: string;
}

interface SupportTicket {
  id: string;
  email: string;
  issue_title: string;
  issue_description: string;
  user_id?: string;
  status: string;
  created_at: string;
  updated_at?: string;
}

interface SupportTicketsResponse {
  data: SupportTicket[];
  meta?: {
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

interface PaymentSummary {
  total_transactions: number;
  completed: number;
  pending: number;
  in_escrow: number;
  disputed: number;
  failed: number;
  refunded: number;
}

const priorityClasses: Record<Priority, string> = {
  Critical: "bg-red-100 text-red-700",
  Medium: "bg-amber-100 text-amber-800",
  Low: "bg-slate-200 text-slate-700",
};

const formatCurrency = (
  amount: number | string,
  currency = "NGN",
): string => {
  const numericAmount = Number(amount) || 0;

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(numericAmount);
  } catch {
    return `${currency} ${numericAmount.toLocaleString()}`;
  }
};

const formatRelativeTime = (dateString: string): string => {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) {
    return dateString;
  }

  const difference = Date.now() - date.getTime();
  const minutes = Math.floor(difference / 60000);

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} mins ago`;

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return `${days} day${days === 1 ? "" : "s"} ago`;
  }

  return date.toLocaleDateString();
};

const notificationToPriority = (
  notification: Notification,
): Priority => {
  const text =
    `${notification.title} ${notification.message} ${notification.type || ""}`
      .toLowerCase();

  if (
    text.includes("urgent") ||
    text.includes("critical") ||
    text.includes("emergency") ||
    text.includes("failed")
  ) {
    return "Critical";
  }

  if (
    text.includes("warning") ||
    text.includes("pending") ||
    text.includes("maintenance")
  ) {
    return "Medium";
  }

  return "Low";
};

/*
 * The Swagger contract for:
 * GET /transaction/my-history
 *
 * is:
 *
 * {
 *   data: Transaction[],
 *   meta: {
 *     total: number,
 *     page: number,
 *     limit: number,
 *     total_pages: number
 *   }
 * }
 *
 * Keep the state as Transaction[] only. This prevents runtime errors
 * such as:
 * "transactions.slice is not a function"
 */
const normalizeTransactions = (
  response: unknown,
): Transaction[] => {
  if (!response || typeof response !== "object") {
    return [];
  }

  const result = response as {
    data?: unknown;
  };

  return Array.isArray(result.data)
    ? (result.data as Transaction[])
    : [];
};

export default function FacilityDashboard() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<TransactionStats | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [paymentSummary, setPaymentSummary] =
    useState<PaymentSummary | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingSupport, setLoadingSupport] = useState(false);
  const [supportError, setSupportError] = useState("");
  const [dashboardError, setDashboardError] = useState("");

  const [selectedAlert, setSelectedAlert] =
    useState<MaintenanceAlert | null>(null);
  const [showSupport, setShowSupport] = useState(false);
  const [showReports, setShowReports] = useState(false);

  const [issueTitle, setIssueTitle] = useState("");
  const [issueDescription, setIssueDescription] = useState("");
  const [ticketSuccess, setTicketSuccess] = useState("");

  /*
   * Load all Facility Dashboard data from the supplied backend endpoints.
   *
   * Endpoints used:
   * GET /user/fetch-user
   * GET /transaction/stats/my-stat
   * GET /transaction/my-history
   * GET /notification/my-notifications
   * GET /support/my-support
   * GET /payment/summary (admin only)
   */
  useEffect(() => {
    let mounted = true;

    const loadDashboard = async () => {
      setLoading(true);
      setDashboardError("");

      const results = await Promise.allSettled([
        api<{ success?: boolean; data?: UserProfile }>(
          "/user/fetch-user",
        ),

        api<TransactionStats>(
          "/transaction/stats/my-stat",
        ),

        api<unknown>(
          "/transaction/my-history?page=1&limit=10&order=desc",
        ),

        api<Notification[]>(
          "/notification/my-notifications",
        ),

        api<SupportTicketsResponse>(
          "/support/my-support?page=1&limit=10&order=desc",
        ),

        api<PaymentSummary>(
          "/payment/summary",
        ),
      ]);

      if (!mounted) return;

      const [
        profileResult,
        statsResult,
        transactionsResult,
        notificationsResult,
        supportResult,
        paymentSummaryResult,
      ] = results;

      if (profileResult.status === "fulfilled") {
        const response = profileResult.value;
        setProfile(response.data || null);
      }

      if (statsResult.status === "fulfilled") {
        setStats(statsResult.value);
      }

      /*
       * Normalize the complete transaction response before storing it.
       *
       * Swagger response:
       * {
       *   data: [...]
       *   meta: {...}
       * }
       *
       * State must contain only the data array.
       */
      if (transactionsResult.status === "fulfilled") {
        setTransactions(
          normalizeTransactions(transactionsResult.value),
        );
      }

      if (notificationsResult.status === "fulfilled") {
        setNotifications(
          Array.isArray(notificationsResult.value)
            ? notificationsResult.value
            : [],
        );
      }

      if (supportResult.status === "fulfilled") {
        setSupportTickets(
          Array.isArray(supportResult.value.data)
            ? supportResult.value.data
            : [],
        );
      }

      /*
       * /payment/summary is Admin only.
       *
       * A non-admin may receive 401/403 here. That should NOT make
       * the entire Facility Dashboard fail.
       */
      if (paymentSummaryResult.status === "fulfilled") {
        setPaymentSummary(paymentSummaryResult.value);
      }

      const requiredFailures = [
        profileResult,
        statsResult,
        transactionsResult,
        notificationsResult,
        supportResult,
      ].filter((result) => result.status === "rejected");

      if (requiredFailures.length > 0) {
        setDashboardError(
          "Some dashboard information could not be loaded. Please refresh and try again.",
        );
      }

      setLoading(false);
    };

    void loadDashboard();

    return () => {
      mounted = false;
    };
  }, []);

  /*
   * Convert backend notifications into the existing maintenance-alert
   * UI. This avoids inventing a maintenance endpoint that was not
   * provided by the backend.
   */
  const maintenanceAlerts = useMemo<MaintenanceAlert[]>(() => {
    return notifications.slice(0, 5).map((notification) => ({
      asset: notification.title || "Facility Notification",
      location: notification.type
        ? notification.type.replace(/_/g, " ")
        : "Operations",
      issue:
        notification.message ||
        "No additional details available.",
      priority: notificationToPriority(notification),
      timestamp: formatRelativeTime(notification.created_at),
    }));
  }, [notifications]);

  const urgentCount = useMemo(
    () =>
      notifications.filter(
        (notification) =>
          notificationToPriority(notification) === "Critical",
      ).length,
    [notifications],
  );

  const pendingCount = stats?.pending ?? 0;
  const inProgressCount = stats?.in_escrow ?? 0;

  /*
   * Prefer the admin payment summary when available.
   * Otherwise use the authenticated user's transaction statistics.
   */
  const collectionData = useMemo(() => {
    if (paymentSummary) {
      const total = paymentSummary.total_transactions || 0;

      const progress =
        total > 0
          ? (paymentSummary.completed / total) * 100
          : 0;

      return {
        progress: Math.min(
          100,
          Math.round(progress * 10) / 10,
        ),
        completed: paymentSummary.completed,
        total,
        label: "Payment Completion",
      };
    }

    const total = stats?.total_transactions ?? 0;
    const completed = stats?.completed ?? 0;

    const progress =
      total > 0 ? (completed / total) * 100 : 0;

    return {
      progress: Math.min(
        100,
        Math.round(progress * 10) / 10,
      ),
      completed,
      total,
      label: "Transaction Progress",
    };
  }, [paymentSummary, stats]);

  const totalSpent = stats
    ? formatCurrency(stats.total_amount_spent, "NGN")
    : formatCurrency(0, "NGN");

  const handleNewWorkOrder = () => {
    navigate("/maintenance-ticket");
  };

  const handleSubmitSupportTicket = async () => {
    if (
      !issueTitle.trim() ||
      !issueDescription.trim()
    ) {
      setSupportError(
        "Please provide both an issue title and description.",
      );
      return;
    }

    const email = profile?.email;

    if (!email) {
      setSupportError(
        "Your profile email could not be loaded. Please refresh and try again.",
      );
      return;
    }

    setLoadingSupport(true);
    setSupportError("");
    setTicketSuccess("");

    try {
      const response = await api<NewTicketResponse>(
        "/support/new-ticket",
        {
          method: "POST",
          body: JSON.stringify({
            email,
            issue_title: issueTitle.trim(),
            issue_description: issueDescription.trim(),
          }),
        },
      );

      if (response.ticket) {
        setSupportTickets((current) => [
          response.ticket,
          ...current,
        ]);
      }

      setIssueTitle("");
      setIssueDescription("");

      setTicketSuccess(
        response.message ||
          "Support ticket created successfully.",
      );
    } catch (error) {
      setSupportError(
        error instanceof Error
          ? error.message
          : "Unable to create support ticket.",
      );
    } finally {
      setLoadingSupport(false);
    }
  };

  const refreshDashboard = async () => {
    setLoading(true);
    setDashboardError("");

    try {
      const [
        profileResponse,
        statsResponse,
        transactionResponse,
        notificationResponse,
        supportResponse,
      ] = await Promise.all([
        api<{ success?: boolean; data?: UserProfile }>(
          "/user/fetch-user",
        ),

        api<TransactionStats>(
          "/transaction/stats/my-stat",
        ),

        api<unknown>(
          "/transaction/my-history?page=1&limit=10&order=desc",
        ),

        api<Notification[]>(
          "/notification/my-notifications",
        ),

        api<SupportTicketsResponse>(
          "/support/my-support?page=1&limit=10&order=desc",
        ),
      ]);

      setProfile(profileResponse.data || null);
      setStats(statsResponse);

      /*
       * The transaction endpoint returns an object containing
       * `data`, not the array directly.
       */
      setTransactions(
        normalizeTransactions(transactionResponse),
      );

      setNotifications(
        Array.isArray(notificationResponse)
          ? notificationResponse
          : [],
      );

      setSupportTickets(
        Array.isArray(supportResponse.data)
          ? supportResponse.data
          : [],
      );
    } catch (error) {
      setDashboardError(
        error instanceof Error
          ? error.message
          : "Unable to refresh dashboard.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-full bg-[#f7f9fc] text-[#191c1e]">
      <div className="mx-auto w-full max-w-[1280px] px-5 py-6 md:px-12 md:py-8">
        {/* Page heading */}
        <section className="mb-10">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#795900]">
                Estate Operations
              </span>

              <h1 className="mt-1 text-3xl font-bold tracking-tight text-[#00366c] md:text-[40px] md:leading-[48px]">
                Facility Overview
              </h1>

              <p className="mt-2 max-w-xl text-sm text-[#424751] md:text-base">
                {profile
                  ? `Welcome ${profile.first_name}. Monitor transactions, notifications, support and facility operations across your managed properties.`
                  : "Monitor transactions, notifications, support and facility operations across your managed properties."}
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => setShowReports(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#e6e8eb] px-5 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#dfe3e7] active:scale-[0.98]"
              >
                <span className="material-symbols-outlined text-[20px]">
                  download
                </span>
                Reports
              </button>

              <button
                type="button"
                onClick={handleNewWorkOrder}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#ffc641] px-5 py-3 text-sm font-semibold text-[#5c4300] shadow-sm transition hover:brightness-95 active:scale-[0.98]"
              >
                <span className="material-symbols-outlined text-[20px]">
                  add_task
                </span>
                New Work Order
              </button>

              <button
                type="button"
                onClick={() => void refreshDashboard()}
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#c2c6d2] bg-white px-4 py-3 text-sm font-semibold text-[#00366c] transition hover:bg-[#f2f4f7] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[20px]">
                  refresh
                </span>
                Refresh
              </button>
            </div>
          </div>
        </section>

        {dashboardError && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <span className="material-symbols-outlined">
              warning
            </span>

            <div>
              <p className="font-semibold">
                Dashboard warning
              </p>
              <p className="mt-1">{dashboardError}</p>
            </div>
          </div>
        )}

        {/* Main dashboard grid */}
        <section className="grid grid-cols-1 gap-6 md:grid-cols-12">
          {/* Open work orders */}
          <article className="group relative overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:col-span-8 md:p-6">
            <div className="relative z-10">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-[#00366c] md:text-2xl">
                    Operations Overview
                  </h2>

                  <p className="mt-1 text-sm text-[#424751]">
                    Live data from your account
                  </p>
                </div>

                <span className="material-symbols-outlined rounded-lg bg-[#d5e3ff] p-2 text-[#00366c]">
                  engineering
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                  <div className="text-3xl font-bold text-[#ba1a1a]">
                    {loading ? "—" : urgentCount}
                  </div>

                  <div className="mt-1 text-xs font-bold uppercase tracking-wide text-[#ba1a1a]">
                    Urgent
                  </div>

                  <p className="mt-2 text-xs text-[#424751]">
                    Critical notifications
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <div className="text-3xl font-bold text-[#795900]">
                    {loading ? "—" : pendingCount}
                  </div>

                  <div className="mt-1 text-xs font-bold uppercase tracking-wide text-[#715300]">
                    Pending
                  </div>

                  <p className="mt-2 text-xs text-[#424751]">
                    Pending transactions
                  </p>
                </div>

                <div className="rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-4">
                  <div className="text-3xl font-bold text-[#191c1e]">
                    {loading ? "—" : inProgressCount}
                  </div>

                  <div className="mt-1 text-xs font-bold uppercase tracking-wide text-[#424751]">
                    In Progress
                  </div>

                  <p className="mt-2 text-xs text-[#424751]">
                    Transactions currently in escrow
                  </p>
                </div>
              </div>
            </div>

            <div className="pointer-events-none absolute -bottom-20 -right-20 h-64 w-64 rounded-full bg-[#0b4d91] opacity-[0.025] transition-transform duration-700 group-hover:scale-125" />
          </article>

          {/* Collections */}
          <article className="flex flex-col justify-between rounded-[20px] border border-[#00366c] bg-[#00366c] p-5 text-white shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:col-span-4 md:p-6">
            <div>
              <h2 className="text-xl font-semibold text-[#99c0ff] md:text-2xl">
                Collections
              </h2>

              <p className="mt-1 text-sm text-[#a7c8ff]">
                {collectionData.label}
              </p>
            </div>

            <div className="my-8">
              <div className="mb-2 flex items-end justify-between gap-3">
                <span className="text-3xl font-bold">
                  {loading
                    ? "—"
                    : `${collectionData.progress}%`}
                </span>

                <span className="text-right text-xs font-semibold text-[#d5e3ff]">
                  {paymentSummary
                    ? `${paymentSummary.completed} completed`
                    : `${totalSpent} spent`}
                </span>
              </div>

              <div className="h-4 overflow-hidden rounded-full border border-white/10 bg-[#0b4d91]">
                <div
                  className="h-full rounded-full bg-[#ffc641] transition-all duration-1000"
                  style={{
                    width: `${collectionData.progress}%`,
                  }}
                />
              </div>

              <div className="mt-3 flex justify-between text-xs text-[#d5e3ff]">
                <span>
                  {collectionData.completed} completed
                </span>

                <span>
                  {collectionData.total} total
                </span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => navigate("/transactions")}
                className="flex-1 rounded-xl bg-white/10 px-3 py-3 text-xs font-semibold transition hover:bg-white/20 sm:text-sm"
              >
                View Transactions
              </button>

              <button
                type="button"
                onClick={() => navigate("/payment")}
                className="flex-1 rounded-xl bg-[#ffc641] px-3 py-3 text-xs font-semibold text-[#5c4300] transition hover:bg-[#ffdfa0] sm:text-sm"
              >
                Reconcile
              </button>
            </div>
          </article>

          {/* Vendor activity */}
          <article className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:col-span-5 md:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-[#00366c] md:text-2xl">
                  Account Activity
                </h2>

                <p className="mt-1 text-xs text-[#424751]">
                  Recent transactions
                </p>
              </div>

              <span className="whitespace-nowrap rounded-full bg-[#ffc641] px-3 py-1 text-[11px] font-bold uppercase text-[#5c4300]">
                {transactions.length} Loaded
              </span>
            </div>

            <div className="space-y-2">
              {transactions.length === 0 ? (
                <div className="rounded-xl bg-[#f2f4f7] p-5 text-center text-sm text-[#424751]">
                  No recent transactions found.
                </div>
              ) : (
                transactions.slice(0, 3).map((transaction) => (
                  <button
                    key={transaction.id}
                    type="button"
                    onClick={() => navigate("/transactions")}
                    className="group flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-[#f2f4f7]"
                  >
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-transparent bg-[#e6e8eb] text-[#00366c] transition group-hover:border-[#00366c]">
                      <span className="material-symbols-outlined">
                        payments
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-[#191c1e]">
                        {transaction.property?.property_title ||
                          transaction.type ||
                          "Transaction"}
                      </div>

                      <p className="truncate text-xs text-[#424751]">
                        {transaction.reference ||
                          transaction.id}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="text-xs font-semibold capitalize text-[#424751]">
                        {transaction.status.replace(
                          /_/g,
                          " ",
                        )}
                      </div>

                      <p className="text-xs font-bold text-[#00366c]">
                        {formatCurrency(
                          transaction.amount,
                          transaction.currency || "NGN",
                        )}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate("/transactions")}
              className="mt-5 w-full rounded-xl border border-[#c2c6d2] py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] active:scale-[0.99]"
            >
              View Transaction History
            </button>
          </article>

          {/* Maintenance alerts */}
          <article className="rounded-[20px] border border-[#c2c6d2] bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.05)] md:col-span-7 md:p-6">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-[#00366c] md:text-2xl">
                  Recent Notifications
                </h2>

                <p className="mt-1 text-xs text-[#424751]">
                  Live notifications from the backend
                </p>
              </div>

              <button
                type="button"
                onClick={() => navigate("/notifications")}
                className="inline-flex items-center gap-1 text-sm font-semibold text-[#00366c] hover:underline"
              >
                History

                <span className="material-symbols-outlined text-[16px]">
                  open_in_new
                </span>
              </button>
            </div>

            {/* Desktop/tablet table */}
            <div className="hidden overflow-hidden rounded-xl border border-[#c2c6d2] md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="bg-[#f2f4f7]">
                    <th className="border-b border-[#c2c6d2] p-4 text-xs font-semibold uppercase tracking-wide text-[#424751]">
                      Notification
                    </th>

                    <th className="border-b border-[#c2c6d2] p-4 text-xs font-semibold uppercase tracking-wide text-[#424751]">
                      Message
                    </th>

                    <th className="border-b border-[#c2c6d2] p-4 text-xs font-semibold uppercase tracking-wide text-[#424751]">
                      Priority
                    </th>

                    <th className="border-b border-[#c2c6d2] p-4 text-xs font-semibold uppercase tracking-wide text-[#424751]">
                      Timestamp
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {maintenanceAlerts.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="p-8 text-center text-sm text-[#424751]"
                      >
                        No notifications found.
                      </td>
                    </tr>
                  ) : (
                    maintenanceAlerts.map(
                      (alert, index) => (
                        <tr
                          key={`${alert.asset}-${index}`}
                          onClick={() =>
                            setSelectedAlert(alert)
                          }
                          className="cursor-pointer border-b border-[#c2c6d2] last:border-0 transition hover:bg-[#f2f4f7]"
                        >
                          <td className="p-4">
                            <div className="text-sm font-semibold text-[#191c1e]">
                              {alert.asset}
                            </div>

                            <p className="text-xs capitalize text-[#424751]">
                              {alert.location}
                            </p>
                          </td>

                          <td className="max-w-[280px] p-4 text-sm">
                            <span className="line-clamp-2">
                              {alert.issue}
                            </span>
                          </td>

                          <td className="p-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${priorityClasses[alert.priority]}`}
                            >
                              {alert.priority}
                            </span>
                          </td>

                          <td className="p-4 text-xs text-[#424751]">
                            {alert.timestamp}
                          </td>
                        </tr>
                      ),
                    )
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {maintenanceAlerts.length === 0 ? (
                <div className="rounded-xl border border-[#c2c6d2] p-5 text-center text-sm text-[#424751]">
                  No notifications found.
                </div>
              ) : (
                maintenanceAlerts.map(
                  (alert, index) => (
                    <button
                      key={`${alert.asset}-${index}`}
                      type="button"
                      onClick={() =>
                        setSelectedAlert(alert)
                      }
                      className="w-full rounded-xl border border-[#c2c6d2] p-4 text-left transition hover:bg-[#f2f4f7]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-[#191c1e]">
                            {alert.asset}
                          </div>

                          <p className="text-xs capitalize text-[#424751]">
                            {alert.location}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${priorityClasses[alert.priority]}`}
                        >
                          {alert.priority}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <span className="line-clamp-2 text-sm text-[#191c1e]">
                          {alert.issue}
                        </span>

                        <span className="shrink-0 text-xs text-[#424751]">
                          {alert.timestamp}
                        </span>
                      </div>
                    </button>
                  ),
                )
              )}
            </div>
          </article>
        </section>
      </div>

      {/* Support FAB */}
      <button
        type="button"
        aria-label="Open facility support"
        onClick={() => {
          setShowSupport(true);
          setTicketSuccess("");
          setSupportError("");
        }}
        className="fixed bottom-24 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#00366c] text-white shadow-xl transition hover:scale-105 hover:bg-[#0b4d91] active:scale-95 md:bottom-8 md:right-12"
      >
        <span className="material-symbols-outlined text-[28px]">
          support_agent
        </span>
      </button>

      {/* Alert modal */}
      {selectedAlert && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-5 backdrop-blur-sm"
          onClick={() => setSelectedAlert(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#795900]">
                  Notification
                </span>

                <h3 className="mt-1 text-xl font-bold text-[#00366c]">
                  {selectedAlert.asset}
                </h3>
              </div>

              <button
                type="button"
                aria-label="Close"
                onClick={() => setSelectedAlert(null)}
                className="rounded-full p-2 text-[#424751] hover:bg-[#e6e8eb]"
              >
                <span className="material-symbols-outlined">
                  close
                </span>
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <div className="rounded-xl bg-[#f2f4f7] p-4">
                <p className="text-xs text-[#424751]">
                  Type
                </p>

                <p className="mt-1 text-sm font-semibold capitalize">
                  {selectedAlert.location}
                </p>
              </div>

              <div className="rounded-xl bg-[#f2f4f7] p-4">
                <p className="text-xs text-[#424751]">
                  Message
                </p>

                <p className="mt-1 text-sm font-semibold">
                  {selectedAlert.issue}
                </p>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#f2f4f7] p-4">
                <span className="text-sm font-semibold">
                  Priority
                </span>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${priorityClasses[selectedAlert.priority]}`}
                >
                  {selectedAlert.priority}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSelectedAlert(null);
                setShowSupport(true);
              }}
              className="mt-5 w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
            >
              Contact Support
            </button>
          </div>
        </div>
      )}

      {/* Reports modal */}
      {showReports && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-5 backdrop-blur-sm"
          onClick={() => setShowReports(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#795900]">
                  Estate Operations
                </span>

                <h3 className="mt-1 text-xl font-bold text-[#00366c]">
                  Facility Reports
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowReports(false)}
                className="rounded-full p-2 hover:bg-[#e6e8eb]"
              >
                <span className="material-symbols-outlined">
                  close
                </span>
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <button
                type="button"
                onClick={() => {
                  setShowReports(false);
                  navigate("/transactions");
                }}
                className="flex w-full items-center justify-between rounded-xl border border-[#c2c6d2] p-4 text-left transition hover:bg-[#f2f4f7]"
              >
                <span>
                  <strong className="block text-sm">
                    Transaction History
                  </strong>

                  <span className="text-xs text-[#424751]">
                    {stats?.total_transactions ?? 0}{" "}
                    transactions
                  </span>
                </span>

                <span className="material-symbols-outlined text-[#00366c]">
                  open_in_new
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowReports(false);
                  navigate("/notifications");
                }}
                className="flex w-full items-center justify-between rounded-xl border border-[#c2c6d2] p-4 text-left transition hover:bg-[#f2f4f7]"
              >
                <span>
                  <strong className="block text-sm">
                    Notification History
                  </strong>

                  <span className="text-xs text-[#424751]">
                    {notifications.length} notifications
                    loaded
                  </span>
                </span>

                <span className="material-symbols-outlined text-[#00366c]">
                  open_in_new
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowReports(false);
                  navigate("/payment");
                }}
                className="flex w-full items-center justify-between rounded-xl border border-[#c2c6d2] p-4 text-left transition hover:bg-[#f2f4f7]"
              >
                <span>
                  <strong className="block text-sm">
                    Payment Summary
                  </strong>

                  <span className="text-xs text-[#424751]">
                    {paymentSummary
                      ? "Admin payment statistics available"
                      : "Open payment dashboard"}
                  </span>
                </span>

                <span className="material-symbols-outlined text-[#00366c]">
                  open_in_new
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Facility support modal */}
      {showSupport && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-5 backdrop-blur-sm"
          onClick={() => setShowSupport(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#795900]">
                  Facility Support
                </span>

                <h3 className="mt-1 text-xl font-bold text-[#00366c]">
                  How can we help?
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setShowSupport(false)}
                className="rounded-full p-2 hover:bg-[#e6e8eb]"
              >
                <span className="material-symbols-outlined">
                  close
                </span>
              </button>
            </div>

            {ticketSuccess ? (
              <div className="mt-5 rounded-xl border border-green-200 bg-green-50 p-4">
                <div className="flex items-start gap-3">
                  <span className="material-symbols-outlined text-green-700">
                    check_circle
                  </span>

                  <div>
                    <p className="text-sm font-bold text-green-800">
                      Support ticket created
                    </p>

                    <p className="mt-1 text-xs text-green-700">
                      {ticketSuccess}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setTicketSuccess("");
                    setIssueTitle("");
                    setIssueDescription("");
                  }}
                  className="mt-4 w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white"
                >
                  Create Another Ticket
                </button>
              </div>
            ) : (
              <>
                <div className="mt-5 space-y-4">
                  <div>
                    <label
                      htmlFor="facility-issue-title"
                      className="mb-1.5 block text-xs font-bold text-[#424751]"
                    >
                      Issue title
                    </label>

                    <input
                      id="facility-issue-title"
                      type="text"
                      value={issueTitle}
                      onChange={(event) =>
                        setIssueTitle(event.target.value)
                      }
                      placeholder="e.g. Payment not reflecting"
                      className="w-full rounded-xl border border-[#c2c6d2] px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="facility-issue-description"
                      className="mb-1.5 block text-xs font-bold text-[#424751]"
                    >
                      Issue description
                    </label>

                    <textarea
                      id="facility-issue-description"
                      value={issueDescription}
                      onChange={(event) =>
                        setIssueDescription(
                          event.target.value,
                        )
                      }
                      rows={4}
                      placeholder="Describe the issue..."
                      className="w-full resize-none rounded-xl border border-[#c2c6d2] px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-[#00366c]/10"
                    />
                  </div>

                  {supportError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                      {supportError}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    void handleSubmitSupportTicket()
                  }
                  disabled={loadingSupport}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    {loadingSupport
                      ? "progress_activity"
                      : "send"}
                  </span>

                  {loadingSupport
                    ? "Submitting..."
                    : "Submit Support Ticket"}
                </button>

                <button
                  type="button"
                  onClick={() => navigate("/messages")}
                  className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-[#c2c6d2] p-3 text-sm font-semibold transition hover:bg-[#f2f4f7]"
                >
                  <span className="material-symbols-outlined text-[#00366c]">
                    support_agent
                  </span>

                  Contact operations
                </button>

                <div className="mt-4 rounded-xl bg-[#f2f4f7] p-3">
                  <p className="text-xs text-[#424751]">
                    Your support email
                  </p>

                  <p className="mt-1 truncate text-sm font-semibold text-[#00366c]">
                    {profile?.email ||
                      "Loading profile..."}
                  </p>

                  {supportTickets.length > 0 && (
                    <p className="mt-2 text-xs text-[#424751]">
                      {supportTickets.length} support ticket
                      {supportTickets.length === 1
                        ? ""
                        : "s"}{" "}
                      on your account.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
