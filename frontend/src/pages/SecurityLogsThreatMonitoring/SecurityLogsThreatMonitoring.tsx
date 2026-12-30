import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Database,
  Eye,
  Fingerprint,
  Globe2,
  LockKeyhole,
  Menu,
  Network,
  Search,
  Server,
  Settings,
  Shield,
  ShieldAlert,
  Terminal,
  UserCheck,
  Users,
  X,
  Zap,
} from "lucide-react";
import { api } from "../../services/api";

type LedgerStatus = "success" | "warning" | "error";

type LedgerEntry = {
  id: string;
  title: string;
  description: string;
  time: string;
  status: LedgerStatus;
  detail?: string;
  tags?: string[];
  action?: string;
  reason?: string;
  adminName?: string;
  adminEmail?: string;
  userName?: string;
  userEmail?: string;
  originalEmail?: string;
  timestamp?: string;
};

type LogEntry = {
  time: string;
  level:
    | "INFO"
    | "AUTH"
    | "WARN"
    | "BLOCKCHAIN"
    | "TX"
    | "SUCCESS"
    | "ALERT";
  message: string;
  tone?: "normal" | "success" | "warning" | "error" | "hash";
};


type DeletionAuditLog = {
  id: string;
  admin_id: string;
  user_id: string;
  action: string;
  type?: string | null;
  reason?: string | null;
  details?: unknown;
  timestamp: string;
  admin?: {
    id: string;
    email: string;
    first_name?: string;
    last_name?: string;
  };
  user?: {
    id: string;
    email: string;
    first_name?: string;
    last_name?: string;
    original_email?: string;
  };
};

