import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowRight,
  Banknote,
  Bell,
  CheckCircle2,
  ChevronRight,
  FileText,
  Landmark,
  Menu,
  Wallet,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../../services/api";

interface WalletData {
  id: string;
  user_id: string;
  balance: string;
  currency: string;
  is_active: boolean;
  created_at: string;
}

interface Transaction {
  id: string;
  reference: string;
  amount: string;
  currency: string;
  status:
    | "pending"
    | "in_escrow"
    | "completed"
    | "disputed"
    | "failed"
    | "refunded";
  type: string;
  user_id: string;
  property_id?: string;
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
}

interface TransactionStats {
  total_transactions: number;
  completed: number;
  pending: number;
  in_escrow: number;
  disputed: number;
  refunded: number;
  total_amount_spent: number;
}

interface Bank {
  name: string;
  code: string;
  slug: string;
}

interface BankDetails {
  has_bank_account: boolean;
  bank_name?: string;
  bank_account_number?: string;
  bank_account_name?: string;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  updated_at: string;
}

interface Notice {
  type: "success" | "error" | "info";
  message: string;
}

const currencySymbols: Record<string, string> = {
  USD: "$",
  NGN: "₦",
  GBP: "£",
  AED: "د.إ",
};

const isRecord = (
  value: unknown,
): value is Record<string, unknown> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value);

const unwrapData = <T,>(response: unknown): T | null => {
  if (response === null || response === undefined) {
    return null;
  }

  if (isRecord(response) && "data" in response) {
    return response.data as T;
  }

  return response as T;
};

const extractArray = <T,>(response: unknown): T[] => {
  if (Array.isArray(response)) {
    return response as T[];
  }

  if (isRecord(response)) {
    const data = response.data;

    if (Array.isArray(data)) {
      return data as T[];
    }

    if (isRecord(data)) {
      if (Array.isArray(data.data)) {
        return data.data as T[];
      }

      if (Array.isArray(data.items)) {
        return data.items as T[];
      }

      if (Array.isArray(data.results)) {
        return data.results as T[];
      }

      if (Array.isArray(data.notifications)) {
        return data.notifications as T[];
      }

      if (Array.isArray(data.banks)) {
        return data.banks as T[];
      }
    }

    if (Array.isArray(response.items)) {
      return response.items as T[];
    }

    if (Array.isArray(response.results)) {
      return response.results as T[];
    }

    if (Array.isArray(response.notifications)) {
      return response.notifications as T[];
    }

    if (Array.isArray(response.banks)) {
      return response.banks as T[];
    }
  }

  return [];
};

const normalizeTransaction = (
  value: unknown,
): Transaction | null => {
  if (!isRecord(value)) {
    return null;
  }

  const status = String(
    value.status ?? "pending",
  ).toLowerCase();

  const validStatuses: Transaction["status"][] = [
    "pending",
    "in_escrow",
    "completed",
    "disputed",
    "failed",
    "refunded",
  ];

  const normalizedStatus = validStatuses.includes(
    status as Transaction["status"],
  )
    ? (status as Transaction["status"])
    : "pending";

  const property = isRecord(value.property)
    ? {
        id: String(value.property.id ?? ""),
        property_title: String(
          value.property.property_title ??
            value.property.title ??
            "",
        ),
        city: String(value.property.city ?? ""),
        state: String(value.property.state ?? ""),
        price: String(value.property.price ?? ""),
        images: Array.isArray(
          value.property.images,
        )
          ? value.property.images
              .filter(isRecord)
              .map((image) => ({
                id: String(image.id ?? ""),
                url: String(image.url ?? ""),
                is_primary:
                  Boolean(image.is_primary),
              }))
          : [],
      }
    : undefined;

  return {
    id: String(value.id ?? ""),
    reference: String(
      value.reference ??
        value.transaction_reference ??
        value.ref ??
        "",
    ),
    amount: String(value.amount ?? "0"),
    currency: String(
      value.currency ?? "USD",
    ).toUpperCase(),
    status: normalizedStatus,
    type: String(
      value.type ??
        value.transaction_type ??
        "transaction",
    ),
    user_id: String(
      value.user_id ?? "",
    ),
    property_id:
      value.property_id !== undefined
        ? String(value.property_id)
        : undefined,
    created_at: String(
      value.created_at ??
        value.createdAt ??
        new Date().toISOString(),
    ),
    updated_at: String(
      value.updated_at ??
        value.updatedAt ??
        new Date().toISOString(),
    ),
    property,
  };
};

