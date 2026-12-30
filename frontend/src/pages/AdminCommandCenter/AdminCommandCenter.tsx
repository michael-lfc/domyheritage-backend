import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardList,
  ChevronRight,
  Download,
  FileCheck2,
  Landmark,
  Menu,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  TrendingUp,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import api from "../../services/api";

import MetricCard from "./components/MetricCard";
import RegionalActivityMap from "./components/RegionalActivityMap";
import CriticalAlerts from "./components/CriticalAlerts";
import {
  createAlerts,
  createCityActivities,
  extractSignedDocumentUrl,
  formatCurrency,
  formatDate,
  normalizePendingVerifications,
  unwrap,
} from "./utils";
import { navigationItems, secondaryNavigation } from "./navigation";
import type {
  EscrowMetrics,
  NotificationItem,
  PaymentSummary,
  PendingPropertiesResponse,
  PendingProperty,
  PendingVerification,
  SupportMetrics,
  TransactionSummaryResponse,
  UserMetrics,
} from "./types";

type AdminHeaderProfile = Record<string, unknown>;

function extractAdminHeaderProfile(response: unknown): AdminHeaderProfile | null {
  let current: unknown = response;

  for (let depth = 0; depth < 4; depth += 1) {
    if (!current || typeof current !== "object" || Array.isArray(current)) {
      return null;
    }

    const record = current as Record<string, unknown>;

    if (record.user && typeof record.user === "object" && !Array.isArray(record.user)) {
      current = record.user;
      continue;
    }

    if (record.data && typeof record.data === "object" && !Array.isArray(record.data)) {
      current = record.data;
      continue;
    }

    return record;
  }

  return null;
}

