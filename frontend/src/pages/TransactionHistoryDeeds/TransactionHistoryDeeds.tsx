import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../services/api";
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  FileCheck2,
  FileText,
  Filter,
  Loader2,
  Menu,
  MoreVertical,
  Search,
  X,
} from "lucide-react";

type TransactionStatus =
  | "pending"
  | "in_escrow"
  | "completed"
  | "disputed"
  | "failed"
  | "refunded";

type TransactionType =
  | "property_purchase"
  | string;

type TransactionImage = {
  id?: string;
  url?: string;
  is_primary?: boolean;
};

type TransactionProperty = {
  id?: string;
  property_title?: string;
  city?: string;
  state?: string;
  price?: string | number;
  images?: TransactionImage[];
};

type TransactionEscrow = {
  id?: string;
  transaction_id?: string;
  status?: string;
  created_at?: string;
  released_at?: string | null;
};

type TransactionUser = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
};

type Transaction = {
  id: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: TransactionStatus;
  type?: TransactionType;
  user_id?: string;
  property_id?: string;
  created_at?: string;
  updated_at?: string;
  property?: TransactionProperty;
  escrow?: TransactionEscrow;
  user?: TransactionUser;
};

type TransactionHistoryResponse = {
  data?: Transaction[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
};

type TransactionStats = {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  failed?: number;
  total_amount_spent?: string | number;
};

type Document = {
  id: string;
  user_id?: string;
  property_id?: string;
  document_name?: string;
  document_type?: string;
  document_url?: string;
  qr_code?: string;
  is_verified?: boolean;
  created_at?: string;
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
    state?: string;
  };
};

type MyDocumentsResponse = {
  success?: boolean;
  data?: {
    data?: Document[];
    total?: number;
  };
};

type UserProfile = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
  role?: string;
  status?: string;
  is_verified?: boolean;
};

type Notification = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
};

type PaymentInitializationResponse = {
  message?: string;
  authorization_url?: string;
  access_code?: string;
  reference?: string;
};

type TransactionAction =
  | "download"
  | "receipt"
  | "pay"
  | "agreement";

const STATUS_OPTIONS: Array<{
  label: string;
  value: "" | TransactionStatus;
}> = [
  { label: "All", value: "" },
  { label: "Pending", value: "pending" },
  { label: "In Escrow", value: "in_escrow" },
  { label: "Completed", value: "completed" },
  { label: "Disputed", value: "disputed" },
  { label: "Failed", value: "failed" },
  { label: "Refunded", value: "refunded" },
];

const STATUS_LABELS: Record<TransactionStatus, string> = {
  pending: "Pending",
  in_escrow: "In Escrow",
  completed: "Completed",
  disputed: "Disputed",
  failed: "Failed",
  refunded: "Refunded",
};

const STATUS_STYLES: Record<TransactionStatus, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  in_escrow: "bg-blue-50 text-blue-700 border-blue-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  disputed: "bg-orange-50 text-orange-700 border-orange-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  refunded: "bg-slate-100 text-slate-700 border-slate-200",
};

