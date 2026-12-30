import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bell,
  Building2,
  Check,
  ChevronRight,
  Gavel,
  Info,
  Landmark,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import api from "../../services/api";

interface TransactionImage {
  id?: string;
  url?: string;
  is_primary?: boolean;
}

interface TransactionProperty {
  id: string;
  property_title?: string;
  city?: string;
  state?: string;
  price?: string;
  images?: TransactionImage[];
}

interface TransactionEscrow {
  id: string;
  transaction_id: string;
  status: string;
  created_at?: string;
  released_at?: string | null;
}

interface TransactionUser {
  id: string;
  first_name?: string;
  last_name?: string;
  email?: string;
}

interface Transaction {
  id: string;
  reference?: string;
  amount?: string;
  currency?: string;
  status?: string;
  type?: string;
  property_id?: string;
  created_at?: string;
  updated_at?: string;
  property?: TransactionProperty;
  escrow?: TransactionEscrow;
  user?: TransactionUser;
}

interface TransactionResponse extends Transaction {}

interface EscrowResponse {
  success?: boolean;
  data?: {
    id: string;
    transaction_id: string;
    status: string;
    released_at?: string | null;
    created_at?: string;
    transaction?: Transaction;
  };
}

interface UserProfile {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
}

interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
}

interface TransactionHistoryResponse {
  data?: Transaction[];
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
    total_pages?: number;
  };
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