const normalizeTransactions = (
  response: unknown,
): Transaction[] =>
  extractArray<unknown>(response)
    .map(normalizeTransaction)
    .filter(
      (transaction): transaction is Transaction =>
        transaction !== null,
    );

const normalizeNotification = (
  value: unknown,
): Notification | null => {
  if (!isRecord(value)) {
    return null;
  }

  return {
    id: String(value.id ?? ""),
    title: String(
      value.title ??
        value.subject ??
        "Notification",
    ),
    message: String(
      value.message ??
        value.body ??
        "",
    ),
    type: String(
      value.type ?? "info",
    ),
    is_read:
      Boolean(
        value.is_read ??
          value.read ??
          false,
      ),
    created_at: String(
      value.created_at ??
        value.createdAt ??
        new Date().toISOString(),
    ),
    updated_at: String(
      value.updated_at ??
        value.updatedAt ??
        new Date().toISOString(),
    ),
  };
};

const normalizeNotifications = (
  response: unknown,
): Notification[] =>
  extractArray<unknown>(response)
    .map(normalizeNotification)
    .filter(
      (
        notification,
      ): notification is Notification =>
        notification !== null,
    );

const normalizeBank = (
  value: unknown,
): Bank | null => {
  if (!isRecord(value)) {
    return null;
  }

  return {
    name: String(
      value.name ??
        value.bank_name ??
        "",
    ),
    code: String(
      value.code ??
        value.bank_code ??
        "",
    ),
    slug: String(
      value.slug ??
        "",
    ),
  };
};

const normalizeBanks = (
  response: unknown,
): Bank[] =>
  extractArray<unknown>(response)
    .map(normalizeBank)
    .filter(
      (bank): bank is Bank =>
        bank !== null &&
        Boolean(bank.code),
    );

const normalizeWallet = (
  response: unknown,
): WalletData | null => {
  const data =
    unwrapData<unknown>(response);

  if (!isRecord(data)) {
    return null;
  }

  return {
    id: String(data.id ?? ""),
    user_id: String(
      data.user_id ?? "",
    ),
    balance: String(
      data.balance ?? "0",
    ),
    currency: String(
      data.currency ?? "USD",
    ).toUpperCase(),
    is_active:
      data.is_active === undefined
        ? true
        : Boolean(data.is_active),
    created_at: String(
      data.created_at ??
        new Date().toISOString(),
    ),
  };
};

const normalizeStats = (
  response: unknown,
): TransactionStats | null => {
  const data =
    unwrapData<unknown>(response);

  if (!isRecord(data)) {
    return null;
  }

  return {
    total_transactions: Number(
      data.total_transactions ??
        data.totalTransactions ??
        0,
    ),
    completed: Number(
      data.completed ?? 0,
    ),
    pending: Number(
      data.pending ?? 0,
    ),
    in_escrow: Number(
      data.in_escrow ??
        data.inEscrow ??
        0,
    ),
    disputed: Number(
      data.disputed ?? 0,
    ),
    refunded: Number(
      data.refunded ?? 0,
    ),
    total_amount_spent: Number(
      data.total_amount_spent ??
        data.totalAmountSpent ??
        0,
    ),
  };
};

const normalizeBankDetails = (
  response: unknown,
): BankDetails | null => {
  const data =
    unwrapData<unknown>(response);

  if (!isRecord(data)) {
    return null;
  }

  const nested =
    isRecord(data.bank_details)
      ? data.bank_details
      : data;

  return {
    has_bank_account: Boolean(
      data.has_bank_account ??
        data.hasBankAccount ??
        data.bank_account ??
        false,
    ),
    bank_name:
      nested.bank_name !== undefined
        ? String(nested.bank_name)
        : undefined,
    bank_account_number:
      nested.bank_account_number !== undefined
        ? String(
            nested.bank_account_number,
          )
        : nested.account_number !==
            undefined
          ? String(
              nested.account_number,
            )
          : undefined,
    bank_account_name:
      nested.bank_account_name !== undefined
        ? String(
            nested.bank_account_name,
          )
        : nested.account_name !==
            undefined
          ? String(
              nested.account_name,
            )
          : undefined,
  };
};

const formatAmount = (
  amount: number | string,
  currency = "USD",
) => {
  const numericAmount =
    typeof amount === "string"
      ? Number(
          amount.replace(/,/g, ""),
        )
      : amount;

  if (!Number.isFinite(numericAmount)) {
    return `${currencySymbols[currency] || currency}0.00`;
  }

  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numericAmount);
};

