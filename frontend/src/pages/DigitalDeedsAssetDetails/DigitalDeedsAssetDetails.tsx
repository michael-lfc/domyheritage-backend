import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRightLeft,
  Bell,
  Building2,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Home,
  Landmark,
  Loader2,
  MoreHorizontal,
  PieChart,
  QrCode,
  Search,
  ShieldCheck,
  User,
  Wallet,
  X,
} from "lucide-react";
import api from "../../services/api";

interface PropertyImage {
  id?: string;
  url?: string;
  is_primary?: boolean;
}

interface Property {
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
  reviews?: unknown[];
  avg_rating?: number;
  view_count?: number;
  status?: string;
  availability_status?: string;
  is_verified?: boolean;
}

interface PropertyDocument {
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

interface Investment {
  id?: string;
  shares_purchased?: number;
  shares?: number;
  price_per_share?: string | number;
  total_amount?: number | string;
  status?: string;
  property_id?: string;
  property?: {
    id?: string;
    property_title?: string;
  };
}

interface PropertyInvestment {
  id?: string;
  property_title?: string;
  total_shares?: number;
  price_per_share?: string | number;
  purchased_shares?: number;
  available_shares?: number;
  total_investors?: number;
  percentage_sold?: number;
}

interface UserProfile {
  id?: string;
  first_name?: string;
  last_name?: string;
  avatar?: string | null;
}

interface Notification {
  id: string;
  title?: string;
  message?: string;
  type?: string;
  is_read?: boolean;
  created_at?: string;
}

interface ApiResponse<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

interface DocumentListResponse {
  property_id?: string;
  property_title?: string;
  data?: PropertyDocument[];
  total?: number;
}

interface InvestmentPortfolioResponse {
  data?: Investment[];
  summary?: {
    total_investments?: number;
    total_invested?: number;
  };
}

interface VerificationResponse {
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
}

interface TransactionStats {
  total_transactions?: number;
  completed?: number;
  pending?: number;
  in_escrow?: number;
  disputed?: number;
  refunded?: number;
  total_amount_spent?: number;
}

const navItems = [
  {
    label: "Portfolio Overview",
    icon: PieChart,
    href: "/dashboard",
  },
  {
    label: "Asset Explorer",
    icon: Search,
    href: "/explore-properties",
  },
  {
    label: "Direct Investment",
    icon: Landmark,
    href: "/investment",
  },
  {
    label: "Transaction Ledger",
    icon: FileCheck2,
    href: "/transactions",
  },
  {
    label: "Investor Profile",
    icon: User,
    href: "/profile",
  },
];

const formatCurrency = (
  value: string | number | undefined,
  currency = "NGN",
) => {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue)) {
    return "—";
  }

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(numericValue);
};

const formatDate = (value?: string) => {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) {
    return error.message;
  }

  return "Unable to load the digital deed information.";
};