type DeletionAuditResponse = {
  data?: DeletionAuditLog[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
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

const logs: LogEntry[] = [
  {
    time: "14:32:01.044",
    level: "INFO",
    message: "System health check initiated...",
    tone: "success",
  },
  {
    time: "14:32:05.112",
    level: "AUTH",
    message: "Session request from IP 192.168.1.104",
  },
  {
    time: "14:32:05.890",
    level: "WARN",
    message: "Anomalous velocity detected. Prompting MFA.",
    tone: "warning",
  },
  {
    time: "14:32:12.401",
    level: "AUTH",
    message: "MFA validated successfully.",
    tone: "success",
  },
  {
    time: "14:32:28.991",
    level: "BLOCKCHAIN",
    message: "Committing property asset state change.",
  },
  {
    time: "14:32:29.005",
    level: "TX",
    message:
      "Hash: 0x7f8a9b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a",
    tone: "hash",
  },
  {
    time: "14:32:31.555",
    level: "SUCCESS",
    message: "Block confirmed. 12 confirmations.",
    tone: "success",
  },
  {
    time: "14:32:45.002",
    level: "ALERT",
    message: "Blocked unauthorized API access attempt (Token Expired).",
    tone: "error",
  },
  {
    time: "14:32:50.111",
    level: "INFO",
    message: "Listening for incoming biometric payloads...",
  },
];

const navigation = [
  {
    label: "Overview",
    icon: Activity,
    route: "/admin",
  },
  {
    label: "Users",
    icon: Users,
    route: "/admin/users",
  },
  {
    label: "Verifications",
    icon: UserCheck,
    route: "/admin/property-verification",
  },
  {
    label: "Financials",
    icon: Database,
    route: "/admin/financial-oversight",
  },
  {
    label: "AI Governance",
    icon: Zap,
    route: "/admin/ai-governance",
  },
  {
    label: "Security",
    icon: Shield,
    route: "/admin/security-logs",
  },
  {
    label: "Help",
    icon: CircleHelp,
    route: "/admin/help",
  },
];

function StatusIcon({ status }: { status: LedgerStatus }) {
  if (status === "success") {
    return <CheckCircle2 className="h-4 w-4 text-emerald-600" />;
  }

  if (status === "error") {
    return <ShieldAlert className="h-4 w-4 text-red-600" />;
  }

  return <AlertTriangle className="h-4 w-4 text-amber-600" />;
}

function LogLine({ entry }: { entry: LogEntry }) {
  const levelClass =
    entry.tone === "success"
      ? "text-emerald-400"
      : entry.tone === "warning"
        ? "text-amber-300"
        : entry.tone === "error"
          ? "text-red-400"
          : entry.tone === "hash"
            ? "text-sky-300"
            : "text-slate-400";

  return (
    <div className="mb-1.5 break-words leading-6">
      <span className="text-slate-500">[{entry.time}]</span>{" "}
      <span className={`font-semibold ${levelClass}`}>{entry.level}</span>{" "}
      <span className="text-slate-300">{entry.message}</span>
    </div>
  );
}

function formatNotificationDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
}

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

export default function SecurityLogsThreatMonitoring() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  const [search, setSearch] = useState("");
  const [showAllLedger, setShowAllLedger] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSystemMenu, setShowSystemMenu] = useState(false);
  const [showBackupMessage, setShowBackupMessage] = useState(false);
  const [selectedLedger, setSelectedLedger] =
    useState<LedgerEntry | null>(null);
  const [notice, setNotice] = useState("");

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState("");

  const [auditLogs, setAuditLogs] = useState<DeletionAuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState("");
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);

  const fetchDeletionAuditLogs = async (page = auditPage) => {
    setAuditLoading(true);
    setAuditError("");

    try {
      const response = await api(
        `/admin/deletion-audit-logs?page=${page}&limit=10`,
        { method: "GET" },
      );

      let payload: unknown = response;

      if (
        payload &&
        typeof payload === "object" &&
        "data" in payload &&
        !Array.isArray((payload as { data?: unknown }).data)
      ) {
        payload = (payload as { data?: unknown }).data;
      }

      const result = payload as DeletionAuditResponse;
      const records = Array.isArray(result?.data) ? result.data : [];

      setAuditLogs(records);
      setAuditPage(result?.meta?.page ?? page);
      setAuditTotalPages(Math.max(1, result?.meta?.total_pages ?? 1));
      setAuditTotal(result?.meta?.total ?? records.length);
    } catch (error) {
      console.error("Failed to fetch deletion audit logs:", error);
      setAuditError("Unable to load account deletion audit records.");
      setAuditLogs([]);
    } finally {
      setAuditLoading(false);
    }
  };

  useEffect(() => {
    void fetchDeletionAuditLogs(1);
  }, []);


  
  const filteredLedger = useMemo(() => {
    const query = search.trim().toLowerCase();

    const entries: LedgerEntry[] = auditLogs.map((record) => {
      const adminName = [
        record.admin?.first_name,
        record.admin?.last_name,
      ].filter(Boolean).join(" ") || "Administrator";

      const userName = [
        record.user?.first_name,
        record.user?.last_name,
      ].filter(Boolean).join(" ") || "User";

      return {
        id: record.id,
        title: "Account Deletion",
        description: `${userName} (${record.user?.email ?? record.user_id})`,
        time: new Date(record.timestamp).toLocaleString(),
        timestamp: record.timestamp,
        status: "warning",
        action: record.action,
        reason: record.reason ?? undefined,
        adminName,
        adminEmail: record.admin?.email,
        userName,
        userEmail: record.user?.email,
        originalEmail: record.user?.original_email,
        detail: record.reason ?? "No deletion reason provided.",
        tags: [record.type ?? "soft", record.action],
      };
    });

    if (!query) {
      return showAllLedger ? entries : entries.slice(0, 3);
    }

    return entries.filter((entry) =>
      [
        entry.id,
        entry.title,
        entry.description,
        entry.detail ?? "",
        entry.action ?? "",
        entry.reason ?? "",
        entry.adminName ?? "",
        entry.adminEmail ?? "",
        entry.userName ?? "",
        entry.userEmail ?? "",
        entry.originalEmail ?? "",
      ].join(" ").toLowerCase().includes(query),
    );
  }, [auditLogs, search, showAllLedger]);

  const unreadNotificationCount = useMemo(
    () => notifications.filter((notification) => !notification.is_read).length,
    [notifications],
  );

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3000);
  };

  const fetchNotifications = async () => {
    setNotificationsLoading(true);
    setNotificationsError("");

    try {
      const response = await api("/notification/my-notifications", {
        method: "GET",
      });

      const payload = response as
        | Notification[]
        | { data?: Notification[] }
        | null
        | undefined;

      const data = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : [];

      setNotifications(data);
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
      setNotificationsError("Unable to load notifications.");
    } finally {
      setNotificationsLoading(false);
    }
  };

  useEffect(() => {
    void fetchNotifications();
  }, []);

  const handleMarkNotificationRead = async (notificationId: string) => {
    const notification = notifications.find(
      (item) => item.id === notificationId,
    );

    if (!notification || notification.is_read) {
      return;
    }

    try {
      await api(`/notification/${notificationId}/read`, {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((item) =>
          item.id === notificationId
            ? {
                ...item,
                is_read: true,
              }
            : item,
        ),
      );
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
      showNotice("Unable to mark notification as read.");
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    const hasUnread = notifications.some(
      (notification) => !notification.is_read,
    );

    if (!hasUnread) {
      return;
    }

    try {
      await api("/notification/read-all", {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
        })),
      );

      showNotice("All notifications marked as read.");
    } catch (error) {
      console.error("Failed to mark all notifications as read:", error);
      showNotice("Unable to mark all notifications as read.");
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f5f7fa] font-sans text-slate-900">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-slate-950/40 md:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[88vw] flex-col border-r border-slate-200 bg-white transition-transform duration-200 md:w-64 md:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 p-5">
          <Link
            to="/admin-command-center"
            className="flex min-w-0 items-center gap-3"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-blue-100 bg-[#00366c] text-sm font-bold text-white shadow-sm">
              DH
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold leading-none text-[#00366c]">
                DomyHeritage
              </h1>
              <p className="mt-1 truncate text-xs font-medium text-slate-500">
                Admin Command Center
              </p>
            </div>
          </Link>

          <button
            type="button"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4">
          <ul className="space-y-1 px-2">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = item.label === "Security";

              return (
                <li key={item.label}>
                  <Link
                    to={item.route}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold transition ${
                      active
                        ? "border-r-4 border-[#00366c] bg-blue-50 text-[#00366c]"
                        : "text-slate-600 hover:bg-slate-100 hover:text-[#00366c]"
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="border-t border-slate-200 p-4">
          <button
            type="button"
            onClick={() => {
              setShowBackupMessage(true);
              showNotice("System backup request queued for review.");
            }}
            className="w-full rounded-lg border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-200"
          >
            System Backup
          </button>
        </div>
      </aside>

      <div className="min-h-screen md:ml-64">
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between border-b border-slate-200 bg-[#f7f9fc]/95 px-4 shadow-sm backdrop-blur md:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-200 md:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="hidden w-full max-w-md items-center rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 focus-within:ring-2 focus-within:ring-[#00366c]/20 sm:flex">
              <Search className="mr-2 h-4 w-4 shrink-0 text-slate-500" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full border-none bg-transparent p-0 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:ring-0"
                placeholder="Search security logs, IPs, hashes..."
                type="search"
                aria-label="Search security logs"
              />
            </div>

            <div className="sm:hidden">
              <p className="text-sm font-bold text-[#00366c]">
                Security Monitor
              </p>
              <p className="text-[11px] text-slate-500">
                Institutional access
              </p>
            </div>
          </div>

          <div className="relative ml-3 flex items-center gap-1">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => {
                setShowNotifications((value) => !value);
                setShowSystemMenu(false);
              }}
              className="relative rounded-full p-2 text-slate-500 transition hover:bg-slate-200 hover:text-[#00366c]"
            >
              <Bell className="h-5 w-5" />

              {unreadNotificationCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold leading-4 text-white">
                  {unreadNotificationCount > 99
                    ? "99+"
                    : unreadNotificationCount}
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label="Security controls"
              onClick={() =>
                showNotice("Security controls are operating normally.")
              }
              className="hidden rounded-full p-2 text-slate-500 transition hover:bg-slate-200 hover:text-[#00366c] sm:block"
            >
              <Shield className="h-5 w-5" />
            </button>

            <button
              type="button"
              aria-label="System settings"
              onClick={() => {
                setShowSystemMenu((value) => !value);
                setShowNotifications(false);
              }}
              className="rounded-full p-2 text-slate-500 transition hover:bg-slate-200 hover:text-[#00366c]"
            >
              <Settings className="h-5 w-5" />
            </button>

            <Link
  to="/profile"
  aria-label="Administrator profile"
  className="ml-2 flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-blue-100 bg-[#0b4d91] text-xs font-bold text-white"
>
  {getAdminHeaderProfileImage(adminProfile) ? (
    <img src={getAdminHeaderProfileImage(adminProfile)!} alt="Administrator profile" className="h-full w-full object-cover" />
  ) : getAdminHeaderProfileInitials(adminProfile)}
</Link>

            {showNotifications && (
              <div className="absolute right-12 top-12 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      Notifications
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {unreadNotificationCount} unread
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleMarkAllNotificationsRead()}
                    disabled={
                      notificationsLoading || unreadNotificationCount === 0
                    }
                    className="text-xs font-semibold text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Mark all read
                  </button>
                </div>

                <div className="max-h-[420px] overflow-y-auto">
                  {notificationsLoading && (
                    <div className="p-6 text-center">
                      <div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-[#00366c]" />
                      <p className="mt-2 text-xs text-slate-500">
                        Loading notifications...
                      </p>
                    </div>
                  )}

                  {!notificationsLoading && notificationsError && (
                    <div className="p-5 text-center">
                      <AlertTriangle className="mx-auto h-5 w-5 text-amber-600" />
                      <p className="mt-2 text-sm font-semibold text-slate-700">
                        {notificationsError}
                      </p>
                      <button
                        type="button"
                        onClick={() => void fetchNotifications()}
                        className="mt-3 rounded-lg bg-[#00366c] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0b4d91]"
                      >
                        Try again
                      </button>
                    </div>
                  )}

                  {!notificationsLoading &&
                    !notificationsError &&
                    notifications.length === 0 && (
                      <div className="p-6 text-center">
                        <Bell className="mx-auto h-6 w-6 text-slate-300" />
                        <p className="mt-2 text-sm font-semibold text-slate-700">
                          No notifications
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          You have no notifications at the moment.
                        </p>
                      </div>
                    )}

                  {!notificationsLoading &&
                    !notificationsError &&
                    notifications.length > 0 && (
                      <div className="divide-y divide-slate-100">
                        {notifications.map((notification) => (
                          <button
                            key={notification.id}
                            type="button"
                            onClick={() =>
                              void handleMarkNotificationRead(
                                notification.id,
                              )
                            }
                            className={`w-full px-4 py-3 text-left transition hover:bg-blue-50/60 ${
                              notification.is_read
                                ? "bg-white"
                                : "bg-blue-50/40"
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <span
                                className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                                  notification.is_read
                                    ? "bg-slate-300"
                                    : "bg-[#00366c]"
                                }`}
                              />

                              <div className="min-w-0 flex-1">
                                <div className="flex items-start justify-between gap-3">
                                  <p
                                    className={`text-sm ${
                                      notification.is_read
                                        ? "font-medium text-slate-700"
                                        : "font-bold text-slate-900"
                                    }`}
                                  >
                                    {notification.title}
                                  </p>

                                  <span className="shrink-0 text-[10px] font-medium uppercase text-slate-400">
                                    {notification.type}
                                  </span>
                                </div>

                                <p className="mt-1 text-xs leading-5 text-slate-500">
                                  {notification.message}
                                </p>

                                <p className="mt-1.5 text-[10px] text-slate-400">
                                  {formatNotificationDate(
                                    notification.created_at,
                                  )}
                                </p>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              </div>
            )}

            {showSystemMenu && (
              <div className="absolute right-12 top-12 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <button
                  type="button"
                  onClick={() =>
                    showNotice("Security configuration is healthy.")
                  }
                  className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100"
                >
                  Security configuration
                </button>

                <button
                  type="button"
                  onClick={() =>
                    showNotice("Log retention policy: 365 days.")
                  }
                  className="w-full rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100"
                >
                  Log retention policy
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] space-y-8 p-5 sm:p-6 lg:p-10">
          <section className="flex flex-col gap-5 border-b border-slate-200 pb-5 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[#00366c]">
                <ShieldCheckIcon />
                Institutional Security
              </div>

              <h2 className="text-3xl font-bold tracking-tight text-[#00366c] sm:text-4xl">
                Security &amp; Threat Logs
              </h2>

              <p className="mt-2 max-w-2xl text-base leading-7 text-slate-500 sm:text-lg">
                Real-time monitoring of institutional access, biometric
                handshakes, privileged sessions, and threat mitigation events.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" />
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    System Uptime
                  </p>
                  <p className="text-sm font-bold text-slate-900">99.998%</p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5">
                <LockKeyhole className="h-5 w-5 text-[#00366c]" />
                <div>
                  <p className="text-[11px] font-medium text-slate-500">
                    Encryption Status
                  </p>
                  <p className="text-sm font-bold text-[#00366c]">
                    AES-256 Active
                  </p>
                </div>
              </div>
            </div>
          </section>

          <div className="sm:hidden">
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 focus-within:ring-2 focus-within:ring-[#00366c]/20">
              <Search className="mr-2 h-4 w-4 text-slate-500" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="w-full border-none bg-transparent p-0 text-sm outline-none focus:ring-0"
                placeholder="Search logs, IPs, hashes..."
                type="search"
              />
            </div>
          </div>

          <section className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.02)] sm:p-6 xl:col-span-2">
              <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="flex items-center gap-2 text-xl font-semibold text-[#00366c]">
                  <Globe2 className="h-5 w-5" />
                  Global Threat Map
                </h3>

                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  3 Anomalies Blocked
                </span>
              </div>

              <div className="relative min-h-[310px] overflow-hidden rounded-xl border border-slate-700 bg-[#071426]">
                <div
                  className="absolute inset-0 opacity-50"
                  style={{
                    backgroundImage:
                      "linear-gradient(rgba(121,192,255,.09) 1px, transparent 1px), linear-gradient(90deg, rgba(121,192,255,.09) 1px, transparent 1px)",
                    backgroundSize: "34px 34px",
                  }}
                />

                <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(0,119,255,.2),transparent_35%)]" />

                <div className="absolute left-[14%] top-[30%] h-3 w-3 animate-pulse rounded-full bg-sky-300 shadow-[0_0_18px_rgba(125,211,252,0.9)]" />
                <div className="absolute left-[29%] top-[42%] h-2.5 w-2.5 animate-pulse rounded-full bg-amber-300 shadow-[0_0_18px_rgba(252,211,77,0.9)]" />
                <div className="absolute left-[49%] top-[31%] h-3 w-3 animate-pulse rounded-full bg-emerald-300 shadow-[0_0_18px_rgba(110,231,183,0.9)]" />
                <div className="absolute left-[67%] top-[47%] h-3 w-3 animate-pulse rounded-full bg-red-400 shadow-[0_0_18px_rgba(248,113,113,0.9)]" />
                <div className="absolute left-[79%] top-[33%] h-2.5 w-2.5 animate-pulse rounded-full bg-sky-300 shadow-[0_0_18px_rgba(125,211,252,0.9)]" />
                <div className="absolute left-[60%] top-[67%] h-2.5 w-2.5 animate-pulse rounded-full bg-amber-300 shadow-[0_0_18px_rgba(252,211,77,0.9)]" />

                <svg
                  className="absolute inset-0 h-full w-full opacity-70"
                  viewBox="0 0 1000 500"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M145 150 C300 50, 490 100, 670 235"
                    fill="none"
                    stroke="#f87171"
                    strokeDasharray="8 9"
                    strokeWidth="2"
                  />
                  <path
                    d="M295 210 C420 115, 610 135, 785 165"
                    fill="none"
                    stroke="#fbbf24"
                    strokeDasharray="8 10"
                    strokeWidth="2"
                  />
                  <path
                    d="M495 155 C590 245, 660 310, 610 365"
                    fill="none"
                    stroke="#38bdf8"
                    strokeDasharray="5 8"
                    strokeWidth="2"
                  />
                </svg>

                <div className="absolute left-4 top-4 rounded-lg border border-slate-700 bg-slate-950/75 px-3 py-2 text-[11px] font-medium text-slate-300 backdrop-blur-sm">
                  <div className="flex items-center gap-2">
                    <Network className="h-3.5 w-3.5 text-sky-300" />
                    Global telemetry stream
                  </div>
                </div>

                <div className="absolute bottom-4 left-4 rounded-lg border border-slate-200/20 bg-slate-950/80 p-3 text-xs text-slate-200 shadow-lg backdrop-blur-sm">
                  <p className="mb-2 font-semibold text-white">
                    Active Mitigation Regions
                  </p>
                  <ul className="space-y-1.5">
                    <li className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-red-400" />
                      Eastern Europe — DDoS
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-amber-300" />
                      SE Asia — Unauthorized Login
                    </li>
                  </ul>
                </div>

                <div className="absolute bottom-4 right-4 hidden rounded-lg border border-slate-200/20 bg-slate-950/80 px-3 py-2 text-[11px] text-slate-400 backdrop-blur-sm sm:block">
                  Last signal: 14:32:50 UTC
                </div>
              </div>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-[0_10px_20px_rgba(11,77,145,0.02)] sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-xl font-semibold text-[#00366c]">
                  <Fingerprint className="h-5 w-5" />
                  Auth Ledger
                </h3>

                <span className="rounded-full bg-blue-50 px-2 py-1 text-[10px] font-bold text-[#00366c]">
                  {auditTotal} deletion audit records
                </span>
              </div>

              <div className="max-h-[430px] space-y-3 overflow-y-auto pr-1">
                {auditLoading && (
                  <p className="py-4 text-center text-sm text-slate-500">
                    Loading account deletion audit records...
                  </p>
                )}
                {!auditLoading && auditError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <p>{auditError}</p>
                    <button
                      type="button"
                      onClick={() => void fetchDeletionAuditLogs(auditPage)}
                      className="mt-2 font-semibold underline"
                    >
                      Retry
                    </button>
                  </div>
                )}
                {!auditLoading && !auditError && auditLogs.length === 0 && (
                  <p className="py-4 text-center text-sm text-slate-500">
                    No account deletion audit records found.
                  </p>
                )}
                {filteredLedger.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedLedger(entry)}
                    className="w-full rounded-lg border border-slate-200 bg-[#f8fafc] p-3 text-left transition hover:border-[#00366c]/40 hover:bg-blue-50/40"
                  >
                    <div className="mb-2 flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <StatusIcon status={entry.status} />
                        <span className="truncate text-sm font-semibold text-slate-800">
                          {entry.title}
                        </span>
                      </div>

                      <span className="shrink-0 text-[11px] text-slate-500">
                        {entry.time}
                      </span>
                    </div>

                    <p className="truncate text-sm text-slate-500">
                      {entry.description}
                    </p>

                    {entry.detail && (
                      <p
                        className={`mt-1 text-xs font-medium ${
                          entry.status === "error"
                            ? "text-red-600"
                            : entry.status === "warning"
                              ? "text-amber-700"
                              : "text-slate-500"
                        }`}
                      >
                        {entry.detail}
                      </p>
                    )}

                    {entry.tags && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {entry.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-[#0b4d91] px-2 py-0.5 text-[10px] font-bold text-white"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                ))}

                {!auditLoading && !auditError && filteredLedger.length === 0 && (
                  <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center">
                    <Search className="mx-auto h-6 w-6 text-slate-400" />
                    <p className="mt-2 text-sm font-semibold text-slate-700">
                      No matching security events
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Try another IP, event ID, hash, or event type.
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowAllLedger((value) => !value)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#00366c] bg-transparent py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-[#00366c] hover:text-white"
              >
                {showAllLedger ? "Show Recent Events" : "View Full Ledger"}
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${
                    showAllLedger ? "rotate-180" : ""
                  }`}
                />
              </button>

                  <div className="mt-4 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={auditLoading || auditPage <= 1}
                      onClick={() => void fetchDeletionAuditLogs(auditPage - 1)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <span className="text-xs text-slate-500">
                      Page {auditPage} of {auditTotalPages}
                    </span>
                    <button
                      type="button"
                      disabled={auditLoading || auditPage >= auditTotalPages}
                      onClick={() => void fetchDeletionAuditLogs(auditPage + 1)}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>

            </div>
          </section>

          <section className="rounded-[20px] border border-slate-700 bg-[#303643] p-5 text-white shadow-[0_10px_20px_rgba(11,77,145,0.03)] sm:p-6">
            <div className="flex flex-col gap-3 border-b border-slate-600 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="flex items-center gap-2 text-xl font-semibold">
                  <Terminal className="h-5 w-5" />
                  Live Institutional Logs
                </h3>

                <p className="mt-1 text-xs text-slate-400">
                  Structured security telemetry from privileged platform
                  services.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
                <span className="text-xs font-semibold text-emerald-300">
                  Stream Active
                </span>
              </div>
            </div>

            <div className="mt-4 overflow-hidden rounded-lg border border-slate-800 bg-[#0d1117] shadow-inner">
              <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-2.5 text-[11px] text-slate-500">
                <Server className="h-3.5 w-3.5" />
                security-stream / institutional-events
              </div>

              <div className="h-72 overflow-y-auto p-4 font-mono text-xs sm:text-sm">
                {logs.map((entry, index) => (
                  <LogLine
                    key={`${entry.time}-${index}`}
                    entry={entry}
                  />
                ))}
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-5 flex items-center gap-2">
                <LockKeyhole className="h-5 w-5 text-[#00366c]" />
                <h3 className="text-lg font-semibold text-[#00366c]">
                  Security Posture
                </h3>
              </div>

              <div className="space-y-4">
                {[
                  ["MFA Coverage", "100%", "All privileged accounts"],
                  ["Biometric Verification", "98.7%", "Operational"],
                  ["Threat Detection", "Active", "Continuous monitoring"],
                  ["Audit Retention", "365 days", "Immutable archive"],
                ].map(([label, value, detail]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3 last:border-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {label}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {detail}
                      </p>
                    </div>

                    <span className="shrink-0 text-sm font-bold text-[#00366c]">
                      {value}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-5 flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-amber-600" />
                <h3 className="text-lg font-semibold text-[#00366c]">
                  Threat Summary
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-red-50 p-4">
                  <p className="text-2xl font-bold text-red-700">3</p>
                  <p className="mt-1 text-xs font-medium text-red-600">
                    Blocked anomalies
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50 p-4">
                  <p className="text-2xl font-bold text-amber-700">12</p>
                  <p className="mt-1 text-xs font-medium text-amber-600">
                    MFA challenges
                  </p>
                </div>

                <div className="rounded-xl bg-emerald-50 p-4">
                  <p className="text-2xl font-bold text-emerald-700">0</p>
                  <p className="mt-1 text-xs font-medium text-emerald-600">
                    Critical incidents
                  </p>
                </div>

                <div className="rounded-xl bg-blue-50 p-4">
                  <p className="text-2xl font-bold text-[#00366c]">24/7</p>
                  <p className="mt-1 text-xs font-medium text-[#00366c]">
                    Monitoring
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-[20px] border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-5 flex items-center gap-2">
                <Zap className="h-5 w-5 text-[#00366c]" />
                <h3 className="text-lg font-semibold text-[#00366c]">
                  Response Controls
                </h3>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    showNotice("Threat response console opened.")
                  }
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left text-sm font-semibold text-slate-700 transition hover:border-[#00366c]/40 hover:bg-blue-50"
                >
                  Open threat response console
                  <Eye className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    showNotice("Security audit export prepared.")
                  }
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left text-sm font-semibold text-slate-700 transition hover:border-[#00366c]/40 hover:bg-blue-50"
                >
                  Prepare audit export
                  <Database className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    showNotice("Network isolation controls are ready.")
                  }
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left text-sm font-semibold text-slate-700 transition hover:border-[#00366c]/40 hover:bg-blue-50"
                >
                  Network isolation controls
                  <Network className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>

          <footer className="border-t border-slate-200 pt-5 text-xs text-slate-500">
            DomyHeritage Security Operations · Institutional access telemetry ·
            Monitoring dashboard
          </footer>
        </main>
      </div>

      {selectedLedger && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="security-event-title"
          onClick={() => setSelectedLedger(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#00366c]">
                  Security Event
                </p>

                <h3
                  id="security-event-title"
                  className="mt-1 text-xl font-bold text-slate-900"
                >
                  {selectedLedger.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedLedger(null)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close security event"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-3 rounded-xl bg-slate-50 p-4">
              <div className="flex justify-between gap-4">
                <span className="text-sm text-slate-500">Event ID</span>
                <span className="text-right text-sm font-semibold text-slate-800">
                  {selectedLedger.id}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-sm text-slate-500">
                  Description
                </span>
                <span className="text-right text-sm font-semibold text-slate-800">
                  {selectedLedger.description}
                </span>
              </div>

              <div className="flex justify-between gap-4">
                <span className="text-sm text-slate-500">Detected</span>
                <span className="text-right text-sm font-semibold text-slate-800">
                  {selectedLedger.time}
                </span>
              </div>

              
                    {selectedLedger.action && (
                      <div className="flex justify-between gap-4">
                        <span className="text-sm text-slate-500">Action</span>
                        <span className="text-right text-sm font-semibold text-slate-800">
                          {selectedLedger.action}
                        </span>
                      </div>
                    )}
                    {selectedLedger.adminName && (
                      <div className="flex justify-between gap-4">
                        <span className="text-sm text-slate-500">Administrator</span>
                        <span className="text-right text-sm font-semibold text-slate-800">
                          {selectedLedger.adminName}
                          {selectedLedger.adminEmail ? ` (${selectedLedger.adminEmail})` : ""}
                        </span>
                      </div>
                    )}
                    {selectedLedger.userName && (
                      <div className="flex justify-between gap-4">
                        <span className="text-sm text-slate-500">Affected User</span>
                        <span className="text-right text-sm font-semibold text-slate-800">
                          {selectedLedger.userName}
                          {selectedLedger.userEmail ? ` (${selectedLedger.userEmail})` : ""}
                        </span>
                      </div>
                    )}
                    {selectedLedger.originalEmail && (
                      <div className="flex justify-between gap-4">
                        <span className="text-sm text-slate-500">Original Email</span>
                        <span className="break-all text-right text-sm font-semibold text-slate-800">
                          {selectedLedger.originalEmail}
                        </span>
                      </div>
                    )}
                    {selectedLedger.reason && (
                      <div>
                        <p className="text-sm text-slate-500">Deletion Reason</p>
                        <p className="mt-1 text-sm font-semibold text-slate-800">
                          {selectedLedger.reason}
                        </p>
                      </div>
                    )}

                    {selectedLedger.detail && (
                <div className="flex justify-between gap-4">
                  <span className="text-sm text-slate-500">Detail</span>
                  <span className="text-right text-sm font-semibold text-slate-800">
                    {selectedLedger.detail}
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedLedger(null)}
              className="mt-5 w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              Close Event
            </button>
          </div>
        </div>
      )}

      {showBackupMessage && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="backup-title"
          onClick={() => setShowBackupMessage(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
              <Database className="h-6 w-6" />
            </div>

            <h3
              id="backup-title"
              className="mt-4 text-xl font-bold text-slate-900"
            >
              System Backup
            </h3>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              A backup operation has been queued for administrator review.
              This interface does not execute destructive or
              infrastructure-level changes directly.
            </p>

            <button
              type="button"
              onClick={() => setShowBackupMessage(false)}
              className="mt-5 w-full rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white hover:bg-[#0b4d91]"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div
          className="fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-2xl"
          role="status"
        >
          {notice}
        </div>
      )}
    </div>
  );
}

function ShieldCheckIcon() {
  return <Shield className="h-3.5 w-3.5" />;
}
