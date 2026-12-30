import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  FileText,
  HelpCircle,
  Home,
  MapPin,
  Menu,
  Navigation,
  ReceiptText,
  Search,
  Settings,
  ShieldCheck,
  Truck,
  User,
  Wallet,
  WalletCards,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { api } from "../../services/api";

interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  status: string;
  is_verified: boolean;
  kyc_status: string;
  avatar: string | null;
  phone: string;
  date_of_birth: string;
  gender: string;
  nationality: string;
  state_of_origin: string;
  address: string;
  city: string;
  state: string;
  country: string;
  bio: string;
  agency_name: string;
  agency_address: string;
  years_experience: number;
  license_number: string;
  created_at: string;
  updated_at: string;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
}

interface Transaction {
  id: string;
  reference: string;
  amount: string;
  currency: string;
  status: string;
  type: string;
  user_id: string;
  property_id: string;
  created_at: string;
  updated_at: string;
  property?: {
    id: string;
    property_title: string;
    city: string;
    state: string;
    price: string;
    images?: {
      id: string;
      url: string;
      is_primary: boolean;
    }[];
  };
  escrow?: {
    id: string;
    transaction_id: string;
    status: string;
    created_at: string;
    released_at: string | null;
  };
  user?: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
  };
}


interface Bank {
  name: string;
  code: string;
  slug: string;
}

interface BankDetails {
  has_bank_account: boolean;
  bank_name: string;
  bank_account_number: string;
  bank_account_name: string;
}

interface BankResponse {
  success: boolean;
  data: BankDetails;
}