export default function DigitalDeedsAssetDetails() {
  const { id: propertyId } = useParams<{ id: string }>();

  const [property, setProperty] = useState<Property | null>(null);
  const [documents, setDocuments] = useState<PropertyDocument[]>([]);
  const [investment, setInvestment] = useState<PropertyInvestment | null>(
    null,
  );
  const [myInvestments, setMyInvestments] = useState<Investment[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [wallet, setWallet] = useState<{
    balance?: string | number;
    currency?: string;
  } | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [transactionStats, setTransactionStats] =
    useState<TransactionStats | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [markingNotifications, setMarkingNotifications] = useState(false);

  const [verification, setVerification] =
    useState<VerificationResponse | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadPage = async () => {
      if (!propertyId) {
        setError("A property ID is required to view this digital deed.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      const results = await Promise.allSettled([
        api<ApiResponse<Property>>(`/property/${propertyId}`),
        api<ApiResponse<DocumentListResponse>>(
          `/document-vault/property/${propertyId}`,
        ),
        api<ApiResponse<PropertyInvestment>>(
          `/investment/property/${propertyId}`,
        ),
        api<ApiResponse<InvestmentPortfolioResponse>>(
          `/investment/my-investments`,
        ),
        api<ApiResponse<UserProfile>>(`/user/fetch-user`),
        api<ApiResponse<{
          balance?: string | number;
          currency?: string;
        }>>(`/user/my-wallet`),
        api<Notification[]>(`/notification/my-notifications`),
        api<TransactionStats>(`/transaction/stats/my-stat`),
      ]);

      if (cancelled) {
        return;
      }

      const [
        propertyResult,
        documentsResult,
        investmentResult,
        portfolioResult,
        profileResult,
        walletResult,
        notificationsResult,
        transactionStatsResult,
      ] = results;

      let pageError = "";

      if (propertyResult.status === "fulfilled") {
        setProperty(propertyResult.value.data ?? null);
      } else {
        pageError = getErrorMessage(propertyResult.reason);
      }

      if (documentsResult.status === "fulfilled") {
        setDocuments(documentsResult.value.data?.data ?? []);
      }

      if (investmentResult.status === "fulfilled") {
        setInvestment(investmentResult.value.data ?? null);
      }

      if (portfolioResult.status === "fulfilled") {
        setMyInvestments(
          portfolioResult.value.data?.data ??
            portfolioResult.value.data?.data ??
            [],
        );
      }

      if (profileResult.status === "fulfilled") {
        setProfile(profileResult.value.data ?? null);
      }

      if (walletResult.status === "fulfilled") {
        setWallet(walletResult.value.data ?? null);
      }

      if (notificationsResult.status === "fulfilled") {
        setNotifications(notificationsResult.value ?? []);
      }

      if (transactionStatsResult.status === "fulfilled") {
        setTransactionStats(transactionStatsResult.value);
      }

      setError(pageError);
      setLoading(false);
    };

    void loadPage();

    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  const primaryDocument = useMemo(() => {
    return (
      documents.find(
        (document) =>
          document.document_type === "title_deed" ||
          document.is_verified,
      ) ?? documents[0]
    );
  }, [documents]);

  const currentInvestment = useMemo(() => {
    if (!propertyId) {
      return null;
    }

    return (
      myInvestments.find(
        (item) =>
          item.property_id === propertyId ||
          item.property?.id === propertyId,
      ) ?? null
    );
  }, [myInvestments, propertyId]);

  const sharesOwned =
    currentInvestment?.shares_purchased ??
    currentInvestment?.shares ??
    investment?.purchased_shares ??
    0;

  const totalShares = investment?.total_shares ?? 0;

  const ownershipPercentage =
    totalShares > 0
      ? (sharesOwned / totalShares) * 100
      : investment?.percentage_sold &&
          sharesOwned > 0 &&
          investment.purchased_shares
        ? investment.percentage_sold
        : null;

  const pricePerShare = Number(
    currentInvestment?.price_per_share ??
      investment?.price_per_share ??
      0,
  );

  const currentValue =
    sharesOwned > 0 && pricePerShare > 0
      ? sharesOwned * pricePerShare
      : Number(currentInvestment?.total_amount ?? 0) || null;

  const currency = property?.currency || wallet?.currency || "NGN";

  const propertyImage =
    property?.images?.find((image) => image.is_primary)?.url ??
    property?.images?.find((image) => image.url)?.url;

  const propertyLocation = [
    property?.address,
    property?.city,
    property?.state,
    property?.country,
  ]
    .filter(Boolean)
    .join(", ");

  const contractAddress = "0x7F2A...9A4B";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText("0x7F2A83C91D6E45B8A1F09A4B");
      setCopied(true);

      window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleVerifyDocument = async () => {
    if (!primaryDocument?.qr_code) {
      setVerificationMessage("No QR verification code is available.");
      return;
    }

    const qrCode = primaryDocument.qr_code
      .split("/")
      .filter(Boolean)
      .pop();

    if (!qrCode) {
      setVerificationMessage("The document QR code is invalid.");
      return;
    }

    setVerifying(true);
    setVerificationMessage("");

    try {
      const response = await api<ApiResponse<VerificationResponse>>(
        `/document-vault/verify/${encodeURIComponent(qrCode)}`,
      );

      setVerification(response.data ?? null);

      if (response.data?.verified) {
        setVerificationMessage("Document verified successfully.");
      } else {
        setVerificationMessage("Document verification could not be confirmed.");
      }
    } catch (verificationError) {
      setVerificationMessage(getErrorMessage(verificationError));
    } finally {
      setVerifying(false);
    }
  };

  const handleMarkNotificationRead = async (notificationId: string) => {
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
    } catch {
      // Keep the notification state unchanged when the request fails.
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    setMarkingNotifications(true);

    try {
      await api(`/notification/read-all`, {
        method: "PATCH",
      });

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
        })),
      );
    } finally {
      setMarkingNotifications(false);
    }
  };

  const unreadNotifications = notifications.filter(
    (notification) => !notification.is_read,
  ).length;

  const handleUnsupportedAction = (action: string) => {
    window.alert(
      `${action} is not currently supported by the documented DomyHeritage API.`,
    );
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] text-[#00366c]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin" />
          <p className="text-sm font-semibold">Preparing for DomyHeritage</p>
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f9fc] px-4">
        <div className="w-full max-w-md rounded-2xl border border-[#c2c6d2] bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <X className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold text-[#191c1e]">
            Unable to load digital deed
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#737782]">
            {error || "The requested property could not be found."}
          </p>
          <Link
            to="/investment"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#00366c] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0b4d91]"
          >
            Back to Investments
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f9fc] font-sans text-[#191c1e]">
      <header className="sticky top-0 z-50 h-16 border-b border-[#c2c6d2] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-full w-full max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-12">
          <Link
            to="/dashboard"
            className="flex items-center gap-3"
            aria-label="Go to dashboard"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#00366c] text-white shadow-sm">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-[#00366c] sm:text-xl">
              DomyHeritage
            </span>
          </Link>

          <div className="relative flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => setShowNotifications((current) => !current)}
              className="relative rounded-full p-2.5 text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
            >
              <Bell className="h-5 w-5" />
              {unreadNotifications > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                  {unreadNotifications > 9 ? "9+" : unreadNotifications}
                </span>
              )}
            </button>

            {showNotifications && (
              <div className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#c2c6d2] bg-white shadow-xl">
                <div className="flex items-center justify-between border-b border-[#e2e5eb] px-4 py-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#191c1e]">
                      Notifications
                    </h3>
                    <p className="text-xs text-[#737782]">
                      {unreadNotifications} unread
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={
                      markingNotifications || unreadNotifications === 0
                    }
                    onClick={() => void handleMarkAllNotificationsRead()}
                    className="text-xs font-semibold text-[#00366c] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {markingNotifications ? "Updating..." : "Mark all read"}
                  </button>
                </div>

                <div className="max-h-80 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-[#737782]">
                      No notifications.
                    </p>
                  ) : (
                    notifications.slice(0, 8).map((notification) => (
                      <button
                        type="button"
                        key={notification.id}
                        onClick={() =>
                          void handleMarkNotificationRead(notification.id)
                        }
                        className={`block w-full border-b border-[#eef0f3] px-4 py-3 text-left transition hover:bg-[#f7f9fc] ${
                          notification.is_read ? "" : "bg-[#f3f7ff]"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`mt-1 h-2 w-2 shrink-0 rounded-full ${
                              notification.is_read
                                ? "bg-[#c2c6d2]"
                                : "bg-[#00366c]"
                            }`}
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#191c1e]">
                              {notification.title || "Notification"}
                            </p>
                            <p className="mt-1 text-xs leading-5 text-[#737782]">
                              {notification.message || "You have a new notification."}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            <Link
              to="/profile"
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[#c2c6d2] bg-[#eef3fa] text-[#00366c]"
              aria-label="Profile"
            >
              {profile?.avatar ? (
                <img
                  src={profile.avatar}
                  alt="Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-4 w-4" />
              )}
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1440px]">
        <aside className="fixed bottom-0 left-0 top-16 z-40 hidden w-64 border-r border-[#c2c6d2] bg-white lg:block xl:w-72">
          <div className="flex h-full flex-col px-5 py-8">
            <p className="mb-4 px-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#737782]">
              Menu
            </p>

            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.label}
                    to={item.href}
                    className="group flex items-center gap-3 rounded-r-2xl px-4 py-3 text-sm font-semibold text-[#424751] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-auto rounded-2xl border border-[#d5e3ff] bg-[#f3f7ff] p-4">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#00366c] shadow-sm">
                <ShieldCheck className="h-5 w-5" />
              </div>

              <p className="text-sm font-bold text-[#00366c]">
                Secure Digital Ownership
              </p>

              <p className="mt-1 text-xs leading-5 text-[#424751]">
                Your deed information is protected and linked to a verified
                ownership record.
              </p>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 pb-28 sm:px-6 md:py-8 lg:ml-64 lg:px-8 xl:ml-72 xl:px-12">
          {error && (
            <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              {error}
            </div>
          )}

          <div className="mb-7 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#737782] sm:text-sm">
                <Link
                  to="/dashboard"
                  className="transition hover:text-[#00366c]"
                >
                  Portfolio Overview
                </Link>

                <ChevronRight className="h-4 w-4 shrink-0" />

                <Link
                  to="/investment"
                  className="transition hover:text-[#00366c]"
                >
                  Digital Assets
                </Link>

                <ChevronRight className="h-4 w-4 shrink-0" />

                <span className="font-semibold text-[#00366c]">
                  {property.property_title || "Digital Asset"}
                </span>
              </div>

              <div className="flex items-start gap-3">
                <Link
                  to="/investment"
                  className="mt-1 rounded-full p-1.5 text-[#424751] transition hover:bg-white hover:text-[#00366c] lg:hidden"
                  aria-label="Back to digital assets"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Link>

                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-[#191c1e] sm:text-3xl lg:text-4xl">
                    Digital Deed
                  </h1>

                  <p className="mt-1 text-sm text-[#737782] sm:text-base">
                    Property ID:{" "}
                    <span className="font-medium text-[#424751]">
                      #{property.id}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <a
                href={primaryDocument?.document_url || undefined}
                target="_blank"
                rel="noreferrer"
                aria-disabled={!primaryDocument?.document_url}
                className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-[1.5px] border-[#00366c] px-4 py-2.5 text-sm font-semibold text-[#00366c] transition hover:bg-[#d5e3ff]/50 ${
                  !primaryDocument?.document_url
                    ? "pointer-events-none opacity-50"
                    : ""
                }`}
              >
                <Download className="h-4 w-4" />
                Export PDF
              </a>

              <button
                type="button"
                onClick={() => handleUnsupportedAction("Transfer Asset")}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#00366c] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0b4d91] active:scale-[0.99]"
              >
                <ArrowRightLeft className="h-4 w-4" />
                Transfer Asset
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <section className="relative overflow-hidden rounded-[22px] border-2 border-transparent bg-gradient-to-br from-[#00366c] to-[#a7c8ff] p-[2px] xl:col-span-8">
              <div className="relative flex h-full flex-col overflow-hidden rounded-[20px] bg-white p-5 sm:p-7 lg:p-8">
                <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#d5e3ff]/50 blur-3xl" />

                <div className="relative z-10 flex flex-col gap-6">
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-[#ffc641] px-3 py-1.5 text-xs font-semibold text-[#715300]">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        {property.is_verified ? "Verified Ownership" : "Ownership Record"}
                      </span>

                      <h2 className="text-xl font-bold tracking-tight text-[#191c1e] sm:text-2xl">
                        {property.property_title || "Digital Property Asset"}
                      </h2>

                      <p className="mt-1.5 flex items-start gap-1.5 text-sm leading-5 text-[#737782] sm:text-base">
                        <Home className="mt-0.5 h-4 w-4 shrink-0 text-[#00366c]" />
                        <span>
                          {propertyLocation || "Property location unavailable"}
                        </span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleVerifyDocument()}
                      disabled={verifying || !primaryDocument?.qr_code}
                      className="flex h-24 w-24 shrink-0 flex-col items-center justify-center self-start rounded-xl border border-[#c2c6d2] bg-[#f2f4f7] p-2 transition hover:border-[#00366c] disabled:cursor-not-allowed disabled:opacity-50"
                      title={
                        primaryDocument?.qr_code
                          ? "Verify document"
                          : "QR verification unavailable"
                      }
                    >
                      <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-lg bg-white">
                        {verifying ? (
                          <Loader2 className="h-8 w-8 animate-spin text-[#00366c]" />
                        ) : (
                          <QrCode
                            className="h-14 w-14 text-[#191c1e]"
                            strokeWidth={1.5}
                          />
                        )}

                        <div className="absolute inset-x-2 top-1/2 h-px bg-[#00366c]/30" />
                        <div className="absolute inset-y-2 left-1/2 w-px bg-[#00366c]/30" />
                      </div>
                    </button>
                  </div>

                  {verificationMessage && (
                    <div
                      className={`rounded-xl border px-4 py-3 text-xs ${
                        verification?.verified
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-amber-200 bg-amber-50 text-amber-800"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {verification?.verified && (
                          <CheckCircle2 className="h-4 w-4 shrink-0" />
                        )}
                        <span>{verificationMessage}</span>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl bg-[#f2f4f7] p-4">
                      <p className="mb-1 text-xs font-medium leading-4 text-[#737782]">
                        Stake Owned
                      </p>
                      <p className="break-words text-lg font-bold tracking-tight text-[#00366c] sm:text-xl">
                        {ownershipPercentage !== null
                          ? `${ownershipPercentage.toFixed(2)}%`
                          : "—"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#f2f4f7] p-4">
                      <p className="mb-1 text-xs font-medium leading-4 text-[#737782]">
                        Current Value
                      </p>
                      <p className="break-words text-lg font-bold tracking-tight text-[#191c1e] sm:text-xl">
                        {currentValue !== null
                          ? formatCurrency(currentValue, currency)
                          : "—"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#f2f4f7] p-4">
                      <p className="mb-1 text-xs font-medium leading-4 text-[#737782]">
                        Shares Owned
                      </p>
                      <p className="break-words text-lg font-bold tracking-tight text-emerald-600 sm:text-xl">
                        {sharesOwned || "—"}
                      </p>
                    </div>

                    <div className="rounded-xl bg-[#f2f4f7] p-4">
                      <p className="mb-1 text-xs font-medium leading-4 text-[#737782]">
                        Deed Date
                      </p>
                      <p className="break-words text-lg font-bold tracking-tight text-[#191c1e] sm:text-xl">
                        {formatDate(primaryDocument?.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-[#c2c6d2] pt-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00366c]/10">
                          <ShieldCheck className="h-5 w-5 text-[#00366c]" />
                        </div>

                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#737782]">
                            Smart Contract
                          </p>

                          <div className="mt-0.5 flex items-center gap-1.5">
                            <p className="truncate font-mono text-sm font-medium text-[#191c1e]">
                              {contractAddress}
                            </p>

                            <button
                              type="button"
                              onClick={handleCopy}
                              className="shrink-0 rounded-md p-1 text-[#737782] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
                              aria-label="Copy smart contract address"
                              title={copied ? "Copied" : "Copy address"}
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>

                            {copied && (
                              <span className="text-[11px] font-semibold text-emerald-600">
                                Copied
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          handleUnsupportedAction("Blockchain explorer")
                        }
                        className="inline-flex items-center gap-1 self-start text-sm font-semibold text-[#00366c] transition hover:text-[#0b4d91] sm:self-auto"
                      >
                        View on Explorer
                        <ExternalLink className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="relative z-10 mt-8 rounded-xl border border-dashed border-[#c2c6d2] bg-[#f7f9fc] p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#737782]">
                        Digital Ownership Certificate
                      </p>

                      <p className="mt-1 text-xs text-[#424751]">
                        {primaryDocument?.document_name ||
                          "Ownership document"}{" "}
                        is recorded in the DomyHeritage digital asset registry.
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      {primaryDocument?.is_verified
                        ? "Registry Verified"
                        : "Verification Pending"}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <div className="flex flex-col gap-5 xl:col-span-4">
              <section className="relative h-52 overflow-hidden rounded-[20px] border border-[#c2c6d2] bg-[#d5e3ff] sm:h-60 xl:h-52">
                {propertyImage ? (
                  <img
                    src={propertyImage}
                    alt={property.property_title || "Property"}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-[#0b4d91] via-[#4977a8] to-[#d5e3ff]" />
                )}

                {!propertyImage && (
                  <div className="absolute inset-x-0 bottom-0 h-4/5">
                    <div className="absolute bottom-0 left-[8%] h-[72%] w-[84%] rounded-t-[32px] bg-white/90 shadow-2xl">
                      <div className="absolute inset-x-[8%] top-[12%] grid grid-cols-4 gap-2">
                        {Array.from({ length: 8 }).map((_, index) => (
                          <div
                            key={index}
                            className="h-12 rounded-sm bg-[#00366c]/20 sm:h-14"
                          />
                        ))}
                      </div>

                      <div className="absolute bottom-0 left-[42%] h-[48%] w-[18%] rounded-t-xl bg-[#00366c]/70" />
                    </div>
                  </div>
                )}

                <div className="absolute inset-x-3 bottom-3 rounded-xl border border-white/40 bg-white/90 px-3 py-2 backdrop-blur-md">
                  <p className="text-xs font-bold text-[#191c1e]">
                    Property Details
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#737782]">
                    {property.property_type ||
                      property.property_category ||
                      "Digital property asset"}
                  </p>
                </div>
              </section>

              <section className="flex min-h-[330px] flex-1 flex-col rounded-[20px] border border-[#c2c6d2] bg-white p-5 sm:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-[#191c1e]">
                      Investment Position
                    </h3>
                    <p className="mt-0.5 text-xs text-[#737782]">
                      Current fractional ownership
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label="More investment options"
                    onClick={() => handleUnsupportedAction("More investment options")}
                    className="rounded-full p-2 text-[#737782] transition hover:bg-[#f2f4f7] hover:text-[#00366c]"
                  >
                    <MoreHorizontal className="h-5 w-5" />
                  </button>
                </div>

                <div className="rounded-xl border border-[#c2c6d2]/60 bg-[#f2f4f7] p-5">
                  <div className="mb-5 flex items-center justify-between">
                    <div>
                      <p className="text-xs text-[#737782]">Shares owned</p>
                      <p className="mt-1 text-2xl font-bold text-[#00366c]">
                        {sharesOwned || "—"}
                      </p>
                    </div>

                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#00366c] shadow-sm">
                      <PieChart className="h-6 w-6" />
                    </div>
                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-[#d5e3ff]">
                    <div
                      className="h-full rounded-full bg-[#00366c] transition-all"
                      style={{
                        width: `${Math.min(
                          Math.max(ownershipPercentage ?? 0, 0),
                          100,
                        )}%`,
                      }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-[#737782]">
                      {ownershipPercentage !== null
                        ? `${ownershipPercentage.toFixed(2)}% owned`
                        : "Ownership unavailable"}
                    </span>
                    <span className="font-semibold text-[#191c1e]">
                      {investment?.available_shares ?? "—"} available
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px] text-[#737782]">
                      Price / Share
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#191c1e]">
                      {pricePerShare
                        ? formatCurrency(pricePerShare, currency)
                        : "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] text-[#737782]">
                      Total Investors
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#191c1e]">
                      {investment?.total_investors ?? "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] text-[#737782]">
                      Portfolio Spend
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#191c1e]">
                      {transactionStats?.total_amount_spent !== undefined
                        ? formatCurrency(
                            transactionStats.total_amount_spent,
                            currency,
                          )
                        : "—"}
                    </p>
                  </div>

                  <div>
                    <p className="text-[11px] text-[#737782]">Wallet</p>
                    <p className="mt-0.5 text-xs font-bold text-[#191c1e]">
                      {wallet
                        ? formatCurrency(wallet.balance, wallet.currency || currency)
                        : "—"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleUnsupportedAction("Liquidate Position")}
                  className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#d4a017] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#b58813]"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                  Liquidate Position
                </button>
              </section>
            </div>
          </div>

          <section className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-[#c2c6d2] bg-white p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                <FileCheck2 className="h-5 w-5" />
              </div>

              <h3 className="text-sm font-bold text-[#191c1e]">
                Ownership Record
              </h3>

              <p className="mt-1 text-xs leading-5 text-[#737782]">
                {ownershipPercentage !== null
                  ? `Your ${ownershipPercentage.toFixed(
                      2,
                    )}% beneficial ownership stake is recorded against this digital deed.`
                  : "Your ownership record is linked to this digital deed."}
              </p>
            </div>

            <div className="rounded-2xl border border-[#c2c6d2] bg-white p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                <ShieldCheck className="h-5 w-5" />
              </div>

              <h3 className="text-sm font-bold text-[#191c1e]">
                Verified Asset
              </h3>

              <p className="mt-1 text-xs leading-5 text-[#737782]">
                {property.is_verified
                  ? "Property and ownership records have passed the platform's verification process."
                  : "Property verification is currently pending."}
              </p>
            </div>

            <div className="rounded-2xl border border-[#c2c6d2] bg-white p-5">
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#00366c]/10 text-[#00366c]">
                <Wallet className="h-5 w-5" />
              </div>

              <h3 className="text-sm font-bold text-[#191c1e]">
                Portfolio Asset
              </h3>

              <p className="mt-1 text-xs leading-5 text-[#737782]">
                {currentInvestment || sharesOwned
                  ? "This digital deed is currently represented in your DomyHeritage investment portfolio."
                  : "No matching investment position was returned for this property."}
              </p>
            </div>
          </section>
        </main>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-[#c2c6d2] bg-white/95 px-2 py-2 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-around">
          <Link
            to="/dashboard"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[#424751] transition hover:text-[#00366c]"
          >
            <Home className="h-5 w-5" />
            <span className="text-[10px] font-medium">Home</span>
          </Link>

          <Link
            to="/explore-properties"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[#424751] transition hover:text-[#00366c]"
          >
            <Search className="h-5 w-5" />
            <span className="text-[10px] font-medium">Explore</span>
          </Link>

          <Link
            to="/investment"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[#424751] transition hover:text-[#00366c]"
          >
            <Landmark className="h-5 w-5" />
            <span className="text-[10px] font-medium">Invest</span>
          </Link>

          <Link
            to="/wallet"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl bg-[#d5e3ff] px-2 py-1.5 text-[#00366c]"
          >
            <Wallet className="h-5 w-5" />
            <span className="text-[10px] font-bold">Wallet</span>
          </Link>

          <Link
            to="/profile"
            className="flex min-w-14 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[#424751] transition hover:text-[#00366c]"
          >
            <User className="h-5 w-5" />
            <span className="text-[10px] font-medium">Profile</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
