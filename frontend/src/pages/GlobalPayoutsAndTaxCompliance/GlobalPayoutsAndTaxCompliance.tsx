import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileCheck2,
  FileText,
  Globe2,
  Landmark,
  Menu,
  Plus,
  ShieldCheck,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { api } from "../../services/api";

type CurrencyCode = "USD" | "GBP" | "AED" | "NGN";

interface WalletData {
  id?: string;
  user_id?: string;
  balance?: string | number;
  currency?: string;
  is_active?: boolean;
}

interface Bank {
  name: string;
  code: string;
  slug?: string;
}

interface BankDetails {
  has_bank_account?: boolean;
  bank_name?: string;
  bank_account_number?: string;
  bank_account_name?: string;
}

interface Transaction {
  id: string;
  reference?: string;
  amount?: string | number;
  currency?: string;
  status?: string;
  type?: string;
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
      is_primary?: boolean;
    }>;
  };
  escrow?: {
    id?: string;
    transaction_id?: string;
    status?: string;
    created_at?: string;
    released_at?: string;
  };
}

interface Document {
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
}

interface VerificationStatus {
  kyc_status?: string;
  is_verified?: boolean;
  bvn_verified?: boolean;
  nin_verified?: boolean;
  documents?: Array<{
    id?: string;
    document_type?: string;
    status?: string;
    created_at?: string;
  }>;
}

interface NotificationItem {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
  updated_at?: string;
}

interface Transfer {
  id: string;
  bank: string;
  currency: CurrencyCode;
  amount: number;
  status: string;
  statusLabel: string;
  date: string;
}

const currencies: Record<
  CurrencyCode,
  {
    symbol: string;
    rate: number;
    fee: number;
  }
> = {
  USD: {
    symbol: "$",
    rate: 1,
    fee: 15,
  },
  GBP: {
    symbol: "£",
    rate: 0.79,
    fee: 12,
  },
  AED: {
    symbol: "AED ",
    rate: 3.67,
    fee: 20,
  },
  NGN: {
    symbol: "₦",
    rate: 1540,
    fee: 18000,
  },
};

const currencyCodes: CurrencyCode[] = ["USD", "GBP", "AED", "NGN"];

const formatMoney = (
  amount: number,
  currency: CurrencyCode = "NGN",
  maximumFractionDigits = 2,
) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits,
  }).format(Number.isFinite(amount) ? amount : 0);

const formatCompactMoney = (
  amount: number,
  currency: CurrencyCode = "NGN",
) => {
  const numericAmount = Number.isFinite(amount) ? amount : 0;

  if (currency === "NGN") {
    return `₦${numericAmount.toLocaleString("en-NG", {
      maximumFractionDigits: 0,
    })}`;
  }

  return formatMoney(numericAmount, currency);
};

const normalizeCurrency = (currency?: string): CurrencyCode => {
  const value = String(currency || "NGN").toUpperCase();

  if (currencyCodes.includes(value as CurrencyCode)) {
    return value as CurrencyCode;
  }

  return "NGN";
};

const getTransactionLabel = (transaction: Transaction) => {
  if (transaction.property?.property_title) {
    return transaction.property.property_title;
  }

  if (transaction.type) {
    return transaction.type
      .replace(/_/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
  }

  return transaction.reference || "Transaction";
};

const formatDate = (value?: string) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-NG", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const formatDateShort = (value?: string) => {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-NG", {
    month: "short",
    day: "numeric",
  });
};

const normalizeStatus = (status?: string) =>
  String(status || "")
    .toLowerCase()
    .replace(/_/g, " ");

const statusClass = (status?: string) => {
  const normalized = normalizeStatus(status);

  if (
    normalized === "completed" ||
    normalized === "paid" ||
    normalized === "released"
  ) {
    return "bg-emerald-50 text-emerald-700";
  }

  if (
    normalized === "pending" ||
    normalized === "in escrow" ||
    normalized === "processing"
  ) {
    return "bg-amber-50 text-amber-700";
  }

  if (
    normalized === "failed" ||
    normalized === "disputed" ||
    normalized === "refunded"
  ) {
    return "bg-red-50 text-red-700";
  }

  return "bg-slate-100 text-slate-600";
};