interface BanksResponse {
  success: boolean;
  data: Bank[];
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


interface UploadResponse {
  success?: boolean;
  data?: unknown;
  message?: string;
  url?: string;
  secure_url?: string;
}

type ModalType = "proof" | "help" | "bank" | null;

const workOrders = [
  {
    id: "WO-8921",
    title: "HVAC Filtration System",
    property: "The Sovereign Penthouse",
    location: "Unit 42A",
    status: "In Progress",
    eta: "Today 4:30 PM",
  },
  {
    id: "WO-9004",
    title: "Smart Lock Diagnostics",
    property: "Heritage Plaza",
    location: "Floor 12",
    status: "En Route",
    eta: "12 mins away",
  },
];

const tasks = [
  {
    id: "1",
    title: "Water Leak - Unit 12B",
    location: "Heritage Plaza",
    priority: "High",
  },
  {
    id: "2",
    title: "Panel Upgrade - Common Area",
    location: "The Sovereign",
    priority: "Medium",
  },
];

const navItems = [
  { label: "Dashboard", icon: Home, to: "/vendor-service-portal" },
  { label: "Work Orders", icon: ClipboardList, to: "/vendor-service-portal" },
  { label: "Earnings", icon: WalletCards, to: "/vendor-service-portal" },
  { label: "Documents", icon: FileText, to: "/document-vault" },
  { label: "Performance", icon: Zap, to: "/vendor-service-portal" },
  { label: "Settings", icon: Settings, to: "/settings" },
  { label: "Vendor Support", icon: HelpCircle, to: "/vendor-service-portal" },
];

function formatMoney(amount: string | number, currency = "NGN") {
  const numeric = Number(amount);

  if (!Number.isFinite(numeric)) {
    return `${currency} 0`;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(numeric);
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function titleCase(value: string) {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getInitials(profile: UserProfile | null) {
  if (!profile) {
    return "AS";
  }

  return `${profile.first_name?.[0] ?? ""}${profile.last_name?.[0] ?? ""}`.toUpperCase();
}

function getNotificationCount(notifications: NotificationItem[]) {
  return notifications.filter((item) => !item.is_read).length;
}

/*
 * Swagger contract:
 *
 * GET /transaction/my-history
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
 * Keep the React state as Transaction[] only.
 *
 * This normalization prevents:
 *
 * TypeError: transactions.filter is not a function
 *
 * if the complete API response object is accidentally returned.
 */
function normalizeTransactions(response: unknown): Transaction[] {
  if (!response || typeof response !== "object") {
    return [];
  }

  const result = response as {
    data?: unknown;
  };

  if (!Array.isArray(result.data)) {
    return [];
  }

  return result.data as Transaction[];
}

function normalizeNotifications(
  response: unknown,
): NotificationItem[] {
  if (Array.isArray(response)) {
    return response as NotificationItem[];
  }

  if (!response || typeof response !== "object") {
    return [];
  }

  const result = response as {
    data?: unknown;
  };

  return Array.isArray(result.data)
    ? (result.data as NotificationItem[])
    : [];
}

function normalizeSupportTickets(
  response: unknown,
): SupportTicket[] {
  if (!response || typeof response !== "object") {
    return [];
  }

  const result = response as {
    data?: unknown;
  };

  return Array.isArray(result.data)
    ? (result.data as SupportTicket[])
    : [];
}

function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();

  const classes =
    normalized === "completed"
      ? "bg-emerald-50 text-emerald-700"
      : normalized === "pending"
        ? "bg-amber-50 text-amber-700"
        : normalized === "failed" || normalized === "disputed"
          ? "bg-red-50 text-red-700"
          : "bg-blue-50 text-blue-700";

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${classes}`}
    >
      {titleCase(status)}
    </span>
  );
}

function MetricCard({
  icon,
  label,
  value,
  description,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
          {icon}
        </div>
      </div>

      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-[#00366c]">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  );
}

export default function VendorServicePortal() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [bankDetails, setBankDetails] = useState<BankDetails | null>(null);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);

  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [loadingSupport, setLoadingSupport] = useState(true);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [modal, setModal] = useState<ModalType>(null);

  const [uploaded, setUploaded] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [bankName, setBankName] = useState("");
  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [savingBank, setSavingBank] = useState(false);

  const [supportTitle, setSupportTitle] = useState("");
  const [supportDescription, setSupportDescription] = useState("");
  const [supportSubmitting, setSupportSubmitting] = useState(false);

  const [error, setError] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let mounted = true;

    const loadProfile = async () => {
      try {
        setLoadingProfile(true);

        const response = await api<{
          success: boolean;
          data: UserProfile;
        }>("/user/fetch-user");

        if (mounted) {
          setProfile(response.data);
        }
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load profile.",
          );
        }
      } finally {
        if (mounted) {
          setLoadingProfile(false);
        }
      }
    };

    const loadNotifications = async () => {
      try {
        const response = await api<unknown>(
          "/notification/my-notifications",
        );

        if (mounted) {
          setNotifications(
            normalizeNotifications(response),
          );
        }
      } catch {
        if (mounted) {
          setNotifications([]);
        }
      }
    };

    const loadTransactions = async () => {
      try {
        setLoadingTransactions(true);

        /*
         * Do not type this as Transaction[].
         *
         * The endpoint returns:
         *
         * {
         *   data: Transaction[],
         *   meta: {...}
         * }
         *
         * The complete response is normalized before being stored.
         */
        const response = await api<unknown>(
          "/transaction/my-history?page=1&limit=10&order=desc",
        );

        if (mounted) {
          setTransactions(
            normalizeTransactions(response),
          );
        }
      } catch {
        if (mounted) {
          setTransactions([]);
        }
      } finally {
        if (mounted) {
          setLoadingTransactions(false);
        }
      }
    };

    const loadBankDetails = async () => {
      try {
        const response = await api<BankResponse>(
          "/payout/my-bank-details",
        );

        if (mounted) {
          setBankDetails(response.data);
        }
      } catch {
        if (mounted) {
          setBankDetails(null);
        }
      }
    };

    const loadBanks = async () => {
      try {
        const response = await api<BanksResponse>(
          "/payout/banks",
        );

        if (mounted) {
          setBanks(
            Array.isArray(response.data)
              ? response.data
              : [],
          );
        }
      } catch {
        if (mounted) {
          setBanks([]);
        }
      }
    };

    const loadSupport = async () => {
      try {
        setLoadingSupport(true);

        const response = await api<unknown>(
          "/support/my-support?page=1&limit=10&order=desc",
        );

        if (mounted) {
          setSupportTickets(
            normalizeSupportTickets(response),
          );
        }
      } catch {
        if (mounted) {
          setSupportTickets([]);
        }
      } finally {
        if (mounted) {
          setLoadingSupport(false);
        }
      }
    };

    void loadProfile();
    void loadNotifications();
    void loadTransactions();
    void loadBankDetails();
    void loadBanks();
    void loadSupport();

    return () => {
      mounted = false;
    };
  }, []);

  /*
   * transactions is guaranteed to remain Transaction[] because every
   * API response is normalized before setTransactions().
   */
  const unreadNotifications =
    getNotificationCount(notifications);

  const completedTransactions = transactions.filter(
    (transaction) => transaction.status === "completed",
  );

  const totalTransactionValue = transactions.reduce(
    (total, transaction) =>
      total + Number(transaction.amount || 0),
    0,
  );

  const openSupportTickets = supportTickets.filter(
    (ticket) => ticket.status.toLowerCase() === "open",
  ).length;

  const markNotificationRead = async (id: string) => {
    try {
      await api(`/notification/${id}/read`, {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === id
            ? { ...notification, is_read: true }
            : notification,
        ),
      );
    } catch {
      setError("Unable to mark notification as read.");
    }
  };

  const markAllNotificationsRead = async () => {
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
    } catch {
      setError("Unable to mark notifications as read.");
    }
  };

  const handleProofUpload = async () => {
    if (!selectedFile) {
      setError("Select an image or PDF file first.");
      return;
    }

    if (selectedFile.size > 5 * 1024 * 1024) {
      setError("The file must not exceed 5 MB.");
      return;
    }

    try {
      setUploading(true);
      setError("");

      const formData = new FormData();
      formData.append("file", selectedFile);

      await api<UploadResponse>("/upload", {
        method: "POST",
        body: formData,
      });

      setUploaded(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "File upload failed.",
      );
    } finally {
      setUploading(false);
    }
  };

  const handleBankSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (!bankName || !bankCode || !accountNumber) {
      setError(
        "Select a bank and enter the account number.",
      );
      return;
    }

    try {
      setSavingBank(true);
      setError("");

      const response = await api<BankResponse>(
        "/payout/bank-account",
        {
          method: "POST",
          body: JSON.stringify({
            bank_name: bankName,
            bank_code: bankCode,
            account_number: accountNumber,
          }),
        },
      );

      setBankDetails(response.data);
      setModal(null);
      setBankName("");
      setBankCode("");
      setAccountNumber("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save bank account.",
      );
    } finally {
      setSavingBank(false);
    }
  };

  const handleSupportSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (
      !supportTitle.trim() ||
      !supportDescription.trim()
    ) {
      setError(
        "Enter a support issue title and description.",
      );
      return;
    }

    if (!profile?.email) {
      setError(
        "Your profile email is required to create a support ticket.",
      );
      return;
    }

    try {
      setSupportSubmitting(true);
      setError("");

      const response = await api<{
        message: string;
        ticket: SupportTicket;
      }>("/support/new-ticket", {
        method: "POST",
        body: JSON.stringify({
          email: profile.email,
          issue_title: supportTitle.trim(),
          issue_description: supportDescription.trim(),
        }),
      });

      if (response.ticket) {
        setSupportTickets((current) => [
          response.ticket,
          ...current,
        ]);
      }

      setSupportTitle("");
      setSupportDescription("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create support ticket.",
      );
    } finally {
      setSupportSubmitting(false);
    }
  };

  const selectBank = (value: string) => {
    setBankName(value);

    const selected = banks.find(
      (bank) => bank.name === value,
    );

    if (selected) {
      setBankCode(selected.code);
    }
  };

  const closeModal = () => {
    setModal(null);
    setSelectedFile(null);
    setUploaded(false);
    setError("");
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-800">
      {error && (
        <div className="fixed left-1/2 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-center justify-between gap-4 rounded-xl border border-red-200 bg-white px-4 py-3 text-sm text-red-700 shadow-lg">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            className="rounded-lg p-1 hover:bg-red-50"
            aria-label="Close error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-slate-200 bg-white lg:block">
        <div className="flex h-16 items-center border-b border-slate-200 px-6">
          <Link
            to="/dashboard"
            className="text-xl font-extrabold tracking-tight text-[#00366c]"
          >
            Domy<span className="text-[#D4A017]">Heritage</span>
          </Link>
        </div>

        <div className="px-4 py-5">
          <div className="mb-5 rounded-2xl bg-[#00366c] p-4 text-white">
            <div className="flex items-center gap-3">
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt={`${profile.first_name} ${profile.last_name}`}
                  className="h-11 w-11 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 font-bold">
                  {getInitials(profile)}
                </div>
              )}

              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {loadingProfile
                    ? "Loading..."
                    : `${profile?.first_name ?? ""} ${profile?.last_name ?? ""}`}
                </p>

                <p className="truncate text-xs text-blue-100">
                  Artisan Services
                </p>
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;

              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                    item.label === "Dashboard"
                      ? "bg-blue-50 text-[#00366c]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-[#00366c]"
                  }`}
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-slate-950/40"
            onClick={() => setDrawerOpen(false)}
          />

          <aside className="relative h-full w-72 bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <span className="text-lg font-extrabold text-[#00366c]">
                Domy<span className="text-[#D4A017]">Heritage</span>
              </span>

              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4">
              <div className="mb-5 rounded-2xl bg-[#00366c] p-4 text-white">
                <div className="flex items-center gap-3">
                  {profile?.avatar ? (
                    <img
                      src={profile.avatar}
                      alt={`${profile.first_name} ${profile.last_name}`}
                      className="h-11 w-11 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 font-bold">
                      {getInitials(profile)}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {profile
                        ? `${profile.first_name} ${profile.last_name}`
                        : "Artisan Services"}
                    </p>

                    <p className="text-xs text-blue-100">
                      {profile?.role ?? "Vendor"}
                    </p>
                  </div>
                </div>
              </div>

              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.label}
                      to={item.to}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium ${
                        item.label === "Dashboard"
                          ? "bg-blue-50 text-[#00366c]"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Icon size={19} />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Open menu"
              >
                <Menu size={22} />
              </button>

              <div className="hidden w-64 items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 md:flex">
                <Search
                  size={17}
                  className="text-slate-400"
                />

                <input
                  type="text"
                  placeholder="Search..."
                  className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <div className="relative">
                <button
                  type="button"
                  onClick={() =>
                    setNotificationsOpen(
                      (value) => !value,
                    )
                  }
                  className="relative rounded-xl p-2.5 text-slate-600 hover:bg-slate-100"
                  aria-label="Notifications"
                >
                  <Bell size={20} />

                  {unreadNotifications > 0 && (
                    <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                      {unreadNotifications > 9
                        ? "9+"
                        : unreadNotifications}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 top-12 z-50 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                      <div>
                        <p className="font-semibold text-slate-900">
                          Notifications
                        </p>

                        <p className="text-xs text-slate-500">
                          {unreadNotifications} unread
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          void markAllNotificationsRead()
                        }
                        className="text-xs font-semibold text-[#00366c] hover:underline"
                      >
                        Mark all read
                      </button>
                    </div>

                    <div className="max-h-80 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-sm text-slate-500">
                          No notifications
                        </div>
                      ) : (
                        notifications.map(
                          (notification) => (
                            <button
                              key={notification.id}
                              type="button"
                              onClick={() =>
                                void markNotificationRead(
                                  notification.id,
                                )
                              }
                              className={`w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                                !notification.is_read
                                  ? "bg-blue-50/50"
                                  : ""
                              }`}
                            >
                              <div className="flex items-start gap-3">
                                <div className="mt-0.5 rounded-lg bg-blue-100 p-2 text-[#00366c]">
                                  <Bell size={15} />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-semibold text-slate-800">
                                    {notification.title}
                                  </p>

                                  <p className="mt-1 text-xs leading-5 text-slate-500">
                                    {notification.message}
                                  </p>

                                  <p className="mt-1 text-[11px] text-slate-400">
                                    {formatDate(
                                      notification.created_at,
                                    )}
                                  </p>
                                </div>

                                {!notification.is_read && (
                                  <span className="mt-1 h-2 w-2 rounded-full bg-blue-600" />
                                )}
                              </div>
                            </button>
                          ),
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setModal("proof")}
                className="hidden items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b4d91] sm:flex"
              >
                <Camera size={17} />
                Submit Proof
              </button>

              <div className="hidden h-9 w-px bg-slate-200 sm:block" />

              <div className="flex items-center gap-2">
                {profile?.avatar ? (
                  <img
                    src={profile.avatar}
                    alt={`${profile.first_name} ${profile.last_name}`}
                    className="h-9 w-9 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00366c] text-xs font-bold text-white">
                    {getInitials(profile)}
                  </div>
                )}

                <div className="hidden sm:block">
                  <p className="max-w-32 truncate text-sm font-semibold text-slate-800">
                    {profile
                      ? `${profile.first_name} ${profile.last_name}`
                      : "Artisan Services"}
                  </p>

                  <p className="text-[11px] text-slate-500">
                    {profile?.role ?? "Vendor"}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:pb-8">
          <div className="mx-auto max-w-7xl">
            <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
                  <span>Vendor Portal</span>
                  <ChevronRight size={15} />
                  <span className="text-[#00366c]">
                    Dashboard
                  </span>
                </div>

                <h1 className="text-2xl font-bold tracking-tight text-[#00366c] sm:text-3xl">
                  Welcome back,{" "}
                  {profile?.first_name ||
                    "Artisan Services"}
                </h1>

                <p className="mt-2 text-sm text-slate-500">
                  Manage your service activity, payments
                  and support from one place.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModal("proof")}
                className="flex w-fit items-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white sm:hidden"
              >
                <Camera size={17} />
                Submit Proof
              </button>
            </div>

            <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                icon={<ClipboardList size={20} />}
                label="Active Orders"
                value="3"
                description="Current service assignments"
              />

              <MetricCard
                icon={<Wallet size={20} />}
                label="Transactions"
                value={
                  loadingTransactions
                    ? "..."
                    : String(transactions.length)
                }
                description="Recent account transactions"
              />

              <MetricCard
                icon={<ReceiptText size={20} />}
                label="Transaction Value"
                value={
                  loadingTransactions
                    ? "..."
                    : formatMoney(
                        totalTransactionValue,
                      )
                }
                description="Loaded from transaction history"
              />

              <MetricCard
                icon={<HelpCircle size={20} />}
                label="Open Support"
                value={
                  loadingSupport
                    ? "..."
                    : String(openSupportTickets)
                }
                description="Support tickets currently open"
              />
            </div>

            <div className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
              <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
                  <div>
                    <h2 className="font-bold text-[#00366c]">
                      Work Orders
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Current service assignments
                    </p>
                  </div>

                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#00366c]">
                    3 active
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {workOrders.map((order) => (
                    <div
                      key={order.id}
                      className="p-5 sm:px-6"
                    >
                      <div className="flex flex-col justify-between gap-4 sm:flex-row">
                        <div className="flex gap-4">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                            <Wrench size={20} />
                          </div>

                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-slate-900">
                                {order.title}
                              </p>

                              <span className="text-xs text-slate-400">
                                #{order.id}
                              </span>
                            </div>

                            <p className="mt-1 text-sm text-slate-500">
                              {order.property}
                            </p>

                            <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
                              <span className="flex items-center gap-1">
                                <MapPin size={13} />
                                {order.location}
                              </span>

                              <span className="flex items-center gap-1">
                                <Clock3 size={13} />
                                {order.eta}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                            {order.status}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setModal("proof")
                          }
                          className="flex items-center gap-2 rounded-lg bg-[#00366c] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0b4d91]"
                        >
                          <Camera size={14} />
                          Submit Proof
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            window.open(
                              `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                order.property,
                              )}`,
                              "_blank",
                              "noopener,noreferrer",
                            )
                          }
                          className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Navigation size={14} />
                          Open Navigation
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 px-5 py-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-bold text-[#00366c]">
                        Route Optimization
                      </h2>

                      <p className="mt-1 text-xs text-slate-500">
                        Current service route
                      </p>
                    </div>

                    <Truck
                      size={19}
                      className="text-[#00366c]"
                    />
                  </div>
                </div>

                <div className="relative h-64 overflow-hidden bg-slate-100">
                  <svg
                    viewBox="0 0 500 280"
                    className="h-full w-full"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M0 55 C90 20 130 115 210 75 S350 15 500 70"
                      fill="none"
                      stroke="#cbd5e1"
                      strokeWidth="42"
                    />

                    <path
                      d="M0 55 C90 20 130 115 210 75 S350 15 500 70"
                      fill="none"
                      stroke="white"
                      strokeWidth="3"
                      strokeDasharray="8 8"
                    />

                    <path
                      d="M55 260 C120 180 150 220 225 155 S360 125 465 20"
                      fill="none"
                      stroke="#cbd5e1"
                      strokeWidth="30"
                    />

                    <path
                      d="M55 260 C120 180 150 220 225 155 S360 125 465 20"
                      fill="none"
                      stroke="white"
                      strokeWidth="2"
                      strokeDasharray="7 7"
                    />

                    <circle
                      cx="115"
                      cy="84"
                      r="10"
                      fill="#00366c"
                    />

                    <circle
                      cx="115"
                      cy="84"
                      r="4"
                      fill="white"
                    />

                    <circle
                      cx="355"
                      cy="101"
                      r="10"
                      fill="#D4A017"
                    />

                    <circle
                      cx="355"
                      cy="101"
                      r="4"
                      fill="white"
                    />
                  </svg>

                  <div className="absolute left-5 top-5 rounded-xl bg-white/95 px-3 py-2 shadow-sm">
                    <p className="text-xs font-semibold text-[#00366c]">
                      Current Route
                    </p>

                    <p className="text-[11px] text-slate-500">
                      2 service locations
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 divide-x border-t border-slate-200">
                  <div className="p-4">
                    <p className="text-xs text-slate-500">
                      Stops
                    </p>

                    <p className="mt-1 text-lg font-bold text-[#00366c]">
                      2
                    </p>
                  </div>

                  <div className="p-4">
                    <p className="text-xs text-slate-500">
                      Next
                    </p>

                    <p className="mt-1 text-sm font-bold text-slate-800">
                      Floor 12
                    </p>
                  </div>
                </div>
              </section>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.35fr]">
              <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-bold text-[#00366c]">
                      Payout Account
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Account used for seller payouts
                    </p>
                  </div>

                  <WalletCards
                    size={21}
                    className="text-[#00366c]"
                  />
                </div>

                {bankDetails?.has_bank_account ? (
                  <div className="mt-5 rounded-xl bg-slate-50 p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#00366c] shadow-sm">
                        <Wallet size={19} />
                      </div>

                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">
                          {bankDetails.bank_name}
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                          {bankDetails.bank_account_number}
                        </p>

                        <p className="mt-1 text-xs text-slate-400">
                          {bankDetails.bank_account_name}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 rounded-xl border border-dashed border-slate-300 p-5 text-center">
                    <WalletCards
                      size={26}
                      className="mx-auto text-slate-400"
                    />

                    <p className="mt-2 text-sm font-semibold text-slate-700">
                      No payout account saved
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Add a verified Nigerian bank account
                      to receive payouts.
                    </p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setModal("bank")}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#00366c] px-4 py-3 text-sm font-semibold text-[#00366c] hover:bg-blue-50"
                >
                  <WalletCards size={17} />

                  {bankDetails?.has_bank_account
                    ? "Update Bank Account"
                    : "Add Bank Account"}
                </button>

                <div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-xs text-emerald-700">
                  <ShieldCheck size={15} />
                  Bank account verification is handled by
                  the backend.
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
                  <div>
                    <h2 className="font-bold text-[#00366c]">
                      Recent Transactions
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Latest transactions on your account
                    </p>
                  </div>

                  <ReceiptText
                    size={20}
                    className="text-[#00366c]"
                  />
                </div>

                {loadingTransactions ? (
                  <div className="px-6 py-10 text-center text-sm text-slate-500">
                    Loading transactions...
                  </div>
                ) : transactions.length === 0 ? (
                  <div className="px-6 py-10 text-center">
                    <ReceiptText
                      size={28}
                      className="mx-auto text-slate-300"
                    />

                    <p className="mt-2 text-sm font-medium text-slate-600">
                      No transactions found
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {transactions
                      .slice(0, 5)
                      .map((transaction) => (
                        <div
                          key={transaction.id}
                          className="flex items-center justify-between gap-4 px-5 py-4 sm:px-6"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                              <ReceiptText size={17} />
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-800">
                                {transaction.property
                                  ?.property_title ||
                                  titleCase(
                                    transaction.type,
                                  )}
                              </p>

                              <p className="mt-1 text-xs text-slate-400">
                                {transaction.reference} ·{" "}
                                {formatDate(
                                  transaction.created_at,
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 text-right">
                            <p className="text-sm font-bold text-slate-800">
                              {formatMoney(
                                transaction.amount,
                                transaction.currency,
                              )}
                            </p>

                            <div className="mt-1">
                              <StatusBadge
                                status={
                                  transaction.status
                                }
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </section>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_1fr]">
              <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
                  <div>
                    <h2 className="font-bold text-[#00366c]">
                      Assigned Tasks
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                      Current service reminders
                    </p>
                  </div>

                  <ClipboardList
                    size={20}
                    className="text-[#00366c]"
                  />
                </div>

                <div className="divide-y divide-slate-100">
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                    >
                      <div className="flex gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-600">
                          <Wrench size={17} />
                        </div>

                        <div>
                          <p className="text-sm font-semibold text-slate-800">
                            {task.title}
                          </p>

                          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                            <MapPin size={12} />
                            {task.location}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${
                          task.priority === "High"
                            ? "bg-red-50 text-red-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {task.priority}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
                  <h2 className="font-bold text-[#00366c]">
                    Vendor Overview
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Account information from your profile
                  </p>
                </div>

                <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                  <div className="p-5">
                    <p className="text-xs text-slate-500">
                      Work Orders
                    </p>

                    <p className="mt-2 text-xl font-bold text-[#00366c]">
                      3 Active
                    </p>
                  </div>

                  <div className="p-5">
                    <p className="text-xs text-slate-500">
                      Completed
                    </p>

                    <p className="mt-2 text-xl font-bold text-[#00366c]">
                      {completedTransactions.length}
                    </p>
                  </div>

                  <div className="p-5">
                    <p className="text-xs text-slate-500">
                      Verification
                    </p>

                    <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-emerald-600">
                      <CheckCircle2 size={17} />

                      {profile?.is_verified
                        ? "Verified"
                        : "Pending"}
                    </p>
                  </div>
                </div>
              </section>
            </div>

            <section className="mt-6 rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-col justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
                <div>
                  <h2 className="font-bold text-[#00366c]">
                    Vendor Support
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Create and monitor your support requests
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setModal("help")}
                  className="flex w-fit items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0b4d91]"
                >
                  <HelpCircle size={16} />
                  Create Support Ticket
                </button>
              </div>

              {loadingSupport ? (
                <div className="px-6 py-8 text-center text-sm text-slate-500">
                  Loading support tickets...
                </div>
              ) : supportTickets.length === 0 ? (
                <div className="px-6 py-8 text-center">
                  <HelpCircle
                    size={28}
                    className="mx-auto text-slate-300"
                  />

                  <p className="mt-2 text-sm font-medium text-slate-600">
                    No support tickets found
                  </p>
                </div>
              ) : (
                <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
                  {supportTickets
                    .slice(0, 3)
                    .map((ticket) => (
                      <div
                        key={ticket.id}
                        className="rounded-xl border border-slate-200 p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-semibold text-slate-800">
                            {ticket.issue_title}
                          </p>

                          <StatusBadge
                            status={ticket.status}
                          />
                        </div>

                        <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">
                          {ticket.issue_description}
                        </p>

                        <p className="mt-3 text-[11px] text-slate-400">
                          {formatDate(
                            ticket.created_at,
                          )}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </section>
          </div>
        </main>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white px-3 py-2 lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around">
          <Link
            to="/dashboard"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[#00366c]"
          >
            <Home size={19} />
            <span className="text-[10px] font-semibold">
              Home
            </span>
          </Link>

          <Link
            to="/property-search-filters"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-slate-500"
          >
            <Search size={19} />
            <span className="text-[10px] font-semibold">
              Explore
            </span>
          </Link>

          <Link
            to="/investor-portfolio"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-slate-500"
          >
            <WalletCards size={19} />
            <span className="text-[10px] font-semibold">
              Invest
            </span>
          </Link>

          <Link
            to="/wallet"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-slate-500"
          >
            <Wallet size={19} />
            <span className="text-[10px] font-semibold">
              Wallet
            </span>
          </Link>

          <Link
            to="/profile"
            className="flex flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-slate-500"
          >
            <User size={19} />
            <span className="text-[10px] font-semibold">
              Profile
            </span>
          </Link>
        </div>
      </nav>

      {modal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 sm:px-6">
              <div>
                <h2 className="font-bold text-[#00366c]">
                  {modal === "proof"
                    ? "Submit Proof"
                    : modal === "bank"
                      ? "Payout Bank Account"
                      : "Vendor Support"}
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  {modal === "proof"
                    ? "Upload an image or PDF file."
                    : modal === "bank"
                      ? "Add a Nigerian bank account for payouts."
                      : "Create a new support ticket."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>

            {modal === "proof" && (
              <div className="p-5 sm:p-6">
                {uploaded ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                      <CheckCircle2 size={25} />
                    </div>

                    <h3 className="mt-3 font-bold text-emerald-800">
                      File uploaded successfully
                    </h3>

                    <p className="mt-1 text-sm text-emerald-700">
                      The selected file was uploaded to
                      Cloudinary.
                    </p>

                    <button
                      type="button"
                      onClick={closeModal}
                      className="mt-5 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white"
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        fileInputRef.current?.click()
                      }
                      className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 px-5 py-10 text-center transition hover:border-[#00366c] hover:bg-blue-50/30"
                    >
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-[#00366c]">
                        <Camera size={22} />
                      </div>

                      <p className="mt-3 text-sm font-semibold text-slate-800">
                        {selectedFile
                          ? selectedFile.name
                          : "Choose proof file"}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Image or PDF · Maximum 5 MB
                      </p>
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      onChange={(event) =>
                        setSelectedFile(
                          event.target.files?.[0] ??
                            null,
                        )
                      }
                    />

                    <div className="mt-5 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                      This uploads the selected file using
                      the verified
                      <strong> POST /upload </strong>
                      endpoint. The supplied backend contract
                      does not expose a work-order-specific
                      proof association endpoint.
                    </div>

                    <button
                      type="button"
                      disabled={
                        !selectedFile || uploading
                      }
                      onClick={() =>
                        void handleProofUpload()
                      }
                      className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {uploading ? (
                        "Uploading..."
                      ) : (
                        <>
                          <ShieldCheck size={17} />
                          Upload & Verify
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            )}

            {modal === "bank" && (
              <form
                onSubmit={handleBankSubmit}
                className="p-5 sm:p-6"
              >
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="bank-name"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Bank
                    </label>

                    <select
                      id="bank-name"
                      value={bankName}
                      onChange={(event) =>
                        selectBank(event.target.value)
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-[#00366c]"
                    >
                      <option value="">
                        Select bank
                      </option>

                      {banks.map((bank) => (
                        <option
                          key={bank.code}
                          value={bank.name}
                        >
                          {bank.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="bank-code"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Bank Code
                    </label>

                    <input
                      id="bank-code"
                      value={bankCode}
                      readOnly
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none"
                      placeholder="Bank code"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="account-number"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Account Number
                    </label>

                    <input
                      id="account-number"
                      value={accountNumber}
                      onChange={(event) =>
                        setAccountNumber(
                          event.target.value
                            .replace(/\D/g, "")
                            .slice(0, 10),
                        )
                      }
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="0123456789"
                      className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[#00366c]"
                    />
                  </div>
                </div>

                <div className="mt-5 flex gap-3">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={savingBank}
                    className="flex-1 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {savingBank
                      ? "Saving..."
                      : "Save Account"}
                  </button>
                </div>
              </form>
            )}

            {modal === "help" && (
              <form
                onSubmit={handleSupportSubmit}
                className="p-5 sm:p-6"
              >
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="support-email"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Email
                    </label>

                    <input
                      id="support-email"
                      value={profile?.email ?? ""}
                      readOnly
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="support-title"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Issue Title
                    </label>

                    <input
                      id="support-title"
                      value={supportTitle}
                      onChange={(event) =>
                        setSupportTitle(
                          event.target.value,
                        )
                      }
                      placeholder="Describe the issue briefly"
                      className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[#00366c]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="support-description"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Issue Description
                    </label>

                    <textarea
                      id="support-description"
                      value={supportDescription}
                      onChange={(event) =>
                        setSupportDescription(
                          event.target.value,
                        )
                      }
                      rows={5}
                      placeholder="Explain what happened..."
                      className="w-full resize-none rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none focus:border-[#00366c]"
                    />
                  </div>
                </div>

                <div className="mt-5 flex gap-3">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={supportSubmitting}
                    className="flex-1 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {supportSubmitting
                      ? "Submitting..."
                      : "Create Ticket"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