const getCurrencySymbol = (
  currency: string,
) =>
  currencySymbols[
    currency.toUpperCase()
  ] || currency;

const getTransactionTitle = (
  transaction: Transaction,
) => {
  const type = String(
    transaction.type ?? "transaction",
  ).toLowerCase();

  if (
    type.includes("commission") ||
    type.includes("payout")
  ) {
    return "Commission Payout";
  }

  if (type.includes("property")) {
    return transaction.property
      ?.property_title
      ? `Property: ${transaction.property.property_title}`
      : "Property Transaction";
  }

  return String(
    transaction.type ??
      "Transaction",
  )
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase(),
    );
};

const getTransactionStatus = (
  status: Transaction["status"],
) => {
  switch (status) {
    case "completed":
      return {
        label: "Completed",
        className:
          "bg-emerald-50 text-emerald-700",
      };

    case "pending":
      return {
        label: "Pending",
        className:
          "bg-amber-50 text-amber-700",
      };

    case "in_escrow":
      return {
        label: "In Escrow",
        className:
          "bg-blue-50 text-blue-700",
      };

    case "disputed":
      return {
        label: "Disputed",
        className:
          "bg-orange-50 text-orange-700",
      };

    case "failed":
      return {
        label: "Failed",
        className:
          "bg-red-50 text-red-700",
      };

    case "refunded":
      return {
        label: "Refunded",
        className:
          "bg-slate-100 text-slate-700",
      };

    default:
      return {
        label: status || "Unknown",
        className:
          "bg-slate-100 text-slate-700",
      };
  }
};

const formatDate = (
  date: string,
) => {
  const parsedDate = new Date(date);

  if (
    !Number.isFinite(
      parsedDate.getTime(),
    )
  ) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat(
    "en-US",
    {
      month: "short",
      day: "numeric",
      year: "numeric",
    },
  ).format(parsedDate);
};

const getTransactionSign = (
  transaction: Transaction,
) => {
  const type = String(
    transaction.type ?? "",
  ).toLowerCase();

  if (
    type.includes("commission") ||
    type.includes("payout") ||
    transaction.status === "refunded"
  ) {
    return "+";
  }

  return "-";
};