export default function GlobalPayoutsAndTaxCompliance() {
  const [selectedCurrency, setSelectedCurrency] =
    useState<CurrencyCode>("NGN");
  const [amount, setAmount] = useState("10000");

  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [bankDetails, setBankDetails] = useState<BankDetails | null>(null);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [verification, setVerification] =
    useState<VerificationStatus | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const [loadingWallet, setLoadingWallet] = useState(true);
  const [loadingBanks, setLoadingBanks] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [loadingVerification, setLoadingVerification] = useState(true);
  const [loadingNotifications, setLoadingNotifications] = useState(true);

  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [showBankModal, setShowBankModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showTransactionDetails, setShowTransactionDetails] = useState(false);

  const [selectedTransaction, setSelectedTransaction] =
    useState<Transaction | null>(null);

  const [selectedBankCode, setSelectedBankCode] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [savingBank, setSavingBank] = useState(false);

  const [selectedTaxDocument, setSelectedTaxDocument] =
    useState<File | null>(null);
  const [uploadingTaxDocument, setUploadingTaxDocument] = useState(false);
  const [taxDocumentUrl, setTaxDocumentUrl] = useState("");

  const [notice, setNotice] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showNotice = (
    message: string,
    type: "success" | "error" | "info" = "info",
  ) => {
    setNotice({ type, message });

    window.setTimeout(() => {
      setNotice(null);
    }, 4500);
  };

  const loadWallet = async () => {
    try {
      setLoadingWallet(true);

      const response: any = await api("/user/my-wallet");
      const data = response?.data?.data ?? response?.data ?? null;

      setWallet(data);
    } catch (error) {
      console.error("Failed to load wallet:", error);
      showNotice("Unable to load your wallet balance.", "error");
    } finally {
      setLoadingWallet(false);
    }
  };

  const loadBanks = async () => {
    try {
      setLoadingBanks(true);

      const response: any = await api("/payout/banks");
      const data = response?.data?.data ?? response?.data ?? [];

      setBanks(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load banks:", error);
      showNotice("Unable to load supported banks.", "error");
    } finally {
      setLoadingBanks(false);
    }
  };

  const loadBankDetails = async () => {
    try {
      const response: any = await api("/payout/my-bank-details");
      const data = response?.data?.data ?? response?.data ?? null;

      setBankDetails(data);
    } catch (error) {
      console.error("Failed to load bank details:", error);
      showNotice("Unable to load your payout bank details.", "error");
    }
  };

  const loadTransactions = async () => {
    try {
      setLoadingTransactions(true);

      const response: any = await api(
        "/transaction/my-history?page=1&limit=10&order=desc",
      );

      const responseData = response?.data ?? response;

      const data = Array.isArray(responseData)
        ? responseData
        : Array.isArray(responseData?.data)
          ? responseData.data
          : Array.isArray(responseData?.data?.data)
            ? responseData.data.data
            : [];

      setTransactions(data);
    } catch (error) {
      console.error("Failed to load transactions:", error);
      showNotice("Unable to load recent transactions.", "error");
    } finally {
      setLoadingTransactions(false);
    }
  };

  const loadDocuments = async () => {
    try {
      setLoadingDocuments(true);

      const response: any = await api("/document-vault/my-documents");
      const responseData = response?.data ?? response;

      const data = Array.isArray(responseData)
        ? responseData
        : Array.isArray(responseData?.data)
          ? responseData.data
          : Array.isArray(responseData?.data?.data)
            ? responseData.data.data
            : [];

      setDocuments(data);
    } catch (error) {
      console.error("Failed to load documents:", error);
      showNotice("Unable to load your compliance documents.", "error");
    } finally {
      setLoadingDocuments(false);
    }
  };

  const loadVerification = async () => {
    try {
      setLoadingVerification(true);

      const response: any = await api("/verification/my-status");
      const data =
        response?.data?.data ?? response?.data ?? response ?? null;

      setVerification(data);
    } catch (error) {
      console.error("Failed to load verification status:", error);
      showNotice("Unable to load verification status.", "error");
    } finally {
      setLoadingVerification(false);
    }
  };

  const loadNotifications = async () => {
    try {
      setLoadingNotifications(true);

      const response: any = await api("/notification/my-notifications");
      const data = response?.data ?? response;

      setNotifications(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to load notifications:", error);
      showNotice("Unable to load notifications.", "error");
    } finally {
      setLoadingNotifications(false);
    }
  };

  useEffect(() => {
    void Promise.all([
      loadWallet(),
      loadBanks(),
      loadBankDetails(),
      loadTransactions(),
      loadDocuments(),
      loadVerification(),
      loadNotifications(),
    ]);
  }, []);

  const walletCurrency = normalizeCurrency(wallet?.currency);
  const walletBalance = Number(wallet?.balance ?? 0);

  const availableBalance = useMemo(() => {
    if (walletCurrency === selectedCurrency) {
      return walletBalance;
    }

    const walletRate = currencies[walletCurrency]?.rate || 1;
    const selectedRate = currencies[selectedCurrency]?.rate || 1;

    const amountInUsd = walletBalance / walletRate;

    return amountInUsd * selectedRate;
  }, [walletBalance, walletCurrency, selectedCurrency]);

  const numericAmount = Number(amount) || 0;
  const processingFee = currencies[selectedCurrency].fee;
  const payoutTotal = numericAmount + processingFee;

  const unreadNotifications = notifications.filter(
    (item) => !item.is_read,
  ).length;

  const complianceItems = [
    {
      label: "Identity verification",
      verified: Boolean(verification?.is_verified),
    },
    {
      label: "BVN verification",
      verified: Boolean(verification?.bvn_verified),
    },
    {
      label: "NIN verification",
      verified: Boolean(verification?.nin_verified),
    },
    {
      label: "Documents",
      verified:
        documents.length > 0 &&
        documents.some((document) => document.is_verified),
    },
  ];

  const verifiedComplianceCount = complianceItems.filter(
    (item) => item.verified,
  ).length;

  const compliancePercentage =
    complianceItems.length > 0
      ? Math.round(
          (verifiedComplianceCount / complianceItems.length) * 100,
        )
      : 0;

  const recentTransfers: Transfer[] = transactions
    .slice(0, 4)
    .map((transaction) => {
      const currency = normalizeCurrency(transaction.currency);
      const amountValue = Number(transaction.amount ?? 0);

      const bank =
        bankDetails?.bank_name ||
        transaction.property?.property_title ||
        "Transaction";

      const status = normalizeStatus(transaction.status);

      let statusLabel = "Processing";

      if (status === "completed") {
        statusLabel = "Completed";
      } else if (status === "failed") {
        statusLabel = "Failed";
      } else if (status === "refunded") {
        statusLabel = "Refunded";
      } else if (status === "disputed") {
        statusLabel = "Disputed";
      } else if (status === "in escrow") {
        statusLabel = "In Escrow";
      }

      return {
        id: transaction.id,
        bank,
        currency,
        amount: amountValue,
        status,
        statusLabel,
        date: formatDateShort(transaction.created_at),
      };
    });

  const handleCurrencyChange = (
    event: React.ChangeEvent<HTMLSelectElement>,
  ) => {
    setSelectedCurrency(event.target.value as CurrencyCode);
  };

  const handleMax = () => {
    setAmount(
      Math.max(0, availableBalance - processingFee).toString(),
    );
  };

  const handleConfirmPayout = () => {
    if (!bankDetails?.has_bank_account) {
      showNotice(
        "Add and verify a payout bank account before continuing.",
        "error",
      );
      setShowPayoutModal(false);
      setShowBankModal(true);
      return;
    }

    if (numericAmount <= 0) {
      showNotice("Enter a valid payout amount.", "error");
      return;
    }

    if (payoutTotal > availableBalance) {
      showNotice(
        "The payout amount plus processing fee exceeds your available balance.",
        "error",
      );
      return;
    }

    showNotice(
      "Your payout details are valid, but the backend does not currently expose a payout execution endpoint.",
      "info",
    );

    setShowPayoutModal(false);
  };

  const handleSaveBank = async () => {
    if (!selectedBankCode) {
      showNotice("Select a bank.", "error");
      return;
    }

    if (!/^\d{10}$/.test(bankAccountNumber)) {
      showNotice(
        "Enter a valid 10-digit Nigerian bank account number.",
        "error",
      );
      return;
    }

    const selectedBank = banks.find(
      (bank) => bank.code === selectedBankCode,
    );

    if (!selectedBank) {
      showNotice("Selected bank could not be found.", "error");
      return;
    }

    try {
      setSavingBank(true);

      const response: any = await api("/payout/bank-account", {
        method: "POST",
        body: JSON.stringify({
          bank_name: selectedBank.name,
          bank_code: selectedBank.code,
          account_number: bankAccountNumber,
        }),
      });

      const data = response?.data?.data ?? response?.data ?? response;

      if (data) {
        setBankDetails({
          has_bank_account: true,
          bank_name:
            data?.bank_details?.bank_name || selectedBank.name,
          bank_account_number:
            data?.bank_details?.account_number || bankAccountNumber,
          bank_account_name:
            data?.bank_details?.account_name || "",
        });
      }

      showNotice(
        "Bank account added and verified successfully.",
        "success",
      );

      setShowBankModal(false);
      setBankAccountNumber("");
      setSelectedBankCode("");

      await loadBankDetails();
    } catch (error) {
      console.error("Failed to save bank account:", error);
      showNotice(
        "Could not verify and save the bank account details.",
        "error",
      );
    } finally {
      setSavingBank(false);
    }
  };

  const handleUpload = () => {
    fileInputRef.current?.click();
  };

  const handleTaxFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showNotice("The selected file exceeds the 5 MB limit.", "error");
      event.target.value = "";
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      showNotice(
        "Upload a PDF, JPG, PNG, or WEBP document.",
        "error",
      );
      event.target.value = "";
      return;
    }

    setSelectedTaxDocument(file);

    try {
      setUploadingTaxDocument(true);

      const formData = new FormData();
      formData.append("file", file);

      const uploadResponse: any = await api("/upload", {
        method: "POST",
        body: formData,
      });

      const uploadData =
        uploadResponse?.data?.data ??
        uploadResponse?.data ??
        uploadResponse;

      const uploadedUrl =
        uploadData?.url ||
        uploadData?.secure_url ||
        uploadData?.file_url ||
        uploadData?.data?.url ||
        "";

      if (uploadedUrl) {
        setTaxDocumentUrl(uploadedUrl);

        showNotice(
          "Tax certificate uploaded successfully. The returned document URL is ready for vault submission.",
          "success",
        );
      } else {
        showNotice(
          "The file was uploaded, but the server did not return a document URL.",
          "info",
        );
      }
    } catch (error) {
      console.error("Failed to upload tax document:", error);
      setSelectedTaxDocument(null);
      showNotice(
        "Unable to upload the tax certificate.",
        "error",
      );
    } finally {
      setUploadingTaxDocument(false);
      event.target.value = "";
    }
  };

  const handleNotificationClick = async (
    notification: NotificationItem,
  ) => {
    if (notification.is_read) {
      return;
    }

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

      showNotice(
        "All notifications marked as read.",
        "success",
      );
    } catch (error) {
      console.error(
        "Failed to mark all notifications as read:",
        error,
      );

      showNotice(
        "Unable to mark notifications as read.",
        "error",
      );
    }
  };

  const handleTransactionClick = async (id: string) => {
    try {
      const response: any = await api(`/transaction/${id}`);
      const data =
        response?.data?.data ??
        response?.data ??
        response;

      setSelectedTransaction(data);
      setShowTransactionDetails(true);
    } catch (error) {
      console.error(
        "Failed to load transaction:",
        error,
      );

      showNotice(
        "Unable to load transaction details.",
        "error",
      );
    }
  };

  const maskAccountNumber = (accountNumber?: string) => {
    if (!accountNumber) {
      return "No bank account added";
    }

    if (accountNumber.length <= 4) {
      return accountNumber;
    }

    return `•••• ${accountNumber.slice(-4)}`;
  };

  const taxDocuments = documents.filter((document) => {
    const type = String(
      document.document_type || "",
    ).toLowerCase();

    const name = String(
      document.document_name || "",
    ).toLowerCase();

    return (
      type.includes("tax") ||
      name.includes("tax") ||
      type.includes("certificate") ||
      name.includes("certificate")
    );
  });

  const latestTaxDocument = taxDocuments[0];

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      {notice && (
        <div className="fixed right-4 top-20 z-[100] w-[calc(100%-2rem)] max-w-md">
          <div
            className={`flex items-start gap-3 rounded-2xl border bg-white p-4 shadow-xl ${
              notice.type === "success"
                ? "border-emerald-200"
                : notice.type === "error"
                  ? "border-red-200"
                  : "border-blue-200"
            }`}
          >
            {notice.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            ) : notice.type === "error" ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            ) : (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
            )}

            <p className="flex-1 text-sm font-medium leading-5 text-slate-700">
              {notice.message}
            </p>

            <button
              type="button"
              onClick={() => setNotice(null)}
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close notification"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                showNotice(
                  "Navigation is available from the application shell.",
                  "info",
                )
              }
              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100"
              aria-label="Menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div>
              <h1 className="text-lg font-bold text-[#00366c] sm:text-xl">
                Global Payouts & Tax Compliance
              </h1>

              <p className="hidden text-xs text-slate-500 sm:block">
                Manage payouts, banking details and compliance documents
              </p>
            </div>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowNotifications(
                  (current) => !current,
                );

                if (!showNotifications) {
                  void loadNotifications();
                }
              }}
              className="relative rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100"
              aria-label="Notifications"
            >
              <Activity className="h-5 w-5" />

              {unreadNotifications > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#00366c] px-1 text-[9px] font-bold text-white">
                  {unreadNotifications > 9
                    ? "9+"
                    : unreadNotifications}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 top-12 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <div>
                    <p className="font-semibold text-slate-900">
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
                    <div className="px-4 py-8 text-center text-sm text-slate-500">
                      Loading notifications...
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center text-sm text-slate-500">
                      No new payout notifications.
                    </div>
                  ) : (
                    notifications.map(
                      (notification) => (
                        <button
                          type="button"
                          key={notification.id}
                          onClick={() =>
                            void handleNotificationClick(
                              notification,
                            )
                          }
                          className={`block w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                            !notification.is_read
                              ? "bg-blue-50/40"
                              : ""
                          }`}
                        >
                          <div className="flex gap-3">
                            <div
                              className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                                notification.is_read
                                  ? "bg-slate-200"
                                  : "bg-[#00366c]"
                              }`}
                            />

                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold text-slate-800">
                                {notification.title ||
                                  "Notification"}
                              </p>

                              <p className="mt-1 text-xs leading-5 text-slate-500">
                                {notification.message ||
                                  "—"}
                              </p>

                              <p className="mt-1 text-[10px] text-slate-400">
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

      <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <section className="mb-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50">
                <Wallet className="h-5 w-5 text-[#00366c]" />
              </div>

              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                Available
              </span>
            </div>

            <p className="text-sm text-slate-500">
              Total Available Balance
            </p>

            {loadingWallet ? (
              <div className="mt-2 h-8 w-40 animate-pulse rounded-lg bg-slate-100" />
            ) : (
              <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                {formatCompactMoney(
                  availableBalance,
                  selectedCurrency,
                )}
              </p>
            )}

            <p className="mt-2 text-xs text-slate-400">
              Wallet currency: {walletCurrency}
            </p>
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50">
              <Landmark className="h-5 w-5 text-amber-600" />
            </div>

            <p className="text-sm text-slate-500">
              Payout Account
            </p>

            <p className="mt-1 text-lg font-bold text-slate-900">
              {loadingBanks
                ? "Loading..."
                : bankDetails?.has_bank_account
                  ? bankDetails.bank_name ||
                    "Bank Account"
                  : "Not configured"}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              {maskAccountNumber(
                bankDetails?.bank_account_number,
              )}
            </p>

            <button
              type="button"
              onClick={() => setShowBankModal(true)}
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#00366c] hover:underline"
            >
              {bankDetails?.has_bank_account
                ? "Update bank account"
                : "Add bank account"}

              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50">
                <ShieldCheck className="h-5 w-5 text-[#00366c]" />
              </div>

              <span className="text-sm font-bold text-[#00366c]">
                {compliancePercentage}%
              </span>
            </div>

            <p className="text-sm text-slate-500">
              Compliance Overview
            </p>

            <p className="mt-1 text-lg font-bold text-slate-900">
              {verifiedComplianceCount}/
              {complianceItems.length} verified
            </p>

            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#00366c] transition-all"
                style={{
                  width: `${compliancePercentage}%`,
                }}
              />
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Globe2 className="h-5 w-5 text-[#00366c]" />

                  <h2 className="text-lg font-bold text-slate-900">
                    Global Payout
                  </h2>
                </div>

                <p className="mt-1 text-sm text-slate-500">
                  Choose your payout currency and enter the amount.
                </p>
              </div>

              <BarChart3 className="hidden h-5 w-5 text-slate-300 sm:block" />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="payout-currency"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Currency
                </label>

                <select
                  id="payout-currency"
                  value={selectedCurrency}
                  onChange={handleCurrencyChange}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                >
                  {currencyCodes.map((currency) => (
                    <option
                      key={currency}
                      value={currency}
                    >
                      {currency}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="payout-amount"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Amount
                </label>

                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                    {currencies[selectedCurrency].symbol}
                  </span>

                  <input
                    id="payout-amount"
                    type="number"
                    min="0"
                    value={amount}
                    onChange={(event) =>
                      setAmount(event.target.value)
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-12 pr-16 text-sm font-semibold outline-none transition focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
                  />

                  <button
                    type="button"
                    onClick={handleMax}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-bold text-[#00366c] hover:bg-blue-50"
                  >
                    MAX
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-5 rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-4 text-sm">
                <span className="text-slate-500">
                  Exchange rate
                </span>

                <span className="font-semibold text-slate-800">
                  1 USD ={" "}
                  {currencies[
                    selectedCurrency
                  ].rate.toLocaleString()}{" "}
                  {selectedCurrency}
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-4 text-sm">
                <span className="text-slate-500">
                  Processing fee
                </span>

                <span className="font-semibold text-slate-800">
                  {formatMoney(
                    processingFee,
                    selectedCurrency,
                    selectedCurrency === "NGN"
                      ? 0
                      : 2,
                  )}
                </span>
              </div>

              <div className="my-3 border-t border-slate-200" />

              <div className="flex items-center justify-between gap-4">
                <span className="font-semibold text-slate-700">
                  Total deduction
                </span>

                <span className="text-lg font-bold text-[#00366c]">
                  {formatMoney(
                    payoutTotal,
                    selectedCurrency,
                    selectedCurrency === "NGN"
                      ? 0
                      : 2,
                  )}
                </span>
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50/50 p-4">
              <div className="flex gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#00366c]" />

                <div>
                  <p className="text-sm font-semibold text-[#00366c]">
                    Payout destination
                  </p>

                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    {bankDetails?.has_bank_account
                      ? `${
                          bankDetails.bank_name ||
                          "Bank account"
                        } • ${maskAccountNumber(
                          bankDetails.bank_account_number,
                        )}`
                      : "No verified payout bank account is configured."}
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setShowPayoutModal(true)
              }
              className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] px-5 text-sm font-bold text-white transition hover:bg-[#0b4d91]"
            >
              Confirm Payout
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Tax Documentation
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Keep your compliance documents available in the vault.
                </p>
              </div>

              <FileText className="h-5 w-5 text-slate-300" />
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50">
                  <FileCheck2 className="h-5 w-5 text-[#00366c]" />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-800">
                    W-8BEN / Tax Certificate
                  </p>

                  {loadingDocuments ? (
                    <p className="mt-1 text-xs text-slate-400">
                      Loading document status...
                    </p>
                  ) : latestTaxDocument ? (
                    <p className="mt-1 text-xs text-slate-500">
                      {latestTaxDocument.is_verified
                        ? "Verified"
                        : "Pending verification"}{" "}
                      •{" "}
                      {formatDate(
                        latestTaxDocument.created_at,
                      )}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-slate-500">
                      No tax certificate uploaded
                    </p>
                  )}
                </div>

                {latestTaxDocument?.is_verified && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                )}
              </div>

              {latestTaxDocument?.document_url && (
                <a
                  href={latestTaxDocument.document_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#00366c] hover:underline"
                >
                  View document
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
              onChange={handleTaxFileSelected}
              className="hidden"
            />

            <button
              type="button"
              onClick={handleUpload}
              disabled={uploadingTaxDocument}
              className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#00366c] bg-white px-4 text-sm font-bold text-[#00366c] transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />

              {uploadingTaxDocument
                ? "Uploading..."
                : selectedTaxDocument
                  ? "Upload Another Certificate"
                  : "Upload Local Tax Certificate"}
            </button>

            {taxDocumentUrl && (
              <p className="mt-3 break-all rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                Uploaded file URL:
                <span className="ml-1 font-medium text-slate-700">
                  {taxDocumentUrl}
                </span>
              </p>
            )}

            <p className="mt-3 text-xs leading-5 text-slate-400">
              PDF, JPG, PNG or WEBP • Maximum 5 MB
            </p>
          </div>
        </section>

        <section className="mt-6 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Recent Transfers
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Your latest transaction activity.
              </p>
            </div>

            <Clock3 className="h-5 w-5 text-slate-300" />
          </div>

          {loadingTransactions ? (
            <div className="space-y-3">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-16 animate-pulse rounded-2xl bg-slate-100"
                />
              ))}
            </div>
          ) : recentTransfers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 px-5 py-10 text-center">
              <Activity className="mx-auto h-8 w-8 text-slate-300" />

              <p className="mt-3 text-sm font-semibold text-slate-700">
                No recent transfers
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Your transaction activity will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTransfers.map((transfer) => (
                <button
                  type="button"
                  key={transfer.id}
                  onClick={() =>
                    void handleTransactionClick(
                      transfer.id,
                    )
                  }
                  className="flex w-full items-center gap-3 py-4 text-left transition hover:bg-slate-50"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50">
                    <Landmark className="h-5 w-5 text-[#00366c]" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-800">
                      {transfer.bank}
                    </p>

                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-400">
                        {transfer.currency}
                      </span>

                      <span className="text-xs text-slate-300">
                        •
                      </span>

                      <span className="text-xs text-slate-400">
                        {transfer.date}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-bold text-slate-800">
                      {formatCompactMoney(
                        transfer.amount,
                        transfer.currency,
                      )}
                    </p>

                    <span
                      className={`mt-1 inline-flex rounded-full px-2 py-1 text-[10px] font-bold capitalize ${statusClass(
                        transfer.status,
                      )}`}
                    >
                      {transfer.statusLabel}
                    </span>
                  </div>

                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="mt-6 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Compliance Overview
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Your current KYC and document verification status.
              </p>
            </div>

            <ShieldCheck className="h-5 w-5 text-[#00366c]" />
          </div>

          {loadingVerification ? (
            <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {complianceItems.map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl border border-slate-100 bg-slate-50 p-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-700">
                      {item.label}
                    </p>

                    {item.verified ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertCircle className="h-5 w-5 shrink-0 text-amber-500" />
                    )}
                  </div>

                  <p
                    className={`mt-2 text-xs font-semibold ${
                      item.verified
                        ? "text-emerald-700"
                        : "text-amber-700"
                    }`}
                  >
                    {item.verified
                      ? "Verified"
                      : "Pending"}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
            <span>
              KYC status:{" "}
              <strong className="capitalize text-slate-700">
                {verification?.kyc_status ||
                  "Not available"}
              </strong>
            </span>

            <span>
              Documents:{" "}
              <strong className="text-slate-700">
                {documents.length}
              </strong>
            </span>

            <span>
              Supported payout currencies:{" "}
              <strong className="text-slate-700">
                {currencyCodes.length}
              </strong>
            </span>
          </div>
        </section>
      </main>

      {showPayoutModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-[24px] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Confirm Payout
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Review your payout details before continuing.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowPayoutModal(false)
                }
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close payout confirmation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-3 rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-slate-500">
                  Amount
                </span>

                <span className="font-bold text-slate-800">
                  {formatMoney(
                    numericAmount,
                    selectedCurrency,
                    selectedCurrency === "NGN"
                      ? 0
                      : 2,
                  )}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-slate-500">
                  Processing fee
                </span>

                <span className="font-semibold text-slate-800">
                  {formatMoney(
                    processingFee,
                    selectedCurrency,
                    selectedCurrency === "NGN"
                      ? 0
                      : 2,
                  )}
                </span>
              </div>

              <div className="border-t border-slate-200 pt-3">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-semibold text-slate-700">
                    Total
                  </span>

                  <span className="text-lg font-bold text-[#00366c]">
                    {formatMoney(
                      payoutTotal,
                      selectedCurrency,
                      selectedCurrency === "NGN"
                        ? 0
                        : 2,
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50 p-4">
              <p className="text-xs leading-5 text-[#00366c]">
                Destination:{" "}
                <strong>
                  {bankDetails?.has_bank_account
                    ? `${
                        bankDetails.bank_name ||
                        "Bank"
                      } • ${maskAccountNumber(
                        bankDetails.bank_account_number,
                      )}`
                    : "No verified bank account"}
                </strong>
              </p>
            </div>

            <button
              type="button"
              onClick={handleConfirmPayout}
              className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] text-sm font-bold text-white hover:bg-[#0b4d91]"
            >
              Confirm & Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {showBankModal && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-[24px] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {bankDetails?.has_bank_account
                    ? "Update Payout Bank"
                    : "Add Payout Bank"}
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Your account will be verified before it is saved.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setShowBankModal(false)
                }
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close bank form"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {bankDetails?.has_bank_account && (
              <div className="mt-4 rounded-2xl bg-blue-50 p-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />

                  <div>
                    <p className="text-sm font-semibold text-[#00366c]">
                      Current account
                    </p>

                    <p className="mt-1 text-xs text-slate-600">
                      {bankDetails.bank_name} •{" "}
                      {maskAccountNumber(
                        bankDetails.bank_account_number,
                      )}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-5">
              <label
                htmlFor="bank"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Bank
              </label>

              <select
                id="bank"
                value={selectedBankCode}
                onChange={(event) =>
                  setSelectedBankCode(
                    event.target.value,
                  )
                }
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
              >
                <option value="">
                  {loadingBanks
                    ? "Loading banks..."
                    : "Select bank"}
                </option>

                {banks.map((bank) => (
                  <option
                    key={bank.code}
                    value={bank.code}
                  >
                    {bank.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4">
              <label
                htmlFor="account-number"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Account Number
              </label>

              <input
                id="account-number"
                type="text"
                inputMode="numeric"
                maxLength={10}
                value={bankAccountNumber}
                onChange={(event) =>
                  setBankAccountNumber(
                    event.target.value
                      .replace(/\D/g, "")
                      .slice(0, 10),
                  )
                }
                placeholder="0123456789"
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-[#00366c] focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleSaveBank()}
              disabled={
                savingBank || loadingBanks
              }
              className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00366c] text-sm font-bold text-white transition hover:bg-[#0b4d91] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {savingBank ? (
                "Verifying account..."
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Save Bank Account
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {showTransactionDetails &&
        selectedTransaction && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/50 p-4">
            <div className="w-full max-w-lg rounded-[24px] bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Transaction Details
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    {selectedTransaction.reference ||
                      selectedTransaction.id}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowTransactionDetails(
                      false,
                    );
                    setSelectedTransaction(null);
                  }}
                  className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Close transaction details"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5 space-y-3">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-xs text-slate-400">
                    Transaction
                  </p>

                  <p className="mt-1 font-semibold text-slate-800">
                    {getTransactionLabel(
                      selectedTransaction,
                    )}
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-100 p-4">
                    <p className="text-xs text-slate-400">
                      Amount
                    </p>

                    <p className="mt-1 font-bold text-slate-800">
                      {formatCompactMoney(
                        Number(
                          selectedTransaction.amount ??
                            0,
                        ),
                        normalizeCurrency(
                          selectedTransaction.currency,
                        ),
                      )}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-100 p-4">
                    <p className="text-xs text-slate-400">
                      Status
                    </p>

                    <span
                      className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-bold capitalize ${statusClass(
                        selectedTransaction.status,
                      )}`}
                    >
                      {normalizeStatus(
                        selectedTransaction.status,
                      ) || "Unknown"}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-100 p-4">
                  <p className="text-xs text-slate-400">
                    Date
                  </p>

                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {formatDate(
                      selectedTransaction.created_at,
                    )}
                  </p>
                </div>

                {selectedTransaction.property && (
                  <div className="rounded-2xl border border-slate-100 p-4">
                    <p className="text-xs text-slate-400">
                      Property
                    </p>

                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      {selectedTransaction.property
                        .property_title ||
                        "Property"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {[
                        selectedTransaction.property
                          .city,
                        selectedTransaction.property
                          .state,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  </div>
                )}

                {selectedTransaction.escrow && (
                  <div className="rounded-2xl border border-slate-100 p-4">
                    <p className="text-xs text-slate-400">
                      Escrow status
                    </p>

                    <p className="mt-1 text-sm font-semibold capitalize text-slate-800">
                      {normalizeStatus(
                        selectedTransaction.escrow
                          .status,
                      ) || "Unknown"}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
    </div>
  );
}