const formatMoney = (
  amount: string | number | undefined,
  currency = "NGN",
) => {
  const value = Number(amount ?? 0);

  if (!Number.isFinite(value)) {
    return `${currency} 0`;
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
};

const formatDate = (value?: string | null) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatDateTime = (value?: string | null) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const getStatusLabel = (status?: string) => {
  switch (status) {
    case "in_escrow":
      return "Awaiting release";
    case "completed":
      return "Completed";
    case "disputed":
      return "Disputed";
    case "refunded":
      return "Refunded";
    case "failed":
      return "Failed";
    case "pending":
      return "Pending";
    case "held":
      return "Held in escrow";
    case "released":
      return "Released";
    default:
      return status?.replace(/_/g, " ") || "Unknown";
  }
};

const getStatusClass = (status?: string) => {
  switch (status) {
    case "completed":
    case "released":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "disputed":
      return "bg-red-50 text-red-700 border-red-200";
    case "refunded":
      return "bg-orange-50 text-orange-700 border-orange-200";
    default:
      return "bg-amber-50 text-amber-700 border-amber-200";
  }
};

export default function DisbursementSummaryImmersive() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [transaction, setTransaction] = useState<Transaction | null>(null);
  const [escrow, setEscrow] = useState<EscrowResponse["data"] | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [history, setHistory] = useState<Transaction[]>([]);
  const [stats, setStats] = useState<TransactionStats | null>(null);

  const [loading, setLoading] = useState(true);
  const [releasing, setReleasing] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [holding, setHolding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const transactionId = id;

  useEffect(() => {
    if (!transactionId) {
      setError("Transaction ID is missing.");
      setLoading(false);
      return;
    }

    let mounted = true;

    const loadPage = async () => {
      setLoading(true);
      setError(null);

      try {
        const [
          transactionResult,
          profileResult,
          notificationResult,
          historyResult,
          statsResult,
        ] = await Promise.all([
          api<TransactionResponse>(`/transaction/${transactionId}`),
          api<{ success?: boolean; data?: UserProfile }>(
            "/user/fetch-user",
          ),
          api<NotificationItem[]>("/notification/my-notifications"),
          api<TransactionHistoryResponse>(
            "/transaction/my-history?page=1&limit=10&order=desc",
          ),
          api<TransactionStats>("/transaction/stats/my-stat"),
        ]);

        if (!mounted) return;

        setTransaction(transactionResult);
        setProfile(profileResult.data ?? null);
        setNotifications(
          Array.isArray(notificationResult) ? notificationResult : [],
        );
        setHistory(historyResult.data ?? []);
        setStats(statsResult);

        if (transactionResult.escrow?.id) {
          try {
            const escrowResult = await api<EscrowResponse>(
              `/escrow/${transactionResult.id}`,
            );

            if (mounted) {
              setEscrow(escrowResult.data ?? transactionResult.escrow);
            }
          } catch {
            if (mounted) {
              setEscrow(transactionResult.escrow ?? null);
            }
          }
        }
      } catch (requestError) {
        if (!mounted) return;

        const message =
          requestError instanceof Error
            ? requestError.message
            : "Unable to load the disbursement.";

        setError(message);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void loadPage();

    return () => {
      mounted = false;
    };
  }, [transactionId]);

  useEffect(() => {
    if (!toast) return;

    const timeout = window.setTimeout(() => setToast(null), 4500);

    return () => window.clearTimeout(timeout);
  }, [toast]);

  const property = transaction?.property;
  const propertyImage = property?.images?.find((image) => image.is_primary)
    ?.url ?? property?.images?.[0]?.url;

  const displayEscrow = escrow ?? transaction?.escrow;

  const currency = transaction?.currency || "NGN";

  const isReleased =
    transaction?.status === "completed" ||
    displayEscrow?.status === "released" ||
    Boolean(displayEscrow?.released_at);

  const canRelease =
    Boolean(displayEscrow?.id) &&
    !isReleased &&
    transaction?.status !== "refunded" &&
    transaction?.status !== "failed";

  const userName = useMemo(() => {
    if (!profile) return "Account";

    const fullName = `${profile.first_name ?? ""} ${
      profile.last_name ?? ""
    }`.trim();

    return fullName || profile.email || "Account";
  }, [profile]);

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const markNotificationRead = async (notificationId: string) => {
    try {
      await api(`/notification/${notificationId}/read`, {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? { ...notification, is_read: true }
            : notification,
        ),
      );
    } catch (requestError) {
      setToast(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update notification.",
      );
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
    } catch (requestError) {
      setToast(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update notifications.",
      );
    }
  };

  const releaseEscrow = async () => {
    if (!displayEscrow?.id || !canRelease || releasing) return;

    setReleasing(true);
    setError(null);

    try {
      const response = await api<{
        success?: boolean;
        data?: {
          message?: string;
          payout_reference?: string;
        };
      }>(`/escrow/release/${displayEscrow.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          reason: "Buyer confirmed property receipt",
        }),
      });

      const refreshedTransaction = await api<TransactionResponse>(
        `/transaction/${transactionId}`,
      );

      setTransaction(refreshedTransaction);

      if (refreshedTransaction.escrow?.id) {
        setEscrow(refreshedTransaction.escrow);
      }

      setHolding(false);

      setToast(
        response.data?.message ||
          "Escrow released. Funds have been transferred to the seller.",
      );
    } catch (requestError) {
      setToast(
        requestError instanceof Error
          ? requestError.message
          : "Unable to release escrow.",
      );
    } finally {
      setReleasing(false);
    }
  };

  const handleAuthorization = () => {
    if (isReleased) return;

    if (!displayEscrow?.id) {
      setToast("Escrow information is unavailable.");
      return;
    }

    if (!holding) {
      setHolding(true);
      setToast("Authorization confirmed. Release funds to complete the transaction.");
      return;
    }

    void releaseEscrow();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#00366c]/15 border-t-[#00366c]" />
          <p className="text-sm font-medium text-slate-600">
            Preparing for DomyHeritage
          </p>
        </div>
      </div>
    );
  }

  if (error || !transaction) {
    return (
      <div className="min-h-screen bg-[#f7f9fc] px-4 py-10">
        <div className="mx-auto max-w-2xl rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
            <Info size={28} />
          </div>

          <h1 className="text-xl font-bold text-slate-900">
            Unable to load transaction
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            {error || "The requested transaction could not be found."}
          </p>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b4d91]"
          >
            <ArrowLeft size={17} />
            Go Back
          </button>
        </div>
      </div>
    );
  }

  const timeline = [
    {
      title: "Transaction initiated",
      date: transaction.created_at,
      complete: true,
    },
    {
      title: "Funds secured in escrow",
      date: displayEscrow?.created_at,
      complete: ["held", "released"].includes(displayEscrow?.status ?? ""),
    },
    {
      title: "Buyer authorization",
      date: isReleased ? displayEscrow?.released_at : undefined,
      complete: isReleased || holding,
    },
    {
      title: "Funds disbursed",
      date: displayEscrow?.released_at,
      complete: isReleased,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-3"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c]">
              <Landmark className="text-white" size={19} />
            </div>

            <span className="hidden text-lg font-extrabold tracking-tight text-[#00366c] sm:block">
              DomyHeritage
            </span>
          </button>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotificationsOpen((current) => !current)}
                className="relative flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
              >
                <Bell size={20} />

                {unreadNotifications > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                    {unreadNotifications > 9 ? "9+" : unreadNotifications}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                      <p className="font-bold text-slate-900">
                        Notifications
                      </p>
                      <p className="text-xs text-slate-500">
                        {unreadNotifications} unread
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                    >
                      <X size={17} />
                    </button>
                  </div>

                  <div className="max-h-80 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-8 text-center text-sm text-slate-500">
                        No notifications.
                      </div>
                    ) : (
                      notifications.map((notification) => (
                        <button
                          key={notification.id}
                          type="button"
                          onClick={() =>
                            !notification.is_read &&
                            void markNotificationRead(notification.id)
                          }
                          className={`w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${
                            !notification.is_read ? "bg-blue-50/40" : ""
                          }`}
                        >
                          <div className="flex gap-3">
                            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#00366c]/10 text-[#00366c]">
                              <Bell size={15} />
                            </div>

                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-800">
                                {notification.title || "Notification"}
                              </p>
                              <p className="mt-0.5 text-xs leading-5 text-slate-500">
                                {notification.message || ""}
                              </p>
                              <p className="mt-1 text-[10px] text-slate-400">
                                {formatDateTime(notification.created_at)}
                              </p>
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>

                  {notifications.length > 0 && unreadNotifications > 0 && (
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsRead()}
                      className="w-full px-4 py-3 text-sm font-semibold text-[#00366c] hover:bg-slate-50"
                    >
                      Mark all as read
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate("/profile")}
              className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-slate-100"
            >
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt={userName}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#00366c]/10 text-[#00366c]">
                  <User size={18} />
                </div>
              )}

              <span className="hidden max-w-32 truncate text-sm font-semibold text-slate-700 md:block">
                {userName}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-6 pb-28 sm:px-6 lg:px-8 lg:py-8">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-[#00366c]"
        >
          <ArrowLeft size={17} />
          Transactions
        </button>

        <div className="mb-7">
          <div className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-400">
            <span>Transactions</span>
            <ChevronRight size={13} />
            <span>Funds Disbursement</span>
          </div>

          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#00366c]">
                {transaction.reference || transaction.id}
              </p>

              <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                Funds Disbursement
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
                Review the transaction, escrow protection and property details
                before authorizing the release of funds.
              </p>
            </div>

            <span
              className={`inline-flex w-fit items-center rounded-full border px-3 py-1.5 text-xs font-bold capitalize ${getStatusClass(
                transaction.status,
              )}`}
            >
              {getStatusLabel(transaction.status)}
            </span>
          </div>
        </div>

        <section className="grid gap-5 lg:grid-cols-[1.45fr_0.85fr]">
          <div className="space-y-5">
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-5 sm:px-7">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                      Transaction summary
                    </p>
                    <h2 className="mt-1 text-xl font-extrabold text-slate-950">
                      {formatMoney(transaction.amount, currency)}
                    </h2>
                  </div>

                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#00366c]/10 text-[#00366c]">
                    <Landmark size={23} />
                  </div>
                </div>
              </div>

              <div className="grid gap-px bg-slate-100 sm:grid-cols-2">
                <div className="bg-white p-5">
                  <p className="text-xs font-medium text-slate-400">
                    Transaction reference
                  </p>
                  <p className="mt-1 break-all text-sm font-bold text-slate-800">
                    {transaction.reference || transaction.id}
                  </p>
                </div>

                <div className="bg-white p-5">
                  <p className="text-xs font-medium text-slate-400">
                    Transaction type
                  </p>
                  <p className="mt-1 text-sm font-bold capitalize text-slate-800">
                    {(transaction.type || "property purchase").replace(
                      /_/g,
                      " ",
                    )}
                  </p>
                </div>

                <div className="bg-white p-5">
                  <p className="text-xs font-medium text-slate-400">
                    Created
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-800">
                    {formatDateTime(transaction.created_at)}
                  </p>
                </div>

                <div className="bg-white p-5">
                  <p className="text-xs font-medium text-slate-400">
                    Currency
                  </p>
                  <p className="mt-1 text-sm font-bold text-slate-800">
                    {currency}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                    Escrow protection
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold text-slate-950">
                    Funds Disbursement
                  </h2>
                </div>

                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <ShieldCheck size={22} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Escrow status</p>
                  <p className="mt-1 text-sm font-bold capitalize text-slate-800">
                    {getStatusLabel(displayEscrow?.status)}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Escrow created</p>
                  <p className="mt-1 text-sm font-bold text-slate-800">
                    {formatDate(displayEscrow?.created_at)}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Released</p>
                  <p className="mt-1 text-sm font-bold text-slate-800">
                    {formatDate(displayEscrow?.released_at)}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4">
                <Info className="mt-0.5 shrink-0 text-[#00366c]" size={18} />
                <p className="text-sm leading-6 text-slate-600">
                  Your funds remain protected in escrow until the authorized
                  release operation is completed.
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="mb-6">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                  Transaction timeline
                </p>
                <h2 className="mt-1 text-xl font-extrabold text-slate-950">
                  Disbursement progress
                </h2>
              </div>

              <div className="space-y-0">
                {timeline.map((item, index) => (
                  <div key={item.title} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
                          item.complete
                            ? "border-[#00366c] bg-[#00366c] text-white"
                            : "border-slate-200 bg-white text-slate-300"
                        }`}
                      >
                        {item.complete ? <Check size={17} /> : index + 1}
                      </div>

                      {index !== timeline.length - 1 && (
                        <div
                          className={`my-1 h-12 w-px ${
                            item.complete ? "bg-[#00366c]/30" : "bg-slate-200"
                          }`}
                        />
                      )}
                    </div>

                    <div className="pb-6">
                      <p className="text-sm font-bold text-slate-800">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {formatDateTime(item.date)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                    Connected asset
                  </p>
                  <h2 className="mt-1 text-xl font-extrabold text-slate-950">
                    {property?.property_title || "Property asset"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {[property?.city, property?.state]
                      .filter(Boolean)
                      .join(", ") || "Property location unavailable"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    property?.id && navigate(`/property/${property.id}`)
                  }
                  disabled={!property?.id}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-[#00366c] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  View Asset
                  <ChevronRight size={16} />
                </button>
              </div>

              {propertyImage ? (
                <img
                  src={propertyImage}
                  alt={property?.property_title || "Property"}
                  className="mt-5 h-48 w-full rounded-2xl object-cover"
                />
              ) : (
                <div className="mt-5 flex h-48 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Building2 size={40} />
                </div>
              )}

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Property ID</p>
                  <p className="mt-1 break-all text-xs font-bold text-slate-700">
                    {property?.id || transaction.property_id || "—"}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Property price</p>
                  <p className="mt-1 text-sm font-bold text-slate-700">
                    {formatMoney(property?.price, property?.price ? currency : currency)}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Location</p>
                  <p className="mt-1 text-sm font-bold text-slate-700">
                    {property?.city || "—"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <aside className="space-y-5">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                  <Gavel size={21} />
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                    Authorization
                  </p>
                  <h2 className="text-lg font-extrabold text-slate-950">
                    Release funds
                  </h2>
                </div>
              </div>

              {isReleased ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                  <div className="flex gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <Check size={18} />
                    </div>

                    <div>
                      <p className="font-bold text-emerald-800">
                        Funds released
                      </p>
                      <p className="mt-1 text-sm leading-5 text-emerald-700">
                        The escrow release has been completed and the payout
                        was initiated.
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-600">
                        Buyer authorization
                      </span>
                      <span className="text-xs font-bold text-[#00366c]">
                        {holding ? "Confirmed" : "Required"}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={!canRelease || releasing}
                      onClick={handleAuthorization}
                      className={`relative mt-4 h-14 w-full overflow-hidden rounded-full p-1 transition ${
                        holding
                          ? "bg-[#00366c]"
                          : "bg-slate-200 hover:bg-slate-300"
                      } disabled:cursor-not-allowed disabled:opacity-60`}
                    >
                      <span
                        className={`absolute inset-y-1 flex w-12 items-center justify-center rounded-full bg-white text-[#00366c] shadow-md transition-all ${
                          holding ? "right-1" : "left-1"
                        }`}
                      >
                        {releasing ? (
                          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#00366c]/20 border-t-[#00366c]" />
                        ) : holding ? (
                          <Check size={19} />
                        ) : (
                          <ChevronRight size={20} />
                        )}
                      </span>

                      <span className="px-12 text-sm font-bold text-slate-700">
                        {releasing
                          ? "Releasing funds..."
                          : holding
                            ? "Slide again to release funds"
                            : "Slide to authorize"}
                      </span>
                    </button>
                  </div>

                  <div className="mt-4 flex gap-3 text-xs leading-5 text-slate-500">
                    <ShieldCheck
                      size={17}
                      className="mt-0.5 shrink-0 text-[#00366c]"
                    />
                    <p>
                      By completing the release action, you confirm receipt of
                      the property and authorize the documented escrow release
                      operation.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                Transaction stats
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Total</p>
                  <p className="mt-1 text-xl font-extrabold text-slate-900">
                    {stats?.total_transactions ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Completed</p>
                  <p className="mt-1 text-xl font-extrabold text-emerald-600">
                    {stats?.completed ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">In escrow</p>
                  <p className="mt-1 text-xl font-extrabold text-amber-600">
                    {stats?.in_escrow ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">Disputed</p>
                  <p className="mt-1 text-xl font-extrabold text-red-600">
                    {stats?.disputed ?? 0}
                  </p>
                </div>
              </div>

              <div className="mt-3 rounded-2xl bg-[#00366c] p-4 text-white">
                <p className="text-xs text-white/70">Total amount spent</p>
                <p className="mt-1 text-xl font-extrabold">
                  {formatMoney(stats?.total_amount_spent, currency)}
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                    Ledger
                  </p>
                  <h2 className="mt-1 text-lg font-extrabold text-slate-950">
                    Transaction history
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setHistoryOpen((current) => !current)}
                  className="text-sm font-bold text-[#00366c]"
                >
                  {historyOpen ? "Hide" : "View"}
                </button>
              </div>

              {historyOpen && (
                <div className="mt-4 divide-y divide-slate-100">
                  {history.length === 0 ? (
                    <p className="py-5 text-sm text-slate-500">
                      No transaction history available.
                    </p>
                  ) : (
                    history.slice(0, 5).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(`/transactions/${item.id}`)}
                        className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-800">
                            {item.reference || item.id}
                          </p>
                          <p className="mt-1 text-xs text-slate-400">
                            {formatDate(item.created_at)}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          <p className="text-sm font-bold text-slate-800">
                            {formatMoney(item.amount, item.currency || currency)}
                          </p>
                          <p className="mt-1 text-[10px] font-semibold capitalize text-slate-400">
                            {getStatusLabel(item.status)}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => navigate("/transactions")}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-[#00366c] hover:bg-slate-50"
              >
                View Full Statement History
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="rounded-3xl bg-[#00366c] p-6 text-white shadow-sm">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                  <ShieldCheck size={20} />
                </div>

                <div>
                  <p className="font-bold">Protected transaction</p>
                  <p className="mt-1 text-sm leading-6 text-white/70">
                    Your transaction is connected to DomyHeritage escrow
                    protection and can only be released through the documented
                    escrow workflow.
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </section>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 py-2 backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 gap-1">
          {[
            ["Home", "/dashboard"],
            ["Explore", "/explore-properties"],
            ["Invest", "/investment"],
            ["Wallet", "/digital-wallet-assets"],
            ["Profile", "/profile"],
          ].map(([label, path]) => (
            <button
              key={path}
              type="button"
              onClick={() => navigate(path)}
              className={`flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-[10px] font-semibold ${
                label === "Wallet"
                  ? "text-[#00366c]"
                  : "text-slate-500 hover:bg-slate-50"
              }`}
            >
              {label === "Home" && <Landmark size={18} />}
              {label === "Explore" && <Building2 size={18} />}
              {label === "Invest" && <Gavel size={18} />}
              {label === "Wallet" && <Landmark size={18} />}
              {label === "Profile" && <User size={18} />}
              {label}
            </button>
          ))}
        </div>
      </nav>

      {toast && (
        <div className="fixed bottom-24 right-4 z-50 w-[min(420px,calc(100vw-32px))] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl lg:bottom-6">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#00366c]/10 text-[#00366c]">
              <Info size={18} />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900">
                Transaction update
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                {toast}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
