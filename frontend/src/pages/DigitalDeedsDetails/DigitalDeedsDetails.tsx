import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  Check,
  Copy,
  Download,
  FileCheck2,
  Gavel,
  Home,
  Landmark,
  Menu,
  MapPin,
  PersonStanding,
  ReceiptText,
  Search,
  ShieldCheck,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import api from "../../services/api";

type ApiResponse<T> = {
  success?: boolean;
  data: T;
  message?: string;
};

type PropertyImage = {
  id?: string;
  url?: string;
  is_primary?: boolean;
};

type PropertyReview = {
  id?: string;
  rating?: number;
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
  country?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking_spaces?: number;
  property_description?: string;
  images?: PropertyImage[];
  amenities?: unknown[];
  reviews?: PropertyReview[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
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
};

type InvestmentProperty = {
  id?: string;
  property_title?: string;
  total_shares?: number;
  price_per_share?: string | number;
  purchased_shares?: number;
  available_shares?: number;
  total_investors?: number;
  percentage_sold?: number;
};

type Investment = {
  id?: string;
  shares_purchased?: number;
  price_per_share?: string | number;
  total_amount?: number | string;
  shares?: number;
  status?: string;
  property_id?: string;
  property?: {
    id?: string;
    property_title?: string;
  };
};

type InvestmentPortfolio = {
  data?: Investment[];
  summary?: {
    total_investments?: number;
    total_invested?: number | string;
  };
};

type TransactionStats = {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  total_amount_spent?: number | string;
};

type User = {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string | null;
  role?: string;
  status?: string;
  is_verified?: boolean;
};

type WalletData = {
  id?: string;
  user_id?: string;
  balance?: string | number;
  currency?: string;
  is_active?: boolean;
};

type Notification = {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
};

type VerificationResult = {
  verified?: boolean;
  is_admin_verified?: boolean;
  document_name?: string;
  document_type?: string;
  owner?: {
    id?: string;
    first_name?: string;
    last_name?: string;
  };
  property?: {
    id?: string;
    property_title?: string;
    city?: string;
  };
  uploaded_at?: string;
};

type PaymentInitialization = {
  authorization_url?: string;
  access_code?: string;
  reference?: string;
};

const marketData = [
  { month: "Jan", value: 60 },
  { month: "Feb", value: 65 },
  { month: "Mar", value: 55 },
  { month: "Apr", value: 75 },
  { month: "May", value: 70 },
  { month: "Jun", value: 85 },
  { month: "Jul", value: 80 },
  { month: "Aug", value: 90 },
  { month: "Sep", value: 85 },
  { month: "Oct", value: 100 },
];

const formatMoney = (
  value: string | number | undefined,
  currency = "NGN",
): string => {
  const amount = Number(value ?? 0);

  if (!Number.isFinite(amount)) {
    return `${currency} 0.00`;
  }

  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
};

const formatDate = (value?: string): string => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-NG", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }

  return "Unable to complete the request. Please try again.";
};

