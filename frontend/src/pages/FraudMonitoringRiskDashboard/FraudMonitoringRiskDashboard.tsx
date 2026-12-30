import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Menu,
  Search,
  Settings,
  ShieldAlert,
  User,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type UserStatus = "active" | "suspended";
type RiskLevel = "high" | "medium" | "low";

interface Customer {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  role?: string;
  status?: UserStatus;
  is_verified?: boolean;
  phone?: string;
  avatar?: string;
  created_at?: string;
}

interface CustomerResponse {
  data: Customer[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
}

interface UserMetrics {
  total_users?: number;
  total_agents?: number;
  active_users?: number;
  suspended_users?: number;
  verified_users?: number;
  new_users_this_month?: number;
}

interface Notification {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
}

interface Alert {
  id: string;
  account: string;
  email: string;
  violation: string;
  detail: string;
  ip: string;
  fingerprint: string;
  risk: RiskLevel;
  status: UserStatus | "review";
  customerId?: string;
}

const INITIAL_ALERTS: Alert[] = [
  {
    id: "FR-1001",
    account: "Account 1001",
    email: "michael@example.com",
    violation: "Multiple account activity",
    detail: "Repeated registration activity detected",
    ip: "197.210.54.21",
    fingerprint: "fp-8A21",
    risk: "high",
    status: "review",
  },
  {
    id: "FR-1002",
    account: "Account 1002",
    email: "user1002@example.com",
    violation: "Suspicious login",
    detail: "Unusual sign-in activity detected",
    ip: "102.89.23.14",
    fingerprint: "fp-4C91",
    risk: "high",
    status: "active",
  },
  {
    id: "FR-1003",
    account: "Account 1003",
    email: "user1003@example.com",
    violation: "Device mismatch",
    detail: "New device detected during authentication",
    ip: "105.112.40.17",
    fingerprint: "fp-7D20",
    risk: "medium",
    status: "review",
  },
  {
    id: "FR-1004",
    account: "Account 1004",
    email: "user1004@example.com",
    violation: "Rapid registration",
    detail: "Registration pattern exceeded threshold",
    ip: "41.190.12.31",
    fingerprint: "fp-3F18",
    risk: "medium",
    status: "active",
  },
  {
    id: "FR-1005",
    account: "Account 1005",
    email: "user1005@example.com",
    violation: "Identity mismatch",
    detail: "Account information requires review",
    ip: "154.113.44.20",
    fingerprint: "fp-9B10",
    risk: "high",
    status: "active",
  },
  {
    id: "FR-1006",
    account: "Account 1006",
    email: "user1006@example.com",
    violation: "Repeated failed login",
    detail: "Multiple failed authentication attempts",
    ip: "197.211.55.44",
    fingerprint: "fp-2A81",
    risk: "low",
    status: "active",
  },
  {
    id: "FR-1007",
    account: "Account 1007",
    email: "user1007@example.com",
    violation: "Network anomaly",
    detail: "Traffic pattern requires investigation",
    ip: "102.90.11.29",
    fingerprint: "fp-6E30",
    risk: "medium",
    status: "review",
  },
  {
    id: "FR-1008",
    account: "Account 1008",
    email: "user1008@example.com",
    violation: "Profile anomaly",
    detail: "Profile information requires review",
    ip: "105.113.20.11",
    fingerprint: "fp-1C45",
    risk: "low",
    status: "active",
  },
];

const PAGE_SIZE = 10;

const formatNumber = (value: number | undefined) =>
  new Intl.NumberFormat("en-US").format(value ?? 0);

const getCustomerName = (customer: Customer) =>
  `${customer.first_name ?? ""} ${customer.last_name ?? ""}`.trim() ||
  customer.email ||
  customer.id;

const getRiskClass = (risk: RiskLevel) => {
  if (risk === "high") {
    return "bg-red-50 text-red-700 border-red-200";
  }

  if (risk === "medium") {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }

  return "bg-green-50 text-green-700 border-green-200";
};

const getStatusClass = (status: Alert["status"]) => {
  if (status === "suspended") {
    return "bg-red-50 text-red-700 border-red-200";
  }

  if (status === "review") {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }

  return "bg-green-50 text-green-700 border-green-200";
};

export default function FraudMonitoringRiskDashboard() {
  const [alerts, setAlerts] = useState<Alert[]>(INITIAL_ALERTS);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [metrics, setMetrics] = useState<UserMetrics>({});
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState<"all" | RiskLevel>("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | UserStatus | "review"
  >("all");

  const [page, setPage] = useState(1);
  const [customerPage, setCustomerPage] = useState(1);
  const [customerTotalPages, setCustomerTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const [showNotifications, setShowNotifications] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  const loadCustomers = async (requestedPage = 1, searchValue = "") => {
    setCustomerLoading(true);

    try {
      const params = new URLSearchParams({
        page: String(requestedPage),
        limit: String(PAGE_SIZE),
        order: "desc",
      });

      if (searchValue.trim()) {
        params.set("search", searchValue.trim());
      }

      const response = await api<CustomerResponse>(
        `/admin/fetch-customer?${params.toString()}`
      );

      const data = Array.isArray(response?.data)
        ? response.data
        : [];

      setCustomers(data);
      setCustomerPage(response?.meta?.page ?? requestedPage);
      setCustomerTotalPages(
        Math.max(1, response?.meta?.total_pages ?? 1)
      );

      if (requestedPage === 1 && !searchValue.trim()) {
        setAlerts((currentAlerts) =>
          currentAlerts.map((alert) => {
            const customer = data.find(
              (item) =>
                item.id === alert.customerId ||
                item.email?.toLowerCase() === alert.email.toLowerCase()
            );

            if (!customer) {
              return alert;
            }

            return {
              ...alert,
              customerId: customer.id,
              account: getCustomerName(customer),
              email: customer.email ?? alert.email,
              status:
                customer.status === "suspended"
                  ? "suspended"
                  : alert.status,
            };
          })
        );
      }
    } catch (error) {
      console.error("Failed to fetch customers:", error);
    } finally {
      setCustomerLoading(false);
    }
  };

  const loadNotifications = async () => {
    try {
      const response = await api<Notification[]>(
        "/notification/my-notifications"
      );

      setNotifications(Array.isArray(response) ? response : []);
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    }
  };

  const loadMetrics = async () => {
    try {
      const response = await api<UserMetrics>("/admin/user-metric");
      setMetrics(response ?? {});
    } catch (error) {
      console.error("Failed to fetch user metrics:", error);
    }
  };

  const loadDashboard = async () => {
    setLoading(true);

    await Promise.all([
      loadCustomers(1),
      loadMetrics(),
      loadNotifications(),
    ]);

    setLoading(false);
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const filteredAlerts = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();

    return alerts.filter((alert) => {
      const matchesSearch =
        !normalizedSearch ||
        [
          alert.id,
          alert.account,
          alert.email,
          alert.violation,
          alert.detail,
          alert.ip,
          alert.fingerprint,
        ]
          .join(" ")
          .toLowerCase()
          .includes(normalizedSearch);

      const matchesRisk =
        riskFilter === "all" || alert.risk === riskFilter;

      const matchesStatus =
        statusFilter === "all" || alert.status === statusFilter;

      return matchesSearch && matchesRisk && matchesStatus;
    });
  }, [alerts, search, riskFilter, statusFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAlerts.length / PAGE_SIZE)
  );

  const paginatedAlerts = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredAlerts.slice(start, start + PAGE_SIZE);
  }, [filteredAlerts, page]);