export default function CommissionPayoutManagement() {
  const navigate = useNavigate();

  const [wallet, setWallet] =
    useState<WalletData | null>(null);

  const [transactions, setTransactions] =
    useState<Transaction[]>([]);

  const [stats, setStats] =
    useState<TransactionStats | null>(null);

  const [banks, setBanks] =
    useState<Bank[]>([]);

  const [bankDetails, setBankDetails] =
    useState<BankDetails | null>(null);

  const [notifications, setNotifications] =
    useState<Notification[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [historyLoading, setHistoryLoading] =
    useState(true);

  const [
    notificationLoading,
    setNotificationLoading,
  ] = useState(false);

  const [showWithdraw, setShowWithdraw] =
    useState(false);

  const [showAll, setShowAll] =
    useState(false);

  const [withdrawAmount, setWithdrawAmount] =
    useState("");

  const [notice, setNotice] =
    useState<Notice | null>(null);

  const [page, setPage] =
    useState(1);

  const [totalPages, setTotalPages] =
    useState(1);

  const [
    showNotifications,
    setShowNotifications,
  ] = useState(false);

  const [
    selectedBankCode,
    setSelectedBankCode,
  ] = useState("");

  const [
    accountNumber,
    setAccountNumber,
  ] = useState("");

  const [savingBank, setSavingBank] =
    useState(false);

  const balance = Number(
    wallet?.balance || 0,
  );

  const visibleTransactions = useMemo(() => {
    const safeTransactions = Array.isArray(
      transactions,
    )
      ? transactions
      : [];

    return showAll
      ? safeTransactions
      : safeTransactions.slice(0, 3);
  }, [transactions, showAll]);

  const unreadNotifications = useMemo(() => {
    const safeNotifications = Array.isArray(
      notifications,
    )
      ? notifications
      : [];

    return safeNotifications.filter(
      (notification) =>
        !notification.is_read,
    ).length;
  }, [notifications]);

  const showNotice = (
    type: Notice["type"],
    message: string,
  ) => {
    setNotice({
      type,
      message,
    });

    window.setTimeout(() => {
      setNotice(null);
    }, 4500);
  };

  const loadWallet = async () => {
    try {
      const response =
        await api<unknown>(
          "/user/my-wallet",
        );

      const normalizedWallet =
        normalizeWallet(response);

      setWallet(normalizedWallet);
    } catch (error) {
      showNotice(
        "error",
        error instanceof Error
          ? error.message
          : "Unable to load wallet.",
      );
    }
  };

  const loadStats = async () => {
    try {
      const response =
        await api<unknown>(
          "/transaction/stats/my-stat",
        );

      setStats(
        normalizeStats(response),
      );
    } catch (error) {
      showNotice(
        "error",
        error instanceof Error
          ? error.message
          : "Unable to load transaction statistics.",
      );
    }
  };

  const loadTransactions = async (
    requestedPage = 1,
  ) => {
    setHistoryLoading(true);

    try {
      const response =
        await api<unknown>(
          `/transaction/my-history?page=${requestedPage}&limit=10&order=desc`,
        );

      const transactionList =
        normalizeTransactions(
          response,
        );

      setTransactions(
        transactionList,
      );

      const rawResponse =
        isRecord(response)
          ? response
          : null;

      const rawData =
        rawResponse &&
        isRecord(
          rawResponse.data,
        )
          ? rawResponse.data
          : null;

      const rawMeta =
        rawResponse &&
        isRecord(
          rawResponse.meta,
        )
          ? rawResponse.meta
          : rawData &&
              isRecord(
                rawData.meta,
              )
            ? rawData.meta
            : null;

      const responsePage = Number(
        rawMeta?.page ??
          requestedPage,
      );

      const responseTotalPages =
        Number(
          rawMeta?.total_pages ??
            rawMeta?.totalPages ??
            1,
        );

      setPage(
        Number.isFinite(
          responsePage,
        )
          ? responsePage
          : requestedPage,
      );

      setTotalPages(
        Number.isFinite(
          responseTotalPages,
        ) &&
          responseTotalPages > 0
          ? responseTotalPages
          : 1,
      );
    } catch (error) {
      setTransactions([]);
      setPage(requestedPage);
      setTotalPages(1);

      showNotice(
        "error",
        error instanceof Error
          ? error.message
          : "Unable to load transaction history.",
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const loadBanks = async () => {
    try {
      const response =
        await api<unknown>(
          "/payout/banks",
        );

      setBanks(
        normalizeBanks(response),
      );
    } catch (error) {
      setBanks([]);

      showNotice(
        "error",
        error instanceof Error
          ? error.message
          : "Unable to load supported banks.",
      );
    }
  };

  const loadBankDetails = async () => {
    try {
      const response =
        await api<unknown>(
          "/payout/my-bank-details",
        );

      setBankDetails(
        normalizeBankDetails(
          response,
        ),
      );
    } catch (error) {
      setBankDetails(null);

      showNotice(
        "error",
        error instanceof Error
          ? error.message
          : "Unable to load bank details.",
      );
    }
  };

  const loadNotifications = async () => {
    setNotificationLoading(true);

    try {
      const response =
        await api<unknown>(
          "/notification/my-notifications",
        );

      const normalizedNotifications =
        normalizeNotifications(response);

      setNotifications(
        Array.isArray(
          normalizedNotifications,
        )
          ? normalizedNotifications
          : [],
      );
    } catch (error) {
      setNotifications([]);

      showNotice(
        "error",
        error instanceof Error
          ? error.message
          : "Unable to load notifications.",
      );
    } finally {
      setNotificationLoading(false);
    }
  };

  useEffect(() => {
    const loadInitialData =
      async () => {
        setLoading(true);

        await Promise.all([
          loadWallet(),
          loadStats(),
          loadTransactions(1),
          loadBanks(),
          loadBankDetails(),
          loadNotifications(),
        ]);

        setLoading(false);
      };

    void loadInitialData();
  }, []);

  const handleNotificationToggle =
    async () => {
      if (!showNotifications) {
        await loadNotifications();
      }

      setShowNotifications(
        (current) => !current,
      );
    };

  const handleMarkNotificationRead =
    async (
      notification: Notification,
    ) => {
      if (notification.is_read) {
        return;
      }

      try {
        await api(
          `/notification/${notification.id}/read`,
          {
            method: "PATCH",
          },
        );

        setNotifications(
          (current) =>
            Array.isArray(current)
              ? current.map((item) =>
                  item.id ===
                  notification.id
                    ? {
                        ...item,
                        is_read: true,
                      }
                    : item,
                )
              : [],
        );
      } catch (error) {
        showNotice(
          "error",
          error instanceof Error
            ? error.message
            : "Unable to mark notification as read.",
        );
      }
    };

  const handleMarkAllRead =
    async () => {
      if (unreadNotifications === 0) {
        return;
      }

      try {
        await api(
          "/notification/read-all",
          {
            method: "PATCH",
          },
        );

        setNotifications(
          (current) =>
            Array.isArray(current)
              ? current.map(
                  (notification) => ({
                    ...notification,
                    is_read: true,
                  }),
                )
              : [],
        );

        showNotice(
          "success",
          "All notifications marked as read.",
        );
      } catch (error) {
        showNotice(
          "error",
          error instanceof Error
            ? error.message
            : "Unable to mark notifications as read.",
        );
      }
    };

  const handleSaveBankAccount =
    async () => {
      const selectedBank =
        banks.find(
          (bank) =>
            bank.code ===
            selectedBankCode,
        );

      if (!selectedBank) {
        showNotice(
          "error",
          "Please select your bank.",
        );
        return;
      }

      if (!accountNumber.trim()) {
        showNotice(
          "error",
          "Please enter your account number.",
        );
        return;
      }

      setSavingBank(true);

      try {
        const response =
          await api<unknown>(
            "/payout/bank-account",
            {
              method: "POST",
              body: JSON.stringify({
                bank_name:
                  selectedBank.name,
                bank_code:
                  selectedBank.code,
                account_number:
                  accountNumber.trim(),
              }),
            },
          );

        const responseData =
          unwrapData<unknown>(
            response,
          );

        if (
          !isRecord(
            responseData,
          )
        ) {
          throw new Error(
            "Invalid bank account response from the server.",
          );
        }

        const details =
          isRecord(
            responseData.bank_details,
          )
            ? responseData.bank_details
            : responseData;

        setBankDetails({
          has_bank_account: true,
          bank_name:
            details.bank_name
              ? String(
                  details.bank_name,
                )
              : selectedBank.name,
          bank_account_number:
            details.account_number
              ? String(
                  details.account_number,
                )
              : accountNumber.trim(),
          bank_account_name:
            details.account_name
              ? String(
                  details.account_name,
                )
              : "Verified account",
        });

        setSelectedBankCode("");
        setAccountNumber("");

        showNotice(
          "success",
          String(
            responseData.message ??
              "Bank account added successfully.",
          ),
        );
      } catch (error) {
        showNotice(
          "error",
          error instanceof Error
            ? error.message
            : "Unable to save bank account.",
        );
      } finally {
        setSavingBank(false);
      }
    };

  const handleWithdraw = () => {
    const amount = Number(
      withdrawAmount.replace(
        /,/g,
        "",
      ),
    );

    if (!withdrawAmount.trim()) {
      showNotice(
        "error",
        "Enter an amount to withdraw.",
      );
      return;
    }

    if (
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      showNotice(
        "error",
        "Enter a valid withdrawal amount.",
      );
      return;
    }

    if (amount > balance) {
      showNotice(
        "error",
        "Withdrawal amount cannot exceed your available balance.",
      );
      return;
    }

    if (
      !bankDetails?.has_bank_account
    ) {
      showNotice(
        "error",
        "Add and verify a bank account before requesting a payout.",
      );
      return;
    }

    showNotice(
      "info",
      "Your bank account is verified, but the available backend API does not currently provide a withdrawal-submission endpoint.",
    );
  };

  const handleTransactionClick =
    (
      transaction: Transaction,
    ) => {
      showNotice(
        "info",
        `Transaction ${transaction.reference || transaction.id} selected.`,
      );
    };

  const handleNextPage = () => {
    if (page < totalPages) {
      void loadTransactions(
        page + 1,
      );
    }
  };

  const handlePreviousPage = () => {
    if (page > 1) {
      void loadTransactions(
        page - 1,
      );
    }
  };

  const displayCurrency =
    wallet?.currency || "USD";

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-['Inter',sans-serif] text-slate-900">
      {notice && (
        <div className="fixed right-4 top-4 z-[100] max-w-sm">
          <div
            className={`rounded-2xl border bg-white px-4 py-3 shadow-xl ${
              notice.type === "success"
                ? "border-emerald-200"
                : notice.type === "error"
                  ? "border-red-200"
                  : "border-blue-200"
            }`}
          >
            <div className="flex items-start gap-3">
              {notice.type ===
              "success" ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <Bell className="mt-0.5 h-5 w-5 shrink-0 text-[#00366c]" />
              )}

              <p className="text-sm leading-5 text-slate-700">
                {notice.message}
              </p>

              <button
                type="button"
                onClick={() =>
                  setNotice(null)
                }
                className="text-slate-400 transition hover:text-slate-700"
                aria-label="Close notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                navigate(
                  "/dashboard",
                )
              }
              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c]"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-2">
              <Wallet className="h-6 w-6 text-[#00366c]" />
              <span className="font-semibold text-[#00366c]">
                Wallet
              </span>
            </div>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() =>
                void handleNotificationToggle()
              }
              className="relative rounded-xl p-2 text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c]"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />

              {unreadNotifications >
                0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D4A017] px-1 text-[9px] font-bold text-white">
                  {unreadNotifications >
                  9
                    ? "9+"
                    : unreadNotifications}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 top-12 w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      Notifications
                    </p>
                    <p className="text-xs text-slate-500">
                      {
                        unreadNotifications
                      }{" "}
                      unread
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void handleMarkAllRead()
                    }
                    className="text-xs font-medium text-[#00366c] hover:underline"
                  >
                    Mark all read
                  </button>
                </div>

                <div className="max-h-96 overflow-y-auto">
                  {notificationLoading ? (
                    <div className="px-4 py-8 text-center text-sm text-slate-500">
                      Loading notifications...
                    </div>
                  ) : notifications.length ===
                    0 ? (
                    <div className="px-4 py-8 text-center text-sm text-slate-500">
                      You have no notifications.
                    </div>
                  ) : (
                    notifications.map(
                      (
                        notification,
                      ) => (
                        <button
                          key={
                            notification.id
                          }
                          type="button"
                          onClick={() =>
                            void handleMarkNotificationRead(
                              notification,
                            )
                          }
                          className={`w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                            !notification.is_read
                              ? "bg-blue-50/40"
                              : "bg-white"
                          }`}
                        >
                          <div className="flex gap-3">
                            <span
                              className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                                notification.is_read
                                  ? "bg-slate-300"
                                  : "bg-[#D4A017]"
                              }`}
                            />

                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900">
                                {
                                  notification.title
                                }
                              </p>

                              <p className="mt-1 text-xs leading-5 text-slate-600">
                                {
                                  notification.message
                                }
                              </p>

                              <p className="mt-1 text-[11px] text-slate-400">
                                {formatDate(
                                  notification.created_at,
                                )}
                              </p>
                            </div>
                          </div>
                        </button>
                      ),
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Manage commissions and payouts
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Monitor your wallet, transactions
            and payout account.
          </p>
        </div>

        <section className="grid gap-5 lg:grid-cols-[1.5fr_1fr_1fr]">
          <div className="rounded-[20px] bg-[#00366c] p-6 text-white shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-blue-100">
                  Available Balance
                </p>

                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-bold sm:text-4xl">
                    {loading
                      ? "..."
                      : `${getCurrencySymbol(
                          displayCurrency,
                        )}${formatAmount(
                          balance,
                          displayCurrency,
                        )}`}
                  </span>

                  <span className="text-sm text-blue-100">
                    {
                      displayCurrency
                    }
                  </span>
                </div>
              </div>

              <Banknote className="h-8 w-8 text-[#ffc641]" />
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  setShowWithdraw(
                    true,
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl bg-[#ffc641] px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-[#D4A017]"
              >
                <ArrowDownToLine className="h-4 w-4" />
                Withdraw
              </button>

              <button
                type="button"
                onClick={() =>
                  setShowWithdraw(
                    true,
                  )
                }
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/10"
              >
                Manage payout account
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-amber-50 p-2.5 text-amber-700">
                <Banknote className="h-5 w-5" />
              </div>

              <div>
                <p className="text-sm text-slate-500">
                  Pending Transactions
                </p>

                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {stats?.pending ??
                    "..."}
                </p>
              </div>
            </div>

            <p className="mt-5 text-xs text-slate-500">
              Transactions currently pending
              according to your account
              statistics.
            </p>
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-50 p-2.5 text-[#00366c]">
                <Landmark className="h-5 w-5" />
              </div>

              <div>
                <p className="text-sm text-slate-500">
                  In Escrow
                </p>

                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {stats?.in_escrow ??
                    "..."}
                </p>
              </div>
            </div>

            <p className="mt-5 text-xs text-slate-500">
              Transactions currently held in
              escrow.
            </p>
          </div>
        </section>

        <section className="mt-6 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Transaction Summary
                </p>

                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  Account activity
                </h2>
              </div>

              <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-600">
                {stats?.total_transactions ??
                  "..."}{" "}
                total transactions
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div>
                <p className="text-xs text-slate-500">
                  Completed
                </p>

                <p className="mt-1 text-lg font-bold text-slate-900">
                  {stats?.completed ??
                    "..."}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Pending
                </p>

                <p className="mt-1 text-lg font-bold text-slate-900">
                  {stats?.pending ??
                    "..."}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Disputed
                </p>

                <p className="mt-1 text-lg font-bold text-slate-900">
                  {stats?.disputed ??
                    "..."}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Refunded
                </p>

                <p className="mt-1 text-lg font-bold text-slate-900">
                  {stats?.refunded ??
                    "..."}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-500">
                  Wallet
                </p>

                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  Currency
                </h2>
              </div>

              <Wallet className="h-5 w-5 text-[#00366c]" />
            </div>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <p className="text-xs text-slate-500">
                Wallet currency
              </p>

              <p className="mt-1 text-lg font-semibold text-slate-900">
                {
                  displayCurrency
                }
              </p>
            </div>

            <p className="mt-3 text-xs leading-5 text-slate-500">
              Currency is provided by your
              wallet account. No
              exchange-rate API is available
              in the supplied backend routes.
            </p>
          </div>
        </section>

        <section className="mt-8 rounded-[20px] border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-6 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-[#00366c]" />

                <h2 className="text-xl font-bold text-slate-900">
                  Ledger History
                </h2>
              </div>

              <p className="mt-1 text-sm text-slate-500">
                Your latest account
                transactions.
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setShowAll(
                  (current) => !current,
                )
              }
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#00366c] hover:underline"
            >
              {showAll
                ? "Show Less"
                : "View All"}

              <ChevronRight
                className={`h-4 w-4 transition ${
                  showAll
                    ? "rotate-90"
                    : ""
                }`}
              />
            </button>
          </div>

          {historyLoading ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              Loading transaction
              history...
            </div>
          ) : transactions.length ===
            0 ? (
            <div className="px-6 py-12 text-center">
              <FileText className="mx-auto h-8 w-8 text-slate-300" />

              <p className="mt-3 text-sm font-medium text-slate-700">
                No transactions found.
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Your transaction history
                will appear here.
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100">
                {visibleTransactions.map(
                  (transaction) => {
                    const status =
                      getTransactionStatus(
                        transaction.status,
                      );

                    const sign =
                      getTransactionSign(
                        transaction,
                      );

                    const transactionCurrency =
                      transaction.currency ||
                      displayCurrency;

                    return (
                      <button
                        key={
                          transaction.id ||
                          transaction.reference
                        }
                        type="button"
                        onClick={() =>
                          handleTransactionClick(
                            transaction,
                          )
                        }
                        className="w-full px-6 py-5 text-left transition hover:bg-slate-50"
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex min-w-0 items-center gap-4">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                              {sign ===
                              "+" ? (
                                <Banknote className="h-5 w-5" />
                              ) : (
                                <ArrowDownToLine className="h-5 w-5" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {getTransactionTitle(
                                  transaction,
                                )}
                              </p>

                              <p className="mt-1 text-xs text-slate-500">
                                {formatDate(
                                  transaction.created_at,
                                )}
                                {" • "}
                                Ref:{" "}
                                {transaction.reference ||
                                  "N/A"}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-5 sm:justify-end">
                            <div className="text-left sm:text-right">
                              <p
                                className={`text-sm font-bold ${
                                  sign ===
                                  "+"
                                    ? "text-emerald-600"
                                    : "text-slate-900"
                                }`}
                              >
                                {sign}
                                {getCurrencySymbol(
                                  transactionCurrency,
                                )}
                                {formatAmount(
                                  transaction.amount,
                                  transactionCurrency,
                                )}
                              </p>

                              <span
                                className={`mt-1 inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${status.className}`}
                              >
                                {
                                  status.label
                                }
                              </span>
                            </div>

                            <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" />
                          </div>
                        </div>
                      </button>
                    );
                  },
                )}
              </div>

              {totalPages >
                1 && (
                <div className="flex items-center justify-between border-t border-slate-100 px-6 py-4">
                  <button
                    type="button"
                    disabled={
                      page <= 1
                    }
                    onClick={
                      handlePreviousPage
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Previous
                  </button>

                  <span className="text-xs text-slate-500">
                    Page {page} of{" "}
                    {
                      totalPages
                    }
                  </span>

                  <button
                    type="button"
                    disabled={
                      page >=
                      totalPages
                    }
                    onClick={
                      handleNextPage
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        <section className="mt-8 rounded-[20px] border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <p className="text-sm font-medium text-slate-500">
                Payout Account
              </p>

              <h2 className="mt-1 text-xl font-bold text-slate-900">
                Bank account
              </h2>
            </div>

            {bankDetails?.has_bank_account ? (
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Verified
              </span>
            ) : (
              <span className="inline-flex w-fit rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
                Not configured
              </span>
            )}
          </div>

          {bankDetails?.has_bank_account ? (
            <div className="mt-5 grid gap-4 rounded-2xl bg-slate-50 p-5 sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500">
                  Bank
                </p>

                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {bankDetails.bank_name ||
                    "Not available"}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Account number
                </p>

                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {bankDetails.bank_account_number ||
                    "Not available"}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-500">
                  Account name
                </p>

                <p className="mt-1 text-sm font-semibold text-slate-900">
                  {bankDetails.bank_account_name ||
                    "Not available"}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-[1fr_1fr_auto]">
              <select
                value={
                  selectedBankCode
                }
                onChange={(event) =>
                  setSelectedBankCode(
                    event.target.value,
                  )
                }
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
              >
                <option value="">
                  Select bank
                </option>

                {banks.map(
                  (bank) => (
                    <option
                      key={
                        bank.code
                      }
                      value={
                        bank.code
                      }
                    >
                      {bank.name}
                    </option>
                  ),
                )}
              </select>

              <input
                type="text"
                inputMode="numeric"
                value={
                  accountNumber
                }
                onChange={(event) =>
                  setAccountNumber(
                    event.target.value.replace(
                      /\D/g,
                      "",
                    ),
                  )
                }
                placeholder="Account number"
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
              />

              <button
                type="button"
                disabled={
                  savingBank
                }
                onClick={() =>
                  void handleSaveBankAccount()
                }
                className="rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingBank
                  ? "Verifying..."
                  : "Add account"}
              </button>
            </div>
          )}

          <p className="mt-4 text-xs leading-5 text-slate-500">
            Bank details are verified
            through the payout service. The
            available backend routes
            currently provide bank-account
            setup but do not provide a
            withdrawal-submission endpoint.
          </p>
        </section>
      </main>

      {showWithdraw && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-[20px] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Withdraw funds
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Available balance:{" "}
                  {getCurrencySymbol(
                    displayCurrency,
                  )}
                  {formatAmount(
                    balance,
                    displayCurrency,
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowWithdraw(
                    false,
                  );
                  setWithdrawAmount(
                    "",
                  );
                }}
                className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close withdrawal modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6">
              <label
                htmlFor="withdraw-amount"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Amount
              </label>

              <div className="flex overflow-hidden rounded-xl border border-slate-200 focus-within:border-[#00366c] focus-within:ring-2 focus-within:ring-blue-100">
                <span className="flex items-center bg-slate-50 px-4 text-sm font-semibold text-slate-600">
                  {getCurrencySymbol(
                    displayCurrency,
                  )}
                </span>

                <input
                  id="withdraw-amount"
                  type="number"
                  min="0"
                  max={balance}
                  step="0.01"
                  value={
                    withdrawAmount
                  }
                  onChange={(event) =>
                    setWithdrawAmount(
                      event.target.value,
                    )
                  }
                  placeholder="0.00"
                  className="min-w-0 flex-1 px-4 py-3 text-sm outline-none"
                />
              </div>
            </div>

            <div className="mt-4 rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center gap-3">
                <Landmark className="h-5 w-5 text-[#00366c]" />

                <div>
                  <p className="text-xs text-slate-500">
                    Payout account
                  </p>

                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {bankDetails?.has_bank_account
                      ? `${
                          bankDetails.bank_name ||
                          "Bank"
                        } •••• ${
                          bankDetails.bank_account_number?.slice(
                            -4,
                          ) ||
                          "----"
                        }`
                      : "No bank account configured"}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowWithdraw(
                    false,
                  );
                  setWithdrawAmount(
                    "",
                  );
                }}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={
                  handleWithdraw
                }
                className="flex-1 rounded-xl bg-[#00366c] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#0b4d91]"
              >
                Confirm Withdrawal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
