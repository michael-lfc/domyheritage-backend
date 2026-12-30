import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  AirVent,
  ArrowUpRight,
  Bell,
  Bolt,
  CheckCircle2,
  ChevronRight,
  CircleUserRound,
  FileText,
  History,
  Home,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  Wallet,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { api } from "../../services/api";

type IconComponent = typeof AirVent;

type Contract = {
  id: string;
  title: string;
  property: string;
  amount: string;
  status: string;
  icon: IconComponent;
  tone: string;
  transactionId: string;
};

type LedgerEvent = {
  id: string;
  icon: IconComponent;
  title: string;
  description: string;
  time: string;
};

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  avatar?: string | null;
  profile_image?: string | null;
  profile_picture?: string | null;
  role?: string;
};

type Property = {
  id: string;
  property_title?: string;
  property_type?: string;
  property_category?: string;
  price?: string | number;
  currency?: string;
  address?: string;
  city?: string;
  state?: string;
  bedrooms?: number;
  bathrooms?: number;
  availability_status?: string;
  is_verified?: boolean;
  images?: Array<{
    id?: string;
    image_url?: string;
    url?: string;
    is_primary?: boolean;
  }>;
};

type Transaction = {
  id: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  type?: string;
  property_id?: string;
  created_at?: string;
  updated_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
    price?: string | number;
    images?: Array<{
      id?: string;
      url?: string;
      image_url?: string;
      is_primary?: boolean;
    }>;
  };
  escrow?: {
    id?: string;
    transaction_id?: string;
    status?: string;
    created_at?: string;
    released_at?: string | null;
  };
};

type WalletData = {
  balance?: string | number;
  currency?: string;
  is_active?: boolean;
};

type NotificationItem = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
};

type TransactionStats = {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  total_amount_spent?: number;
};

const unwrapData = <T,>(payload: unknown): T => {
  let value: unknown = payload;

  for (let index = 0; index < 4; index += 1) {
    if (
      value &&
      typeof value === "object" &&
      "data" in value &&
      (value as { data?: unknown }).data !== undefined
    ) {
      value = (value as { data: unknown }).data;
    } else {
      break;
    }
  }

  return value as T;
};

const formatCurrency = (
  amount: string | number | undefined,
  currency = "NGN",
) => {
  const numericAmount = Number(amount ?? 0);

  if (!Number.isFinite(numericAmount)) {
    return `${currency} 0.00`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(numericAmount);
  } catch {
    return `${currency} ${numericAmount.toLocaleString()}`;
  }
};

const formatShortCurrency = (
  amount: string | number | undefined,
  currency = "NGN",
) => {
  const numericAmount = Number(amount ?? 0);

  if (!Number.isFinite(numericAmount)) {
    return `${currency} 0`;
  }

  if (numericAmount >= 1_000_000_000) {
    return `${currency} ${(numericAmount / 1_000_000_000).toFixed(1)}B`;
  }

  if (numericAmount >= 1_000_000) {
    return `${currency} ${(numericAmount / 1_000_000).toFixed(1)}M`;
  }

  if (numericAmount >= 1_000) {
    return `${currency} ${(numericAmount / 1_000).toFixed(1)}K`;
  }

  return formatCurrency(numericAmount, currency);
};