const formatMoney = (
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
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numericAmount);
  } catch {
    return `${currency} ${numericAmount.toLocaleString("en-NG", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
};

const formatDate = (value?: string) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const getPrimaryImage = (transaction: Transaction) => {
  const images = transaction.property?.images ?? [];

  return (
    images.find((image) => image.is_primary)?.url ||
    images[0]?.url ||
    ""
  );
};

const getTransactionTitle = (transaction: Transaction) => {
  if (transaction.property?.property_title) {
    return transaction.property.property_title;
  }

  if (transaction.type === "property_purchase") {
    return "Property Purchase";
  }

  return "Transaction";
};

const getTransactionLocation = (transaction: Transaction) => {
  const city = transaction.property?.city;
  const state = transaction.property?.state;

  if (city && state) return `${city}, ${state}`;
  return city || state || "DomyHeritage";
};

const getTransactionType = (transaction: Transaction) => {
  switch (transaction.type) {
    case "property_purchase":
      return "Property Purchase";
    default:
      return transaction.type
        ? transaction.type
            .replace(/_/g, " ")
            .replace(/\b\w/g, (letter) => letter.toUpperCase())
        : "Transaction";
  }
};

const getStatus = (
  transaction: Transaction,
): TransactionStatus => {
  if (
    transaction.status &&
    STATUS_LABELS[transaction.status]
  ) {
    return transaction.status;
  }

  return "pending";
};

const getStatusIcon = (status: TransactionStatus) => {
  switch (status) {
    case "completed":
      return <CheckCircle2 className="h-4 w-4" />;
    case "in_escrow":
      return <Clock3 className="h-4 w-4" />;
    case "failed":
      return <AlertCircle className="h-4 w-4" />;
    default:
      return <Clock3 className="h-4 w-4" />;
  }
};

export default function TransactionHistoryDeeds() {

  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "" | TransactionStatus
  >("");

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [stats, setStats] = useState<TransactionStats>({});
  const [documents, setDocuments] = useState<Document[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalTransactions, setTotalTransactions] = useState(0);

  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingNotifications, setLoadingNotifications] = useState(true);

  const [transactionError, setTransactionError] = useState("");
  const [statsError, setStatsError] = useState("");

  const [selectedTransaction, setSelectedTransaction] =
    useState<Transaction | null>(null);

  const [loadingTransactionId, setLoadingTransactionId] =
    useState<string | null>(null);

  const [loadingAction, setLoadingAction] =
    useState<TransactionAction | null>(null);

  const [payingTransactionId, setPayingTransactionId] =
    useState<string | null>(null);

  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showToast = useCallback(
    (type: "success" | "error", message: string) => {
      setToast({ type, message });

      window.setTimeout(() => {
        setToast(null);
      }, 4000);
    },
    [],
  );

  useEffect(() => {
    document.title = "Transaction History & Deeds | DomyHeritage";

    const existing = document.querySelector(
      'link[data-domy-material-symbols="true"]',
    );

    if (!existing) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200";
      link.dataset.domyMaterialSymbols = "true";
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    const handleClick = () => {
      setMenuOpen(false);
      setNotificationOpen(false);
    };

    document.addEventListener("click", handleClick);

    return () => {
      document.removeEventListener("click", handleClick);
    };
  }, []);

  const fetchTransactions = useCallback(async () => {
    setLoadingTransactions(true);
    setTransactionError("");

    try {
      const params = new URLSearchParams();

      params.set("page", String(page));
      params.set("limit", String(limit));
      params.set("order", "desc");

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (statusFilter) {
        params.set("status", statusFilter);
      }

      const response = (await api(
        `/transaction/my-history?${params.toString()}`,
      )) as TransactionHistoryResponse;

      const data = Array.isArray(response?.data)
        ? response.data
        : [];

      setTransactions(data);

      setTotalTransactions(
        Number(response?.meta?.total ?? data.length),
      );

      setTotalPages(
        Math.max(
          1,
          Number(response?.meta?.total_pages ?? 1),
        ),
      );
    } catch (error) {
      console.error("Failed to fetch transaction history:", error);
      setTransactions([]);
      setTotalTransactions(0);
      setTotalPages(1);

      setTransactionError(
        error instanceof Error
          ? error.message
          : "Unable to load transaction history.",
      );
    } finally {
      setLoadingTransactions(false);
    }
  }, [limit, page, search, statusFilter]);

  const fetchStats = useCallback(async () => {
    setLoadingStats(true);
    setStatsError("");

    try {
      const response = (await api(
        "/transaction/stats/my-stat",
      )) as TransactionStats;

      setStats(response || {});
    } catch (error) {
      console.error("Failed to fetch transaction stats:", error);

      setStats({});
      setStatsError(
        error instanceof Error
          ? error.message
          : "Unable to load transaction statistics.",
      );
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const fetchDocuments = useCallback(async () => {
    setLoadingDocuments(true);

    try {
      const response = (await api(
        "/document-vault/my-documents",
      )) as MyDocumentsResponse;

      const data = response?.data?.data;

      setDocuments(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to fetch documents:", error);
      setDocuments([]);
    } finally {
      setLoadingDocuments(false);
    }
  }, []);

  const fetchProfile = useCallback(async () => {
    setLoadingProfile(true);

    try {
      const response = (await api(
        "/user/fetch-user",
      )) as {
        success?: boolean;
        data?: UserProfile;
      };

      setProfile(response?.data || null);
    } catch (error) {
      console.error("Failed to fetch user profile:", error);
      setProfile(null);
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    setLoadingNotifications(true);

    try {
      const response = (await api(
        "/notification/my-notifications",
      )) as Notification[];

      setNotifications(
        Array.isArray(response) ? response : [],
      );
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
      setNotifications([]);
    } finally {
      setLoadingNotifications(false);
    }
  }, []);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  useEffect(() => {
    fetchStats();
    fetchDocuments();
    fetchProfile();
    fetchNotifications();
  }, [
    fetchDocuments,
    fetchNotifications,
    fetchProfile,
    fetchStats,
  ]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  const unreadNotifications = useMemo(
    () =>
      notifications.filter(
        (notification) => !notification.is_read,
      ).length,
    [notifications],
  );

  const firstName = profile?.first_name || "";
  const lastName = profile?.last_name || "";

  const initials =
    `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() ||
    "U";

  const totalAmountSpent = formatMoney(
    stats.total_amount_spent,
    "NGN",
  );

  const pendingAmount = useMemo(() => {
    return transactions
      .filter((transaction) => {
        const status = getStatus(transaction);

        return (
          status === "pending" ||
          status === "in_escrow"
        );
      })
      .reduce(
        (total, transaction) =>
          total + Number(transaction.amount ?? 0),
        0,
      );
  }, [transactions]);

  const openTransactionDetails = async (
    transaction: Transaction,
  ) => {
    setLoadingTransactionId(transaction.id);

    try {
      const response = (await api(
        `/transaction/${transaction.id}`,
      )) as Transaction;

      setSelectedTransaction(response || transaction);
    } catch (error) {
      console.error(
        "Failed to fetch transaction details:",
        error,
      );

      setSelectedTransaction(transaction);

      showToast(
        "error",
        "Unable to load the latest transaction details.",
      );
    } finally {
      setLoadingTransactionId(null);
    }
  };

  const findDocumentForTransaction = (
    transaction: Transaction,
  ) => {
    if (!transaction.property_id) return undefined;

    return documents.find(
      (document) =>
        document.property_id === transaction.property_id &&
        (
          document.document_type === "title_deed" ||
          document.document_type === "deed" ||
          document.document_name
            ?.toLowerCase()
            .includes("deed")
        ),
    );
  };

  const openDocument = async (
    documentId: string,
  ) => {
    try {
      const response = (await api(
        `/document-vault/${documentId}`,
      )) as {
        success?: boolean;
        data?: Document;
      };

      const document = response?.data;

      if (!document?.document_url) {
        showToast(
          "error",
          "This document does not have a downloadable URL.",
        );
        return;
      }

      window.open(
        document.document_url,
        "_blank",
        "noopener,noreferrer",
      );
    } catch (error) {
      console.error("Failed to fetch document:", error);

      showToast(
        "error",
        "Unable to retrieve this document.",
      );
    }
  };

  const handleDownloadDeed = async (
    transaction: Transaction,
  ) => {
    setLoadingAction("download");

    try {
      let document = findDocumentForTransaction(transaction);

      if (!document && transaction.property_id) {
        const response = (await api(
          `/document-vault/property/${transaction.property_id}`,
        )) as {
          success?: boolean;
          data?: {
            property_id?: string;
            property_title?: string;
            data?: Document[];
            total?: number;
          };
        };

        const propertyDocuments =
          response?.data?.data ?? [];

        document =
          propertyDocuments.find(
            (item) =>
              item.document_type === "title_deed" ||
              item.document_type === "deed" ||
              item.document_name
                ?.toLowerCase()
                .includes("deed"),
          ) ||
          propertyDocuments[0];
      }

      if (!document?.id) {
        showToast(
          "error",
          "No deed document was found for this property.",
        );
        return;
      }

      await openDocument(document.id);
    } finally {
      setLoadingAction(null);
    }
  };

  const handlePayNow = async (
    transaction: Transaction,
  ) => {
    if (!transaction.property_id) {
      showToast(
        "error",
        "This transaction does not have a property ID.",
      );
      return;
    }

    const amount = Number(transaction.amount);

    if (!Number.isFinite(amount) || amount <= 0) {
      showToast(
        "error",
        "This transaction has an invalid payment amount.",
      );
      return;
    }

    setPayingTransactionId(transaction.id);

    try {
      const response =
        (await api("/payment/initialize-payment", {
          method: "POST",
          body: JSON.stringify({
            amount,
            type:
              transaction.type || "property_purchase",
            property_id: transaction.property_id,
            currency: transaction.currency || "NGN",
            callback_url: `${window.location.origin}/payment/callback`,
          }),
        })) as PaymentInitializationResponse;

      if (!response?.authorization_url) {
        throw new Error(
          "Payment initialization did not return an authorization URL.",
        );
      }

      window.location.href =
        response.authorization_url;
    } catch (error) {
      console.error(
        "Failed to initialize payment:",
        error,
      );

      showToast(
        "error",
        error instanceof Error
          ? error.message
          : "Unable to initialize payment.",
      );
    } finally {
      setPayingTransactionId(null);
    }
  };

  const handleNotificationRead = async (
    notification: Notification,
  ) => {
    if (notification.is_read) return;

    try {
      await api(
        `/notification/${notification.id}/read`,
        {
          method: "PATCH",
        },
      );

      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, is_read: true }
            : item,
        ),
      );
    } catch (error) {
      console.error(
        "Failed to mark notification as read:",
        error,
      );
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await api("/notification/read-all", {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((item) => ({
          ...item,
          is_read: true,
        })),
      );

      showToast(
        "success",
        "All notifications marked as read.",
      );
    } catch (error) {
      console.error(
        "Failed to mark all notifications as read:",
        error,
      );

      showToast(
        "error",
        "Unable to mark all notifications as read.",
      );
    }
  };

  const handlePageChange = (nextPage: number) => {
    if (
      nextPage < 1 ||
      nextPage > totalPages ||
      nextPage === page
    ) {
      return;
    }

    setPage(nextPage);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const pages: number[] = [];

    if (totalPages <= 5) {
      for (let index = 1; index <= totalPages; index += 1) {
        pages.push(index);
      }
    } else if (page <= 3) {
      pages.push(1, 2, 3, 4, 5);
    } else if (page >= totalPages - 2) {
      pages.push(
        totalPages - 4,
        totalPages - 3,
        totalPages - 2,
        totalPages - 1,
        totalPages,
      );
    } else {
      pages.push(
        page - 2,
        page - 1,
        page,
        page + 1,
        page + 2,
      );
    }

    return (
      <div className="flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => handlePageChange(page - 1)}
          disabled={page === 1}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-[#00366c] hover:text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {pages.map((pageNumber) => (
          <button
            type="button"
            key={pageNumber}
            onClick={() =>
              handlePageChange(pageNumber)
            }
            className={`h-9 min-w-9 rounded-lg px-3 text-sm font-semibold transition ${
              pageNumber === page
                ? "bg-[#00366c] text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:border-[#00366c] hover:text-[#00366c]"
            }`}
          >
            {pageNumber}
          </button>
        ))}

        <button
          type="button"
          onClick={() => handlePageChange(page + 1)}
          disabled={page === totalPages}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-[#00366c] hover:text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      {toast && (
        <div className="fixed right-4 top-20 z-[100] w-[calc(100%-2rem)] max-w-sm">
          <div
            className={`flex items-start gap-3 rounded-xl border bg-white p-4 shadow-xl ${
              toast.type === "success"
                ? "border-emerald-200"
                : "border-red-200"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            )}

            <p className="flex-1 text-sm font-medium text-slate-700">
              {toast.message}
            </p>

            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-slate-400 hover:text-slate-700"
              aria-label="Close notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setMenuOpen((current) => !current);
              }}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <Link
              to="/dashboard"
              className="text-xl font-extrabold tracking-tight text-[#00366c]"
            >
              DomyHeritage
            </Link>
          </div>

          <nav className="hidden items-center gap-7 lg:flex">
            <Link
              to="/dashboard"
              className="text-sm font-medium text-slate-600 hover:text-[#00366c]"
            >
              Dashboard
            </Link>

            <Link
              to="/explore-properties"
              className="text-sm font-medium text-slate-600 hover:text-[#00366c]"
            >
              Explore
            </Link>

            <Link
              to="/transaction-history-deeds"
              className="text-sm font-semibold text-[#00366c]"
            >
              Transactions
            </Link>

            <Link
              to="/help"
              className="text-sm font-medium text-slate-600 hover:text-[#00366c]"
            >
              Help
            </Link>
          </nav>

          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setNotificationOpen(
                  (current) => !current,
                );
                setMenuOpen(false);
              }}
              className="relative flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />

              {unreadNotifications > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D4A017] px-1 text-[9px] font-bold text-white">
                  {unreadNotifications > 9
                    ? "9+"
                    : unreadNotifications}
                </span>
              )}
            </button>

            <Link
              to="/profile"
              className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#00366c] text-sm font-bold text-white"
            >
              {!loadingProfile && profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt={
                    `${firstName} ${lastName}`.trim() ||
                    "Profile"
                  }
                  className="h-full w-full object-cover"
                />
              ) : (
                initials
              )}
            </Link>

            {notificationOpen && (
              <div
                onClick={(event) =>
                  event.stopPropagation()
                }
                className="absolute right-0 top-12 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <div>
                    <p className="font-bold text-slate-900">
                      Notifications
                    </p>
                    <p className="text-xs text-slate-500">
                      {unreadNotifications} unread
                    </p>
                  </div>

                  {unreadNotifications > 0 && (
                    <button
                      type="button"
                      onClick={
                        handleMarkAllNotificationsRead
                      }
                      className="text-xs font-semibold text-[#00366c] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto">
                  {loadingNotifications ? (
                    <div className="flex items-center justify-center py-10">
                      <Loader2 className="h-5 w-5 animate-spin text-[#00366c]" />
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="px-5 py-10 text-center">
                      <Bell className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                      <p className="text-sm font-medium text-slate-600">
                        No notifications
                      </p>
                    </div>
                  ) : (
                    notifications.map(
                      (notification) => (
                        <button
                          type="button"
                          key={notification.id}
                          onClick={() =>
                            handleNotificationRead(
                              notification,
                            )
                          }
                          className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                            !notification.is_read
                              ? "bg-blue-50/50"
                              : "bg-white"
                          }`}
                        >
                          <div className="flex gap-3">
                            <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#D4A017]" />

                            <div>
                              <p className="text-sm font-semibold text-slate-800">
                                {notification.title ||
                                  "Notification"}
                              </p>
                              <p className="mt-1 text-xs leading-5 text-slate-500">
                                {notification.message ||
                                  ""}
                              </p>
                              {notification.created_at && (
                                <p className="mt-1 text-[11px] text-slate-400">
                                  {formatDate(
                                    notification.created_at,
                                  )}
                                </p>
                              )}
                            </div>
                          </div>
                        </button>
                      ),
                    )
                  )}
                </div>
              </div>
            )}

            {menuOpen && (
              <div
                onClick={(event) =>
                  event.stopPropagation()
                }
                className="absolute right-0 top-12 w-52 rounded-xl border border-slate-200 bg-white p-2 shadow-xl lg:hidden"
              >
                <Link
                  to="/dashboard"
                  className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  Dashboard
                </Link>
                <Link
                  to="/explore-properties"
                  className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  Explore
                </Link>
                <Link
                  to="/transaction-history-deeds"
                  className="block rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-[#00366c]"
                >
                  Transactions
                </Link>
                <Link
                  to="/help"
                  className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                >
                  Help
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-24 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.14em] text-[#D4A017]">
            Financial Records
          </p>

          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[#00366c] sm:text-4xl">
                Transaction History &amp; Deeds
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base">
                View your property transactions, payment
                history, verified documents, and official
                deeds in one place.
              </p>
            </div>

            <Link
              to="/help"
              className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00366c] shadow-sm transition hover:border-[#00366c]"
            >
              <FileText className="h-4 w-4" />
              Need help?
            </Link>
          </div>
        </div>

        <section className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Invoiced
            </p>

            {loadingStats ? (
              <div className="mt-3 h-8 w-36 animate-pulse rounded bg-slate-100" />
            ) : (
              <p className="mt-2 text-2xl font-extrabold text-[#00366c]">
                {totalAmountSpent}
              </p>
            )}

            <p className="mt-2 text-xs text-slate-500">
              Across your recorded transactions
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Transactions
            </p>

            {loadingStats ? (
              <div className="mt-3 h-8 w-20 animate-pulse rounded bg-slate-100" />
            ) : (
              <p className="mt-2 text-2xl font-extrabold text-[#00366c]">
                {stats.total_transactions ?? 0}
              </p>
            )}

            <p className="mt-2 text-xs text-slate-500">
              {stats.completed ?? 0} completed
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pending / Escrow
            </p>

            {loadingStats ? (
              <div className="mt-3 h-8 w-32 animate-pulse rounded bg-slate-100" />
            ) : (
              <p className="mt-2 text-2xl font-extrabold text-[#00366c]">
                {formatMoney(pendingAmount, "NGN")}
              </p>
            )}

            <p className="mt-2 text-xs text-slate-500">
              {(
                (stats.pending ?? 0) +
                (stats.in_escrow ?? 0)
              )}{" "}
              transactions pending
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-[#00366c] p-5 text-white shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-100">
              Portfolio Activity
            </p>

            {loadingStats ? (
              <div className="mt-3 h-8 w-24 animate-pulse rounded bg-white/20" />
            ) : (
              <p className="mt-2 text-2xl font-extrabold">
                {stats.in_escrow ?? 0}
              </p>
            )}

            <p className="mt-2 text-xs text-blue-100">
              Transactions currently in escrow
            </p>
          </div>
        </section>

        {statsError && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{statsError}</span>
          </div>
        )}

        <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

              <input
                value={search}
                onChange={(event) =>
                  setSearch(event.target.value)
                }
                placeholder="Search transactions..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#00366c] focus:bg-white focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  setFilterOpen((current) => !current)
                }
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-[#00366c] hover:text-[#00366c] sm:w-auto"
              >
                <Filter className="h-4 w-4" />
                Filter
                {statusFilter && (
                  <span className="rounded-full bg-[#00366c] px-2 py-0.5 text-[10px] text-white">
                    1
                  </span>
                )}
              </button>

              {filterOpen && (
                <div className="absolute right-0 top-13 z-30 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                  {STATUS_OPTIONS.map((option) => (
                    <button
                      type="button"
                      key={option.label}
                      onClick={() => {
                        setStatusFilter(option.value);
                        setFilterOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition ${
                        statusFilter === option.value
                          ? "bg-blue-50 font-semibold text-[#00366c]"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {option.label}

                      {statusFilter === option.value && (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-bold text-slate-900">
                Transaction History
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {totalTransactions} transaction
                {totalTransactions === 1 ? "" : "s"} found
              </p>
            </div>

            {statusFilter && (
              <button
                type="button"
                onClick={() => setStatusFilter("")}
                className="flex w-fit items-center gap-1.5 text-xs font-semibold text-[#00366c] hover:underline"
              >
                <X className="h-3.5 w-3.5" />
                Clear filter
              </button>
            )}
          </div>

          {loadingTransactions ? (
            <div className="space-y-4 p-5">
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="flex animate-pulse items-center gap-4 rounded-xl border border-slate-100 p-4"
                >
                  <div className="h-14 w-14 rounded-xl bg-slate-100" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-48 rounded bg-slate-100" />
                    <div className="h-3 w-32 rounded bg-slate-100" />
                  </div>
                  <div className="h-5 w-24 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : transactionError ? (
            <div className="px-6 py-16 text-center">
              <AlertCircle className="mx-auto h-10 w-10 text-red-400" />

              <h3 className="mt-4 font-bold text-slate-800">
                Unable to load transactions
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
                {transactionError}
              </p>

              <button
                type="button"
                onClick={fetchTransactions}
                className="mt-5 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
              >
                Try again
              </button>
            </div>
          ) : transactions.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <FileText className="mx-auto h-10 w-10 text-slate-300" />

              <h3 className="mt-4 font-bold text-slate-800">
                No transactions found
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
                {search || statusFilter
                  ? "Try changing your search or filter."
                  : "Your transaction history will appear here once you have recorded activity."}
              </p>

              {(search || statusFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("");
                  }}
                  className="mt-5 rounded-xl bg-[#00366c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0b4d91]"
                >
                  Clear search
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100">
                {transactions.map((transaction) => {
                  const status = getStatus(transaction);
                  const image = getPrimaryImage(transaction);
                  const isPaying =
                    payingTransactionId ===
                    transaction.id;

                  return (
                    <div
                      key={transaction.id}
                      className="group p-4 transition hover:bg-slate-50/70 sm:p-5"
                    >
                      <div className="flex flex-col gap-4 xl:flex-row xl:items-center">
                        <div className="flex min-w-0 flex-1 gap-4">
                          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-20 sm:w-20">
                            {image ? (
                              <img
                                src={image}
                                alt={
                                  getTransactionTitle(
                                    transaction,
                                  )
                                }
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center">
                                <FileText className="h-7 w-7 text-slate-300" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                                {getTransactionTitle(
                                  transaction,
                                )}
                              </h3>

                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-bold ${STATUS_STYLES[status]}`}
                              >
                                {getStatusIcon(status)}
                                {STATUS_LABELS[status]}
                              </span>
                            </div>

                            <p className="mt-1 text-xs text-slate-500">
                              {getTransactionLocation(
                                transaction,
                              )}
                            </p>

                            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                              <span>
                                {formatDate(
                                  transaction.created_at,
                                )}
                              </span>

                              <span>
                                {getTransactionType(
                                  transaction,
                                )}
                              </span>

                              {transaction.reference && (
                                <span className="font-medium text-slate-400">
                                  {transaction.reference}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center xl:justify-end">
                          <div className="text-left sm:text-right">
                            <p className="text-base font-extrabold text-[#00366c]">
                              {formatMoney(
                                transaction.amount,
                                transaction.currency ||
                                  "NGN",
                              )}
                            </p>

                            <p className="mt-1 text-[11px] text-slate-400">
                              {transaction.escrow?.status
                                ? `Escrow: ${transaction.escrow.status}`
                                : "Transaction"}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2">
                            {status === "pending" && (
                              <button
                                type="button"
                                onClick={() =>
                                  handlePayNow(
                                    transaction,
                                  )
                                }
                                disabled={isPaying}
                                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#00366c] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {isPaying ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  "Pay Now"
                                )}
                              </button>
                            )}

                            {transaction.type ===
                              "property_purchase" && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleDownloadDeed(
                                    transaction,
                                  )
                                }
                                disabled={
                                  loadingAction ===
                                  "download"
                                }
                                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#00366c] transition hover:border-[#00366c] disabled:opacity-50"
                              >
                                {loadingAction ===
                                "download" ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Download className="h-3.5 w-3.5" />
                                )}
                                Deed
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                openTransactionDetails(
                                  transaction,
                                )
                              }
                              disabled={
                                loadingTransactionId ===
                                transaction.id
                              }
                              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-[#00366c] hover:text-[#00366c] disabled:opacity-50"
                            >
                              {loadingTransactionId ===
                              transaction.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <MoreVertical className="h-3.5 w-3.5" />
                              )}
                              Details
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-slate-100 px-5 py-5">
                {renderPagination()}
              </div>
            </>
          )}
        </section>

        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                <FileCheck2 className="h-5 w-5" />
              </div>

              <div>
                <h2 className="font-bold text-slate-900">
                  Official Deeds &amp; Documents
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {loadingDocuments
                    ? "Loading your document vault..."
                    : `${documents.length} document${
                        documents.length === 1
                          ? ""
                          : "s"
                      } available in your vault.`}
                </p>
              </div>
            </div>

            <Link
              to="/digital-wallet-assets"
              className="inline-flex w-fit items-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              <FileCheck2 className="h-4 w-4" />
              Open Document Vault
            </Link>
          </div>

          {!loadingDocuments &&
            documents.length > 0 && (
              <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {documents.slice(0, 3).map((document) => (
                  <button
                    type="button"
                    key={document.id}
                    onClick={() =>
                      openDocument(document.id)
                    }
                    className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-[#00366c] hover:bg-blue-50/40"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[#00366c]">
                      <FileText className="h-5 w-5" />
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {document.document_name ||
                          "Document"}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {document.is_verified
                          ? "Verified"
                          : "Verification pending"}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
        </section>

        <footer className="mt-12 border-t border-slate-200 pt-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Link
                to="/dashboard"
                className="text-lg font-extrabold text-[#00366c]"
              >
                DomyHeritage
              </Link>

              <p className="mt-3 max-w-xs text-sm leading-6 text-slate-500">
                Your secure platform for property ownership,
                investment, transactions, and digital
                property records.
              </p>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Investment
              </h3>

              <div className="mt-3 space-y-2">
                <Link
                  to="/investment"
                  className="block text-sm text-slate-500 hover:text-[#00366c]"
                >
                  Direct Ownership
                </Link>

                <Link
                  to="/investment"
                  className="block text-sm text-slate-500 hover:text-[#00366c]"
                >
                  Secondary Market
                </Link>

                <Link
                  to="/digital-wallet-treasury"
                  className="block text-sm text-slate-500 hover:text-[#00366c]"
                >
                  Yield Reports
                </Link>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Support
              </h3>

              <div className="mt-3 space-y-2">
                <Link
                  to="/help"
                  className="block text-sm text-slate-500 hover:text-[#00366c]"
                >
                  Help Center
                </Link>

                <Link
                  to="/messages"
                  className="block text-sm text-slate-500 hover:text-[#00366c]"
                >
                  Contact Manager
                </Link>

                <Link
                  to="/help"
                  className="block text-sm text-slate-500 hover:text-[#00366c]"
                >
                  FAQ
                </Link>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Legal &amp; Security
              </h3>

              <div className="mt-3 space-y-2">
                <Link
                  to="/security"
                  className="block text-sm text-slate-500 hover:text-[#00366c]"
                >
                  Privacy Policy
                </Link>

                <Link
                  to="/security"
                  className="block text-sm text-slate-500 hover:text-[#00366c]"
                >
                  Terms of Service
                </Link>

                <Link
                  to="/digital-wallet-assets"
                  className="block text-sm text-slate-500 hover:text-[#00366c]"
                >
                  Deed Verification
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-100 pt-5 text-center text-xs text-slate-400">
            © {new Date().getFullYear()} DomyHeritage. All
            rights reserved.
          </div>
        </footer>
      </main>

      {selectedTransaction && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setSelectedTransaction(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            onClick={(event) =>
              event.stopPropagation()
            }
          >
            <div className="sticky top-0 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#D4A017]">
                  Transaction Details
                </p>

                <h2 className="mt-1 text-lg font-extrabold text-[#00366c]">
                  {getTransactionTitle(
                    selectedTransaction,
                  )}
                </h2>
              </div>

              <button
                type="button"
                onClick={() =>
                  setSelectedTransaction(null)
                }
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">
                    Amount
                  </p>
                  <p className="mt-1 text-lg font-extrabold text-[#00366c]">
                    {formatMoney(
                      selectedTransaction.amount,
                      selectedTransaction.currency ||
                        "NGN",
                    )}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-500">
                    Status
                  </p>

                  <span
                    className={`mt-2 inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${
                      STATUS_STYLES[
                        getStatus(selectedTransaction)
                      ]
                    }`}
                  >
                    {getStatusIcon(
                      getStatus(selectedTransaction),
                    )}
                    {
                      STATUS_LABELS[
                        getStatus(selectedTransaction)
                      ]
                    }
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200">
                <div className="grid gap-px bg-slate-200 sm:grid-cols-2">
                  <div className="bg-white p-4">
                    <p className="text-xs text-slate-400">
                      Transaction ID
                    </p>
                    <p className="mt-1 break-all text-sm font-semibold text-slate-700">
                      {selectedTransaction.id}
                    </p>
                  </div>

                  <div className="bg-white p-4">
                    <p className="text-xs text-slate-400">
                      Reference
                    </p>
                    <p className="mt-1 break-all text-sm font-semibold text-slate-700">
                      {selectedTransaction.reference ||
                        "—"}
                    </p>
                  </div>

                  <div className="bg-white p-4">
                    <p className="text-xs text-slate-400">
                      Transaction Type
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {getTransactionType(
                        selectedTransaction,
                      )}
                    </p>
                  </div>

                  <div className="bg-white p-4">
                    <p className="text-xs text-slate-400">
                      Date
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">
                      {formatDate(
                        selectedTransaction.created_at,
                      )}
                    </p>
                  </div>
                </div>
              </div>

              {selectedTransaction.property && (
                <div>
                  <h3 className="mb-3 text-sm font-bold text-slate-900">
                    Property
                  </h3>

                  <div className="rounded-xl border border-slate-200 p-4">
                    <p className="font-semibold text-slate-800">
                      {
                        selectedTransaction.property
                          .property_title
                      }
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      {getTransactionLocation(
                        selectedTransaction,
                      )}
                    </p>

                    {selectedTransaction.property
                      .price && (
                      <p className="mt-2 text-xs text-slate-400">
                        Listed value:{" "}
                        {formatMoney(
                          selectedTransaction.property
                            .price,
                          selectedTransaction.currency ||
                            "NGN",
                        )}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {selectedTransaction.escrow && (
                <div>
                  <h3 className="mb-3 text-sm font-bold text-slate-900">
                    Escrow
                  </h3>

                  <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm text-slate-600">
                        Escrow status
                      </span>

                      <span className="font-bold capitalize text-[#00366c]">
                        {selectedTransaction.escrow.status ||
                          "—"}
                      </span>
                    </div>

                    {selectedTransaction.escrow
                      .released_at && (
                      <p className="mt-2 text-xs text-slate-500">
                        Released:{" "}
                        {formatDate(
                          selectedTransaction.escrow
                            .released_at,
                        )}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                {getStatus(selectedTransaction) ===
                  "pending" && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTransaction(null);
                      handlePayNow(
                        selectedTransaction,
                      );
                    }}
                    disabled={
                      payingTransactionId ===
                      selectedTransaction.id
                    }
                    className="rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0b4d91] disabled:opacity-50"
                  >
                    {payingTransactionId ===
                    selectedTransaction.id
                      ? "Initializing..."
                      : "Pay Now"}
                  </button>
                )}

                {selectedTransaction.property_id && (
                  <button
                    type="button"
                    onClick={() =>
                      handleDownloadDeed(
                        selectedTransaction,
                      )
                    }
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-[#00366c] hover:border-[#00366c]"
                  >
                    <Download className="h-4 w-4" />
                    View Deed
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