function DigitalDeedsDetails() {
  const { id: routePropertyId } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const [period, setPeriod] = useState("6M");
  const [copied, setCopied] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [property, setProperty] = useState<Property | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDocument, setSelectedDocument] = useState<Document | null>(
    null,
  );
  const [investmentProperty, setInvestmentProperty] =
    useState<InvestmentProperty | null>(null);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [verification, setVerification] =
    useState<VerificationResult | null>(null);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const propertyId = useMemo(() => {
    if (routePropertyId) {
      return routePropertyId;
    }

    const searchParams = new URLSearchParams(location.search);

    return (
      searchParams.get("propertyId") ||
      searchParams.get("property_id") ||
      searchParams.get("id") ||
      ""
    );
  }, [routePropertyId, location.search]);

  const paymentReference = useMemo(() => {
    const searchParams = new URLSearchParams(location.search);

    return (
      searchParams.get("reference") ||
      searchParams.get("trxref") ||
      searchParams.get("ref") ||
      ""
    );
  }, [location.search]);

  const userName = useMemo(() => {
    const name = [user?.first_name, user?.last_name]
      .filter(Boolean)
      .join(" ")
      .trim();

    return name || "Heritage Member";
  }, [user]);

  const userInitials = useMemo(() => {
    const first = user?.first_name?.charAt(0) || "H";
    const last = user?.last_name?.charAt(0) || "M";

    return `${first}${last}`.toUpperCase();
  }, [user]);

  const primaryImage = useMemo(() => {
    const image =
      property?.images?.find((item) => item.is_primary && item.url) ||
      property?.images?.find((item) => item.url);

    return (
      image?.url ||
      "https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1600&q=85"
    );
  }, [property]);

  const propertyCurrency = property?.currency || "NGN";

  const totalPropertyValue = Number(property?.price ?? 0);

  const purchasedShares = Number(
    investmentProperty?.purchased_shares ??
      investments.reduce(
        (total, investment) =>
          total + Number(investment.shares_purchased ?? investment.shares ?? 0),
        0,
      ),
  );

  const totalShares = Number(investmentProperty?.total_shares ?? 0);

  const ownershipPercentage =
    totalShares > 0
      ? (purchasedShares / totalShares) * 100
      : Number(investmentProperty?.percentage_sold ?? 0);

  const holdingsValue =
    totalPropertyValue > 0 && ownershipPercentage > 0
      ? totalPropertyValue * (ownershipPercentage / 100)
      : 0;

  const acquisitionValue = Number(
    investments.reduce(
      (total, investment) =>
        total +
        Number(
          investment.total_amount ??
            Number(investment.shares_purchased ?? investment.shares ?? 0) *
              Number(investment.price_per_share ?? 0),
        ),
      0,
    ),
  );

  const roi =
    acquisitionValue > 0 && holdingsValue > 0
      ? ((holdingsValue - acquisitionValue) / acquisitionValue) * 100
      : 0;

  const deed = selectedDocument || documents[0] || null;

  const deedHash =
    deed?.qr_code ||
    deed?.id ||
    property?.id ||
    "No blockchain verification identifier available";

  const deedStatus = deed?.is_verified
    ? "Verified & Active"
    : property?.is_verified
      ? "Verified & Active"
      : "Pending Verification";

  const address = [
    property?.address,
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const loadPageData = async () => {
    if (!propertyId) {
      setError(
        "A property ID is required to load this digital deed. Open the deed from the wallet or provide a property ID.",
      );
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const results = await Promise.allSettled([
      api<ApiResponse<Property>>(`/property/${propertyId}`),
      api<ApiResponse<{
        property_id?: string;
        property_title?: string;
        data?: Document[];
        total?: number;
      }>>(`/document-vault/property/${propertyId}`),
      api<ApiResponse<InvestmentProperty>>(
        `/investment/property/${propertyId}`,
      ),
      api<ApiResponse<InvestmentPortfolio>>("/investment/my-investments"),
      api<TransactionStats>("/transaction/stats/my-stat"),
      api<ApiResponse<User>>("/user/fetch-user"),
      api<ApiResponse<WalletData>>("/user/my-wallet"),
      api<Notification[]>("/notification/my-notifications"),
    ]);

    const propertyResult = results[0];
    const documentsResult = results[1];
    const investmentPropertyResult = results[2];
    const investmentsResult = results[3];
    const statsResult = results[4];
    const userResult = results[5];
    const walletResult = results[6];
    const notificationsResult = results[7];

    if (propertyResult.status === "fulfilled") {
      setProperty(propertyResult.value.data);
    }

    if (documentsResult.status === "fulfilled") {
      const documentData = documentsResult.value.data;
      const list = Array.isArray(documentData.data)
        ? documentData.data
        : [];

      setDocuments(list);
      setSelectedDocument(list[0] || null);
    }

    if (investmentPropertyResult.status === "fulfilled") {
      setInvestmentProperty(investmentPropertyResult.value.data);
    }

    if (investmentsResult.status === "fulfilled") {
      const portfolio = investmentsResult.value.data;
      const portfolioItems = Array.isArray(portfolio?.data)
        ? portfolio.data
        : [];

      setInvestments(
        portfolioItems.filter(
          (investment) =>
            !investment.property_id ||
            investment.property_id === propertyId ||
            investment.property?.id === propertyId,
        ),
      );
    }

    if (statsResult.status === "fulfilled") {
      setTransactionStats(statsResult.value);
    }

    if (userResult.status === "fulfilled") {
      setUser(userResult.value.data);
    }

    if (walletResult.status === "fulfilled") {
      setWallet(walletResult.value.data);
    }

    if (notificationsResult.status === "fulfilled") {
      setNotifications(
        Array.isArray(notificationsResult.value)
          ? notificationsResult.value
          : [],
      );
    }

    const requiredResults = [
      propertyResult,
      documentsResult,
      investmentPropertyResult,
    ];

    if (requiredResults.every((result) => result.status === "rejected")) {
      setError("Unable to load the digital deed data.");
    }

    setLoading(false);
  };

  const verifyDocument = async (documentToVerify: Document) => {
    if (!documentToVerify.qr_code) {
      setError("This document does not contain a QR verification code.");
      return;
    }

    try {
      setActionLoading(true);
      setError("");

      const qrCode = documentToVerify.qr_code.split("/").filter(Boolean).pop();

      if (!qrCode) {
        throw new Error("Invalid document QR verification code.");
      }

      const response = await api<ApiResponse<VerificationResult>>(
        `/document-vault/verify/${encodeURIComponent(qrCode)}`,
      );

      setVerification(response.data);
      setSelectedDocument(documentToVerify);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCertificateDownload = () => {
    if (!deed?.document_url) {
      setError("No certificate document is available for this deed.");
      return;
    }

    window.open(deed.document_url, "_blank", "noopener,noreferrer");
  };

  const copyHash = async () => {
    try {
      await navigator.clipboard.writeText(deedHash);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const markNotificationAsRead = async (notificationId: string) => {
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
      setError(getErrorMessage(requestError));
    }
  };

  const markAllNotificationsAsRead = async () => {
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
      setError(getErrorMessage(requestError));
    }
  };

  const handleIncreaseStake = async () => {
    if (!propertyId) {
      setError("Property ID is missing.");
      return;
    }

    const availableShares = Number(
      investmentProperty?.available_shares ?? 0,
    );

    const sharesInput = window.prompt(
      availableShares > 0
        ? `How many shares would you like to purchase? Available shares: ${availableShares}`
        : "How many shares would you like to purchase?",
      "1",
    );

    if (sharesInput === null) {
      return;
    }

    const shares = Number(sharesInput);

    if (!Number.isInteger(shares) || shares <= 0) {
      setError("Please enter a valid whole number of shares.");
      return;
    }

    if (availableShares > 0 && shares > availableShares) {
      setError(`Only ${availableShares} shares are currently available.`);
      return;
    }

    const pricePerShare = Number(
      investmentProperty?.price_per_share ?? 0,
    );

    if (!pricePerShare) {
      setError("The current price per share is unavailable.");
      return;
    }

    const amount = shares * pricePerShare;

    try {
      setActionLoading(true);
      setError("");

      sessionStorage.setItem(
        "digital_deed_pending_investment",
        JSON.stringify({
          propertyId,
          shares,
        }),
      );

      const callbackUrl = `${window.location.origin}${window.location.pathname}?propertyId=${encodeURIComponent(
        propertyId,
      )}`;

      const paymentResponse = await api<
        ApiResponse<PaymentInitialization> | PaymentInitialization
      >("/payment/initialize-payment", {
        method: "POST",
        body: JSON.stringify({
          amount,
          type: "property_purchase",
          property_id: propertyId,
          currency: propertyCurrency,
          callback_url: callbackUrl,
        }),
      });

      const paymentData =
        "data" in paymentResponse
          ? paymentResponse.data
          : paymentResponse;

      if (!paymentData?.authorization_url) {
        throw new Error(
          "Payment initialization did not return a Paystack authorization URL.",
        );
      }

      window.location.href = paymentData.authorization_url;
    } catch (requestError) {
      sessionStorage.removeItem("digital_deed_pending_investment");
      setError(getErrorMessage(requestError));
      setActionLoading(false);
    }
  };

  const completePendingInvestment = async (reference: string) => {
    const pendingInvestment = sessionStorage.getItem(
      "digital_deed_pending_investment",
    );

    if (!pendingInvestment) {
      return;
    }

    try {
      setActionLoading(true);
      setError("");

      const paymentResponse = await api<{
        message?: string;
        status?: string;
        reference?: string;
        amount?: string | number;
      }>(`/payment/verify/${encodeURIComponent(reference)}`);

      if (paymentResponse.status !== "in_escrow") {
        throw new Error(
          paymentResponse.message || "Payment verification was not completed.",
        );
      }

      const pending = JSON.parse(pendingInvestment) as {
        propertyId: string;
        shares: number;
      };

      await api<ApiResponse<unknown>>("/investment/invest", {
        method: "POST",
        body: JSON.stringify({
          property_id: pending.propertyId,
          shares: pending.shares,
        }),
      });

      sessionStorage.removeItem("digital_deed_pending_investment");

      await loadPageData();

      navigate(
        `${window.location.pathname}?propertyId=${encodeURIComponent(
          pending.propertyId,
        )}`,
        { replace: true },
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setActionLoading(false);
    }
  };

  useEffect(() => {
    void loadPageData();
  }, [propertyId]);

  useEffect(() => {
    if (!paymentReference) {
      return;
    }

    void completePendingInvestment(paymentReference);
  }, [paymentReference]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[#00366c]" />
          <p className="text-sm font-semibold text-[#00366c]">
            Preparing for DomyHeritage
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-12">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 hover:text-[#00366c] md:hidden"
              aria-label="Open navigation"
            >
              {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white shadow-sm">
                <Landmark size={20} />
              </div>
              <span className="text-lg font-extrabold tracking-tight text-[#00366c]">
                DomyHeritage
              </span>
            </Link>
          </div>

          <div className="relative flex items-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={() => setNotificationsOpen((open) => !open)}
              className="relative rounded-xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#00366c]"
              aria-label="Notifications"
            >
              <Bell size={20} />

              {notifications.some(
                (notification) => !notification.is_read,
              ) && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#f6be39]" />
              )}
            </button>

            {notificationsOpen && (
              <div className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-32px))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <div>
                    <p className="text-sm font-extrabold text-[#00366c]">
                      Notifications
                    </p>
                    <p className="text-xs text-slate-400">
                      {notifications.length} notification
                      {notifications.length === 1 ? "" : "s"}
                    </p>
                  </div>

                  {notifications.some(
                    (notification) => !notification.is_read,
                  ) && (
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsAsRead()}
                      className="text-xs font-bold text-[#00366c] hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="px-4 py-8 text-center text-sm text-slate-400">
                      No notifications
                    </div>
                  ) : (
                    notifications.map((notification) => (
                      <button
                        key={notification.id}
                        type="button"
                        onClick={() => {
                          if (!notification.is_read) {
                            void markNotificationAsRead(notification.id);
                          }
                        }}
                        className={`w-full border-b border-slate-100 px-4 py-3 text-left transition hover:bg-slate-50 ${
                          notification.is_read ? "" : "bg-blue-50/50"
                        }`}
                      >
                        <div className="flex gap-3">
                          <div
                            className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                              notification.is_read
                                ? "bg-slate-300"
                                : "bg-[#f6be39]"
                            }`}
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-800">
                              {notification.title || "Notification"}
                            </p>
                            <p className="mt-1 text-xs leading-5 text-slate-500">
                              {notification.message || "New notification"}
                            </p>
                            <p className="mt-1 text-[10px] font-semibold text-slate-400">
                              {formatDate(notification.created_at)}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            <div className="hidden items-center gap-3 border-l border-slate-200 pl-5 sm:flex">
              <span className="text-sm font-semibold text-[#00366c]">
                {userName}
              </span>

              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt={userName}
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0b4d91] text-sm font-bold text-white">
                  {userInitials}
                </div>
              )}
            </div>

            <Link
              to="/profile"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0b4d91] text-sm font-bold text-white sm:hidden"
              aria-label="Profile"
            >
              {userInitials}
            </Link>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
            <div className="grid grid-cols-3 gap-2 text-xs font-semibold text-slate-600">
              <Link
                to="/"
                className="flex flex-col items-center gap-1 rounded-xl p-3 hover:bg-slate-50"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Home size={18} />
                Home
              </Link>

              <Link
                to="/explore-properties"
                className="flex flex-col items-center gap-1 rounded-xl p-3 hover:bg-slate-50"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Search size={18} />
                Explore
              </Link>

              <Link
                to="/wallet"
                className="flex flex-col items-center gap-1 rounded-xl bg-slate-50 p-3 text-[#00366c]"
                onClick={() => setMobileMenuOpen(false)}
              >
                <Wallet size={18} />
                Wallet
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1280px] px-4 pb-28 pt-6 sm:px-6 lg:px-12 lg:pb-16 lg:pt-8">
        {error && (
          <div className="mb-6 flex items-start justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setError("")}
              className="shrink-0 rounded-lg p-1 hover:bg-red-100"
              aria-label="Dismiss error"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {verification && (
          <div
            className={`mb-6 rounded-2xl border p-4 ${
              verification.verified
                ? "border-emerald-200 bg-emerald-50"
                : "border-red-200 bg-red-50"
            }`}
          >
            <div className="flex items-start gap-3">
              <ShieldCheck
                size={21}
                className={
                  verification.verified
                    ? "text-emerald-700"
                    : "text-red-700"
                }
              />

              <div>
                <p
                  className={`text-sm font-extrabold ${
                    verification.verified
                      ? "text-emerald-800"
                      : "text-red-800"
                  }`}
                >
                  {verification.verified
                    ? "Document verification successful"
                    : "Document verification failed"}
                </p>

                <p className="mt-1 text-xs leading-5 text-slate-600">
                  {verification.document_name || deed?.document_name || "Document"}
                  {verification.is_admin_verified
                    ? " • Admin verified"
                    : ""}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Breadcrumb */}
        <div className="mb-6 flex items-center gap-2 text-sm text-slate-500">
          <Link
            to="/wallet"
            className="flex items-center gap-1.5 font-semibold transition hover:text-[#00366c]"
          >
            <ArrowLeft size={17} />
            <span>Back to Wallet</span>
          </Link>

          <span className="text-slate-300">/</span>

          <span>
            Digital Deed #{deed?.id?.slice(-8) || property?.id?.slice(-8) || "—"}
          </span>
        </div>

        {/* Asset Header */}
        <section className="mb-8 lg:mb-10">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#fff1c9] px-3 py-1.5 text-xs font-bold text-[#795900]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#795900]" />
                Investment Grade
                <span className="text-[#b48600]">•</span>
                {property?.availability_status ||
                  property?.status ||
                  "Active"}
              </div>

              <h1 className="max-w-3xl text-3xl font-extrabold tracking-tight text-[#00366c] sm:text-4xl lg:text-[40px] lg:leading-tight">
                {property?.property_title || "Digital Deed"}
              </h1>

              <p className="mt-2 flex items-start gap-1.5 text-sm leading-6 text-slate-500 sm:text-base">
                <MapPin className="mt-0.5 shrink-0" size={17} />
                <span>{address || "Property address unavailable"}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:flex">
              <button
                type="button"
                onClick={() =>
                  setError(
                    "Asset transfer is not currently supported by a documented backend API.",
                  )
                }
                className="rounded-xl border border-[#00366c] px-5 py-3 text-sm font-bold text-[#00366c] transition hover:bg-blue-50 active:scale-[0.98]"
              >
                Transfer
              </button>

              <button
                type="button"
                onClick={() =>
                  setError(
                    "Asset liquidation is not currently supported by a documented backend API.",
                  )
                }
                className="rounded-xl bg-[#00366c] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#0b4d91] hover:shadow-lg active:scale-[0.98]"
              >
                Liquidate Asset
              </button>
            </div>
          </div>
        </section>

        {/* Main Bento */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Property Preview */}
          <section className="overflow-hidden rounded-[20px] border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg lg:col-span-8">
            <div className="relative h-64 overflow-hidden bg-slate-200 sm:h-80 lg:h-[400px]">
              <img
                src={primaryImage}
                alt={property?.property_title || "Property"}
                className="h-full w-full object-cover"
              />

              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-transparent" />

              <div className="absolute right-4 top-4 inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/80 px-3.5 py-2 text-sm font-bold text-[#00366c] shadow-sm backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-[#f6be39]" />
                <span>{deedStatus === "Verified & Active" ? "Verified Deed" : "Deed"}</span>
              </div>
            </div>

            <div className="p-5 sm:p-6 lg:p-7">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 sm:gap-8">
                <div>
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Total Value
                  </p>
                  <p className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                    {formatMoney(totalPropertyValue, propertyCurrency)}
                  </p>
                </div>

                <div>
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Your Stake
                  </p>
                  <p className="text-xl font-extrabold text-[#795900] sm:text-2xl">
                    {ownershipPercentage.toFixed(2)}%
                  </p>
                </div>

                <div>
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Holdings Value
                  </p>
                  <p className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                    {formatMoney(holdingsValue, propertyCurrency)}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Ownership */}
          <div className="flex flex-col gap-6 lg:col-span-4">
            <section className="flex-1 rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-6">
              <h2 className="mb-5 flex items-center gap-2 text-sm font-bold text-[#00366c]">
                <Wallet size={19} />
                Ownership Analytics
              </h2>

              <div className="space-y-6">
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="text-sm text-slate-500">
                      Fractional Units
                    </span>

                    <span className="text-sm font-bold text-slate-900">
                      {purchasedShares.toLocaleString()} /{" "}
                      {totalShares.toLocaleString()}
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-[#00366c]"
                      style={{
                        width: `${Math.min(
                          Math.max(ownershipPercentage, 0),
                          100,
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-100 p-4">
                  <div className="min-w-0">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Acquisition Price
                    </p>

                    <p className="truncate text-base font-extrabold text-slate-900 sm:text-lg">
                      {formatMoney(acquisitionValue, propertyCurrency)}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      ROI (Life)
                    </p>

                    <p
                      className={`text-base font-extrabold sm:text-lg ${
                        roi >= 0 ? "text-[#795900]" : "text-red-600"
                      }`}
                    >
                      {roi >= 0 ? "+" : ""}
                      {roi.toFixed(2)}%
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCertificateDownload}
                  disabled={!deed?.document_url}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-3 text-sm font-bold text-[#00366c] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download size={18} />
                  Certificate of Title
                </button>

                {documents.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Deed Documents
                    </p>

                    {documents.map((document) => (
                      <div
                        key={document.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedDocument(document)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="truncate text-xs font-bold text-slate-800">
                            {document.document_name || "Document"}
                          </p>
                          <p className="mt-0.5 text-[10px] text-slate-400">
                            {document.document_type || "Document"}
                          </p>
                        </button>

                        {document.qr_code && (
                          <button
                            type="button"
                            disabled={actionLoading}
                            onClick={() => void verifyDocument(document)}
                            className="shrink-0 rounded-lg bg-white px-2.5 py-1.5 text-[10px] font-bold text-[#00366c] shadow-sm ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-50"
                          >
                            Verify
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => void handleIncreaseStake()}
                className="rounded-[20px] bg-[#ffdfa0] p-4 text-left text-[#261a00] transition hover:-translate-y-0.5 hover:shadow-md disabled:cursor-wait disabled:opacity-60"
              >
                <TrendingUp size={21} className="mb-2" />
                <p className="text-sm font-bold leading-tight">
                  {actionLoading ? "Processing..." : "Increase Stake"}
                </p>
              </button>

              <Link
                to="/transactions"
                className="rounded-[20px] bg-[#dde2f3] p-4 text-left text-[#161c27] transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <ReceiptText size={21} className="mb-2" />
                <p className="text-sm font-bold leading-tight">
                  View Ledger
                </p>
              </Link>
            </div>
          </div>

          {/* Market Valuation */}
          <section className="rounded-[20px] border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-6 lg:col-span-7">
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#00366c]">
                <TrendingUp size={19} />
                Market Valuation Trend
              </h2>

              <div className="flex w-fit items-center gap-1 rounded-lg bg-slate-100 p-1">
                {["6M", "1Y", "ALL"].map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setPeriod(item)}
                    className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${
                      period === item
                        ? "bg-white text-[#00366c] shadow-sm"
                        : "text-slate-400 hover:text-slate-700"
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative h-48 overflow-hidden">
              <div className="absolute inset-0 flex flex-col justify-between">
                {[100, 75, 50, 25, 0].map((line) => (
                  <div
                    key={line}
                    className="border-t border-dashed border-slate-100"
                  />
                ))}
              </div>

              <div className="absolute inset-x-2 bottom-0 top-2 flex items-end gap-1.5 sm:gap-2">
                {marketData.map((item, index) => (
                  <div
                    key={`${item.month}-${index}`}
                    className="group flex h-full flex-1 items-end"
                  >
                    <div
                      className={`w-full rounded-t-sm transition-all duration-300 group-hover:bg-[#0b4d91] ${
                        index === marketData.length - 1
                          ? "bg-[#00366c]"
                          : "bg-[#00366c]/10"
                      }`}
                      style={{ height: `${item.value}%` }}
                      title={`${item.month}: ${item.value}%`}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 flex justify-between border-t border-slate-200 pt-4 text-[11px] font-medium text-slate-400">
              <span>Jan 2024</span>
              <span className="hidden sm:block">Mar 2024</span>
              <span>Jun 2024</span>
              <span>Aug 2024</span>
            </div>

            <p className="mt-3 text-[10px] text-slate-400">
              Market valuation history is not currently exposed by the
              documented property APIs.
            </p>
          </section>

          {/* Blockchain Verification */}
          <section className="rounded-[20px] bg-[#303643] p-5 text-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-lg sm:p-6 lg:col-span-5">
            <h2 className="mb-5 flex items-center gap-2 text-sm font-bold">
              <ShieldCheck size={19} />
              Blockchain Identity
            </h2>

            <div className="space-y-4">
              <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-300/70">
                  Verification Identifier
                </p>

                <div className="flex min-w-0 items-center justify-between gap-3">
                  <span className="min-w-0 truncate font-mono text-xs text-slate-100 sm:text-sm">
                    {deedHash}
                  </span>

                  <button
                    type="button"
                    onClick={copyHash}
                    className="shrink-0 rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
                    aria-label="Copy verification identifier"
                    title="Copy identifier"
                  >
                    {copied ? <Check size={17} /> : <Copy size={17} />}
                  </button>
                </div>

                {copied && (
                  <p className="mt-2 text-xs font-semibold text-[#ffdfa0]">
                    Verification identifier copied
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-300/60">
                    Verification
                  </p>

                  <p className="text-sm font-bold">
                    {verification?.verified || deed?.is_verified
                      ? "Verified"
                      : "Not Verified"}
                  </p>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/5 p-4">
                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-300/60">
                    Created
                  </p>

                  <p className="text-sm font-bold">
                    {formatDate(deed?.created_at)}
                  </p>
                </div>
              </div>

              {deed?.qr_code && (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => void verifyDocument(deed)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/10 py-3 text-sm font-bold text-white transition hover:bg-white/15 disabled:opacity-50"
                >
                  <ShieldCheck size={17} />
                  {actionLoading ? "Verifying..." : "Verify Deed"}
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setError(
                    "Blockchain explorer data is not currently exposed by a documented backend API.",
                  )
                }
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-bold text-[#303643] transition hover:bg-slate-100"
              >
                Explore On Explorer
                <ArrowUpRight size={17} />
              </button>
            </div>
          </section>
        </div>

        {/* Liquidation Advisory */}
        <section className="mt-6 rounded-[20px] border border-red-200 bg-red-50 p-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-700">
                <Gavel size={21} />
              </div>

              <div>
                <h2 className="text-sm font-extrabold text-red-800">
                  Liquidation Advisory
                </h2>

                <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">
                  Liquidation requests require a dedicated backend endpoint,
                  which is not currently present in the documented API set.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setError(
                  "Liquidation cannot be started because no documented liquidation API is available.",
                )
              }
              className="w-full shrink-0 rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-red-700 sm:w-auto"
            >
              Start Process
            </button>
          </div>
        </section>

        {/* Deed Information */}
        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: FileCheck2,
              label: "Deed Status",
              value: deedStatus,
            },
            {
              icon: Landmark,
              label: "Asset Type",
              value:
                property?.property_category ||
                property?.property_type ||
                "Property",
            },
            {
              icon: ShieldCheck,
              label: "Ownership",
              value: deed?.is_verified
                ? "Blockchain Verified"
                : "Verification Pending",
            },
            {
              icon: PersonStanding,
              label: "Deed ID",
              value:
                deed?.id ||
                property?.id ||
                "Unavailable",
            },
          ].map(({ icon: Icon, label, value }) => (
            <div
              key={label}
              className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#00366c]">
                <Icon size={19} />
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {label}
                </p>

                <p className="mt-0.5 truncate text-sm font-bold text-slate-800">
                  {value}
                </p>
              </div>
            </div>
          ))}
        </section>

        {/* Wallet / Transaction Information */}
        <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Wallet Balance
            </p>

            <p className="mt-2 text-xl font-extrabold text-[#00366c]">
              {formatMoney(wallet?.balance, wallet?.currency || propertyCurrency)}
            </p>

            <p className="mt-1 text-xs text-slate-400">
              {wallet?.is_active ? "Active wallet" : "Wallet status unavailable"}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Total Transactions
            </p>

            <p className="mt-2 text-xl font-extrabold text-[#00366c]">
              {transactionStats?.total_transactions ?? 0}
            </p>

            <p className="mt-1 text-xs text-slate-400">
              Completed: {transactionStats?.completed ?? 0}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Total Amount Spent
            </p>

            <p className="mt-2 text-xl font-extrabold text-[#00366c]">
              {formatMoney(
                transactionStats?.total_amount_spent,
                propertyCurrency,
              )}
            </p>

            <p className="mt-1 text-xs text-slate-400">
              Authenticated account activity
            </p>
          </div>
        </section>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-2 backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-4">
          <Link
            to="/dashboard"
            className="flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-bold text-slate-500"
          >
            <Home size={19} />
            Home
          </Link>

          <Link
            to="/property-search-filters"
            className="flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-bold text-slate-500"
          >
            <Search size={19} />
            Search
          </Link>

          <Link
            to="/wallet"
            className="flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-bold text-[#00366c]"
          >
            <Wallet size={19} />
            Wallet
          </Link>

          <Link
            to="/profile"
            className="flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-bold text-slate-500"
          >
            <PersonStanding size={19} />
            Profile
          </Link>
        </div>
      </nav>
    </div>
  );
}

export default DigitalDeedsDetails;