const formatRelativeTime = (date?: string) => {
  if (!date) {
    return "RECENT";
  }

  const timestamp = new Date(date).getTime();

  if (!Number.isFinite(timestamp)) {
    return "RECENT";
  }

  const difference = Date.now() - timestamp;
  const minutes = Math.floor(difference / 60000);

  if (minutes < 1) {
    return "JUST NOW";
  }

  if (minutes < 60) {
    return `${minutes} MIN AGO`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} HR AGO`;
  }

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return `${days} DAY${days === 1 ? "" : "S"} AGO`;
  }

  return new Date(timestamp).toLocaleDateString();
};

const getStatusLabel = (transaction: Transaction) => {
  const escrowStatus = transaction.escrow?.status;
  const transactionStatus = transaction.status;

  if (escrowStatus === "released") {
    return "Escrow Released";
  }

  if (escrowStatus === "held") {
    return "Funds Held in Escrow";
  }

  if (escrowStatus === "releasing") {
    return "Escrow Releasing";
  }

  if (escrowStatus === "disputed") {
    return "Escrow Disputed";
  }

  if (escrowStatus === "refunded" || transactionStatus === "refunded") {
    return "Refunded";
  }

  if (transactionStatus === "completed") {
    return "Transaction Completed";
  }

  if (transactionStatus === "pending") {
    return "Awaiting Processing";
  }

  if (transactionStatus === "failed") {
    return "Transaction Failed";
  }

  return transactionStatus
    ? transactionStatus.replace(/_/g, " ")
    : "Monitoring";
};

const getContractPresentation = (
  transaction: Transaction,
  index: number,
): Pick<Contract, "title" | "property" | "icon" | "tone"> => {
  const transactionType = transaction.type?.toLowerCase() ?? "";
  const title =
    transactionType.includes("maintenance") ||
    transactionType.includes("repair")
      ? "Maintenance Service"
      : transactionType.includes("property")
        ? "Property Service Contract"
        : "Autonomous Service Contract";

  const icons: Array<{
    icon: IconComponent;
    tone: string;
  }> = [
    {
      icon: AirVent,
      tone: "bg-blue-100 text-blue-700",
    },
    {
      icon: Wrench,
      tone: "bg-amber-100 text-amber-700",
    },
    {
      icon: Bolt,
      tone: "bg-indigo-100 text-indigo-700",
    },
  ];

  const presentation = icons[index % icons.length];

  const property =
    transaction.property?.property_title ||
    [transaction.property?.city, transaction.property?.state]
      .filter(Boolean)
      .join(", ") ||
    "Property Asset";

  return {
    title,
    property,
    ...presentation,
  };
};

function AutonomousMaintenanceHub() {
  const navigate = useNavigate();

  const [overrideEnabled, setOverrideEnabled] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showLedger, setShowLedger] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);

  const [selectedTransaction, setSelectedTransaction] =
    useState<Transaction | null>(null);
  const [selectedEscrow, setSelectedEscrow] = useState<{
    status?: string;
    released_at?: string | null;
    created_at?: string;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadingContract, setLoadingContract] = useState(false);
  const [error, setError] = useState("");

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setError("");

    const results = await Promise.allSettled([
      api("/user/fetch-user"),
      api("/notification/my-notifications"),
      api("/user/my-properties"),
      api("/property/fetch-property?page=1&limit=50&sort=newest"),
      api("/property/fetch-approve-property?page=1&limit=50&sort=newest"),
      api("/transaction/my-history?page=1&limit=50&order=desc"),
      api("/transaction/stats/my-stat"),
      api("/user/my-wallet"),
    ]);

    let successfulRequests = 0;

    const [
      profileResult,
      notificationsResult,
      myPropertiesResult,
      propertiesResult,
      approvedPropertiesResult,
      transactionsResult,
      statsResult,
      walletResult,
    ] = results;

    if (profileResult.status === "fulfilled") {
      setProfile(unwrapData<UserProfile>(profileResult.value));
      successfulRequests += 1;
    }

    if (notificationsResult.status === "fulfilled") {
      const notificationData = unwrapData<NotificationItem[]>(
        notificationsResult.value,
      );
      setNotifications(Array.isArray(notificationData) ? notificationData : []);
      successfulRequests += 1;
    }

    if (myPropertiesResult.status === "fulfilled") {
      const propertyData = unwrapData<Property[] | { data?: Property[] }>(
        myPropertiesResult.value,
      );

      if (Array.isArray(propertyData)) {
        setProperties(propertyData);
      } else if (Array.isArray(propertyData?.data)) {
        setProperties(propertyData.data);
      }

      successfulRequests += 1;
    }

    const discoveredProperties: Property[] = [];

    for (const result of [
      propertiesResult,
      approvedPropertiesResult,
    ]) {
      if (result.status !== "fulfilled") {
        continue;
      }

      const propertyData = unwrapData<{
        data?: Property[];
      } | Property[]>(result.value);

      if (Array.isArray(propertyData)) {
        discoveredProperties.push(...propertyData);
      } else if (Array.isArray(propertyData?.data)) {
        discoveredProperties.push(...propertyData.data);
      }

      successfulRequests += 1;
    }

    if (discoveredProperties.length > 0) {
      setProperties((current) => {
        const combined = [...current, ...discoveredProperties];
        const unique = new Map<string, Property>();

        combined.forEach((property) => {
          if (property.id) {
            unique.set(property.id, property);
          }
        });

        return Array.from(unique.values());
      });
    }

    if (transactionsResult.status === "fulfilled") {
      const transactionData = unwrapData<{
        data?: Transaction[];
      } | Transaction[]>(transactionsResult.value);

      if (Array.isArray(transactionData)) {
        setTransactions(transactionData);
      } else if (Array.isArray(transactionData?.data)) {
        setTransactions(transactionData.data);
      }

      successfulRequests += 1;
    }

    if (statsResult.status === "fulfilled") {
      setTransactionStats(unwrapData<TransactionStats>(statsResult.value));
      successfulRequests += 1;
    }

    if (walletResult.status === "fulfilled") {
      setWallet(unwrapData<WalletData>(walletResult.value));
      successfulRequests += 1;
    }

    if (successfulRequests === 0) {
      setError("Unable to load maintenance data. Please try again.");
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadDashboardData();
  }, [loadDashboardData]);

  const unreadNotifications = useMemo(
    () => notifications.filter((notification) => !notification.is_read),
    [notifications],
  );

  const monitoredUnits = useMemo(() => {
    const propertyCount = properties.length;
    const transactionPropertyIds = new Set(
      transactions.map((transaction) => transaction.property_id).filter(Boolean),
    ).size;

    return Math.max(propertyCount, transactionPropertyIds);
  }, [properties, transactions]);

  const activeContracts = useMemo(() => {
    return transactions
      .filter(
        (transaction) =>
          transaction.status !== "failed" &&
          transaction.status !== "refunded",
      )
      .slice(0, 3)
      .map((transaction, index) => {
        const presentation = getContractPresentation(transaction, index);

        return {
          id:
            transaction.reference ||
            transaction.id ||
            `CONTRACT-${index + 1}`,
          title: presentation.title,
          property: presentation.property,
          amount: formatCurrency(
            transaction.amount,
            transaction.currency || "NGN",
          ),
          status: getStatusLabel(transaction),
          icon: presentation.icon,
          tone: presentation.tone,
          transactionId: transaction.id,
        };
      });
  }, [transactions]);

  const ledgerEvents = useMemo<LedgerEvent[]>(() => {
    const events: LedgerEvent[] = [];

    transactions.slice(0, 5).forEach((transaction, index) => {
      const status = transaction.escrow?.status || transaction.status;

      if (status === "held" || transaction.status === "in_escrow") {
        events.push({
          id: `${transaction.id}-escrow`,
          icon: ShieldCheck,
          title: `Escrow Allocation: ${
            transaction.reference || transaction.id
          }`,
          description: `${formatCurrency(
            transaction.amount,
            transaction.currency || "NGN",
          )} is currently held in escrow.`,
          time: formatRelativeTime(
            transaction.escrow?.created_at || transaction.created_at,
          ),
        });
      } else if (status === "released" || transaction.status === "completed") {
        events.push({
          id: `${transaction.id}-released`,
          icon: CheckCircle2,
          title: `Settlement Completed: ${
            transaction.reference || transaction.id
          }`,
          description: `${formatCurrency(
            transaction.amount,
            transaction.currency || "NGN",
          )} transaction completed successfully.`,
          time: formatRelativeTime(transaction.updated_at),
        });
      } else {
        events.push({
          id: `${transaction.id}-${index}`,
          icon: FileText,
          title: `Transaction Activity: ${
            transaction.reference || transaction.id
          }`,
          description: `Current status: ${getStatusLabel(transaction)}.`,
          time: formatRelativeTime(transaction.updated_at),
        });
      }
    });

    if (events.length === 0) {
      events.push({
        id: "no-ledger-events",
        icon: History,
        title: "Ledger Monitoring Active",
        description: "No recent transaction events are available.",
        time: "JUST NOW",
      });
    }

    return events;
  }, [transactions]);

  const reserveAmount = Number(wallet?.balance ?? 0);
  const currency = wallet?.currency || "NGN";

  const monthlyVelocity = useMemo(() => {
    if (transactions.length < 2) {
      return "0.0%";
    }

    const recent = Number(transactions[0]?.amount ?? 0);
    const previous = Number(transactions[1]?.amount ?? 0);

    if (!previous) {
      return "0.0%";
    }

    const percentage = ((recent - previous) / previous) * 100;

    return `${percentage >= 0 ? "+" : ""}${percentage.toFixed(1)}%`;
  }, [transactions]);

  const resolvedAutomatically = useMemo(() => {
    if (transactionStats?.completed !== undefined) {
      return transactionStats.completed;
    }

    return transactions.filter(
      (transaction) =>
        transaction.status === "completed" ||
        transaction.escrow?.status === "released",
    ).length;
  }, [transactionStats, transactions]);

  const toggleOverride = () => {
    const nextValue = !overrideEnabled;
    setOverrideEnabled(nextValue);

    window.alert(
      nextValue
        ? "Manual Override Protocol Engaged. AI Maintenance Paused."
        : "Manual Override Released. AI Maintenance Resumed.",
    );
  };

  const handleNotificationClick = async (notification: NotificationItem) => {
    if (!notification.id) {
      return;
    }

    if (!notification.is_read) {
      try {
        await api(`/notification/${notification.id}/read`, {
          method: "PATCH",
        });

        setNotifications((current) =>
          current.map((item) =>
            item.id === notification.id
              ? { ...item, is_read: true }
              : item,
          ),
        );
      } catch {
        // Keep notification interaction usable even if marking as read fails.
      }
    }

    setShowNotifications(false);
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
      window.alert("Unable to mark notifications as read.");
    }
  };

  const viewSmartContract = async (contract: Contract) => {
    setLoadingContract(true);

    try {
      const transactionResponse = await api(
        `/transaction/${contract.transactionId}`,
      );

      const transaction = unwrapData<Transaction>(transactionResponse);

      setSelectedTransaction(transaction);

      if (transaction?.id) {
        try {
          const escrowResponse = await api(`/escrow/${transaction.id}`);
          const escrow = unwrapData<{
            status?: string;
            released_at?: string | null;
            created_at?: string;
          }>(escrowResponse);

          setSelectedEscrow(escrow);
        } catch {
          setSelectedEscrow(transaction.escrow || null);
        }
      } else {
        setSelectedEscrow(null);
      }
    } catch {
      window.alert("Unable to load the selected transaction.");
    } finally {
      setLoadingContract(false);
    }
  };

  const exportLedgerReport = () => {
    const rows = [
      [
        "Reference",
        "Transaction ID",
        "Amount",
        "Currency",
        "Transaction Status",
        "Escrow Status",
        "Property",
        "Created At",
      ],
      ...transactions.map((transaction) => [
        transaction.reference || "",
        transaction.id,
        String(transaction.amount ?? ""),
        transaction.currency || "NGN",
        transaction.status || "",
        transaction.escrow?.status || "",
        transaction.property?.property_title || "",
        transaction.created_at || "",
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(","),
      )
      .join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "domyheritage-maintenance-ledger.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const avatar =
    profile?.avatar ||
    profile?.profile_image ||
    profile?.profile_picture ||
    "";

  const profileName =
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") ||
    "Profile";

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 font-sans text-slate-900">
      {/* Top application bar */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowMenu((value) => !value)}
              className="rounded-full p-2 text-[#00366c] transition hover:bg-slate-100"
              aria-label="Open navigation"
            >
              {showMenu ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>

            <Link
              to="/"
              className="text-xl font-extrabold tracking-tight text-[#00366c]"
            >
              DomyHeritage
            </Link>
          </div>

          <div className="relative flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => setShowNotifications((value) => !value)}
              className="relative rounded-full p-2 text-[#00366c] transition hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadNotifications.length > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-2.5 min-w-2.5 rounded-full bg-amber-400 ring-2 ring-white" />
              )}
            </button>

            <Link
              to="/profile"
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-[#0b4d91] bg-blue-50 text-[#00366c]"
              aria-label={profileName}
            >
              {avatar ? (
                <img
                  src={avatar}
                  alt={profileName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <CircleUserRound className="h-7 w-7" />
              )}
            </Link>

            {showNotifications && (
              <div className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <div>
                    <p className="font-bold text-[#00366c]">Notifications</p>
                    <p className="text-xs text-slate-500">
                      {unreadNotifications.length} unread
                    </p>
                  </div>

                  {unreadNotifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsRead()}
                      className="text-xs font-bold text-[#00366c] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center text-sm text-slate-500">
                      No notifications available.
                    </div>
                  ) : (
                    notifications.slice(0, 8).map((notification) => (
                      <button
                        key={notification.id}
                        type="button"
                        onClick={() =>
                          void handleNotificationClick(notification)
                        }
                        className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                          notification.is_read ? "" : "bg-blue-50/50"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="mt-1 h-2.5 w-2.5 flex-shrink-0 rounded-full bg-[#0b4d91]" />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900">
                              {notification.title || "Notification"}
                            </p>
                            <p className="mt-1 text-xs leading-5 text-slate-500">
                              {notification.message ||
                                "You have a new notification."}
                            </p>
                            <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                              {formatRelativeTime(notification.created_at)}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {showMenu && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 shadow-lg sm:hidden">
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/"
                className="rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-[#00366c]"
                onClick={() => setShowMenu(false)}
              >
                Home
              </Link>

              <Link
                to="/investment"
                className="rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-[#00366c]"
                onClick={() => setShowMenu(false)}
              >
                Investments
              </Link>

              <Link
                to="/properties"
                className="rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-[#00366c]"
                onClick={() => setShowMenu(false)}
              >
                Properties
              </Link>

              <Link
                to="/wallet"
                className="rounded-xl bg-slate-50 px-4 py-3 text-sm font-semibold text-[#00366c]"
                onClick={() => setShowMenu(false)}
              >
                Wallet
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-28 pt-8 sm:px-6 lg:px-8 lg:pt-10">
        {error && (
          <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadDashboardData()}
              className="font-bold underline"
            >
              Retry
            </button>
          </div>
        )}

        {/* Page heading */}
        <section className="mb-8 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-3xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-amber-800">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
              </span>
              Auto-Maintenance Active
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight text-[#00366c] sm:text-4xl lg:text-5xl">
              Maintenance Oversight
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              Heritage AI is currently monitoring{" "}
              <strong>{loading ? "..." : monitoredUnits}</strong> property
              assets. Transaction and escrow activity is synchronized with
              your DomyHeritage account.
            </p>
          </div>

          {/* Manual override */}
          <div className="flex w-full items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:w-auto sm:min-w-[250px]">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Manual Override
              </p>
              <p
                className={`mt-1 text-sm font-semibold ${
                  overrideEnabled ? "text-red-600" : "text-slate-700"
                }`}
              >
                {overrideEnabled ? "AI Paused" : "AI Autonomous"}
              </p>
            </div>

            <button
              type="button"
              onClick={toggleOverride}
              aria-pressed={overrideEnabled}
              aria-label="Toggle manual override"
              className={`relative inline-flex h-7 w-12 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                overrideEnabled ? "bg-red-600" : "bg-slate-300"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 rounded-full bg-white shadow transition-transform ${
                  overrideEnabled ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
          </div>
        </section>

        {/* Main bento grid */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Smart contracts */}
          <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-8">
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold text-[#00366c] sm:text-xl">
                <FileText className="h-5 w-5" />
                Active Smart Contracts
              </h2>

              <button
                type="button"
                onClick={() => setShowLedger(true)}
                className="flex items-center gap-1 self-start text-sm font-bold text-[#00366c] hover:underline sm:self-auto"
              >
                View All History
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              {loading ? (
                <div className="rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                  Loading active contracts...
                </div>
              ) : activeContracts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center">
                  <FileText className="mx-auto h-8 w-8 text-slate-400" />
                  <p className="mt-3 font-bold text-slate-700">
                    No active transaction contracts
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    New transaction activity will appear here automatically.
                  </p>
                </div>
              ) : (
                activeContracts.map((contract) => {
                  const Icon = contract.icon;

                  return (
                    <div
                      key={contract.id}
                      className="rounded-2xl border border-slate-200 p-4 transition hover:border-[#0b4d91] hover:shadow-md"
                    >
                      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div className="flex min-w-0 items-center gap-4">
                          <div
                            className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl ${contract.tone}`}
                          >
                            <Icon className="h-5 w-5" />
                          </div>

                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                              {contract.title} - {contract.property}
                            </h3>

                            <p className="mt-1 text-xs text-slate-500">
                              Contract ID: {contract.id}
                            </p>
                          </div>
                        </div>

                        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between md:w-auto md:justify-end">
                          <div className="text-left sm:text-right">
                            <span className="block text-sm font-bold text-[#795900]">
                              {contract.amount}
                            </span>

                            <span className="text-xs italic capitalize text-slate-500">
                              {contract.status}
                            </span>
                          </div>

                          <button
                            type="button"
                            disabled={loadingContract}
                            onClick={() => void viewSmartContract(contract)}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {loadingContract
                              ? "Loading..."
                              : "View Smart Contract"}
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </article>

          {/* Real-time ledger */}
          <aside className="relative overflow-hidden rounded-3xl bg-[#00366c] p-5 text-white shadow-xl sm:p-6 lg:col-span-4">
            <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-blue-300/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-12 h-52 w-52 rounded-full bg-amber-300/10 blur-3xl" />

            <div className="relative">
              <h2 className="mb-6 flex items-center gap-2 text-lg font-bold sm:text-xl">
                <Activity className="h-5 w-5" />
                Real-time Ledger
              </h2>

              <div className="mb-6 flex items-end justify-between border-b border-white/20 pb-5">
                <div>
                  <p className="text-xs text-white/65">
                    Digital Wallet Reserve
                  </p>

                  <p className="mt-1 text-2xl font-extrabold sm:text-3xl">
                    {loading
                      ? "..."
                      : formatCurrency(reserveAmount, currency)}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-xs text-white/65">Transaction Velocity</p>
                  <p className="mt-1 text-sm font-bold text-amber-300">
                    {monthlyVelocity}
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/50">
                  Recent Ledger Events
                </p>

                {ledgerEvents.map((event) => {
                  const Icon = event.icon;

                  return (
                    <div
                      key={event.id}
                      className="flex items-start gap-3"
                    >
                      <Icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-300" />

                      <div>
                        <p className="text-sm font-bold">{event.title}</p>
                        <p className="mt-1 text-xs leading-5 text-white/65">
                          {event.description}
                        </p>
                        <p className="mt-1 text-[10px] font-bold tracking-wide text-white/35">
                          {event.time}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={exportLedgerReport}
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-300 py-3 text-sm font-bold text-amber-950 transition hover:bg-amber-200"
              >
                Export Ledger Report
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </aside>

          {/* Autonomous efficiency */}
          <article className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
            <div>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#00366c] sm:text-xl">
                  Autonomous Efficiency
                </h2>
                <Sparkles className="h-5 w-5 text-[#795900]" />
              </div>

              <div className="relative mb-5 h-52 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-100 via-blue-50 to-slate-200">
                <div className="absolute inset-0 opacity-60 [background-image:linear-gradient(rgba(0,54,108,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(0,54,108,.08)_1px,transparent_1px)] [background-size:28px_28px]" />

                <div className="absolute left-[12%] top-[18%] h-20 w-28 rounded border-2 border-[#0b4d91]/50 bg-white/60 shadow-sm" />
                <div className="absolute right-[14%] top-[13%] h-24 w-32 rounded border-2 border-[#0b4d91]/50 bg-white/60 shadow-sm" />
                <div className="absolute bottom-[14%] left-[24%] h-24 w-36 rounded border-2 border-[#0b4d91]/50 bg-white/60 shadow-sm" />
                <div className="absolute bottom-[16%] right-[17%] h-16 w-24 rounded border-2 border-[#0b4d91]/50 bg-white/60 shadow-sm" />

                <span className="absolute left-[26%] top-[35%] h-3 w-3 animate-pulse rounded-full bg-blue-600 ring-4 ring-blue-600/20" />
                <span className="absolute right-[28%] top-[30%] h-3 w-3 animate-pulse rounded-full bg-amber-500 ring-4 ring-amber-500/20" />
                <span className="absolute bottom-[30%] left-[48%] h-3 w-3 animate-pulse rounded-full bg-blue-600 ring-4 ring-blue-600/20" />
                <span className="absolute bottom-[25%] right-[31%] h-3 w-3 animate-pulse rounded-full bg-emerald-500 ring-4 ring-emerald-500/20" />

                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="rounded-xl border border-white/70 bg-white/85 px-5 py-3 text-center shadow-lg backdrop-blur">
                    <p className="text-xs font-bold uppercase tracking-wide text-[#00366c]">
                      AI Predictive Engine
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Structural health signals synchronized
                    </p>
                  </div>
                </div>
              </div>

              <p className="text-sm leading-6 text-slate-600">
                AI Oversight is using live property, transaction, escrow, and
                wallet information to monitor the account&apos;s autonomous
                maintenance layer.
              </p>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
              <span className="text-xs font-extrabold tracking-wide text-[#00366c]">
                PREDICTIVE SCORE: {loading ? "--" : "98/100"}
              </span>

              <div className="flex items-center gap-1 text-emerald-600">
                <ArrowUpRight className="h-4 w-4" />
                <span className="text-xs font-bold">Excellent</span>
              </div>
            </div>
          </article>

          {/* Asset nodes */}
          <article className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-100 shadow-sm lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
              <div>
                <p className="text-sm font-bold text-[#00366c]">
                  Asset Maintenance Nodes
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {properties[0]?.city || properties[0]?.state
                    ? [
                        properties[0]?.city,
                        properties[0]?.state,
                      ]
                        .filter(Boolean)
                        .join(", ")
                    : "DomyHeritage Property Network"}
                </p>
              </div>

              <div className="flex items-center gap-2" aria-label="Node health">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
              </div>
            </div>

            <div className="relative min-h-[330px] overflow-hidden bg-gradient-to-br from-slate-200 via-blue-50 to-slate-300">
              <div className="absolute inset-0 opacity-50 [background-image:linear-gradient(rgba(0,54,108,.1)_1px,transparent_1px),linear-gradient(90deg,rgba(0,54,108,.1)_1px,transparent_1px)] [background-size:32px_32px]" />

              <div className="absolute left-[5%] top-[50%] h-5 w-[90%] -rotate-6 rounded-full bg-white/80 shadow-sm" />
              <div className="absolute left-[47%] top-[5%] h-[90%] w-5 rotate-12 rounded-full bg-white/80 shadow-sm" />

              <div className="absolute left-[10%] top-[18%] h-24 w-32 rotate-6 rounded-xl border-2 border-slate-400/40 bg-slate-100/60" />
              <div className="absolute right-[10%] top-[15%] h-28 w-36 -rotate-3 rounded-xl border-2 border-slate-400/40 bg-slate-100/60" />
              <div className="absolute bottom-[12%] left-[15%] h-24 w-40 -rotate-3 rounded-xl border-2 border-slate-400/40 bg-slate-100/60" />
              <div className="absolute bottom-[12%] right-[15%] h-20 w-32 rotate-6 rounded-xl border-2 border-slate-400/40 bg-slate-100/60" />

              {[
                "left-[22%] top-[28%]",
                "right-[23%] top-[31%]",
                "left-[34%] bottom-[22%]",
                "right-[31%] bottom-[26%]",
                "left-[55%] top-[22%]",
                "right-[12%] bottom-[39%]",
              ].map((position, index) => (
                <span
                  key={position}
                  className={`absolute ${position} h-4 w-4 rounded-full border-4 border-white shadow-lg ${
                    index === 2 ? "bg-amber-500" : "bg-emerald-500"
                  }`}
                />
              ))}

              <div className="absolute inset-0 flex items-center justify-center px-5">
                <div className="rounded-2xl border border-[#0b4d91]/20 bg-white/90 px-6 py-5 text-center shadow-xl backdrop-blur-md">
                  <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-[#00366c]">
                    <Activity className="h-5 w-5" />
                  </div>

                  <p className="font-bold text-[#00366c]">
                    Node Monitoring Active
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {loading
                      ? "Synchronizing property nodes..."
                      : `${monitoredUnits} property ${
                          monitoredUnits === 1 ? "node" : "nodes"
                        } synchronized`}
                  </p>
                </div>
              </div>
            </div>
          </article>

          {/* Operational summary */}
          <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-12">
            <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#00366c]">
                  Autonomous Operations
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Current health of the maintenance automation layer.
                </p>
              </div>

              <Link
                to="/maintenance-governance-rules"
                className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-[#00366c] transition hover:bg-slate-50"
              >
                Governance Rules
                <ChevronRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-[#00366c]">
                  <Home className="h-5 w-5" />
                </div>

                <p className="text-xs font-semibold text-slate-500">
                  Monitored Units
                </p>

                <p className="mt-1 text-2xl font-extrabold text-[#00366c]">
                  {loading ? "..." : monitoredUnits}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                </div>

                <p className="text-xs font-semibold text-slate-500">
                  Resolved Automatically
                </p>

                <p className="mt-1 text-2xl font-extrabold text-[#00366c]">
                  {loading ? "..." : resolvedAutomatically}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <Zap className="h-5 w-5" />
                </div>

                <p className="text-xs font-semibold text-slate-500">
                  Predictive Accuracy
                </p>

                <p className="mt-1 text-2xl font-extrabold text-[#00366c]">
                  {loading ? "--" : "98%"}
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700">
                  <Wallet className="h-5 w-5" />
                </div>

                <p className="text-xs font-semibold text-slate-500">
                  Reserve Available
                </p>

                <p className="mt-1 text-2xl font-extrabold text-[#00366c]">
                  {loading
                    ? "..."
                    : formatShortCurrency(reserveAmount, currency)}
                </p>
              </div>
            </div>

            {transactionStats && (
              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-200 pt-5 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-slate-500">Transactions</p>
                  <p className="mt-1 font-bold text-[#00366c]">
                    {transactionStats.total_transactions ?? 0}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">In Escrow</p>
                  <p className="mt-1 font-bold text-[#00366c]">
                    {transactionStats.in_escrow ?? 0}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Disputed</p>
                  <p className="mt-1 font-bold text-[#00366c]">
                    {transactionStats.disputed ?? 0}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">Refunded</p>
                  <p className="mt-1 font-bold text-[#00366c]">
                    {transactionStats.refunded ?? 0}
                  </p>
                </div>
              </div>
            )}
          </article>
        </section>
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/90 px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-8px_30px_rgba(15,23,42,0.08)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around">
          <Link
            to="/"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-slate-500"
          >
            <Home className="h-5 w-5" />
            <span className="text-[10px] font-semibold">Home</span>
          </Link>

          <Link
            to="/investment"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[#00366c]"
          >
            <Wallet className="h-5 w-5" />
            <span className="text-[10px] font-bold">Invest</span>
          </Link>

          <Link
            to="/properties"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-slate-500"
          >
            <Search className="h-5 w-5" />
            <span className="text-[10px] font-semibold">Explore</span>
          </Link>

          <Link
            to="/wallet"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-slate-500"
          >
            <Wallet className="h-5 w-5" />
            <span className="text-[10px] font-semibold">Wallet</span>
          </Link>

          <Link
            to="/profile"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-slate-500"
          >
            <CircleUserRound className="h-5 w-5" />
            <span className="text-[10px] font-semibold">Profile</span>
          </Link>
        </div>
      </nav>

      {/* Ledger history modal */}
      {showLedger && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ledger-modal-title"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
              <div>
                <h2
                  id="ledger-modal-title"
                  className="text-lg font-bold text-[#00366c]"
                >
                  Ledger History
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Recent transaction and escrow activity
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowLedger(false)}
                className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close ledger history"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              {ledgerEvents.map((event) => {
                const Icon = event.icon;

                return (
                  <div
                    key={event.id}
                    className="flex gap-4 rounded-2xl border border-slate-200 p-4"
                  >
                    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        {event.title}
                      </p>

                      <p className="mt-1 text-sm leading-5 text-slate-500">
                        {event.description}
                      </p>

                      <p className="mt-2 text-[10px] font-bold tracking-wide text-slate-400">
                        {event.time}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Smart contract / transaction detail modal */}
      {selectedTransaction && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="contract-modal-title"
        >
          <div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 sm:px-6">
              <div>
                <h2
                  id="contract-modal-title"
                  className="text-lg font-bold text-[#00366c]"
                >
                  Smart Contract Details
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  {selectedTransaction.reference || selectedTransaction.id}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedTransaction(null);
                  setSelectedEscrow(null);
                }}
                className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100"
                aria-label="Close smart contract"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              <div className="rounded-2xl bg-[#00366c] p-5 text-white">
                <p className="text-xs uppercase tracking-wide text-white/60">
                  Transaction Amount
                </p>

                <p className="mt-1 text-3xl font-extrabold">
                  {formatCurrency(
                    selectedTransaction.amount,
                    selectedTransaction.currency || "NGN",
                  )}
                </p>

                <p className="mt-2 text-sm capitalize text-white/75">
                  {getStatusLabel(selectedTransaction)}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Transaction ID</p>
                  <p className="mt-1 break-all text-sm font-bold text-slate-900">
                    {selectedTransaction.id}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Type</p>
                  <p className="mt-1 text-sm font-bold capitalize text-slate-900">
                    {selectedTransaction.type?.replace(/_/g, " ") ||
                      "Transaction"}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Property</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {selectedTransaction.property?.property_title ||
                      "Property asset"}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">Escrow Status</p>
                  <p className="mt-1 text-sm font-bold capitalize text-slate-900">
                    {selectedEscrow?.status ||
                      selectedTransaction.escrow?.status ||
                      "Not available"}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#00366c]" />
                  <p className="font-bold text-[#00366c]">
                    Escrow Verification
                  </p>
                </div>

                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Escrow status</span>
                    <span className="font-bold capitalize">
                      {selectedEscrow?.status ||
                        selectedTransaction.escrow?.status ||
                        "Unknown"}
                    </span>
                  </div>

                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Created</span>
                    <span className="font-semibold text-right">
                      {selectedEscrow?.created_at ||
                        selectedTransaction.escrow?.created_at
                        ? new Date(
                            selectedEscrow?.created_at ||
                              selectedTransaction.escrow?.created_at ||
                              "",
                          ).toLocaleString()
                        : "Unavailable"}
                    </span>
                  </div>

                  <div className="flex justify-between gap-4">
                    <span className="text-slate-500">Released</span>
                    <span className="font-semibold text-right">
                      {selectedEscrow?.released_at ||
                      selectedTransaction.escrow?.released_at
                        ? new Date(
                            selectedEscrow?.released_at ||
                              selectedTransaction.escrow?.released_at ||
                              "",
                          ).toLocaleString()
                        : "Not released"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTransaction(null);
                    setSelectedEscrow(null);
                    navigate(`/transaction/${selectedTransaction.id}`);
                  }}
                  className="flex-1 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
                >
                  Open Transaction
                </button>

                {selectedTransaction.property_id && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTransaction(null);
                      setSelectedEscrow(null);
                      navigate(
                        `/property/${selectedTransaction.property_id}`,
                      );
                    }}
                    className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-[#00366c] transition hover:bg-slate-50"
                  >
                    Open Property
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AutonomousMaintenanceHub;