  useEffect(() => {
    setPage(1);
  }, [search, riskFilter, statusFilter]);

  const activeAlerts = alerts.filter(
    (alert) => alert.status !== "suspended"
  ).length;

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read
  ).length;

  const handleFreeze = async (fraudAlert: Alert) => {
    if (!fraudAlert.customerId) {
      window.alert("This alert is not linked to a backend customer record yet.");
      return;
    }

    setActionLoading(fraudAlert.id);

    try {
      await api("/admin/update-user-status", {
        method: "PATCH",
        body: JSON.stringify({
          id: fraudAlert.customerId,
          status: "suspended",
        }),
      });

      setAlerts((currentAlerts) =>
        currentAlerts.map((item) =>
          item.id === fraudAlert.id
            ? { ...item, status: "suspended" }
            : item
        )
      );

      setCustomers((currentCustomers) =>
        currentCustomers.map((customer) =>
          customer.id === fraudAlert.customerId
            ? { ...customer, status: "suspended" }
            : customer
        )
      );

      await loadMetrics();
    } catch (error) {
      console.error("Failed to suspend user:", error);
      window.alert("Unable to suspend this user.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleActivate = async (fraudAlert: Alert) => {
    if (!fraudAlert.customerId) {
      window.alert("This alert is not linked to a backend customer record yet.");
      return;
    }

    setActionLoading(fraudAlert.id);

    try {
      await api("/admin/update-user-status", {
        method: "PATCH",
        body: JSON.stringify({
          id: fraudAlert.customerId,
          status: "active",
        }),
      });

      setAlerts((currentAlerts) =>
        currentAlerts.map((item) =>
          item.id === fraudAlert.id
            ? { ...item, status: "active" }
            : item
        )
      );

      setCustomers((currentCustomers) =>
        currentCustomers.map((customer) =>
          customer.id === fraudAlert.customerId
            ? { ...customer, status: "active" }
            : customer
        )
      );

      await loadMetrics();
    } catch (error) {
      console.error("Failed to activate user:", error);
      window.alert("Unable to activate this user.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDismiss = (alertId: string) => {
    setAlerts((currentAlerts) =>
      currentAlerts.filter((alert) => alert.id !== alertId)
    );
  };

  const handleMarkNotificationRead = async (notificationId: string) => {
    try {
      await api(`/notification/${notificationId}/read`, {
        method: "PATCH",
      });

      setNotifications((currentNotifications) =>
        currentNotifications.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification
        )
      );
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await api("/notification/read-all", {
        method: "PATCH",
      });

      setNotifications((currentNotifications) =>
        currentNotifications.map((notification) => ({
          ...notification,
          is_read: true,
        }))
      );
    } catch (error) {
      console.error("Failed to mark notifications as read:", error);
    }
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setCustomerPage(1);

    void loadCustomers(1, value);
  };

  const exportReport = () => {
    const rows = [
      [
        "Alert ID",
        "Account",
        "Email",
        "Violation",
        "Detail",
        "IP",
        "Fingerprint",
        "Risk",
        "Status",
      ],
      ...filteredAlerts.map((alert) => [
        alert.id,
        alert.account,
        alert.email,
        alert.violation,
        alert.detail,
        alert.ip,
        alert.fingerprint,
        alert.risk,
        alert.status,
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `domyheritage-fraud-monitoring-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const goToPage = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages) {
      return;
    }

    setPage(nextPage);
  };

  const goToCustomerPage = (nextPage: number) => {
    if (
      nextPage < 1 ||
      nextPage > customerTotalPages ||
      customerLoading
    ) {
      return;
    }

    void loadCustomers(nextPage, search);
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowMobileMenu(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={21} />
            </button>

            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c] text-white">
              <ShieldAlert size={21} />
            </div>

            <div>
              <p className="text-sm font-bold text-[#00366c]">
                DomyHeritage Security
              </p>
              <p className="hidden text-xs text-slate-500 sm:block">
                Fraud &amp; Risk Operations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setShowNotifications((value) => !value)}
              className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell size={20} />

              {unreadNotifications > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white">
                  {unreadNotifications > 9
                    ? "9+"
                    : unreadNotifications}
                </span>
              )}
            </button>

            <button
              type="button"
              className="hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 sm:block"
              aria-label="Settings"
            >
              <Settings size={20} />
            </button>

            <button
              type="button"
              className="hidden rounded-full border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 sm:block"
              aria-label="Profile"
            >
              <User size={18} />
            </button>
          </div>
        </div>

        {showNotifications && (
          <div className="absolute right-4 top-16 z-50 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <h3 className="font-semibold text-slate-900">
                  Notifications
                </h3>
                <p className="text-xs text-slate-500">
                  {unreadNotifications} unread
                </p>
              </div>

              {notifications.some(
                (notification) => !notification.is_read
              ) && (
                <button
                  type="button"
                  onClick={() => void handleMarkAllNotificationsRead()}
                  className="text-xs font-semibold text-[#00366c] hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-96 overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-slate-500">
                  No notifications.
                </div>
              ) : (
                notifications.map((notification) => (
                  <button
                    type="button"
                    key={notification.id}
                    onClick={() =>
                      !notification.is_read &&
                      void handleMarkNotificationRead(notification.id)
                    }
                    className={`block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${
                      !notification.is_read ? "bg-blue-50/40" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                          notification.is_read
                            ? "bg-slate-300"
                            : "bg-[#00366c]"
                        }`}
                      />

                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          {notification.title ?? "Notification"}
                        </p>
                        <p className="mt-1 text-xs leading-5 text-slate-600">
                          {notification.message ?? ""}
                        </p>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </header>

      <div className="flex">
        <aside className="fixed bottom-0 left-0 top-16 hidden w-20 border-r border-slate-200 bg-white lg:block xl:w-60">
          <nav className="flex h-full flex-col gap-2 p-3 xl:p-4">
            {[
              "Active Chats",
              "Team Hub",
              "Help Center",
              "Fraud Monitor",
            ].map((item) => (
              <button
                type="button"
                key={item}
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${
                  item === "Fraud Monitor"
                    ? "bg-blue-50 text-[#00366c]"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100">
                  {item === "Fraud Monitor" ? (
                    <ShieldAlert size={17} />
                  ) : (
                    <User size={17} />
                  )}
                </span>
                <span className="hidden xl:block">{item}</span>
              </button>
            ))}
          </nav>
        </aside>

        {showMobileMenu && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              onClick={() => setShowMobileMenu(false)}
              className="absolute inset-0 bg-slate-950/40"
              aria-label="Close menu"
            />

            <aside className="relative h-full w-72 bg-white shadow-xl">
              <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
                <p className="font-bold text-[#00366c]">
                  Security
                </p>

                <button
                  type="button"
                  onClick={() => setShowMobileMenu(false)}
                  className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                  aria-label="Close menu"
                >
                  <X size={20} />
                </button>
              </div>

              <nav className="space-y-2 p-4">
                {[
                  "Active Chats",
                  "Team Hub",
                  "Help Center",
                  "Fraud Monitor",
                  "Security",
                ].map((item) => (
                  <button
                    type="button"
                    key={item}
                    onClick={() => setShowMobileMenu(false)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium ${
                      item === "Fraud Monitor"
                        ? "bg-blue-50 text-[#00366c]"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <User size={18} />
                    {item}
                  </button>
                ))}
              </nav>
            </aside>
          </div>
        )}

        <main className="w-full lg:ml-20 xl:ml-60">
          <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="mb-1 text-sm font-semibold text-[#00366c]">
                  Security Operations
                </p>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  Fraud Monitoring
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Monitor suspicious account activity and manage
                  account status.
                </p>
              </div>

              <button
                type="button"
                onClick={exportReport}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0b4d91]"
              >
                <Download size={17} />
                Export Report
              </button>
            </div>

            <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-500">
                    Active Alerts
                  </p>
                  <ShieldAlert
                    size={19}
                    className="text-red-500"
                  />
                </div>
                <p className="text-3xl font-bold text-slate-900">
                  {loading ? "—" : formatNumber(activeAlerts)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Local fraud-monitoring alerts
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-500">
                    Suspended Users
                  </p>
                  <ShieldAlert
                    size={19}
                    className="text-amber-500"
                  />
                </div>
                <p className="text-3xl font-bold text-slate-900">
                  {loading
                    ? "—"
                    : formatNumber(metrics.suspended_users)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  From the admin user metrics endpoint
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-500">
                    New Users This Month
                  </p>
                  <CheckCircle2
                    size={19}
                    className="text-green-500"
                  />
                </div>
                <p className="text-3xl font-bold text-slate-900">
                  {loading
                    ? "—"
                    : formatNumber(metrics.new_users_this_month)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  From the admin user metrics endpoint
                </p>
              </div>
            </section>

            <section className="mb-6 grid gap-4 md:grid-cols-3">
              {[
                ["Detection engine", "Operational"],
                ["Device intelligence", "Operational"],
                ["Identity graph", "Operational"],
              ].map(([label, status]) => (
                <div
                  key={label}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="h-2.5 w-2.5 rounded-full bg-green-500" />
                    <span className="text-sm font-medium text-slate-700">
                      {label}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-green-600">
                    {status}
                  </span>
                </div>
              ))}
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 p-4 sm:p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Flagged Accounts
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Review accounts and apply supported account-status
                      actions.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="relative">
                      <Search
                        size={17}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />
                      <input
                        type="search"
                        value={search}
                        onChange={(event) =>
                          handleSearchChange(event.target.value)
                        }
                        placeholder="Search accounts..."
                        className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-blue-100 sm:w-64"
                      />
                    </div>

                    <select
                      value={riskFilter}
                      onChange={(event) =>
                        setRiskFilter(
                          event.target.value as
                            | "all"
                            | RiskLevel
                        )
                      }
                      className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#00366c]"
                    >
                      <option value="all">All risks</option>
                      <option value="high">High risk</option>
                      <option value="medium">Medium risk</option>
                      <option value="low">Low risk</option>
                    </select>

                    <select
                      value={statusFilter}
                      onChange={(event) =>
                        setStatusFilter(
                          event.target.value as
                            | "all"
                            | UserStatus
                            | "review"
                        )
                      }
                      className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#00366c]"
                    >
                      <option value="all">All statuses</option>
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                      <option value="review">Review</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[950px]">
                  <thead className="border-b border-slate-200 bg-slate-50">
                    <tr>
                      {[
                        "Account",
                        "Violation",
                        "IP / Fingerprint",
                        "Risk",
                        "Status",
                        "Actions",
                      ].map((heading) => (
                        <th
                          key={heading}
                          className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500"
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {paginatedAlerts.map((alert) => (
                      <tr
                        key={alert.id}
                        className="hover:bg-slate-50/70"
                      >
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900">
                            {alert.account}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {alert.email}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {alert.id}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="text-sm font-medium text-slate-800">
                            {alert.violation}
                          </p>
                          <p className="mt-1 max-w-xs text-xs text-slate-500">
                            {alert.detail}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="text-sm text-slate-700">
                            {alert.ip}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {alert.fingerprint}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${getRiskClass(
                              alert.risk
                            )}`}
                          >
                            {alert.risk}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${getStatusClass(
                              alert.status
                            )}`}
                          >
                            {alert.status}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            {alert.status === "suspended" ? (
                              <button
                                type="button"
                                disabled={
                                  actionLoading === alert.id
                                }
                                onClick={() =>
                                  void handleActivate(alert)
                                }
                                className="rounded-lg border border-green-200 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                Activate
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={
                                  actionLoading === alert.id
                                }
                                onClick={() =>
                                  void handleFreeze(alert)
                                }
                                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                Freeze
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                handleDismiss(alert.id)
                              }
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              Dismiss
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {!loading && paginatedAlerts.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-5 py-12 text-center text-sm text-slate-500"
                        >
                          No flagged accounts match the selected
                          filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-slate-100 md:hidden">
                {paginatedAlerts.map((alert) => (
                  <article key={alert.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900">
                          {alert.account}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {alert.email}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${getRiskClass(
                          alert.risk
                        )}`}
                      >
                        {alert.risk}
                      </span>
                    </div>

                    <div className="mt-4 rounded-xl bg-slate-50 p-3">
                      <p className="text-sm font-semibold text-slate-800">
                        {alert.violation}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {alert.detail}
                      </p>

                      <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                        <div>
                          <p className="text-slate-400">IP</p>
                          <p className="mt-1 font-medium text-slate-700">
                            {alert.ip}
                          </p>
                        </div>

                        <div>
                          <p className="text-slate-400">
                            Fingerprint
                          </p>
                          <p className="mt-1 font-medium text-slate-700">
                            {alert.fingerprint}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-3">
                      <span
                        className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${getStatusClass(
                          alert.status
                        )}`}
                      >
                        {alert.status}
                      </span>

                      <div className="flex gap-2">
                        {alert.status === "suspended" ? (
                          <button
                            type="button"
                            disabled={actionLoading === alert.id}
                            onClick={() =>
                              void handleActivate(alert)
                            }
                            className="rounded-lg border border-green-200 px-3 py-1.5 text-xs font-semibold text-green-700 disabled:opacity-50"
                          >
                            Activate
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={actionLoading === alert.id}
                            onClick={() =>
                              void handleFreeze(alert)
                            }
                            className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-50"
                          >
                            Freeze
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleDismiss(alert.id)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  </article>
                ))}

                {!loading && paginatedAlerts.length === 0 && (
                  <div className="px-5 py-12 text-center text-sm text-slate-500">
                    No flagged accounts match the selected filters.
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <p className="text-xs text-slate-500">
                  Showing{" "}
                  <span className="font-semibold text-slate-700">
                    {paginatedAlerts.length}
                  </span>{" "}
                  of{" "}
                  <span className="font-semibold text-slate-700">
                    {filteredAlerts.length}
                  </span>{" "}
                  flagged accounts
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => goToPage(page - 1)}
                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={17} />
                  </button>

                  <span className="min-w-20 text-center text-xs font-medium text-slate-600">
                    Page {page} of {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => goToPage(page + 1)}
                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    aria-label="Next page"
                  >
                    <ChevronRight size={17} />
                  </button>
                </div>
              </div>
            </section>

            <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Customer Directory
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Backend customer records used to connect account
                    actions.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      customerPage <= 1 || customerLoading
                    }
                    onClick={() =>
                      goToCustomerPage(customerPage - 1)
                    }
                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    aria-label="Previous customer page"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <span className="text-xs text-slate-500">
                    Page {customerPage} of {customerTotalPages}
                  </span>

                  <button
                    type="button"
                    disabled={
                      customerPage >= customerTotalPages ||
                      customerLoading
                    }
                    onClick={() =>
                      goToCustomerPage(customerPage + 1)
                    }
                    className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    aria-label="Next customer page"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[700px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-left">
                      <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Customer
                      </th>
                      <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Role
                      </th>
                      <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Verification
                      </th>
                      <th className="px-3 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Status
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {customers.map((customer) => (
                      <tr key={customer.id}>
                        <td className="px-3 py-3">
                          <p className="text-sm font-semibold text-slate-800">
                            {getCustomerName(customer)}
                          </p>
                          <p className="text-xs text-slate-500">
                            {customer.email ?? "—"}
                          </p>
                        </td>

                        <td className="px-3 py-3 text-sm capitalize text-slate-600">
                          {customer.role ?? "—"}
                        </td>

                        <td className="px-3 py-3">
                          <span
                            className={`text-xs font-semibold ${
                              customer.is_verified
                                ? "text-green-600"
                                : "text-amber-600"
                            }`}
                          >
                            {customer.is_verified
                              ? "Verified"
                              : "Unverified"}
                          </span>
                        </td>

                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${getStatusClass(
                              customer.status ?? "active"
                            )}`}
                          >
                            {customer.status ?? "active"}
                          </span>
                        </td>
                      </tr>
                    ))}

                    {customerLoading && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-3 py-8 text-center text-sm text-slate-500"
                        >
                          Loading customers...
                        </td>
                      </tr>
                    )}

                    {!customerLoading && customers.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-3 py-8 text-center text-sm text-slate-500"
                        >
                          No customer records found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <footer className="py-8 text-center text-xs text-slate-400">
              DomyHeritage Security • Fraud &amp; Risk Operations
            </footer>
          </div>
        </main>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white lg:hidden">
        <div className="grid grid-cols-4">
          {[
            ["Monitor", ShieldAlert],
            ["Alerts", Bell],
            ["Team", User],
            ["Profile", User],
          ].map(([label, Icon]) => {
            const IconComponent = Icon as typeof User;

            return (
              <button
                type="button"
                key={label as string}
                className={`flex flex-col items-center gap-1 px-2 py-2.5 text-[10px] font-semibold ${
                  label === "Monitor"
                    ? "text-[#00366c]"
                    : "text-slate-500"
                }`}
              >
                <IconComponent size={18} />
                {label as string}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