function getAdminHeaderProfileImage(profile: AdminHeaderProfile | null): string | null {
  if (!profile) return null;

  for (const key of ["avatar", "profile_image", "profile_picture"]) {
    const value = profile[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }

  return null;
}

function getAdminHeaderProfileInitials(profile: AdminHeaderProfile | null): string {
  const firstName = String(profile?.first_name ?? "").trim();
  const lastName = String(profile?.last_name ?? "").trim();

  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || "AD";
}

export default function AdminCommandCenter() {
  const navigate = useNavigate();

  const hasAccessToken =
    typeof window !== "undefined" &&
    Boolean(localStorage.getItem("access_token"));

  const isDevelopment = import.meta.env.DEV;

  const [mobileNavOpen, setMobileNavOpen] =
    useState(false);
  const [adminProfile, setAdminProfile] = useState<AdminHeaderProfile | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadAdminProfile = async () => {
      try {
        const response = await api("/user/fetch-user");

        if (mounted) {
          setAdminProfile(extractAdminHeaderProfile(response));
        }
      } catch (error) {
        console.error("Unable to load administrator profile:", error);
      }
    };

    void loadAdminProfile();

    return () => {
      mounted = false;
    };
  }, []);

  const [notificationOpen, setNotificationOpen] =
    useState(false);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] =
    useState(false);
  const [liveMonitoring, setLiveMonitoring] =
    useState(false);
  const [errorMessage, setErrorMessage] =
    useState("");

  const [userMetrics, setUserMetrics] =
    useState<UserMetrics | null>(null);

  const [pendingProperties, setPendingProperties] =
    useState<PendingProperty[]>([]);

  const [pendingPropertyTotal, setPendingPropertyTotal] =
    useState(0);

  const [pendingVerifications, setPendingVerifications] =
    useState<PendingVerification[]>([]);

  const [paymentSummary, setPaymentSummary] =
    useState<PaymentSummary | null>(null);

  const [transactionData, setTransactionData] =
    useState<TransactionSummaryResponse | null>(
      null,
    );

  const [escrowMetrics, setEscrowMetrics] =
    useState<EscrowMetrics | null>(null);

  const [supportMetrics, setSupportMetrics] =
    useState<SupportMetrics | null>(null);

  const [notifications, setNotifications] =
    useState<NotificationItem[]>([]);

  const loadDashboard = useCallback(
    async (showRefreshState = false) => {
      if (showRefreshState) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      setErrorMessage("");

      const results = await Promise.allSettled([
        api<UserMetrics>("/admin/user-metric"),

        api<PendingPropertiesResponse>(
          "/admin/fetch-pending-properties?page=1&limit=50&order=desc",
        ),

        api<PendingVerification[]>(
          "/verification/pending",
        ),

        api<PaymentSummary>("/payment/summary"),

        api<TransactionSummaryResponse>(
          "/transaction/summary/admin?page=1&limit=50&order=desc",
        ),

        api<unknown>("/escrow/metrics"),

        api<SupportMetrics>(
          "/support/support-metrics",
        ),

        api<NotificationItem[]>(
          "/notification/my-notifications",
        ),
      ]);

      const [
        userResult,
        propertyResult,
        verificationResult,
        paymentResult,
        transactionResult,
        escrowResult,
        supportResult,
        notificationResult,
      ] = results;

      let failedRequests = 0;

      if (userResult.status === "fulfilled") {
        setUserMetrics(
          unwrap<UserMetrics>(userResult.value),
        );
      } else {
        failedRequests += 1;
      }

      if (propertyResult.status === "fulfilled") {
        const data =
          unwrap<PendingPropertiesResponse>(
            propertyResult.value,
          );

        setPendingProperties(data?.data ?? []);

        setPendingPropertyTotal(
          data?.meta?.total ??
            data?.data?.length ??
            0,
        );
      } else {
        failedRequests += 1;
      }

      if (
        verificationResult.status ===
        "fulfilled"
      ) {
        const verificationData =
          normalizePendingVerifications(
            verificationResult.value,
          );

        setPendingVerifications(verificationData);
      } else {
        failedRequests += 1;
      }

      if (paymentResult.status === "fulfilled") {
        setPaymentSummary(
          unwrap<PaymentSummary>(
            paymentResult.value,
          ),
        );
      } else {
        failedRequests += 1;
      }

      if (
        transactionResult.status ===
        "fulfilled"
      ) {
        // Keep data, meta and summary from the admin transaction endpoint.
        setTransactionData(
          transactionResult.value as TransactionSummaryResponse,
        );
      } else {
        failedRequests += 1;
      }

      if (escrowResult.status === "fulfilled") {
        setEscrowMetrics(
          unwrap<EscrowMetrics>(
            escrowResult.value,
          ),
        );
      } else {
        failedRequests += 1;
      }

      if (supportResult.status === "fulfilled") {
        setSupportMetrics(
          unwrap<SupportMetrics>(
            supportResult.value,
          ),
        );
      } else {
        failedRequests += 1;
      }

      if (
        notificationResult.status ===
        "fulfilled"
      ) {
        const notificationResponse =
          unwrap<unknown>(notificationResult.value);

        const notificationData = Array.isArray(notificationResponse)
          ? notificationResponse
          : notificationResponse &&
              typeof notificationResponse === "object" &&
              "data" in notificationResponse &&
              Array.isArray(
                (notificationResponse as { data?: unknown }).data,
              )
            ? (notificationResponse as { data: NotificationItem[] }).data
            : [];

        setNotifications(notificationData as NotificationItem[]);
      } else {
        failedRequests += 1;
      }

      if (failedRequests > 0) {
        setErrorMessage(
          `${failedRequests} dashboard ${
            failedRequests === 1
              ? "request"
              : "requests"
          } could not be loaded. Available data is still displayed.`,
        );
      }

      setIsLoading(false);
      setIsRefreshing(false);
    },
    [],
  );

  const updatePropertyStatus = async (
    propertyId: string,
    status: "approved" | "rejected",
  ) => {
    try {
      setErrorMessage("");

      await api("/admin/update-property-status", {
        method: "PATCH",
        body: JSON.stringify({
          id: propertyId,
          status,
        }),
      });

      setPendingProperties((current) =>
        current.filter(
          (property) => property.id !== propertyId,
        ),
      );

      setPendingPropertyTotal((current) =>
        Math.max(0, current - 1),
      );
    } catch (error) {
      console.error(
        `Unable to ${status} property:`,
        error,
      );

      setErrorMessage(
        `Unable to ${status} the property. Please try again.`,
      );
    }
  };

  const viewVerificationDocument = async (
    documentId: string,
  ): Promise<void> => {
    // Open synchronously from the click event to reduce popup blocking.
    const previewWindow = window.open("about:blank", "_blank");

    if (!previewWindow) {
      setErrorMessage(
        "Your browser blocked the document preview. Allow pop-ups for this site and try again.",
      );
      return;
    }

    // Do not let the preview tab access the dashboard window.
    previewWindow.opener = null;
    previewWindow.document.title = "Loading identity document...";

    try {
      setErrorMessage("");

      const response = await api<unknown>(
        `/verification/document/${encodeURIComponent(documentId)}/view`,
      );

      const signedUrl = extractSignedDocumentUrl(response);

      if (!signedUrl) {
        throw new Error(
          "The document preview endpoint did not return a valid URL.",
        );
      }

      // The signed URL is used only in memory and is not saved.
      previewWindow.location.replace(signedUrl);
    } catch (error) {
      previewWindow.close();

      console.error(
        "Unable to open verification document:",
        error,
      );

      setErrorMessage(
        "Unable to open this identity document. Check your administrator access and try again.",
      );
    }
  };

  const reviewVerificationDocument = async (
    documentId: string,
    action: "approve" | "reject",
  ): Promise<void> => {
    let rejectionReason: string | undefined;

    if (action === "reject") {
      const enteredReason = window.prompt(
        "Enter the reason for rejecting this identity document. You may leave it blank.",
      );

      if (enteredReason === null) {
        return;
      }

      rejectionReason = enteredReason.trim() || undefined;
    }

    try {
      setErrorMessage("");

      if (action === "approve") {
        await api(
          `/verification/document/${encodeURIComponent(documentId)}/approve`,
          {
            method: "PATCH",
          },
        );
      } else {
        await api(
          `/verification/document/${encodeURIComponent(documentId)}/reject`,
          {
            method: "PATCH",
            body: JSON.stringify({
              reason: rejectionReason,
            }),
          },
        );
      }

      // Remove the reviewed document immediately, then refresh the
      // dashboard so the server remains the source of truth.
      setPendingVerifications((current) =>
        current.filter(
          (document) => document.id !== documentId,
        ),
      );

      await loadDashboard(true);
    } catch (error) {
      console.error(
        `Unable to ${action} verification document:`,
        error,
      );

      setErrorMessage(
        action === "approve"
          ? "Unable to approve this identity document. Verify your administrator access and try again."
          : "Unable to reject this identity document. Verify your administrator access and try again.",
      );
    }
  };

  const backfillPropertyCoordinates =
    async () => {
      try {
        setErrorMessage("");

        const response = await api(
          "/property/map/backfill-coordinates?batch_size=50",
          {
            method: "POST",
          },
        );

        console.info(
          "Property coordinate backfill completed:",
          unwrap(response),
        );

        await loadDashboard(true);
      } catch (error) {
        console.error(
          "Unable to backfill property coordinates:",
          error,
        );

        setErrorMessage(
          "Unable to backfill property coordinates. Please try again.",
        );
      }
    };

  useEffect(() => {
    if (!hasAccessToken && import.meta.env.PROD) {
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    void loadDashboard();
  }, [hasAccessToken, loadDashboard]);

  useEffect(() => {
    if (!liveMonitoring) {
      return;
    }

    const interval = window.setInterval(() => {
      void loadDashboard(true);
    }, 30000);

    return () =>
      window.clearInterval(interval);
  }, [liveMonitoring, loadDashboard]);

  const alerts = useMemo(
    () =>
      createAlerts(
        pendingProperties,
        pendingVerifications,
      ),
    [
      pendingProperties,
      pendingVerifications,
    ],
  );

  const filteredAlerts = useMemo(() => {
    if (!search.trim()) {
      return alerts;
    }

    const query = search.toLowerCase();

    return alerts.filter(
      (alert) =>
        alert.property
          .toLowerCase()
          .includes(query) ||
        alert.reference
          .toLowerCase()
          .includes(query) ||
        alert.status
          .toLowerCase()
          .includes(query),
    );
  }, [alerts, search]);

  const transactions =
    transactionData?.data ?? [];

  const cityActivities = useMemo(
    () => createCityActivities(transactions),
    [transactions],
  );

  const unreadNotifications = useMemo(
    () =>
      notifications.filter(
        (notification) =>
          !notification.is_read,
      ),
    [notifications],
  );

  const verifiedPercentage = useMemo(() => {
    if (
      !userMetrics ||
      userMetrics.total_users <= 0
    ) {
      return 0;
    }

    return Math.round(
      (userMetrics.verified_users /
        userMetrics.total_users) *
        100,
    );
  }, [userMetrics]);

  const totalRevenue =
    transactionData?.summary?.total_revenue ??
    0;

  const activeSupportCases =
    (supportMetrics?.open ?? 0) +
    (supportMetrics?.in_progress ?? 0);

  const markNotificationRead = async (
    notificationId: string,
  ) => {
    try {
      await api(
        `/notification/${encodeURIComponent(
          notificationId,
        )}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((notification) =>
          notification.id ===
          notificationId
            ? {
                ...notification,
                is_read: true,
              }
            : notification,
        ),
      );
    } catch (error) {
      console.error(
        "Unable to mark notification as read:",
        error,
      );
    }
  };

  const markAllNotificationsRead =
    async () => {
      if (
        unreadNotifications.length === 0
      ) {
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
          current.map(
            (notification) => ({
              ...notification,
              is_read: true,
            }),
          ),
        );
      } catch (error) {
        console.error(
          "Unable to mark all notifications as read:",
          error,
        );
      }
    };

  const exportReport = () => {
    const rows = [
      ["Metric", "Value"],
      [
        "Total Users",
        userMetrics?.total_users ?? 0,
      ],
      [
        "Total Agents",
        userMetrics?.total_agents ?? 0,
      ],
      [
        "Active Users",
        userMetrics?.active_users ?? 0,
      ],
      [
        "Suspended Users",
        userMetrics?.suspended_users ?? 0,
      ],
      [
        "Verified Users",
        userMetrics?.verified_users ?? 0,
      ],
      [
        "New Users This Month",
        userMetrics?.new_users_this_month ?? 0,
      ],
      [
        "Pending Property Approvals",
        pendingPropertyTotal,
      ],
      [
        "Pending Document Verifications",
        pendingVerifications.length,
      ],
      [
        "Total Transactions",
        paymentSummary?.total_transactions ?? 0,
      ],
      [
        "Completed Transactions",
        paymentSummary?.completed ?? 0,
      ],
      [
        "Pending Transactions",
        paymentSummary?.pending ?? 0,
      ],
      [
        "Transactions In Escrow",
        paymentSummary?.in_escrow ?? 0,
      ],
      [
        "Disputed Transactions",
        paymentSummary?.disputed ?? 0,
      ],
      [
        "Failed Transactions",
        paymentSummary?.failed ?? 0,
      ],
      [
        "Refunded Transactions",
        paymentSummary?.refunded ?? 0,
      ],
      ["Total Revenue", totalRevenue],
      [
        "Escrow Held",
        escrowMetrics?.held ?? 0,
      ],
      [
        "Escrow Released",
        escrowMetrics?.released ?? 0,
      ],
      [
        "Escrow Disputed",
        escrowMetrics?.disputed ?? 0,
      ],
      [
        "Total Escrow",
        escrowMetrics?.total ?? 0,
      ],
      [
        "Total Support Cases",
        supportMetrics?.total ?? 0,
      ],
      [
        "Open Support Cases",
        supportMetrics?.open ?? 0,
      ],
      [
        "In Progress Support Cases",
        supportMetrics?.in_progress ?? 0,
      ],
    ];

    const csv = rows
      .map((row) =>
        row
          .map((value) => {
            const text = String(
              value ?? "",
            );

            return `"${text.replace(
              /"/g,
              '""',
            )}"`;
          })
          .join(","),
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url =
      URL.createObjectURL(blob);

    const anchor =
      document.createElement("a");

    anchor.href = url;

    anchor.download = `domyheritage-admin-report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    URL.revokeObjectURL(url);
  };

  if (!hasAccessToken && !isDevelopment) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-[0_10px_30px_rgba(11,77,145,0.06)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#0b4d91]/10">
            <ShieldCheck className="h-7 w-7 text-[#0b4d91]" />
          </div>

          <h1 className="mt-5 text-2xl font-bold text-[#00366c]">
            Admin authentication required
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-500">
            The Institutional Command Center
            is available only to an authenticated
            administrator.
          </p>

          <Link
            to="/login"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#0b4d91] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#00366c]"
          >
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-slate-200 bg-white">
        <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6 lg:ml-72 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() =>
                setMobileNavOpen(true)
              }
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open administration navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span className="truncate text-sm font-bold tracking-wide text-[#00366c] sm:text-base">
              DOMYHERITAGE ADMIN
            </span>
          </div>

          <div className="hidden max-w-md flex-1 md:block">
            <label className="relative block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

              <input
                type="search"
                value={search}
                onChange={(event) =>
                  setSearch(
                    event.target.value,
                  )
                }
                placeholder="Search operations..."
                className="w-full rounded-lg border-0 bg-[#f2f4f7] py-2 pl-10 pr-4 text-sm text-slate-900 outline-none ring-0 transition focus:bg-white focus:ring-2 focus:ring-[#0b4d91]/20"
              />
            </label>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setNotificationOpen(
                    (current) => !current,
                  )
                }
                className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100"
                aria-label="Notifications"
                aria-expanded={
                  notificationOpen
                }
              >
                <Bell className="h-5 w-5" />

                {unreadNotifications.length >
                  0 && (
                  <>
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />

                    <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-[#00366c] px-1 text-[9px] font-bold leading-4 text-white">
                      {unreadNotifications.length >
                      99
                        ? "99+"
                        : unreadNotifications.length}
                    </span>
                  </>
                )}
              </button>

              {notificationOpen && (
                <div className="absolute right-0 top-12 z-50 w-[min(92vw,380px)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                  <div className="flex items-center justify-between border-b border-slate-200 p-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#00366c]">
                        Notifications
                      </h3>

                      <p className="text-xs text-slate-500">
                        {
                          unreadNotifications.length
                        }{" "}
                        unread
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void markAllNotificationsRead()
                      }
                      disabled={
                        unreadNotifications.length ===
                        0
                      }
                      className="text-xs font-bold text-[#0b4d91] disabled:cursor-not-allowed disabled:text-slate-300"
                    >
                      Mark all read
                    </button>
                  </div>

                  <div className="max-h-96 overflow-y-auto">
                    {notifications.length >
                    0 ? (
                      notifications
                        .slice(0, 10)
                        .map(
                          (
                            notification,
                          ) => (
                            <button
                              key={
                                notification.id
                              }
                              type="button"
                              onClick={() => {
                                if (
                                  !notification.is_read
                                ) {
                                  void markNotificationRead(
                                    notification.id,
                                  );
                                }
                              }}
                              className={`w-full border-b border-slate-100 p-4 text-left transition hover:bg-slate-50 ${
                                notification.is_read
                                  ? "bg-white"
                                  : "bg-[#0b4d91]/5"
                              }`}
                            >
                              <div className="flex gap-3">
                                <span
                                  className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                                    notification.is_read
                                      ? "bg-slate-300"
                                      : "bg-[#0b4d91]"
                                  }`}
                                />

                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-slate-800">
                                    {
                                      notification.title
                                    }
                                  </p>

                                  <p className="mt-1 text-xs leading-5 text-slate-500">
                                    {
                                      notification.message
                                    }
                                  </p>

                                  <p className="mt-2 text-[11px] font-medium text-slate-400">
                                    {formatDate(
                                      notification.created_at,
                                    )}
                                  </p>
                                </div>
                              </div>
                            </button>
                          ),
                        )
                    ) : (
                      <div className="p-8 text-center">
                        <Bell className="mx-auto h-8 w-8 text-slate-300" />

                        <p className="mt-2 text-sm font-semibold text-slate-500">
                          No notifications.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/admin/security-logs"
              className="hidden rounded-full p-2 text-slate-600 hover:bg-slate-100 sm:block"
              aria-label="Security logs"
            >
              <Shield className="h-5 w-5" />
            </Link>

            <Link
              to="/settings"
              className="hidden rounded-full p-2 text-slate-600 hover:bg-slate-100 sm:block"
              aria-label="Settings"
            >
              <Settings className="h-5 w-5" />
            </Link>

            <div className="ml-1 hidden items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 lg:flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  liveMonitoring
                    ? "animate-pulse bg-emerald-500"
                    : "bg-slate-400"
                }`}
              />

              <span className="text-xs font-semibold text-slate-600">
                {liveMonitoring
                  ? "Live Monitoring"
                  : "System Status"}
              </span>
            </div>

            <Link
  to="/profile"
  className="ml-1 flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-slate-200 bg-[#00366c] text-xs font-bold text-white"
  aria-label="Administrator profile"
>
  {getAdminHeaderProfileImage(adminProfile) ? (
    <img src={getAdminHeaderProfileImage(adminProfile)!} alt="Administrator profile" className="h-full w-full object-cover" />
  ) : getAdminHeaderProfileInitials(adminProfile)}
</Link>
          </div>
        </div>
      </header>

      <aside className="fixed bottom-0 left-0 top-0 z-40 hidden w-72 flex-col border-r border-slate-200 bg-[#f2f4f7] pt-6 lg:flex">
        <div className="mb-8 flex flex-col items-center px-6">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-xl bg-[#0b4d91] text-white shadow-lg">
            <Landmark className="h-8 w-8" />
          </div>

          <h2 className="text-center text-xl font-bold text-[#00366c]">
            Command Center
          </h2>

          <p className="mt-1 text-center text-xs font-medium text-slate-500">
            Institutional Access
          </p>
        </div>

        <nav className="flex-1 space-y-2 px-4">
          {navigationItems.map((item) => {
            const Icon = item.icon;

            if (item.active) {
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-3 rounded-lg bg-[#ffc641] px-4 py-3 text-sm font-bold text-[#715300] shadow-sm"
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </div>
              );
            }

            return (
              <Link
                key={item.label}
                to={item.href ?? "#"}
                className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-white hover:text-[#00366c]"
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="space-y-4 px-4 pb-8">
          <div className="rounded-lg border border-[#f6be39] bg-[#ffdfa0]/60 px-4 py-3 text-center text-sm font-bold text-[#715300]">
            Investment Grade Access
          </div>

          <div className="space-y-2 border-t border-slate-300 pt-4">
            {secondaryNavigation.map(
              (item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.label}
                    to={item.href}
                    className="flex items-center gap-3 rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 transition-colors hover:bg-white hover:text-[#00366c]"
                  >
                    <Icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </Link>
                );
              },
            )}
          </div>
        </div>
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            aria-label="Close navigation overlay"
            onClick={() =>
              setMobileNavOpen(false)
            }
            className="absolute inset-0 bg-slate-950/40"
          />

          <aside className="absolute bottom-0 left-0 top-0 flex w-[min(85vw,320px)] flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-5">
              <div>
                <p className="text-sm font-bold text-[#00366c]">
                  Command Center
                </p>

                <p className="text-xs text-slate-500">
                  Institutional Access
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setMobileNavOpen(false)
                }
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="space-y-2 p-4">
              {navigationItems.map(
                (item) => {
                  const Icon = item.icon;

                  if (item.active) {
                    return (
                      <div
                        key={item.label}
                        className="flex items-center gap-3 rounded-lg bg-[#ffc641] px-4 py-3 text-sm font-bold text-[#715300]"
                      >
                        <Icon className="h-5 w-5" />
                        {item.label}
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={item.label}
                      to={item.href ?? "#"}
                      onClick={() =>
                        setMobileNavOpen(
                          false,
                        )
                      }
                      className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      <Icon className="h-5 w-5" />
                      {item.label}
                    </Link>
                  );
                },
              )}
            </nav>

            <div className="mt-auto space-y-2 border-t border-slate-200 p-4">
              {secondaryNavigation.map(
                (item) => {
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.label}
                      to={item.href}
                      onClick={() =>
                        setMobileNavOpen(
                          false,
                        )
                      }
                      className="flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      <Icon className="h-5 w-5" />
                      {item.label}
                    </Link>
                  );
                },
              )}
            </div>
          </aside>
        </div>
      )}

      <main className="ml-0 flex min-h-screen flex-col gap-8 px-4 pb-10 pt-24 sm:px-6 lg:ml-72 lg:px-8 lg:pt-24 xl:px-12">
        <header className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              title="Go back"
              className="mt-1 inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-[#00366c] shadow-sm transition hover:border-[#0b4d91] hover:bg-[#0b4d91]/5 focus:outline-none focus:ring-2 focus:ring-[#0b4d91] focus:ring-offset-2"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="min-w-0">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0b4d91]">
                <ShieldCheck className="h-4 w-4" />
                Institutional Administration
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
                System Overview
              </h1>

              <p className="mt-2 max-w-2xl text-base leading-7 text-slate-500 sm:text-lg">
                Real-time monitoring of platform
                health and critical verification
                queues.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={exportReport}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Export Report
            </button>

            <button
              type="button"
              onClick={() => navigate("/negotiation-audit")}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#0b4d91]/20 bg-white px-5 py-3 text-sm font-bold text-[#0b4d91] transition-colors hover:bg-[#0b4d91]/5"
            >
              <ClipboardList className="h-4 w-4" />
              Negotiation Audit
            </button>

            <button
              type="button"
              onClick={() =>
                void backfillPropertyCoordinates()
              }
              disabled={isRefreshing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#0b4d91]/20 bg-white px-5 py-3 text-sm font-bold text-[#0b4d91] transition-colors hover:bg-[#0b4d91]/5 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Building2 className="h-4 w-4" />
              Backfill Map Coordinates
            </button>

            <button
              type="button"
              onClick={() =>
                setLiveMonitoring(
                  (current) => !current,
                )
              }
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white transition-colors ${
                liveMonitoring
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-[#00366c] hover:bg-[#0b4d91]"
              }`}
            >
              <Activity className="h-4 w-4" />

              {liveMonitoring
                ? "Live Monitoring On"
                : "Live Monitoring"}
            </button>
          </div>
        </header>

        {errorMessage && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            icon={WalletCards}
            iconClassName="bg-[#0b4d91] text-white"
            label="Total Revenue"
            value={
              isLoading
                ? "..."
                : formatCurrency(
                    totalRevenue,
                  )
            }
            badge={
              <span className="inline-flex items-center gap-1">
                <TrendingUp className="h-3.5 w-3.5" />
                Admin Summary
              </span>
            }
            badgeClassName="bg-emerald-50 text-emerald-700"
          />

          <MetricCard
            icon={FileCheck2}
            iconClassName="bg-[#ffc641] text-[#715300]"
            label="Verification Queue"
            value={
              isLoading
                ? "..."
                : String(
                    pendingPropertyTotal +
                      pendingVerifications.length,
                  )
            }
            suffix="pending"
            badge={
              pendingPropertyTotal +
                pendingVerifications.length >
              0
                ? "Requires Action"
                : "Clear"
            }
            badgeClassName={
              pendingPropertyTotal +
                pendingVerifications.length >
              0
                ? "bg-amber-50 text-amber-700"
                : "bg-emerald-50 text-emerald-700"
            }
          />

          <MetricCard
            icon={Users}
            iconClassName="bg-[#0b4d91] text-white"
            label="Verified Users"
            value={
              isLoading
                ? "..."
                : String(
                    userMetrics?.verified_users ??
                      0,
                  )
            }
            suffix={
              userMetrics
                ? `of ${userMetrics.total_users}`
                : undefined
            }
            badge={
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {verifiedPercentage}%
              </span>
            }
            badgeClassName="bg-emerald-50 text-emerald-700"
            progress={verifiedPercentage}
          />

          <MetricCard
            icon={Activity}
            iconClassName="bg-[#474d5b] text-white"
            label="Active Support Cases"
            value={
              isLoading
                ? "..."
                : String(
                    activeSupportCases,
                  )
            }
            suffix={
              supportMetrics
                ? `of ${supportMetrics.total}`
                : undefined
            }
            badge={
              activeSupportCases > 0
                ? "Needs Attention"
                : "Clear"
            }
            badgeClassName={
              activeSupportCases > 0
                ? "bg-[#ffdfa0]/60 text-[#715300]"
                : "bg-emerald-50 text-emerald-700"
            }
          />
        </section>

        <section className="grid grid-cols-1 gap-8 xl:grid-cols-3">
          <div className="min-w-0 xl:col-span-2">
            <RegionalActivityMap
              activities={cityActivities}
            />
          </div>

          <div className="min-w-0">
            <CriticalAlerts
              alerts={alerts}
              onUpdatePropertyStatus={
                updatePropertyStatus
              }
              onViewVerification={
                viewVerificationDocument
              }
              onReviewVerification={
                reviewVerificationDocument
              }
            />
          </div>
        </section>

        {search.trim() && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#00366c]">
                  Search Results
                </h2>

                <p className="text-sm text-slate-500">
                  Matching verification
                  operations for “{search}”.
                </p>
              </div>

              <span className="rounded-full bg-[#0b4d91]/10 px-3 py-1 text-xs font-bold text-[#0b4d91]">
                {filteredAlerts.length}{" "}
                result
                {filteredAlerts.length === 1
                  ? ""
                  : "s"}
              </span>
            </div>

            {filteredAlerts.length > 0 ? (
              <div className="grid gap-3 md:grid-cols-3">
                {filteredAlerts.map(
                  (alert) => (
                    <Link
                      key={`${alert.source}-${alert.id}`}
                      to="/admin/property-verification"
                      className="rounded-xl border border-slate-200 p-4 text-left transition hover:border-[#0b4d91]/30 hover:bg-slate-50"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-800">
                            {alert.property}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {alert.reference}
                          </p>

                          <span className="mt-2 inline-flex rounded-full bg-amber-50 px-2 py-1 text-[10px] font-bold capitalize text-amber-700">
                            {alert.status}
                          </span>
                        </div>

                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                      </div>
                    </Link>
                  ),
                )}
              </div>
            ) : (
              <div className="rounded-xl bg-slate-50 p-6 text-center">
                <Building2 className="mx-auto h-8 w-8 text-slate-400" />

                <p className="mt-2 text-sm font-semibold text-slate-600">
                  No matching operations
                  found.
                </p>
              </div>
            )}
          </section>
        )}

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Transactions
            </p>

            <p className="mt-2 text-2xl font-bold text-[#00366c]">
              {paymentSummary?.total_transactions ??
                0}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              {paymentSummary?.completed ?? 0}{" "}
              completed
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Escrow
            </p>

            <p className="mt-2 text-2xl font-bold text-[#00366c]">
              {escrowMetrics?.total ?? 0}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              {escrowMetrics?.held ?? 0}{" "}
              currently held
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              New Users
            </p>

            <p className="mt-2 text-2xl font-bold text-[#00366c]">
              {userMetrics?.new_users_this_month ??
                0}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Registered this month
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Data Refresh
            </p>

            <button
              type="button"
              onClick={() =>
                void loadDashboard(true)
              }
              disabled={isRefreshing}
              className="mt-2 inline-flex items-center gap-2 text-sm font-bold text-[#0b4d91] disabled:text-slate-400"
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  isRefreshing
                    ? "animate-spin"
                    : ""
                }`}
              />

              {isRefreshing
                ? "Refreshing..."
                : "Refresh Dashboard"}
            </button>
          </div>
        </section>

        <footer className="flex flex-col gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            DomyHeritage Institutional Command
            Center
          </p>

          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                errorMessage
                  ? "bg-amber-500"
                  : "bg-emerald-500"
              }`}
            />

            {errorMessage
              ? "Some monitoring data unavailable"
              : liveMonitoring
                ? "Live monitoring active"
                : "All connected systems operational"}
          </div>
        </footer>
      </main>
    </div>
  );
}
